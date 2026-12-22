// Track geometry: closed Catmull-Rom splines sampled into a drivable ribbon.
// Pure math, no DOM — the browser game and tools/verify.mjs share this file,
// so the circuits the verifier laps are exactly the circuits you race.

export const SAMPLES_PER_SEGMENT = 28;

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t +
      (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
      (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t +
      (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
      (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Build the sampled centerline for a track definition: positions, tangents,
// normals, cumulative arc length, curvature (for AI braking and drift hints),
// item-box rows, boost pads, hazard patches and the dirt shortcut chord.
export function buildTrack(def) {
  const pts = def.points;
  const n = pts.length;
  const raw = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i];
    const p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    for (let s = 0; s < SAMPLES_PER_SEGMENT; s++) {
      raw.push(catmull(p0, p1, p2, p3, s / SAMPLES_PER_SEGMENT));
    }
  }
  const m = raw.length;
  const samples = [];
  let length = 0;
  for (let i = 0; i < m; i++) {
    const prev = raw[(i - 1 + m) % m], next = raw[(i + 1) % m];
    let tx = next[0] - prev[0], ty = next[1] - prev[1];
    const tl = Math.hypot(tx, ty) || 1;
    tx /= tl; ty /= tl;
    if (i > 0) length += Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]);
    samples.push({
      x: raw[i][0], y: raw[i][1], tx, ty, nx: -ty, ny: tx,
      s: length, curve: 0,
    });
  }
  length += Math.hypot(raw[0][0] - raw[m - 1][0], raw[0][1] - raw[m - 1][1]);
  // Curvature from tangent swing over a window; smooths into a braking map.
  for (let i = 0; i < m; i++) {
    const a = samples[(i - 6 + m) % m], b = samples[(i + 6) % m];
    const dot = Math.max(-1, Math.min(1, a.tx * b.tx + a.ty * b.ty));
    samples[i].curve = Math.acos(dot);
  }
  const at = (frac) => samples[Math.floor(((frac % 1) + 1) % 1 * m) % m];
  const itemRows = [0.08, 0.24, 0.41, 0.57, 0.73, 0.89].map((frac) => {
    const c = at(frac);
    return [-0.55, -0.18, 0.18, 0.55].map((off) => ({
      x: c.x + c.nx * off * def.width * 0.5,
      y: c.y + c.ny * off * def.width * 0.5,
      frac, taken: 0,
    }));
  }).flat();
  const boostPads = [0.16, 0.34, 0.50, 0.66, 0.82, 0.96].map((frac, i) => {
    const c = at(frac);
    const off = (i % 2 === 0 ? -0.28 : 0.28) * def.width * 0.5;
    return { x: c.x + c.nx * off, y: c.y + c.ny * off, angle: Math.atan2(c.ty, c.tx), frac };
  });
  const hazards = [0.20, 0.46, 0.70, 0.93].map((frac, i) => {
    const c = at(frac);
    const off = (i % 2 === 0 ? 0.34 : -0.34) * def.width * 0.5;
    return {
      x: c.x + c.nx * off, y: c.y + c.ny * off, r: 34,
      kind: def.theme === 'snow' || def.theme === 'glacier' ? 'ice' : 'mud', frac,
    };
  });
  const sc = def.shortcut;
  const shortcut = sc ? {
    a: at(sc.from), b: at(sc.to), from: sc.from, to: sc.to,
  } : null;
  let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
  for (const s of samples) {
    minX = Math.min(minX, s.x); maxX = Math.max(maxX, s.x);
    minY = Math.min(minY, s.y); maxY = Math.max(maxY, s.y);
  }
  return {
    def, samples, length, width: def.width, itemRows, boostPads, hazards,
    shortcut, bounds: { minX, minY, maxX, maxY },
  };
}

// Nearest centerline sample to (x, y), searching a window around `hint`
// (the kart's last sample) so progress can never teleport across the map.
export function nearestSample(track, x, y, hint = -1) {
  const m = track.samples.length;
  let best = 0, bestD = Infinity;
  const scan = (i) => {
    const s = track.samples[i];
    const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
    if (d < bestD) { bestD = d; best = i; }
  };
  if (hint >= 0) {
    for (let k = -70; k <= 90; k++) scan(((hint + k) % m + m) % m);
  } else {
    for (let i = 0; i < m; i++) scan(i);
  }
  const s = track.samples[best];
  const lateral = (x - s.x) * s.nx + (y - s.y) * s.ny;
  return { index: best, sample: s, lateral, dist: Math.sqrt(bestD) };
}

// Is a point on the drivable surface? Ribbon, or the dirt shortcut chord
// (slower, but legal — that is the gamble the shortcut offers).
export function surfaceAt(track, x, y, hint = -1) {
  const near = nearestSample(track, x, y, hint);
  if (Math.abs(near.lateral) <= track.width / 2) {
    return { ...near, surface: 'road' };
  }
  const sc = track.shortcut;
  if (sc) {
    const ax = sc.a.x, ay = sc.a.y, bx = sc.b.x, by = sc.b.y;
    const dx = bx - ax, dy = by - ay;
    const len2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / len2));
    const px = ax + dx * t, py = ay + dy * t;
    if (Math.hypot(x - px, y - py) <= track.width * 0.34) {
      return { ...near, surface: 'dirt', shortcutT: t };
    }
  }
  return { ...near, surface: 'offroad' };
}

// A point at progress fraction `frac`, offset laterally by `off` (-1..1).
export function pointAt(track, frac, off = 0) {
  const m = track.samples.length;
  const i = Math.floor((((frac % 1) + 1) % 1) * m) % m;
  const s = track.samples[i];
  return {
    x: s.x + s.nx * off * track.width * 0.5,
    y: s.y + s.ny * off * track.width * 0.5,
    angle: Math.atan2(s.ty, s.tx), index: i, sample: s,
  };
}

// Starting grid: twelve slots in two staggered columns behind the line.
export function gridSlots(track, count = 12) {
  const slots = [];
  for (let i = 0; i < count; i++) {
    const row = Math.floor(i / 2);
    const col = i % 2 === 0 ? -0.42 : 0.42;
    const back = 52 + row * 84;
    const frac = 1 - back / track.length;
    slots.push(pointAt(track, frac, col));
  }
  return slots;
}

// Signed progress delta between two sample indices, wrap-aware, in samples.
export function progressDelta(track, fromIndex, toIndex) {
  const m = track.samples.length;
  let d = toIndex - fromIndex;
  if (d > m / 2) d -= m;
  if (d < -m / 2) d += m;
  return d;
}
