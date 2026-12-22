// Menu screens: title, mode / cup / track / racer select, how-to, pause and
// results. Each draw returns clickable regions; main.js owns the state.

import { COUNTS, CUPS, DIFFICULTIES, GAME_TITLE, ITEMS, MODES, RACERS, TAGLINE, TRACKS } from './data.js';
import { H, THEMES, W, drawKart, formatTime, panel, roundRect } from './render.js';

function backdrop(ctx, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#232a4a');
  grad.addColorStop(0.55, '#3a2a55');
  grad.addColorStop(1, '#7a2e35');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // Ember particles drifting up.
  for (let i = 0; i < 70; i++) {
    const x = (i * 173.3 + Math.sin(time * 0.7 + i) * 26) % W;
    const y = H - ((i * 97.7 + time * (24 + (i % 5) * 9)) % (H + 40));
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,210,63,0.8)' : 'rgba(255,140,26,0.55)';
    ctx.beginPath(); ctx.arc(x, y, 1.6 + (i % 4), 0, Math.PI * 2); ctx.fill();
  }
  // A road sweeping across the bottom.
  ctx.fillStyle = '#33333f';
  ctx.beginPath();
  ctx.moveTo(0, H);
  ctx.quadraticCurveTo(W * 0.3, H - 190, W * 0.55, H - 120);
  ctx.quadraticCurveTo(W * 0.8, H - 60, W, H - 130);
  ctx.lineTo(W, H);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 5;
  ctx.setLineDash([34, 30]);
  ctx.beginPath();
  ctx.moveTo(0, H - 46);
  ctx.quadraticCurveTo(W * 0.3, H - 150, W * 0.55, H - 88);
  ctx.quadraticCurveTo(W * 0.8, H - 36, W, H - 96);
  ctx.stroke();
  ctx.setLineDash([]);
}

function button(ctx, regions, id, x, y, w, h, label, sub, selected, accent = '#ffd23f') {
  regions.push({ id, x, y, w, h });
  ctx.fillStyle = selected ? 'rgba(255,210,63,0.92)' : 'rgba(16,19,31,0.72)';
  roundRect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = selected ? '#ffffff' : 'rgba(255,255,255,0.28)';
  ctx.lineWidth = selected ? 3 : 1.5;
  ctx.stroke();
  ctx.fillStyle = selected ? '#14141c' : '#ffffff';
  ctx.font = '900 21px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 18, y + (sub ? 30 : h / 2 + 7));
  if (sub) {
    ctx.font = '600 14.5px system-ui, sans-serif';
    ctx.fillStyle = selected ? 'rgba(20,20,28,0.78)' : 'rgba(255,255,255,0.78)';
    ctx.fillText(sub, x + 18, y + 54);
  }
  if (selected) {
    ctx.fillStyle = accent;
    ctx.beginPath(); ctx.arc(x + w - 22, y + h / 2, 7, 0, Math.PI * 2); ctx.fill();
  }
}

export function drawTitle(ctx, game) {
  backdrop(ctx, game.time);
  const regions = [];
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.font = '900 92px system-ui, sans-serif';
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(16,19,31,0.9)';
  ctx.strokeText(GAME_TITLE, W / 2, 138);
  ctx.fillText(GAME_TITLE, W / 2, 138);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'italic 700 27px system-ui, sans-serif';
  ctx.fillText(TAGLINE, W / 2, 182);
  ctx.font = '900 24px system-ui, sans-serif';
  ctx.fillStyle = '#ffb703';
  ctx.fillText(
    `${COUNTS.tracks} TRACKS · ${COUNTS.racers} RACERS · ${COUNTS.items} ITEMS · ${COUNTS.cups} CUPS · ${COUNTS.modes} MODES`,
    W / 2, 224,
  );
  // Hero karts on the road.
  const hero = [0, 4, 2, 9, 6].map((i) => RACERS[i]);
  hero.forEach((racer, i) => {
    const kart = {
      racer, x: 250 + i * 195, y: 640 - Math.abs(i - 2) * 26,
      angle: -0.06 + (i - 2) * 0.05, position: i + 1,
      shield: i === 2 ? 1 : 0, ghost: 0, magnet: 0, spin: 0,
      boost: i === 1 ? 1 : 0, isPlayer: i === 2,
    };
    ctx.save();
    ctx.translate(kart.x, kart.y);
    ctx.scale(1.55, 1.55);
    ctx.translate(-kart.x, -kart.y);
    drawKart(ctx, kart, game.time, true);
    ctx.restore();
  });
  const bx = W / 2 - 210;
  button(ctx, regions, 'play', bx, 268, 420, 72, '▶  RACE', 'Pick a mode, a cup, a kart — go.', true);
  button(ctx, regions, 'how', bx, 356, 420, 60, 'How to play', 'Drift, boost, items, shortcuts.', false);
  button(ctx, regions, 'items', bx, 430, 420, 60, 'Item garage', 'All 10 pickups, explained.', false);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillText('Keyboard: WASD / arrows drive · SHIFT drift · SPACE item · P pause · M mute', W / 2, 528);
  ctx.fillText('Mouse: click menus · hold to steer toward the pointer', W / 2, 554);
  return regions;
}

export function drawModeSelect(ctx, game) {
  backdrop(ctx, game.time);
  const regions = [];
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 52px system-ui, sans-serif';
  ctx.fillText('Choose your race', W / 2, 86);
  MODES.forEach((mode, i) => {
    button(ctx, regions, `mode:${mode.id}`, 150, 128 + i * 92, 560, 78,
      mode.name, mode.blurb, game.mode === mode.id);
  });
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Difficulty', 770, 160);
  DIFFICULTIES.forEach((diff, i) => {
    button(ctx, regions, `diff:${diff.id}`, 770, 182 + i * 92, 360, 78,
      diff.name, ['Friendly pack, learn the lines.', 'A real fight for the podium.', 'No mercy. Bring drift.'][i],
      game.difficulty.id === diff.id);
  });
  button(ctx, regions, 'back', 150, 606, 220, 58, '← Back', null, false);
  button(ctx, regions, 'next', 850, 606, 280, 58, 'Choose track →', null, true);
  return regions;
}

export function drawTrackSelect(ctx, game) {
  backdrop(ctx, game.time);
  const regions = [];
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 48px system-ui, sans-serif';
  ctx.fillText(game.mode === 'gp' ? 'Choose a cup — 4 races, points decide' : 'Choose a circuit', W / 2, 72);
  CUPS.forEach((cup, ci) => {
    const x = 56 + ci * 302;
    ctx.fillStyle = '#ffd23f';
    ctx.font = '900 23px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(cup.name.toUpperCase(), x + 6, 122);
    cup.tracks.forEach((trackId, ti) => {
      const track = TRACKS.find((t) => t.id === trackId);
      const theme = THEMES[track.theme];
      const y = 140 + ti * 112;
      const selected = game.mode === 'gp'
        ? game.cupName === cup.name
        : game.trackId === trackId;
      regions.push({ id: game.mode === 'gp' ? `cup:${cup.name}` : `track:${trackId}`, x, y, w: 286, h: 100 });
      ctx.fillStyle = selected ? 'rgba(255,210,63,0.95)' : 'rgba(16,19,31,0.74)';
      roundRect(ctx, x, y, 286, 100, 14); ctx.fill();
      ctx.strokeStyle = selected ? '#ffffff' : 'rgba(255,255,255,0.25)';
      ctx.lineWidth = selected ? 3 : 1.5; ctx.stroke();
      // Mini circuit outline.
      const pts = track.points;
      const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
      const scale = Math.min(74 / (Math.max(...xs) - Math.min(...xs)), 74 / (Math.max(...ys) - Math.min(...ys)));
      const ox = x + 48 - ((Math.min(...xs) + Math.max(...xs)) / 2) * scale;
      const oy = y + 50 - ((Math.min(...ys) + Math.max(...ys)) / 2) * scale;
      ctx.strokeStyle = selected ? '#14141c' : theme.curbA;
      ctx.lineWidth = 5; ctx.lineJoin = 'round';
      ctx.beginPath();
      pts.forEach((p, i) => {
        if (i === 0) ctx.moveTo(ox + p[0] * scale, oy + p[1] * scale);
        else ctx.lineTo(ox + p[0] * scale, oy + p[1] * scale);
      });
      ctx.closePath(); ctx.stroke();
      ctx.fillStyle = selected ? '#14141c' : '#ffffff';
      ctx.font = '900 17px system-ui, sans-serif';
      ctx.fillText(track.name, x + 96, y + 34);
      ctx.font = '600 13.5px system-ui, sans-serif';
      ctx.fillStyle = selected ? 'rgba(20,20,28,0.8)' : 'rgba(255,255,255,0.78)';
      const words = track.blurb.split(' ');
      let line = '', ly = y + 56;
      for (const word of words) {
        if ((line + word).length > 24) { ctx.fillText(line, x + 96, ly); ly += 17; line = ''; }
        line += word + ' ';
      }
      ctx.fillText(line, x + 96, ly);
    });
  });
  button(ctx, regions, 'back', 56, 612, 220, 58, '← Back', null, false);
  button(ctx, regions, 'next', 944, 612, 280, 58, 'Choose racer →', null, true);
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Every circuit hides a dirt shortcut — slower surface, shorter line.', W / 2, 646);
  return regions;
}

function statBar(ctx, x, y, label, value, color) {
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y + 4);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, x + 52, y - 6, 92, 10, 5); ctx.fill();
  ctx.fillStyle = color;
  roundRect(ctx, x + 52, y - 6, 92 * value / 10, 10, 5); ctx.fill();
}

export function drawRacerSelect(ctx, game) {
  backdrop(ctx, game.time);
  const regions = [];
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 48px system-ui, sans-serif';
  ctx.fillText('Choose your racer', W / 2, 70);
  RACERS.forEach((racer, i) => {
    const col = i % 4, row = Math.floor(i / 4);
    const x = 56 + col * 302, y = 98 + row * 172, w = 286, h = 158;
    const selected = game.racerId === racer.id;
    regions.push({ id: `racer:${racer.id}`, x, y, w, h });
    ctx.fillStyle = selected ? 'rgba(255,210,63,0.95)' : 'rgba(16,19,31,0.74)';
    roundRect(ctx, x, y, w, h, 14); ctx.fill();
    ctx.strokeStyle = selected ? '#ffffff' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = selected ? 3 : 1.5; ctx.stroke();
    const kart = {
      racer, x: x + 62, y: y + 52, angle: -0.12, position: i + 1,
      shield: 0, ghost: 0, magnet: 0, spin: 0, boost: 0, isPlayer: selected,
    };
    ctx.save();
    ctx.translate(kart.x, kart.y); ctx.scale(1.25, 1.25); ctx.translate(-kart.x, -kart.y);
    drawKart(ctx, kart, game.time, false);
    ctx.restore();
    ctx.fillStyle = selected ? '#14141c' : '#ffffff';
    ctx.font = '900 20px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(racer.name, x + 118, y + 40);
    ctx.font = 'italic 600 14px system-ui, sans-serif';
    ctx.fillStyle = selected ? 'rgba(20,20,28,0.75)' : 'rgba(255,255,255,0.75)';
    ctx.fillText(racer.trait, x + 118, y + 62);
    const barColor = selected ? '#c1442e' : '#ffd23f';
    statBar(ctx, x + 20, y + 98, 'SPEED', racer.speed, barColor);
    statBar(ctx, x + 158, y + 98, 'ACCEL', racer.accel, barColor);
    statBar(ctx, x + 20, y + 126, 'GRIP', racer.grip, barColor);
    statBar(ctx, x + 158, y + 126, 'WEIGHT', racer.weight, barColor);
  });
  button(ctx, regions, 'back', 56, 628, 220, 58, '← Back', null, false);
  button(ctx, regions, 'start', 864, 628, 360, 58, '🏁 START RACE', null, true);
  return regions;
}

export function drawHowTo(ctx, game) {
  backdrop(ctx, game.time);
  const regions = [];
  panel(ctx, 190, 60, 900, 620, 0.88);
  ctx.fillStyle = '#ffd23f';
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('How to play', W / 2, 128);
  const lines = [
    ['Drive', 'WASD or arrow keys. Hold the mouse to steer toward the pointer.'],
    ['Drift', 'Hold SHIFT while steering at speed. Release a charged drift for boost —'],
    ['', 'blue flame is good, orange flame is better.'],
    ['Items', 'Drive through a ? box, then SPACE or E to fire. Trailing racers'],
    ['', 'roll stronger items: that is the comeback economy.'],
    ['Boost pads', 'Orange chevrons on the road give a free surge.'],
    ['Shortcuts', 'Every track has a dirt chord cutting one corner. Slower surface,'],
    ['', 'shorter line — worth it with a boost, risky without.'],
    ['Hazards', 'Ice and mud patches steal grip. Oil and frost are items, too.'],
    ['Modes', 'Grand Prix (4-race cups) · Quick Race · Time Trial ·'],
    ['', 'Spark Battle (most hits) · Elimination (last place cut).'],
    ['Pause / mute', 'P pauses. M mutes. Esc backs out of menus.'],
  ];
  let y = 182;
  for (const [head, body] of lines) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffd23f';
    ctx.font = '900 19px system-ui, sans-serif';
    ctx.fillText(head, 250, y);
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 19px system-ui, sans-serif';
    ctx.fillText(body, 430, y);
    y += 36;
  }
  button(ctx, regions, 'back', W / 2 - 130, 606, 260, 56, '← Back', null, true);
  return regions;
}

export function drawItemGarage(ctx, game) {
  backdrop(ctx, game.time);
  const regions = [];
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 48px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Item garage — 10 pickups', W / 2, 72);
  ITEMS.forEach((item, i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const x = 90 + col * 570, y = 104 + row * 102;
    panel(ctx, x, y, 540, 88, 0.8);
    ctx.fillStyle = item.color;
    ctx.beginPath(); ctx.arc(x + 52, y + 44, 30, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#14141c';
    ctx.font = '900 28px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(item.glyph, x + 52, y + 46);
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 22px system-ui, sans-serif';
    ctx.fillText(item.name, x + 100, y + 38);
    ctx.font = '600 16.5px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    ctx.fillText(item.blurb, x + 100, y + 64);
  });
  button(ctx, regions, 'back', W / 2 - 130, 640, 260, 56, '← Back', null, true);
  return regions;
}

export function drawPause(ctx, game) {
  ctx.fillStyle = 'rgba(10,12,20,0.62)';
  ctx.fillRect(0, 0, W, H);
  const regions = [];
  panel(ctx, W / 2 - 230, 210, 460, 380, 0.92);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 48px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Paused', W / 2, 292);
  button(ctx, regions, 'resume', W / 2 - 180, 326, 360, 60, 'Resume', null, true);
  button(ctx, regions, 'restart', W / 2 - 180, 402, 360, 60, 'Restart race', null, false);
  button(ctx, regions, 'quit', W / 2 - 180, 478, 360, 60, 'Quit to title', null, false);
  return regions;
}

export function drawResults(ctx, game) {
  backdrop(ctx, game.time);
  const regions = [];
  const player = game.player;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.font = '900 64px system-ui, sans-serif';
  const headline = game.mode === 'battle'
    ? (player.position === 1 ? 'Spark champion!' : 'Battle over')
    : player.position === 1 ? '🏆 Victory!' : player.position <= 3 ? 'On the podium!' : 'Race complete';
  ctx.fillText(headline, W / 2, 92);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 24px system-ui, sans-serif';
  const sub = game.mode === 'gp'
    ? `${game.cupName} · Race ${game.cupRaceIndex + 1} of 4 · ${game.track.def.name}`
    : `${game.track.def.name} · ${game.modeName}`;
  ctx.fillText(sub, W / 2, 132);
  panel(ctx, 290, 158, 700, 452, 0.86);
  game.results.forEach((row, i) => {
    const y = 196 + i * 34;
    if (row.kart.isPlayer) {
      ctx.fillStyle = 'rgba(255,210,63,0.3)';
      roundRect(ctx, 312, y - 24, 656, 32, 8); ctx.fill();
    }
    ctx.fillStyle = row.kart.racer.color;
    roundRect(ctx, 330, y - 18, 24, 20, 5); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 20px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}.`, 368, y);
    ctx.fillText(row.kart.racer.name, 420, y);
    ctx.textAlign = 'right';
    const right = game.mode === 'battle'
      ? `${row.kart.hits} hits`
      : row.kart.finished ? formatTime(row.kart.finishTime) : row.kart.eliminated ? 'OUT' : 'DNF';
    ctx.fillText(right, 830, y);
    if (game.mode === 'gp') {
      ctx.fillStyle = '#ffd23f';
      ctx.fillText(`+${row.points}  (${row.total})`, 950, y);
    }
  });
  if (game.mode === 'trial' && player.bestLap > 0) {
    ctx.fillStyle = '#ffd23f';
    ctx.font = '800 21px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Best lap ${formatTime(player.bestLap)}`, W / 2, 640);
  }
  const lastCupRace = game.mode === 'gp' && game.cupRaceIndex >= 3;
  button(ctx, regions, 'again', 290, 656, 330, 60,
    game.mode === 'gp' ? (lastCupRace ? 'Cup standings →' : 'Next race →') : 'Race again', null, true);
  button(ctx, regions, 'title', 660, 656, 330, 60, 'Title screen', null, false);
  return regions;
}

export function drawCupFinal(ctx, game) {
  backdrop(ctx, game.time);
  const regions = [];
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.font = '900 66px system-ui, sans-serif';
  ctx.fillText(`🏆 ${game.cupName} Champion`, W / 2, 104);
  const champion = game.cupStandings[0];
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillText(champion.kart.isPlayer
    ? 'You take the cup!'
    : `${champion.kart.racer.name} takes the cup — you finished ${game.cupStandings.findIndex((r) => r.kart.isPlayer) + 1}th.`,
    W / 2, 152);
  panel(ctx, 320, 182, 640, 420, 0.86);
  game.cupStandings.forEach((row, i) => {
    const y = 222 + i * 32;
    if (row.kart.isPlayer) {
      ctx.fillStyle = 'rgba(255,210,63,0.3)';
      roundRect(ctx, 340, y - 23, 600, 31, 8); ctx.fill();
    }
    ctx.fillStyle = row.kart.racer.color;
    roundRect(ctx, 356, y - 17, 24, 20, 5); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 20px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}.  ${row.kart.racer.name}`, 396, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffd23f';
    ctx.fillText(`${row.total} pts`, 920, y);
  });
  button(ctx, regions, 'title', W / 2 - 180, 640, 360, 60, 'Title screen', null, true);
  return regions;
}
