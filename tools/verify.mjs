// Headless verification: every circuit is lapped by a full 12-kart AI field
// using the exact physics the browser runs; counts are checked against the
// catalogue; the item economy is sampled for comeback shape.
// Run: node tools/verify.mjs

import { COUNTS, CUPS, DIFFICULTIES, ITEMS, MODES, RACERS, TRACKS, rollItem } from '../game/src/data.js';
import { buildTrack } from '../game/src/track.js';
import {
  aiInput, collideKarts, createField, grantItem, makeRng, stepHazards,
  stepKart, stepMagnets, stepProjectiles, tickRoulette, updatePositions, useItem,
} from '../game/src/karts.js';

let failures = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`);
  if (!ok) failures++;
};

check('catalogue counts',
  TRACKS.length === COUNTS.tracks && RACERS.length === COUNTS.racers &&
  ITEMS.length === COUNTS.items && CUPS.length === COUNTS.cups &&
  MODES.length === COUNTS.modes,
  `${TRACKS.length} tracks, ${RACERS.length} racers, ${ITEMS.length} items, ${CUPS.length} cups, ${MODES.length} modes`);
check('cups partition tracks',
  CUPS.every((cup) => cup.tracks.length === 4) &&
  new Set(CUPS.flatMap((c) => c.tracks)).size === 16);
check('unique ids',
  new Set(TRACKS.map((t) => t.id)).size === 16 &&
  new Set(RACERS.map((r) => r.id)).size === 12 &&
  new Set(ITEMS.map((i) => i.id)).size === 10);
check('every track has a shortcut, item rows, pads, hazards',
  TRACKS.every((def) => {
    const track = buildTrack(def);
    return track.shortcut && track.itemRows.length === 24 &&
      track.boostPads.length === 6 && track.hazards.length === 4 && track.length > 3000;
  }));

// Item economy: last place must roll stronger comeback items than first.
{
  const rng = makeRng(42);
  const strong = new Set(['bell', 'wind', 'triple', 'seeker']);
  let firstStrong = 0, lastStrong = 0;
  const N = 4000;
  for (let i = 0; i < N; i++) {
    if (strong.has(rollItem(1, rng))) firstStrong++;
    if (strong.has(rollItem(12, rng))) lastStrong++;
  }
  check('comeback item economy', lastStrong > firstStrong * 2,
    `strong-item share P1 ${(firstStrong / N * 100).toFixed(1)}% vs P12 ${(lastStrong / N * 100).toFixed(1)}%`);
}

// Full-field AI races on every circuit: all 12 karts must finish 3 laps.
for (const def of TRACKS) {
  const track = buildTrack(def);
  const rng = makeRng(def.id.length * 977 + 5);
  const field = createField(track, RACERS, -1, rng);
  const world = { field, projectiles: [], hazards: [] };
  const m = track.samples.length;
  const dt = 1 / 60;
  let t = 0;
  let itemsUsed = 0;
  const difficulty = DIFFICULTIES[1];
  while (t < 300 && !field.every((k) => k.finished)) {
    const events = [];
    for (const kart of field) {
      const input = aiInput(kart, track, field, difficulty, dt, rng);
      if (input.useItem && useItem(kart, world, events)) itemsUsed++;
      stepKart(kart, input, track, dt, events);
      kart.lap = Math.max(1, Math.floor(kart.progress / m) + 1);
      if (!kart.finished && kart.progress >= def.laps * m) {
        kart.finished = true;
        kart.finishTime = t;
      }
      tickRoulette(kart, dt);
    }
    collideKarts(field, events);
    stepProjectiles(world, track, dt, events);
    stepHazards(world, dt, events);
    stepMagnets(field, dt);
    for (const box of track.itemRows) {
      if (box.taken > 0) { box.taken -= dt; continue; }
      for (const kart of field) {
        if (!kart.item && kart.roulette <= 0 && !kart.finished &&
            Math.hypot(kart.x - box.x, kart.y - box.y) < 40) {
          grantItem(kart, rng);
          box.taken = 6;
          break;
        }
      }
    }
    updatePositions(field);
    t += dt;
  }
  const finished = field.filter((k) => k.finished).length;
  const times = field.map((k) => k.finishTime).filter(Boolean);
  const spread = times.length ? (Math.max(...times) - Math.min(...times)).toFixed(1) : '?';
  check(`AI field laps ${def.name}`, finished === 12,
    `${finished}/12 finished, winner ${Math.min(...times).toFixed(1)}s, spread ${spread}s, ${itemsUsed} items used, length ${Math.round(track.length)}u`);
}

console.log(failures === 0 ? '\nALL CHECKS PASSED' : `\n${failures} CHECKS FAILED`);
process.exit(failures === 0 ? 0 : 1);
