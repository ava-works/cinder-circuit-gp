// Canvas rendering: themed circuits, readable karts, items that read before
// they hit, and a HUD that proves the race at thumbnail size — track, grid,
// item slot, lap counter, position, minimap and finish line all on screen.

import { COUNTS, GAME_TITLE, TAGLINE, itemById } from './data.js';
import { kartSpeed, maxSpeedOf } from './karts.js';

export const W = 1280;
export const H = 800;

export const THEMES = {
  meadow:  { ground: '#69b84a', ground2: '#5aa63f', road: '#4a4a55', curbA: '#e63b2e', curbB: '#f5f5f5', decor: 'tree', sky: '#aee3ff' },
  harbor:  { ground: '#2e7fb8', ground2: '#2a74a8', road: '#5a6068', curbA: '#f2a007', curbB: '#ffffff', decor: 'crate', sky: '#cfeeff' },
  orchard: { ground: '#7fbf4d', ground2: '#71ad42', road: '#6b5a4a', curbA: '#d6336c', curbB: '#fff5f8', decor: 'apple', sky: '#ffe9c9' },
  desert:  { ground: '#e8c476', ground2: '#dcb566', road: '#8a7a63', curbA: '#c1442e', curbB: '#fff3d6', decor: 'cactus', sky: '#ffe3ae' },
  snow:    { ground: '#eef4fb', ground2: '#dde9f5', road: '#7d8aa0', curbA: '#2456d6', curbB: '#ffffff', decor: 'pine', sky: '#d9ecff' },
  canyon:  { ground: '#c97b4a', ground2: '#b96c3e', road: '#5d4a3a', curbA: '#ffd23f', curbB: '#3a2a1e', decor: 'rock', sky: '#ffd9a8' },
  marsh:   { ground: '#3f7d5a', ground2: '#356e4f', road: '#7a6248', curbA: '#ffd23f', curbB: '#2e4a3a', decor: 'reed', sky: '#b8e6c9' },
  foundry: { ground: '#4a4038', ground2: '#40372f', road: '#5c554e', curbA: '#ff8c1a', curbB: '#22201e', decor: 'pipe', sky: '#ffb37a' },
  sky:     { ground: '#bfe3ff', ground2: '#aed6f7', road: '#6a7a94', curbA: '#e63b2e', curbB: '#ffffff', decor: 'cloud', sky: '#eaf7ff' },
  bamboo:  { ground: '#4e9e57', ground2: '#438c4c', road: '#8a7a5c', curbA: '#e8f5e9', curbB: '#2e6b34', decor: 'bamboo', sky: '#d8ffd8' },
  volcano: { ground: '#3d3230', ground2: '#332a28', road: '#57504e', curbA: '#ff5722', curbB: '#1c1716', decor: 'lava', sky: '#ffab91' },
  neon:    { ground: '#1d2138', ground2: '#181c30', road: '#333a55', curbA: '#00e5ff', curbB: '#ff2e88', decor: 'sign', sky: '#2a2f55' },
  glacier: { ground: '#d6ecfa', ground2: '#c2e0f4', road: '#8fb4cc', curbA: '#1565c0', curbB: '#ffffff', decor: 'ice', sky: '#e3f4ff' },
  ruins:   { ground: '#5a8a7a', ground2: '#4e7a6a', road: '#8a8272', curbA: '#ffd23f', curbB: '#4a5a52', decor: 'pillar', sky: '#c9ecdf' },
  storm:   { ground: '#3a6a8a', ground2: '#335e7a', road: '#5a646e', curbA: '#ffee58', curbB: '#263238', decor: 'wave', sky: '#b0c4de' },
  crown:   { ground: '#2c2440', ground2: '#251e36', road: '#4c4266', curbA: '#ffd23f', curbB: '#7b1fa2', decor: 'ember', sky: '#4a3566' },
};

function hashSeed(text) {
  let h = 2166136261;
  for (const ch of text) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function seededRand(seed) {
  let a = seed || 1;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Deterministic scenery scattered off the ribbon, per circuit.
export function buildScenery(track) {
  const rand = seededRand(hashSeed(track.def.id));
  const items = [];
  const b = track.bounds;
  for (let i = 0; i < 900 && items.length < 340; i++) {
    const x = b.minX - 260 + rand() * (b.maxX - b.minX + 520);
    const y = b.minY - 260 + rand() * (b.maxY - b.minY + 520);
    let clear = true;
    for (let s = 0; s < track.samples.length; s += 7) {
      const sm = track.samples[s];
      if ((sm.x - x) ** 2 + (sm.y - y) ** 2 < (track.width * 0.72) ** 2) { clear = false; break; }
    }
    if (clear) items.push({ x, y, scale: 0.7 + rand() * 0.9, rot: rand() * Math.PI * 2, kind: rand() });
  }
  return items;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawSceneryItem(ctx, theme, item) {
  const s = item.scale;
  ctx.save();
  ctx.translate(item.x, item.y);
  if (theme.decor !== 'sign') ctx.rotate(item.rot);
  ctx.scale(s, s);
  const kind = theme.decor;
  if (kind === 'tree' || kind === 'apple' || kind === 'pine' || kind === 'bamboo') {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath(); ctx.ellipse(6, 8, 26, 18, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = kind === 'pine' ? '#2e6b4f' : kind === 'bamboo' ? '#3f9e4d' : '#2f7d32';
    for (const [dx, dy, r] of [[0, 0, 26], [-16, 8, 18], [16, 8, 18], [0, -14, 18]]) {
      ctx.beginPath(); ctx.arc(dx, dy, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath(); ctx.arc(-8, -10, 12, 0, Math.PI * 2); ctx.fill();
    if (kind === 'apple') {
      ctx.fillStyle = '#e63b2e';
      for (const [dx, dy] of [[-12, 2], [10, -8], [4, 12], [-4, -16]]) {
        ctx.beginPath(); ctx.arc(dx, dy, 4, 0, Math.PI * 2); ctx.fill();
      }
    }
  } else if (kind === 'cactus' || kind === 'reed') {
    ctx.strokeStyle = kind === 'cactus' ? '#2e7d4f' : '#3f9e6d';
    ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 18); ctx.lineTo(0, -22);
    ctx.moveTo(0, -4); ctx.lineTo(-14, -4); ctx.lineTo(-14, -16);
    ctx.moveTo(0, 4); ctx.lineTo(14, 4); ctx.lineTo(14, -8); ctx.stroke();
  } else if (kind === 'rock' || kind === 'ice' || kind === 'pillar') {
    ctx.fillStyle = kind === 'ice' ? '#a8d8f0' : kind === 'pillar' ? '#b8b0a0' : '#9a6a4a';
    ctx.beginPath();
    ctx.moveTo(-22, 16); ctx.lineTo(-10, -20); ctx.lineTo(8, -26); ctx.lineTo(24, 6); ctx.lineTo(16, 18);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath(); ctx.moveTo(-10, -20); ctx.lineTo(8, -26); ctx.lineTo(6, 2); ctx.lineTo(-8, 4); ctx.closePath(); ctx.fill();
  } else if (kind === 'sign') {
    ctx.fillStyle = '#2a2f45';
    ctx.fillRect(-3, -6, 6, 30);
    ctx.fillStyle = item.kind > 0.5 ? '#ff2e88' : '#00b8d9';
    roundRect(ctx, -24, -34, 48, 28, 5); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 15px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(item.kind > 0.5 ? 'GP' : '»»', 0, -19);
    ctx.textBaseline = 'alphabetic';
  } else if (kind === 'crate' || kind === 'pipe') {
    ctx.fillStyle = kind === 'pipe' ? '#8a8f96' : '#b07a3f';
    roundRect(ctx, -20, -16, 40, 32, 4); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 3;
    ctx.strokeRect(-20, -16, 40, 32);
    ctx.beginPath(); ctx.moveTo(-20, -16); ctx.lineTo(20, 16); ctx.moveTo(20, -16); ctx.lineTo(-20, 16); ctx.stroke();
  } else if (kind === 'cloud' || kind === 'wave') {
    ctx.fillStyle = kind === 'cloud' ? 'rgba(255,255,255,0.92)' : 'rgba(255,255,255,0.5)';
    for (const [dx, dy, r] of [[0, 0, 24], [-20, 6, 16], [20, 6, 17], [0, -10, 17]]) {
      ctx.beginPath(); ctx.arc(dx, dy, r, 0, Math.PI * 2); ctx.fill();
    }
  } else { // lava, ember
    ctx.fillStyle = '#ff5722';
    ctx.beginPath(); ctx.ellipse(0, 0, 26, 15, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffb703';
    ctx.beginPath(); ctx.ellipse(-4, -2, 14, 7, 0.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function ribbonPath(ctx, track, halfWidth, offset = 0) {
  const samples = track.samples;
  ctx.beginPath();
  for (let i = 0; i <= samples.length; i++) {
    const s = samples[i % samples.length];
    const x = s.x + s.nx * (offset + halfWidth);
    const y = s.y + s.ny * (offset + halfWidth);
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  for (let i = samples.length; i >= 0; i--) {
    const s = samples[i % samples.length];
    ctx.lineTo(s.x + s.nx * (offset - halfWidth), s.y + s.ny * (offset - halfWidth));
  }
  ctx.closePath();
}

function drawTrack(ctx, track, theme, time) {
  // Ground with mowing stripes.
  ctx.fillStyle = theme.ground;
  ctx.fillRect(-4000, -4000, 8000, 8000);
  ctx.fillStyle = theme.ground2;
  for (let i = -20; i < 20; i++) {
    if (i % 2 === 0) ctx.fillRect(i * 220, -4000, 220, 8000);
  }
  // Dirt shortcut chord under the road.
  const sc = track.shortcut;
  if (sc) {
    ctx.strokeStyle = '#a9805a';
    ctx.lineWidth = track.width * 0.68;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(sc.a.x, sc.a.y); ctx.lineTo(sc.b.x, sc.b.y); ctx.stroke();
    ctx.strokeStyle = 'rgba(90,64,40,0.55)';
    ctx.lineWidth = 5;
    ctx.setLineDash([26, 30]);
    ctx.beginPath(); ctx.moveTo(sc.a.x, sc.a.y); ctx.lineTo(sc.b.x, sc.b.y); ctx.stroke();
    ctx.setLineDash([]);
  }
  // Kerbs: alternating blocks along both edges.
  const samples = track.samples;
  for (let i = 0; i < samples.length; i += 4) {
    const s = samples[i], s2 = samples[(i + 4) % samples.length];
    ctx.fillStyle = Math.floor(i / 4) % 2 === 0 ? theme.curbA : theme.curbB;
    for (const side of [1, -1]) {
      const hw = track.width / 2;
      ctx.beginPath();
      ctx.moveTo(s.x + s.nx * side * hw, s.y + s.ny * side * hw);
      ctx.lineTo(s2.x + s2.nx * side * hw, s2.y + s2.ny * side * hw);
      ctx.lineTo(s2.x + s2.nx * side * (hw + 17), s2.y + s2.ny * side * (hw + 17));
      ctx.lineTo(s.x + s.nx * side * (hw + 17), s.y + s.ny * side * (hw + 17));
      ctx.closePath(); ctx.fill();
    }
  }
  // Asphalt, edge lines, centre dashes.
  ribbonPath(ctx, track, track.width / 2);
  ctx.fillStyle = theme.road;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 4;
  for (const side of [1, -1]) {
    ctx.beginPath();
    for (let i = 0; i <= samples.length; i += 2) {
      const s = samples[i % samples.length];
      const x = s.x + s.nx * side * (track.width / 2 - 7);
      const y = s.y + s.ny * side * (track.width / 2 - 7);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (let i = 0; i < samples.length; i += 9) {
    const s = samples[i];
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(Math.atan2(s.ty, s.tx));
    ctx.fillRect(-13, -3, 26, 6);
    ctx.restore();
  }
  // Start/finish checkerboard + gantry posts.
  const s0 = samples[0];
  ctx.save();
  ctx.translate(s0.x, s0.y);
  ctx.rotate(Math.atan2(s0.ty, s0.tx));
  const hw = track.width / 2;
  const cell = (track.width) / 8;
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 8; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#14141c' : '#f5f5f5';
      ctx.fillRect(-cell / 2 + r * cell / 2, -hw + c * cell, cell / 2 + 1, cell + 1);
    }
  }
  ctx.fillStyle = '#22222e';
  ctx.fillRect(-8, -hw - 34, 16, 34);
  ctx.fillRect(-8, hw, 16, 34);
  ctx.restore();
  // Boost pads: chevrons that read at speed.
  for (const pad of track.boostPads) {
    ctx.save();
    ctx.translate(pad.x, pad.y);
    ctx.rotate(pad.angle);
    ctx.fillStyle = 'rgba(255,140,26,0.9)';
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      ctx.moveTo(-24 + k * 20, -26);
      ctx.lineTo(-6 + k * 20, 0);
      ctx.lineTo(-24 + k * 20, 26);
      ctx.lineTo(-14 + k * 20, 0);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  // Static hazard patches (ice / mud).
  for (const h of track.hazards) {
    ctx.fillStyle = h.kind === 'ice' ? 'rgba(168,230,255,0.75)' : 'rgba(90,64,40,0.7)';
    ctx.beginPath(); ctx.ellipse(h.x, h.y, h.r, h.r * 0.72, 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.ellipse(h.x - 8, h.y - 6, h.r * 0.4, h.r * 0.22, 0.5, 0, Math.PI * 2); ctx.fill();
  }
  // Item boxes: spinning gift cubes with a question mark.
  for (const box of track.itemRows) {
    if (box.taken > 0) continue;
    const bob = Math.sin(time * 3 + box.x * 0.01) * 4;
    ctx.save();
    ctx.translate(box.x, box.y + bob);
    ctx.rotate(time * 1.6 + box.x * 0.005);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(-15, 12, 30, 8);
    const grad = ctx.createLinearGradient(-17, -17, 17, 17);
    grad.addColorStop(0, '#ffe082');
    grad.addColorStop(0.5, '#ffb703');
    grad.addColorStop(1, '#fb8500');
    ctx.fillStyle = grad;
    roundRect(ctx, -17, -17, 34, 34, 7); ctx.fill();
    ctx.strokeStyle = '#fff8e1'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#5d4037';
    ctx.font = '900 24px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 2);
    ctx.restore();
  }
}

function drawKart(ctx, kart, time, showName) {
  const r = kart.racer;
  ctx.save();
  ctx.translate(kart.x, kart.y);
  if (kart.ghost > 0) ctx.globalAlpha = 0.45;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(5, 9, 30, 19, kart.angle, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(kart.angle);
  // Boost flames.
  if (kart.boost > 0) {
    const flicker = 34 + Math.sin(time * 42 + kart.x) * 10;
    const grad = ctx.createLinearGradient(-26, 0, -26 - flicker, 0);
    grad.addColorStop(0, '#fff3c4');
    grad.addColorStop(0.4, '#ffb703');
    grad.addColorStop(1, 'rgba(230,59,46,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-24, -10); ctx.lineTo(-26 - flicker, 0); ctx.lineTo(-24, 10);
    ctx.closePath(); ctx.fill();
  }
  // Wheels.
  ctx.fillStyle = '#1b1b22';
  for (const [wx, wy] of [[16, -19], [16, 19], [-16, -20], [-16, 20]]) {
    roundRect(ctx, wx - 9, wy - 6, 18, 12, 4); ctx.fill();
    ctx.fillStyle = '#9aa3b2';
    ctx.beginPath(); ctx.arc(wx, wy, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1b1b22';
  }
  // Body: nose cone, side pods, seat, spoiler.
  ctx.fillStyle = r.color;
  ctx.beginPath();
  ctx.moveTo(34, 0);
  ctx.quadraticCurveTo(30, -15, 12, -17);
  ctx.lineTo(-14, -18);
  ctx.quadraticCurveTo(-26, -16, -26, -6);
  ctx.lineTo(-26, 6);
  ctx.quadraticCurveTo(-26, 16, -14, 18);
  ctx.lineTo(12, 17);
  ctx.quadraticCurveTo(30, 15, 34, 0);
  ctx.fill();
  ctx.fillStyle = r.accent;
  ctx.beginPath();
  ctx.moveTo(34, 0); ctx.quadraticCurveTo(28, -9, 14, -10); ctx.lineTo(14, 10);
  ctx.quadraticCurveTo(28, 9, 34, 0); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  roundRect(ctx, -16, -12, 22, 24, 7); ctx.fill();
  // Driver: suit, helmet with visor stripe.
  ctx.fillStyle = r.accent;
  ctx.beginPath(); ctx.arc(-4, 0, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = r.color;
  ctx.beginPath(); ctx.arc(-2, 0, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(1, 0, 6.5, -1.1, 1.1); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '900 11px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(kart.position), -19, 0);
  // Spoiler.
  ctx.fillStyle = '#22222e';
  roundRect(ctx, -31, -21, 7, 42, 3); ctx.fill();
  ctx.fillStyle = r.accent;
  ctx.fillRect(-31, -21, 7, 6);
  ctx.fillRect(-31, 15, 7, 6);
  ctx.restore();

  // Shield bubble / magnet ring / spin stars, in world space.
  if (kart.shield > 0) {
    ctx.strokeStyle = 'rgba(79,195,247,0.9)';
    ctx.lineWidth = 3.5;
    ctx.fillStyle = 'rgba(79,195,247,0.14)';
    ctx.beginPath(); ctx.arc(kart.x, kart.y, 40 + Math.sin(time * 5) * 2.5, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
  if (kart.magnet > 0) {
    ctx.strokeStyle = 'rgba(186,104,200,0.55)';
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 10]);
    ctx.beginPath(); ctx.arc(kart.x, kart.y, 90 + Math.sin(time * 6) * 12, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }
  if (kart.spin > 0) {
    ctx.fillStyle = '#ffd23f';
    ctx.font = '900 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (let i = 0; i < 3; i++) {
      const a = time * 9 + i * (Math.PI * 2 / 3);
      ctx.fillText('✦', kart.x + Math.cos(a) * 30, kart.y - 26 + Math.sin(a) * 8);
    }
  }
  if (kart.isPlayer) {
    // Player marker chevron so you never lose yourself in the pack.
    const bob = Math.sin(time * 5) * 4;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = 'rgba(20,20,28,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(kart.x - 13, kart.y - 58 + bob);
    ctx.lineTo(kart.x + 13, kart.y - 58 + bob);
    ctx.lineTo(kart.x, kart.y - 40 + bob);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  if (showName) {
    ctx.font = '700 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(16,19,31,0.55)';
    const label = kart.racer.name;
    const w = ctx.measureText(label).width + 14;
    roundRect(ctx, kart.x - w / 2, kart.y + 30, w, 20, 9); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, kart.x, kart.y + 44);
  }
}

function drawWorld(ctx, game) {
  const { track, field, camera, time } = game;
  const theme = THEMES[track.def.theme] || THEMES.meadow;
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);
  drawTrack(ctx, track, theme, time);
  for (const item of game.scenery) {
    if (Math.abs(item.x - camera.x) < 900 && Math.abs(item.y - camera.y) < 700) {
      drawSceneryItem(ctx, theme, item);
    }
  }
  // Dropped hazards.
  for (const h of game.world.hazards) {
    ctx.fillStyle = h.kind === 'ice' ? 'rgba(168,230,255,0.85)' : 'rgba(38,44,52,0.88)';
    ctx.beginPath(); ctx.ellipse(h.x, h.y, h.r, h.r * 0.72, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = h.kind === 'ice' ? '#ffffff' : 'rgba(255,255,255,0.35)';
    ctx.font = '900 20px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(h.kind === 'ice' ? '❄' : '●', h.x, h.y);
  }
  // Drift smoke particles.
  for (const p of game.particles) {
    ctx.fillStyle = p.color;
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife) * 0.55;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Seekers.
  for (const p of game.world.projectiles) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.moveTo(18, 0); ctx.lineTo(-8, -10); ctx.lineTo(-16, 0); ctx.lineTo(-8, 10);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff8e1';
    ctx.beginPath(); ctx.arc(4, 0, 5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  const sorted = [...field].sort((a, b) => a.y - b.y);
  for (const kart of sorted) {
    if (kart.eliminated) continue;
    drawKart(ctx, kart, time, kart.isPlayer || Math.hypot(kart.x - camera.x, kart.y - camera.y) < 175);
  }
  ctx.restore();
}

function panel(ctx, x, y, w, h, alpha = 0.72) {
  ctx.fillStyle = `rgba(16,19,31,${alpha})`;
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

export function formatTime(sec) {
  if (!isFinite(sec) || sec <= 0) return '--:--.-';
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

function drawMinimap(ctx, game) {
  const { track, field } = game;
  const x = W - 232, y = 18, w = 214, h = 168;
  panel(ctx, x, y, w, h, 0.62);
  const b = track.bounds;
  const scale = Math.min((w - 28) / (b.maxX - b.minX), (h - 40) / (b.maxY - b.minY));
  const ox = x + w / 2 - ((b.minX + b.maxX) / 2) * scale;
  const oy = y + h / 2 + 8 - ((b.minY + b.maxY) / 2) * scale;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  track.samples.forEach((s, i) => {
    const px = ox + s.x * scale, py = oy + s.y * scale;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath(); ctx.stroke();
  const s0 = track.samples[0];
  ctx.fillStyle = '#ffd23f';
  ctx.fillRect(ox + s0.x * scale - 4, oy + s0.y * scale - 4, 8, 8);
  for (const kart of field) {
    if (kart.eliminated) continue;
    ctx.fillStyle = kart.racer.color;
    ctx.strokeStyle = kart.isPlayer ? '#ffffff' : 'rgba(0,0,0,0.4)';
    ctx.lineWidth = kart.isPlayer ? 2.5 : 1;
    ctx.beginPath();
    ctx.arc(ox + kart.x * scale, oy + kart.y * scale, kart.isPlayer ? 6 : 4.2, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(track.def.name.toUpperCase(), x + 14, y + 22);
}

function drawStandings(ctx, game) {
  const rows = game.standings.slice(0, 12);
  const x = 18, y = 150, w = 196, rowH = 25;
  panel(ctx, x, y, w, rows.length * rowH + 14, 0.55);
  ctx.font = '700 14px system-ui, sans-serif';
  rows.forEach((kart, i) => {
    const ry = y + 10 + i * rowH;
    if (kart.isPlayer) {
      ctx.fillStyle = 'rgba(255,210,63,0.28)';
      roundRect(ctx, x + 6, ry - 3, w - 12, rowH - 2, 7); ctx.fill();
    }
    ctx.fillStyle = kart.racer.color;
    roundRect(ctx, x + 12, ry + 2, 16, 14, 4); ctx.fill();
    ctx.fillStyle = kart.eliminated ? 'rgba(255,255,255,0.4)' : '#ffffff';
    ctx.textAlign = 'left';
    const suffix = game.mode === 'battle' ? `  ✦${kart.hits}` : kart.eliminated ? '  OUT' : '';
    ctx.fillText(`${i + 1}. ${kart.racer.name}${suffix}`, x + 36, ry + 15);
  });
}

function drawItemSlot(ctx, game) {
  const player = game.player;
  const x = 18, y = H - 132 - (game.shotBanner ? 46 : 0), w = 196, h = 114;
  panel(ctx, x, y, w, h, 0.78);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('ITEM  [SPACE / E]', x + 14, y + 22);
  if (player.roulette > 0) {
    const spin = ['✦', '»', '◯', '❄', '♪', '●'][Math.floor(game.time * 14) % 6];
    ctx.fillStyle = '#ffd23f';
    ctx.font = '900 52px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(spin, x + w / 2, y + 76);
  } else if (player.item) {
    const item = itemById(player.item);
    ctx.fillStyle = item.color;
    ctx.beginPath(); ctx.arc(x + 52, y + 64, 30, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#14141c';
    ctx.font = '900 30px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(item.glyph, x + 52, y + 66);
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 17px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(item.name, x + 92, y + 58);
    ctx.font = '600 12.5px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    const words = item.blurb.split(' ');
    let line = '', ly = y + 78;
    for (const word of words) {
      if ((line + word).length > 17) { ctx.fillText(line, x + 92, ly); ly += 15; line = ''; }
      line += word + ' ';
    }
    ctx.fillText(line, x + 92, ly);
    if (player.itemCount > 1) {
      ctx.fillStyle = '#ffd23f';
      ctx.font = '900 16px system-ui, sans-serif';
      ctx.fillText(`×${player.itemCount}`, x + w - 34, y + 30);
    }
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.font = '700 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Drive through a ? box', x + w / 2, y + 68);
  }
}

function drawHud(ctx, game) {
  const player = game.player;
  // Position + lap, top left, huge.
  panel(ctx, 18, 18, 196, 118, 0.78);
  ctx.fillStyle = '#ffd23f';
  ctx.font = '900 62px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${player.position}`, 34, 82);
  const posWidth = ctx.measureText(`${player.position}`).width;
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 26px system-ui, sans-serif';
  const suffix = ['st', 'nd', 'rd'][player.position - 1] || 'th';
  ctx.fillText(suffix, 38 + posWidth, 82);
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  if (game.mode === 'battle') {
    ctx.fillText(`HITS ${player.hits}   ${formatTime(Math.max(0, game.modeTimer))}`, 34, 112);
  } else if (game.mode === 'trial') {
    ctx.fillText(`LAP ${Math.min(player.lap, game.laps)}/${game.laps}   ${formatTime(game.raceClock)}`, 34, 112);
  } else {
    ctx.fillText(`LAP ${Math.min(player.lap, game.laps)}/${game.laps}   ${formatTime(game.raceClock)}`, 34, 112);
  }
  drawStandings(ctx, game);
  drawMinimap(ctx, game);
  drawItemSlot(ctx, game);
  // Speed + drift meter, bottom right.
  const x = W - 232, y = H - 132 - (game.shotBanner ? 46 : 0);
  panel(ctx, x, y, 214, 114, 0.78);
  const kmh = Math.round(kartSpeed(player) * 0.36);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 46px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${kmh}`, x + 150, y + 58);
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText('km/h', x + 196, y + 58);
  ctx.textAlign = 'left';
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.fillText(player.drifting ? 'DRIFT — release for boost!' : 'DRIFT METER  [SHIFT]', x + 14, y + 82);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, x + 14, y + 90, 186, 12, 6); ctx.fill();
  const charge = Math.min(1, player.driftCharge / 1.15);
  ctx.fillStyle = player.driftCharge > 1.15 ? '#ff8c1a' : player.driftCharge > 0.55 ? '#4fc3f7' : '#90a4ae';
  if (charge > 0) { roundRect(ctx, x + 14, y + 90, 186 * charge, 12, 6); ctx.fill(); }
  if (player.boost > 0) {
    ctx.fillStyle = '#ffb703';
    ctx.font = '900 15px system-ui, sans-serif';
    ctx.fillText('BOOST!', x + 14, y + 30);
  }
  if (player.surface === 'dirt') {
    ctx.fillStyle = '#ffd9a8';
    ctx.font = '900 14px system-ui, sans-serif';
    ctx.fillText('SHORTCUT!', x + 110, y + 30);
  }
  // Centre message (countdown, final lap, elimination warnings).
  if (game.message && game.messageUntil > game.time) {
    ctx.font = '900 76px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(16,19,31,0.85)';
    ctx.strokeText(game.message, W / 2, 210);
    ctx.fillStyle = '#ffd23f';
    ctx.fillText(game.message, W / 2, 210);
  }
  if (game.subMessage && game.messageUntil > game.time) {
    ctx.font = '800 24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(16,19,31,0.8)';
    ctx.strokeText(game.subMessage, W / 2, 248);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(game.subMessage, W / 2, 248);
  }
}

export function drawRace(ctx, game) {
  drawWorld(ctx, game);
  drawHud(ctx, game);
  if (game.shotBanner) {
    ctx.fillStyle = 'rgba(16,19,31,0.88)';
    ctx.fillRect(0, H - 54, W, 54);
    ctx.fillStyle = '#ffd23f';
    ctx.font = '900 27px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      `${GAME_TITLE} — ${COUNTS.tracks} TRACKS · ${COUNTS.racers} RACERS · ${COUNTS.items} ITEMS · ${COUNTS.cups} CUPS · ${COUNTS.modes} MODES`,
      W / 2, H - 19,
    );
  }
}

export { panel, roundRect, drawKart, formatTime as fmtTime };
export { TAGLINE };
