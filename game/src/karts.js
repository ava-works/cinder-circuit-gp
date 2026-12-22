// Kart physics, AI drivers and the item system. Pure simulation: main.js
// feeds inputs and renders the result; tools/verify.mjs runs this headless
// to prove every circuit is completable by a full AI field.

import { ITEMS, itemById, rollItem } from './data.js';
import { gridSlots, nearestSample, pointAt, progressDelta, surfaceAt } from './track.js';

export function makeRng(seed) {
  let a = seed >>> 0 || 1;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createKart(racer, slot, isPlayer, rng) {
  return {
    racer, isPlayer,
    x: slot.x, y: slot.y, vx: 0, vy: 0, angle: slot.angle,
    sampleIndex: slot.index, progress: slot.index, lap: 1,
    finished: false, finishTime: 0, raceTime: 0, bestLap: 0, lastLapStart: 0,
    item: null, itemCount: 0, roulette: 0,
    shield: 0, ghost: 0, boost: 0, spin: 0, slow: 0, frost: 0, magnet: 0,
    drifting: false, driftDir: 0, driftCharge: 0, offroad: false, surface: 'road',
    hits: 0, eliminated: false, position: 12, itemCooldown: 2 + rng() * 4,
    aiOffset: (rng() - 0.5) * 1.25, aiWobble: rng() * Math.PI * 2,
    aiPace: 0.93 + rng() * 0.11,
    smoke: 0, wheelSpin: 0,
  };
}

export function createField(track, racers, playerIndex, rng) {
  const slots = gridSlots(track, racers.length);
  const m = track.samples.length;
  return racers.map((racer, i) => {
    const kart = createKart(racer, slots[i], i === playerIndex, rng);
    kart.progress = slots[i].index - m; // grid sits behind the start line
    kart.position = i + 1;
    return kart;
  });
}

const wrapAngle = (a) => {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
};
export { wrapAngle };

export function kartSpeed(kart) { return Math.hypot(kart.vx, kart.vy); }
export function maxSpeedOf(kart) { return 318 + kart.racer.speed * 15; }

// One physics step. input: {throttle -1..1, steer -1..1, drift, useItem}
export function stepKart(kart, input, track, dt, events) {
  if (kart.eliminated) { kart.vx *= 0.95; kart.vy *= 0.95; return; }
  kart.raceTime += dt;
  for (const key of ['shield', 'ghost', 'boost', 'spin', 'slow', 'frost', 'magnet', 'itemCooldown']) {
    if (kart[key] > 0) kart[key] = Math.max(0, kart[key] - dt);
  }
  const surf = surfaceAt(track, kart.x, kart.y, kart.sampleIndex);
  kart.surface = surf.surface;
  kart.offroad = surf.surface === 'offroad';
  const delta = progressDelta(track, kart.sampleIndex, surf.index);
  if (Math.abs(delta) < 120) kart.progress += delta;
  kart.sampleIndex = surf.index;

  const fx = Math.cos(kart.angle), fy = Math.sin(kart.angle);
  let fwd = kart.vx * fx + kart.vy * fy;
  let lat = -kart.vx * fy + kart.vy * fx;
  const speed = Math.abs(fwd);

  if (kart.spin > 0) {
    kart.angle += dt * 11 * (kart.spin > 0.45 ? 1 : 0.4);
    fwd *= Math.pow(0.12, dt);
    lat *= Math.pow(0.05, dt);
    kart.drifting = false;
  } else {
    const wantDrift = input.drift && speed > 150 && Math.abs(input.steer) > 0.1;
    if (wantDrift && !kart.drifting) { kart.drifting = true; kart.driftDir = Math.sign(input.steer); kart.driftCharge = 0; }
    if (kart.drifting && (!input.drift || speed < 90)) {
      // Releasing a charged drift pays out as boost: blue, then orange.
      if (kart.driftCharge > 0.55 && events) {
        kart.boost = Math.max(kart.boost, kart.driftCharge > 1.15 ? 1.15 : 0.6);
        events.push({ type: 'driftBoost', kart, tier: kart.driftCharge > 1.15 ? 2 : 1 });
      }
      kart.drifting = false; kart.driftCharge = 0;
    }
    if (kart.drifting) kart.driftCharge = Math.min(1.6, kart.driftCharge + dt);

    const gripStat = kart.racer.grip / 10;
    const turnBase = kart.drifting ? 2.55 : 1.95;
    const turnAuthority = Math.min(1, speed / 130) * (fwd < -5 ? -1 : 1);
    kart.angle += input.steer * turnBase * (0.72 + gripStat * 0.45) * turnAuthority * dt;
    if (kart.drifting) kart.angle += kart.driftDir * 0.55 * dt;

    let cap = maxSpeedOf(kart);
    if (kart.boost > 0) cap *= 1.42;
    if (kart.slow > 0) cap *= 0.42;
    if (surf.surface === 'offroad') cap *= 0.46;
    if (surf.surface === 'dirt') cap *= 0.78;
    const accel = 150 + kart.racer.accel * 26;
    if (input.throttle > 0) {
      fwd += accel * input.throttle * dt * (fwd < cap ? 1 : 0);
      if (kart.boost > 0) fwd += 520 * dt;
    } else if (input.throttle < 0) {
      fwd -= (fwd > 8 ? 460 : 190) * dt;
    }
    // Drag toward the cap, rolling resistance, off-road bogging.
    if (fwd > cap) fwd -= (fwd - cap) * Math.min(1, dt * 2.4);
    fwd -= fwd * dt * (surf.surface === 'offroad' ? 0.85 : 0.12);
    if (fwd < -120) fwd = -120;

    let grip = 3.2 + gripStat * 5.2;
    if (kart.drifting) grip *= 0.34;
    if (kart.frost > 0) grip *= 0.3;
    if (surf.surface === 'offroad') grip *= 0.75;
    lat *= Math.exp(-grip * dt);
  }

  const nfx = Math.cos(kart.angle), nfy = Math.sin(kart.angle);
  kart.vx = nfx * fwd - nfy * lat;
  kart.vy = nfy * fwd + nfx * lat;
  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;
  kart.wheelSpin += fwd * dt * 0.06;

  // Barrier: far off the ribbon the world pushes back, softly.
  const edge = track.width / 2 + 130;
  if (Math.abs(surf.lateral) > edge && surf.surface === 'offroad') {
    const s = surf.sample;
    const push = (Math.abs(surf.lateral) - edge) * Math.sign(surf.lateral);
    kart.x -= s.nx * push; kart.y -= s.ny * push;
    kart.vx *= 0.82; kart.vy *= 0.82;
    if (events && speed > 220) events.push({ type: 'bump', kart });
  }
}

// AI driver: chase a point on the racing line, brake for curvature,
// drift the fast corners, spend items like it means it.
export function aiInput(kart, track, field, difficulty, dt, rng) {
  const m = track.samples.length;
  const lookAhead = 16 + Math.floor(kartSpeed(kart) / 22);
  const targetIndex = (kart.sampleIndex + lookAhead) % m;
  const curveAhead = Math.max(
    track.samples[(kart.sampleIndex + 22) % m].curve,
    track.samples[(kart.sampleIndex + 40) % m].curve * 0.85,
  );
  kart.aiWobble += dt * 0.7;
  let offset = kart.aiOffset + Math.sin(kart.aiWobble) * 0.14;
  // Overtaking: if a rival sits just ahead on our line, swing wide around it.
  for (const other of field) {
    if (other === kart || other.eliminated) continue;
    const gap = other.progress - kart.progress;
    if (gap > 0 && gap < 26 && Math.hypot(other.x - kart.x, other.y - kart.y) < 95) {
      offset += (offset >= 0 ? 0.55 : -0.55);
      break;
    }
  }
  offset = Math.max(-0.82, Math.min(0.82, offset));
  const target = pointAt(track, targetIndex / m, offset);
  const desired = Math.atan2(target.y - kart.y, target.x - kart.x);
  const diff = wrapAngle(desired - kart.angle);
  const steer = Math.max(-1, Math.min(1, diff * 2.4));

  let cap = maxSpeedOf(kart) * difficulty.aiSpeed * kart.aiPace;
  // Mild rubber-banding keeps the pack honest without teleporting anyone.
  const leader = Math.max(...field.map((k) => k.progress));
  const gap = (leader - kart.progress) / m;
  cap *= 1 + Math.max(-0.04, Math.min(difficulty.rubber, gap * 0.05));
  if (kart.position === 1) cap *= 0.985;
  const cornerSpeed = cap * (1 - Math.min(0.52, curveAhead * (1.25 - difficulty.aiSkill * 0.55)));
  const speed = kartSpeed(kart);
  const throttle = speed > cornerSpeed + 26 ? -0.35 : 1;
  const drift = curveAhead > 0.62 && speed > 240 && Math.abs(diff) > 0.22;

  let useItem = false;
  if (kart.item && kart.itemCooldown <= 0 && kart.roulette <= 0) {
    const ahead = field.some((o) => o !== kart && !o.eliminated &&
      o.progress > kart.progress && o.progress - kart.progress < m * 0.16);
    const behind = field.some((o) => o !== kart && !o.eliminated &&
      kart.progress > o.progress && kart.progress - o.progress < m * 0.08);
    if (kart.item === 'shield' || kart.item === 'ghost' || kart.item === 'wind') useItem = rng() < 0.02;
    else if (kart.item === 'seeker' || kart.item === 'triple' || kart.item === 'magnet') useItem = ahead && rng() < 0.05;
    else if (kart.item === 'slick' || kart.item === 'frost') useItem = behind && rng() < 0.04;
    else useItem = rng() < 0.03;
    if (useItem) kart.itemCooldown = 2.5 + rng() * 4;
  }
  return { throttle, steer, drift, useItem };
}

// Kart-on-kart contact: circle push-apart weighted by the weight stat.
export function collideKarts(field, events) {
  for (let i = 0; i < field.length; i++) {
    for (let j = i + 1; j < field.length; j++) {
      const a = field[i], b = field[j];
      if (a.eliminated || b.eliminated || a.ghost > 0 || b.ghost > 0) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      const min = 44;
      if (d2 > min * min || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const nx = dx / d, ny = dy / d;
      const overlap = (min - d) / 2;
      const wa = a.racer.weight, wb = b.racer.weight;
      a.x -= nx * overlap * (wb / (wa + wb)) * 2 * 0.5;
      a.y -= ny * overlap * (wb / (wa + wb)) * 2 * 0.5;
      b.x += nx * overlap * (wa / (wa + wb)) * 2 * 0.5;
      b.y += ny * overlap * (wa / (wa + wb)) * 2 * 0.5;
      const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rel < 0) {
        const impulse = -rel * 0.55;
        a.vx -= nx * impulse * (wb / (wa + wb)) * 2 * 0.5;
        a.vy -= ny * impulse * (wb / (wa + wb)) * 2 * 0.5;
        b.vx += nx * impulse * (wa / (wa + wb)) * 2 * 0.5;
        b.vy += ny * impulse * (wa / (wa + wb)) * 2 * 0.5;
        if (events && impulse > 60) events.push({ type: 'bump', kart: a });
      }
    }
  }
}

export function updatePositions(field) {
  const sorted = [...field].sort((a, b) =>
    (b.finished - a.finished) || (a.finishTime - b.finishTime) || (b.progress - a.progress));
  sorted.forEach((kart, i) => { kart.position = i + 1; });
  return sorted;
}

// ---- Items -----------------------------------------------------------------

export function grantItem(kart, rng) {
  kart.roulette = 0.85;
  kart.pendingItem = rollItem(kart.position, rng);
}

export function tickRoulette(kart, dt) {
  if (kart.roulette > 0) {
    kart.roulette -= dt;
    if (kart.roulette <= 0 && kart.pendingItem) {
      kart.item = kart.pendingItem;
      kart.itemCount = kart.item === 'triple' ? 3 : 1;
      kart.pendingItem = null;
      return true;
    }
  }
  return false;
}

// Apply a hit to a kart: shield pops, ghost phases, otherwise exactly one
// spin. Returns 'shield' | 'ghost' | 'spin' | 'immune'.
export function applyHit(kart, source, events) {
  if (kart.spin > 0.25 || kart.eliminated) return 'immune';
  if (kart.ghost > 0) return 'ghost';
  if (kart.shield > 0) {
    kart.shield = 0;
    if (events) events.push({ type: 'shieldPop', kart });
    return 'shield';
  }
  kart.spin = 0.95;
  kart.drifting = false;
  kart.driftCharge = 0;
  if (source && source !== kart) source.hits += 1;
  if (events) events.push({ type: 'hit', kart, source });
  return 'spin';
}

// Fire the held item. `world` holds projectiles/hazards arrays and the field.
export function useItem(kart, world, events) {
  if (!kart.item || kart.roulette > 0 || kart.spin > 0) return false;
  const id = kart.item;
  const fx = Math.cos(kart.angle), fy = Math.sin(kart.angle);
  if (id === 'boost') kart.boost = Math.max(kart.boost, 1.25);
  else if (id === 'wind') { kart.boost = Math.max(kart.boost, 2.4); kart.shield = 6; }
  else if (id === 'shield') kart.shield = 9;
  else if (id === 'ghost') kart.ghost = 4.5;
  else if (id === 'seeker' || id === 'triple') {
    const ahead = world.field
      .filter((o) => o !== kart && !o.eliminated && o.progress > kart.progress)
      .sort((a, b) => a.progress - b.progress)[0] || null;
    world.projectiles.push({
      x: kart.x + fx * 34, y: kart.y + fy * 34,
      vx: fx * 560 + kart.vx * 0.4, vy: fy * 560 + kart.vy * 0.4,
      owner: kart, target: ahead, life: 6, angle: kart.angle,
    });
  } else if (id === 'slick' || id === 'frost') {
    world.hazards.push({
      x: kart.x - fx * 40, y: kart.y - fy * 40, r: id === 'frost' ? 46 : 36,
      kind: id === 'frost' ? 'ice' : 'oil', owner: kart, life: 22, arm: 0.6,
    });
  } else if (id === 'magnet') {
    kart.magnet = 3.2;
  } else if (id === 'bell') {
    const leader = [...world.field].filter((o) => !o.eliminated)
      .sort((a, b) => b.progress - a.progress)[0];
    if (leader && leader !== kart) {
      leader.slow = Math.max(leader.slow, 2.6);
      if (events) events.push({ type: 'bell', kart: leader, source: kart });
    } else kart.boost = Math.max(kart.boost, 1.4);
  }
  if (events) events.push({ type: 'useItem', kart, item: id });
  kart.itemCount -= 1;
  if (kart.itemCount <= 0) kart.item = null;
  return true;
}

export function stepProjectiles(world, track, dt, events) {
  for (const p of world.projectiles) {
    p.life -= dt;
    if (p.target && !p.target.eliminated) {
      const desired = Math.atan2(p.target.y - p.y, p.target.x - p.x);
      const diff = wrapAngle(desired - p.angle);
      p.angle += Math.max(-3.4 * dt, Math.min(3.4 * dt, diff));
    }
    const speed = 640;
    p.vx = Math.cos(p.angle) * speed;
    p.vy = Math.sin(p.angle) * speed;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    for (const kart of world.field) {
      if (kart === p.owner || kart.eliminated) continue;
      if (Math.hypot(kart.x - p.x, kart.y - p.y) < 34) {
        applyHit(kart, p.owner, events);
        p.life = 0;
        break;
      }
    }
  }
  world.projectiles = world.projectiles.filter((p) => p.life > 0);
}

export function stepHazards(world, dt, events) {
  for (const h of world.hazards) {
    h.life -= dt;
    if (h.arm > 0) h.arm -= dt;
    if (h.arm > 0) continue;
    for (const kart of world.field) {
      if (kart === h.owner && h.life > 20) continue;
      if (kart.eliminated || kart.ghost > 0) continue;
      if (Math.hypot(kart.x - h.x, kart.y - h.y) < h.r + 16) {
        if (h.kind === 'ice') {
          if (kart.frost <= 0 && events) events.push({ type: 'frost', kart });
          kart.frost = Math.max(kart.frost, 1.8);
        } else if (applyHit(kart, h.owner, events) === 'spin') {
          h.life = Math.min(h.life, 0.01);
        }
      }
    }
  }
  world.hazards = world.hazards.filter((h) => h.life > 0);
}

// Magnet Coil: drag rivals within range sideways off their line.
export function stepMagnets(field, dt) {
  for (const kart of field) {
    if (kart.magnet <= 0) continue;
    for (const other of field) {
      if (other === kart || other.eliminated || other.ghost > 0) continue;
      const dx = kart.x - other.x, dy = kart.y - other.y;
      const d = Math.hypot(dx, dy);
      if (d > 30 && d < 230) {
        const pull = 260 * dt * (1 - d / 230);
        other.vx += (dx / d) * pull;
        other.vy += (dy / d) * pull;
      }
    }
  }
}

export { ITEMS, itemById, nearestSample };
