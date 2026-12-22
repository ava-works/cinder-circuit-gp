// Cinder Circuit GP — game state, race direction, input and the main loop.
// 16 tracks · 12 racers · 10 items · 4 cups · 5 modes, all simulated live:
// drift-charged boosts, homing seekers, comeback item economy, dirt
// shortcuts, championship points, battle hits and elimination cuts.

import {
  CUPS, DIFFICULTIES, MODES, POINTS_TABLE, RACERS, racerById, trackById,
} from './data.js';
import { buildTrack } from './track.js';
import {
  aiInput, collideKarts, createField, grantItem, kartSpeed, makeRng,
  stepHazards, stepKart, stepMagnets, stepProjectiles, tickRoulette,
  updatePositions, useItem, wrapAngle,
} from './karts.js';
import { H, W, buildScenery, drawRace } from './render.js';
import {
  drawCupFinal, drawHowTo, drawItemGarage, drawModeSelect, drawPause,
  drawRacerSelect, drawResults, drawTitle, drawTrackSelect,
} from './menus.js';
import { initAudio, isMuted, sfx, stopEngine, toggleMute, updateEngine, updateMusic } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || 7);

const game = {
  screen: 'title', // title | how | items | mode | track | racer | race | pause | results | cupfinal
  time: 0,
  mode: 'gp',
  modeName: 'Grand Prix',
  difficulty: DIFFICULTIES[1],
  trackId: 'emberfield',
  cupName: 'Kindling Cup',
  cupRaceIndex: 0,
  cupPoints: new Map(),
  racerId: 'pip',
  track: null,
  scenery: [],
  field: [],
  player: null,
  standings: [],
  results: [],
  cupStandings: [],
  world: { field: [], projectiles: [], hazards: [] },
  particles: [],
  camera: { x: 0, y: 0, zoom: 1 },
  raceClock: 0,
  countdown: 0,
  laps: 3,
  modeTimer: 0,
  elimTimer: 0,
  message: '',
  subMessage: '',
  messageUntil: 0,
  shotBanner: false,
  finishedAt: 0,
  regions: [],
  rng: makeRng(seed * 7919 + 13),
};

const keys = new Set();
let mouseDown = false;
let mousePos = { x: W / 2, y: H / 2 };
let itemQueued = false;

function say(message, sub = '', seconds = 1.6) {
  game.message = message;
  game.subMessage = sub;
  game.messageUntil = game.time + seconds;
}

function startRace(trackId) {
  const def = trackById(trackId);
  game.track = buildTrack(def);
  game.scenery = buildScenery(game.track);
  game.rng = makeRng(seed * 104729 + def.id.length * 131 + game.cupRaceIndex * 17);
  const playerIndex = RACERS.findIndex((r) => r.id === game.racerId);
  // Player starts mid-grid; the field order is shuffled around them.
  const order = RACERS.map((_, i) => i).filter((i) => i !== playerIndex);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(game.rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  order.splice(7, 0, playerIndex);
  const racers = order.map((i) => RACERS[i]);
  game.field = createField(game.track, racers, 7, game.rng);
  game.player = game.field[7];
  game.world = { field: game.field, projectiles: [], hazards: [] };
  game.particles = [];
  game.standings = updatePositions(game.field);
  game.laps = game.mode === 'battle' ? 99 : def.laps;
  game.raceClock = 0;
  game.countdown = 3.6;
  game.modeTimer = game.mode === 'battle' ? 120 : 0;
  game.elimTimer = 25;
  game.finishedAt = 0;
  game.camera.x = game.player.x;
  game.camera.y = game.player.y;
  game.camera.zoom = 1;
  game.screen = 'race';
  say(def.name, `${game.modeName} · ${def.laps} laps · ${game.difficulty.name}`, 3.4);
}

function startCup() {
  game.cupPoints = new Map(RACERS.map((r) => [r.id, 0]));
  game.cupRaceIndex = 0;
  const cup = CUPS.find((c) => c.name === game.cupName);
  startRace(cup.tracks[0]);
}

function finishRace() {
  game.standings = updatePositions(game.field);
  if (game.mode === 'battle') {
    game.standings = [...game.field].sort((a, b) => b.hits - a.hits || b.progress - a.progress);
    game.standings.forEach((k, i) => { k.position = i + 1; });
  }
  game.results = game.standings.map((kart, i) => {
    const points = POINTS_TABLE[i] || 0;
    let total = points;
    if (game.mode === 'gp') {
      total = (game.cupPoints.get(kart.racer.id) || 0) + points;
      game.cupPoints.set(kart.racer.id, total);
    }
    return { kart, points, total };
  });
  stopEngine();
  sfx.finish();
  game.screen = 'results';
}

function playerInput() {
  const up = keys.has('arrowup') || keys.has('w');
  const down = keys.has('arrowdown') || keys.has('s');
  let steer = 0;
  if (keys.has('arrowleft') || keys.has('a')) steer -= 1;
  if (keys.has('arrowright') || keys.has('d')) steer += 1;
  let throttle = up ? 1 : down ? -1 : 0;
  if (mouseDown && game.screen === 'race') {
    // Hold mouse: drive toward the pointer.
    const dx = mousePos.x - W / 2;
    const dy = mousePos.y - H / 2;
    const desired = Math.atan2(dy, dx);
    const diff = wrapAngle(desired - game.player.angle);
    steer = Math.max(-1, Math.min(1, diff * 2.2));
    throttle = 1;
  }
  // SHIFT drifts; SPACE or E fires the held item.
  return { throttle, steer, drift: keys.has('shift'), useItem: itemQueued };
}

function handleEvents(events) {
  for (const ev of events) {
    const nearPlayer = ev.kart && Math.hypot(ev.kart.x - game.player.x, ev.kart.y - game.player.y) < 520;
    if (ev.type === 'hit') {
      spawnBurst(ev.kart.x, ev.kart.y, '#ffd23f', 16);
      if (ev.kart.isPlayer || nearPlayer) sfx.hit();
      if (ev.kart.isPlayer) say('Spun out!', '', 0.9);
    } else if (ev.type === 'shieldPop') {
      spawnBurst(ev.kart.x, ev.kart.y, '#4fc3f7', 12);
      if (nearPlayer) sfx.shield();
    } else if (ev.type === 'driftBoost') {
      if (ev.kart.isPlayer) sfx.boost();
      spawnBurst(ev.kart.x, ev.kart.y, ev.tier === 2 ? '#ff8c1a' : '#4fc3f7', 10);
    } else if (ev.type === 'useItem') {
      if (ev.kart.isPlayer) {
        if (ev.item === 'boost' || ev.item === 'wind') sfx.boost();
        else if (ev.item === 'seeker' || ev.item === 'triple') sfx.fire();
        else if (ev.item === 'shield' || ev.item === 'ghost') sfx.shield();
        else if (ev.item === 'bell') sfx.bell();
        else sfx.pickup();
      }
    } else if (ev.type === 'bell') {
      if (ev.kart.isPlayer) say('Tempest Bell!', 'The leader slows…', 1.4);
      spawnBurst(ev.kart.x, ev.kart.y, '#ffee58', 18);
    } else if (ev.type === 'bump') {
      if (ev.kart.isPlayer) sfx.bump();
    } else if (ev.type === 'frost') {
      if (ev.kart.isPlayer) say('Frost!', 'Grip gone for two seconds', 1.0);
    }
  }
}

function spawnBurst(x, y, color, count) {
  for (let i = 0; i < count; i++) {
    const a = game.rng() * Math.PI * 2;
    const sp = 40 + game.rng() * 150;
    game.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      r: 3 + game.rng() * 6, color, life: 0.55, maxLife: 0.55,
    });
  }
}

function stepRace(dt) {
  const events = [];
  if (game.countdown > 0) {
    const before = Math.ceil(game.countdown);
    game.countdown -= dt;
    const after = Math.ceil(game.countdown);
    if (after !== before && after >= 1) sfx.count(false);
    if (game.countdown <= 0) {
      sfx.count(true);
      say('GO!', '', 0.9);
    } else if (game.countdown < 3.05) {
      say(String(Math.max(1, Math.ceil(game.countdown))), '', 0.5);
    }
    // Karts may rev but not move during the countdown.
    updateCamera(dt);
    return;
  }
  game.raceClock += dt;
  const m = game.track.samples.length;

  for (const kart of game.field) {
    if (kart.finished || kart.eliminated) {
      stepKart(kart, { throttle: 0.4, steer: 0, drift: false }, game.track, dt, events);
      continue;
    }
    let input;
    if (kart.isPlayer && !game.autopilot) {
      input = playerInput();
      if (input.useItem) { useItem(kart, game.world, events); itemQueued = false; }
    } else {
      input = aiInput(kart, game.track, game.field, game.difficulty, dt, game.rng);
      if (input.useItem) useItem(kart, game.world, events);
    }
    const prevLap = kart.lap;
    stepKart(kart, input, game.track, dt, events);
    kart.lap = Math.max(1, Math.floor(kart.progress / m) + 1);
    if (kart.lap > prevLap && kart.progress > 0) {
      const lapTime = game.raceClock - kart.lastLapStart;
      if (kart.lastLapStart > 0 && (kart.bestLap === 0 || lapTime < kart.bestLap)) {
        kart.bestLap = lapTime;
      }
      kart.lastLapStart = game.raceClock;
      if (kart.isPlayer && game.mode !== 'battle') {
        if (kart.lap === game.laps) { say('FINAL LAP!', '', 1.8); sfx.finalLap(); }
        else if (kart.lap <= game.laps) { say(`Lap ${kart.lap}`, '', 1.2); sfx.lap(); }
      }
    }
    if (!kart.finished && game.mode !== 'battle' && kart.progress >= game.laps * m) {
      kart.finished = true;
      kart.finishTime = game.raceClock;
      if (kart.isPlayer) {
        say('FINISH!', '', 2.2);
        game.finishedAt = game.raceClock;
      }
    }
    // Drift smoke.
    if (kart.drifting && kartSpeed(kart) > 170 && game.rng() < 0.65) {
      game.particles.push({
        x: kart.x - Math.cos(kart.angle) * 20, y: kart.y - Math.sin(kart.angle) * 20,
        vx: -kart.vx * 0.12, vy: -kart.vy * 0.12,
        r: 6 + game.rng() * 7,
        color: kart.driftCharge > 1.15 ? '#ff8c1a' : kart.driftCharge > 0.55 ? '#4fc3f7' : '#e8ecf4',
        life: 0.5, maxLife: 0.5,
      });
    }
    if (tickRoulette(kart, dt) && kart.isPlayer) sfx.pickup();
    else if (kart.roulette > 0 && kart.isPlayer && Math.floor(game.time * 12) !== Math.floor((game.time - dt) * 12)) {
      sfx.roulette();
    }
  }

  collideKarts(game.field, events);
  stepProjectiles(game.world, game.track, dt, events);
  stepHazards(game.world, dt, events);
  stepMagnets(game.field, dt);

  // Item boxes.
  for (const box of game.track.itemRows) {
    if (box.taken > 0) { box.taken -= dt; continue; }
    for (const kart of game.field) {
      if (kart.eliminated || kart.finished || kart.item || kart.roulette > 0) continue;
      if (Math.hypot(kart.x - box.x, kart.y - box.y) < 40) {
        grantItem(kart, game.rng);
        box.taken = 6;
        if (kart.isPlayer) sfx.pickup();
        break;
      }
    }
  }
  // Boost pads.
  for (const pad of game.track.boostPads) {
    for (const kart of game.field) {
      if (kart.eliminated) continue;
      if (Math.hypot(kart.x - pad.x, kart.y - pad.y) < 42 && kart.boost < 0.7) {
        kart.boost = Math.max(kart.boost, 0.95);
        if (kart.isPlayer) sfx.boost();
      }
    }
  }
  // Static hazard patches.
  for (const h of game.track.hazards) {
    for (const kart of game.field) {
      if (kart.eliminated || kart.ghost > 0) continue;
      if (Math.hypot(kart.x - h.x, kart.y - h.y) < h.r) {
        if (h.kind === 'ice') kart.frost = Math.max(kart.frost, 0.7);
        else kart.slow = Math.max(kart.slow, 0.35);
      }
    }
  }

  game.standings = updatePositions(game.field);
  handleEvents(events);

  // Mode clocks.
  if (game.mode === 'battle') {
    game.modeTimer -= dt;
    if (game.modeTimer <= 0) { finishRace(); return; }
  }
  if (game.mode === 'elim') {
    const alive = game.field.filter((k) => !k.eliminated && !k.finished);
    if (alive.length > 1) {
      game.elimTimer -= dt;
      if (game.elimTimer <= 3.05 && game.elimTimer > 0) {
        say(`Cut in ${Math.ceil(game.elimTimer)}`, 'Last place goes home', 0.5);
      }
      if (game.elimTimer <= 0) {
        const last = [...alive].sort((a, b) => a.progress - b.progress)[0];
        last.eliminated = true;
        game.elimTimer = 25;
        sfx.eliminate();
        say(last.isPlayer ? 'Eliminated!' : `${last.racer.name} is out!`,
          `${alive.length - 1} karts remain`, 1.8);
        if (last.isPlayer) { game.finishedAt = game.raceClock; }
      }
    }
  }

  // Race end: player finished/eliminated (short grace for the field), or
  // everyone home, or a hard cap so a race can never hang.
  const playerDone = game.player.finished || game.player.eliminated;
  const allDone = game.field.every((k) => k.finished || k.eliminated);
  if (game.mode !== 'battle' && (allDone ||
      (playerDone && game.raceClock - game.finishedAt > 2.6) ||
      game.raceClock > 420)) {
    finishRace();
    return;
  }

  // Particles.
  for (const p of game.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.r += dt * 14;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
  if (game.particles.length > 420) game.particles.splice(0, game.particles.length - 420);

  updateCamera(dt);
  updateEngine(
    kartSpeed(game.player) / 460,
    game.player.drifting,
    game.player.boost > 0,
  );
  updateMusic(dt, true);
}

function updateCamera(dt) {
  const target = game.player;
  const lookX = target.x + target.vx * 0.32;
  const lookY = target.y + target.vy * 0.32;
  const k = 1 - Math.exp(-dt * 4.2);
  game.camera.x += (lookX - game.camera.x) * k;
  game.camera.y += (lookY - game.camera.y) * k;
  const targetZoom = kartSpeed(target) > 430 ? 0.92 : 1.0;
  game.camera.zoom += (targetZoom - game.camera.zoom) * k;
}

// ---- Input -----------------------------------------------------------------

function canvasPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) / rect.width * W,
    y: (event.clientY - rect.top) / rect.height * H,
  };
}

canvas.addEventListener('pointermove', (event) => { mousePos = canvasPos(event); });
canvas.addEventListener('pointerdown', (event) => {
  initAudio();
  mousePos = canvasPos(event);
  mouseDown = true;
  const hit = [...game.regions].reverse().find((r) =>
    mousePos.x >= r.x && mousePos.x <= r.x + r.w &&
    mousePos.y >= r.y && mousePos.y <= r.y + r.h);
  if (hit) activate(hit.id);
});
window.addEventListener('pointerup', () => { mouseDown = false; });

window.addEventListener('keydown', (event) => {
  initAudio();
  const key = event.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
  if (event.repeat) return;
  keys.add(key === 'shift' ? 'shift' : key);
  if (key === 'm') { say(toggleMute() ? 'Muted' : 'Sound on', '', 0.8); }
  if (game.screen === 'race') {
    if (key === 'e' || key === ' ') itemQueued = true;
    if (key === 'p' || key === 'escape') { game.screen = 'pause'; stopEngine(); }
  } else if (game.screen === 'pause') {
    if (key === 'p' || key === 'escape') game.screen = 'race';
  } else if (key === 'enter') {
    const primary = { title: 'play', mode: 'next', track: 'next', racer: 'start', results: 'again', cupfinal: 'title' }[game.screen];
    if (primary) activate(primary);
  } else if (key === 'escape') {
    activate('back');
  }
});
window.addEventListener('keyup', (event) => {
  keys.delete(event.key.toLowerCase());
});

function activate(id) {
  sfx.confirm();
  if (id === 'play') game.screen = 'mode';
  else if (id === 'how') game.screen = 'how';
  else if (id === 'items') game.screen = 'items';
  else if (id === 'back') {
    game.screen = { how: 'title', items: 'title', mode: 'title', track: 'mode', racer: 'track' }[game.screen] || 'title';
  } else if (id.startsWith('mode:')) {
    game.mode = id.slice(5);
    game.modeName = MODES.find((m) => m.id === game.mode).name;
  } else if (id.startsWith('diff:')) {
    game.difficulty = DIFFICULTIES.find((d) => d.id === id.slice(5));
  } else if (id.startsWith('track:')) {
    game.trackId = id.slice(6);
  } else if (id.startsWith('cup:')) {
    game.cupName = id.slice(4);
  } else if (id.startsWith('racer:')) {
    game.racerId = id.slice(6);
  } else if (id === 'next') {
    game.screen = game.screen === 'mode' ? 'track' : 'racer';
  } else if (id === 'start') {
    if (game.mode === 'gp') startCup();
    else startRace(game.trackId);
  } else if (id === 'resume') {
    game.screen = 'race';
  } else if (id === 'restart') {
    startRace(game.track.def.id);
  } else if (id === 'quit' || id === 'title') {
    stopEngine();
    game.screen = 'title';
  } else if (id === 'again') {
    if (game.mode === 'gp') {
      if (game.cupRaceIndex >= 3) {
        game.cupStandings = RACERS
          .map((racer) => ({ kart: { racer, isPlayer: racer.id === game.racerId }, total: game.cupPoints.get(racer.id) || 0 }))
          .sort((a, b) => b.total - a.total);
        game.screen = 'cupfinal';
      } else {
        game.cupRaceIndex += 1;
        const cup = CUPS.find((c) => c.name === game.cupName);
        startRace(cup.tracks[game.cupRaceIndex]);
      }
    } else {
      startRace(game.track.def.id);
    }
  }
}

// ---- Screenshot staging ------------------------------------------------------
// ?shot=cover|grid|battle|cup renders a deterministic staged state of the
// real game (same simulation, same renderer) for screenshots/.

function stageShot(kind) {
  game.shotBanner = true;
  if (kind === 'cup') {
    game.mode = 'gp';
    game.screen = 'track';
    game.cupName = 'Kindling Cup';
    return;
  }
  game.mode = kind === 'battle' ? 'battle' : 'quick';
  game.modeName = MODES.find((m) => m.id === game.mode).name;
  game.racerId = 'pip';
  startRace(kind === 'battle' ? 'neon' : 'emberfield');
  game.autopilot = true;
  if (kind === 'grid') {
    game.countdown = 2.4;
    say('3', 'Emberfield Loop · 12 karts on the grid', 99);
    game.camera.x = game.field[5].x;
    game.camera.y = game.field[5].y - 30;
    game.camera.zoom = 0.86;
    game.frozen = true;
    return;
  }
  // Simulate the race forward with every kart AI-driven, player included.
  game.countdown = 0;
  const steps = kind === 'battle' ? 60 * 20 : 60 * 16;
  for (let i = 0; i < steps; i++) stepRace(1 / 60);
  // Stage the hero moment: player mid-drift on boost, item in hand.
  const player = game.player;
  player.boost = Math.max(player.boost, 1.4);
  player.drifting = true;
  player.driftCharge = 1.3;
  player.item = kind === 'battle' ? 'triple' : 'seeker';
  player.itemCount = kind === 'battle' ? 3 : 1;
  player.roulette = 0;
  player.shield = kind === 'battle' ? 5 : 0;
  // A seeker already in flight ahead of the player.
  const ahead = game.standings.find((k) => k !== player && k.progress > player.progress);
  if (ahead) {
    game.world.projectiles.push({
      x: player.x + Math.cos(player.angle) * 130,
      y: player.y + Math.sin(player.angle) * 130,
      vx: 0, vy: 0, owner: player, target: ahead, life: 5, angle: player.angle,
    });
  }
  game.camera.x = player.x + player.vx * 0.25;
  game.camera.y = player.y + player.vy * 0.25;
  game.camera.zoom = 1.02;
  say(kind === 'battle' ? 'SPARK BATTLE' : 'DRIFT BOOST!', kind === 'battle'
    ? 'Hit rivals with items — most hits wins'
    : 'Drift charged · seeker armed · shortcut ahead', 99);
  game.autopilot = false;
  game.frozen = true;
}

// ---- Main loop ---------------------------------------------------------------

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!game.frozen) {
    game.time += dt;
    if (game.screen === 'race') {
      // Fixed-step the simulation for stable physics at any refresh rate.
      let remaining = dt;
      while (remaining > 0 && game.screen === 'race') {
        const step = Math.min(remaining, 1 / 60);
        stepRace(step);
        remaining -= step;
      }
    } else {
      updateMusic(dt, game.screen === 'title');
    }
  }
  ctx.clearRect(0, 0, W, H);
  game.regions = [];
  if (game.screen === 'title') game.regions = drawTitle(ctx, game);
  else if (game.screen === 'how') game.regions = drawHowTo(ctx, game);
  else if (game.screen === 'items') game.regions = drawItemGarage(ctx, game);
  else if (game.screen === 'mode') game.regions = drawModeSelect(ctx, game);
  else if (game.screen === 'track') game.regions = drawTrackSelect(ctx, game);
  else if (game.screen === 'racer') game.regions = drawRacerSelect(ctx, game);
  else if (game.screen === 'results') game.regions = drawResults(ctx, game);
  else if (game.screen === 'cupfinal') game.regions = drawCupFinal(ctx, game);
  else if (game.screen === 'race' || game.screen === 'pause') {
    drawRace(ctx, game);
    if (game.screen === 'pause') game.regions = drawPause(ctx, game);
  }
  if (isMuted() && game.screen !== 'race') {
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('muted [M]', W - 18, 28);
  }
}

if (shot) stageShot(shot);
requestAnimationFrame(frame);
