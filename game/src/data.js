// Cinder Circuit GP — content catalogue.
// Every track, racer, item, cup and mode the game ships is declared here as
// plain data; track.js turns the control points into drivable geometry and
// tools/verify.mjs proves each circuit can be lapped by the AI field.

export const GAME_TITLE = 'Cinder Circuit GP';
export const TAGLINE = 'Drift the ember line. Steal the last lap.';
export const COUNTS = { tracks: 16, racers: 12, items: 10, cups: 4, modes: 5 };

// Twelve original racers. Stats are 1..10 and feed the physics directly:
// speed caps the engine, accel is launch, grip is cornering bite,
// weight is how hard a kart shoves (and resists being shoved).
export const RACERS = [
  { id: 'pip',    name: 'Pip Ember',    color: '#e63b2e', accent: '#ffd23f', speed: 7, accel: 8, grip: 7, weight: 5, trait: 'Balanced spark' },
  { id: 'marlo',  name: 'Marlo Vane',   color: '#2456d6', accent: '#9fd8ff', speed: 8, accel: 6, grip: 6, weight: 6, trait: 'Long-gear cruiser' },
  { id: 'sable',  name: 'Sable Quill',  color: '#5b2ea6', accent: '#e3b3ff', speed: 6, accel: 7, grip: 10, weight: 4, trait: 'Drift poet' },
  { id: 'bruno',  name: 'Bruno Holt',   color: '#8a5a2b', accent: '#ffe0ae', speed: 7, accel: 5, grip: 6, weight: 10, trait: 'Immovable freight' },
  { id: 'yuna',   name: 'Yuna Sol',     color: '#f2a007', accent: '#fff3c4', speed: 9, accel: 7, grip: 5, weight: 4, trait: 'Sun-chaser' },
  { id: 'kestrel',name: 'Kestrel Rook', color: '#0e9b8a', accent: '#c8fff2', speed: 7, accel: 9, grip: 8, weight: 4, trait: 'Corner thief' },
  { id: 'odessa', name: 'Odessa Fern',  color: '#2e9e44', accent: '#d8ffc9', speed: 6, accel: 8, grip: 9, weight: 5, trait: 'Garden grip' },
  { id: 'casper', name: 'Casper Vale',  color: '#e8ecf4', accent: '#7f8fb3', speed: 8, accel: 8, grip: 6, weight: 5, trait: 'Ghost gearing' },
  { id: 'mira',   name: 'Mira Flint',   color: '#d6336c', accent: '#ffd6e7', speed: 8, accel: 6, grip: 8, weight: 5, trait: 'Ribbon runner' },
  { id: 'tomas',  name: 'Tomas Rye',    color: '#b8860b', accent: '#fff0b3', speed: 6, accel: 6, grip: 7, weight: 8, trait: 'Harvest hauler' },
  { id: 'inigo',  name: 'Inigo Storm',  color: '#34495e', accent: '#a9cce3', speed: 10, accel: 5, grip: 4, weight: 7, trait: 'Straight-line storm' },
  { id: 'wren',   name: 'Wren Callow',  color: '#ff7f50', accent: '#ffe8d6', speed: 5, accel: 10, grip: 9, weight: 3, trait: 'Feather launch' },
];

// Ten pickup items. `weight(position)` shapes the comeback economy: the
// further back a racer sits, the stronger the roll — first place mostly
// draws defence, last place draws rockets and bells.
export const ITEMS = [
  { id: 'boost',   name: 'Ember Boost',   glyph: '»',  color: '#ff8c1a', blurb: 'A lungful of fire. Instant surge.',        weight: (p) => 10 + p },
  { id: 'shield',  name: 'Aegis Bubble',  glyph: '◯',  color: '#4fc3f7', blurb: 'One hit, absorbed. Pops with a chime.',    weight: (p) => 16 - p },
  { id: 'seeker',  name: 'Seeker Spark',  glyph: '✦',  color: '#ffd23f', blurb: 'Homes on the kart ahead. Spin once.',      weight: (p) => 6 + p * 1.4 },
  { id: 'triple',  name: 'Triple Sparks', glyph: '✦✦', color: '#ffb703', blurb: 'Three seekers, fired one at a time.',      weight: (p) => 2 + p * 1.2 },
  { id: 'slick',   name: 'Oil Slick',     glyph: '●',  color: '#37474f', blurb: 'Drop it on the racing line. Chaos.',       weight: (p) => 12 - p * 0.5 },
  { id: 'frost',   name: 'Frost Patch',   glyph: '❄',  color: '#a8e6ff', blurb: 'Ice that steals grip for two seconds.',    weight: (p) => 9 },
  { id: 'magnet',  name: 'Magnet Coil',   glyph: '∩',  color: '#ba68c8', blurb: 'Drags nearby rivals off their line.',      weight: (p) => 4 + p },
  { id: 'ghost',   name: 'Ghost Veil',    glyph: '☁',  color: '#cfd8dc', blurb: 'Phase through karts and hazards.',         weight: (p) => 5 + p * 0.6 },
  { id: 'bell',    name: 'Tempest Bell',  glyph: '♪',  color: '#ffee58', blurb: 'Rings the leader down to a crawl.',        weight: (p) => Math.max(0, p - 6) * 1.6 },
  { id: 'wind',    name: 'Second Wind',   glyph: '≋',  color: '#69f0ae', blurb: 'Long boost plus a shield. Comeback fuel.', weight: (p) => Math.max(0, p - 5) * 1.8 },
];

export const MODES = [
  { id: 'gp',       name: 'Grand Prix',   blurb: 'A 4-race cup. Points decide the champion.' },
  { id: 'quick',    name: 'Quick Race',   blurb: 'One track, twelve karts, three laps.' },
  { id: 'trial',    name: 'Time Trial',   blurb: 'You, the clock, and your best-lap ghost splits.' },
  { id: 'battle',   name: 'Spark Battle', blurb: 'Hit rivals with items. Most hits in 2:00 wins.' },
  { id: 'elim',     name: 'Elimination',  blurb: 'Last place is cut every 25 seconds.' },
];

export const DIFFICULTIES = [
  { id: 'rookie', name: 'Rookie', aiSpeed: 0.86, aiSkill: 0.55, rubber: 0.10 },
  { id: 'pro',    name: 'Pro',    aiSpeed: 0.95, aiSkill: 0.78, rubber: 0.06 },
  { id: 'ace',    name: 'Ace',    aiSpeed: 1.02, aiSkill: 0.94, rubber: 0.03 },
];

// Sixteen circuits in four cups. `points` are closed-loop control points in
// world units; `width` is the drivable ribbon; `shortcut` is a dirt chord
// between two progress fractions that cuts a corner at off-road grip.
// Themes drive palette, scenery and surface feel in render.js.
const T = (id, name, cup, theme, width, laps, points, shortcut, blurb) =>
  ({ id, name, cup, theme, width, laps, points, shortcut, blurb });

export const TRACKS = [
  T('emberfield', 'Emberfield Loop', 'Kindling Cup', 'meadow', 150, 3,
    [[0,-520],[420,-460],[640,-140],[520,240],[700,560],[300,760],[-160,640],[-560,760],[-720,320],[-520,-60],[-700,-420],[-340,-640]],
    { from: 0.30, to: 0.42 }, 'A friendly first fire: wide sweepers, one cheeky dirt cut.'),
  T('harbor', 'Harborlight Bend', 'Kindling Cup', 'harbor', 140, 3,
    [[0,-560],[520,-520],[760,-180],[560,120],[820,420],[480,720],[-40,600],[-420,760],[-760,420],[-600,40],[-820,-300],[-420,-600]],
    { from: 0.55, to: 0.66 }, 'Cranes, gulls and a dockside hairpin over the water.'),
  T('orchard', 'Orchard Switchbacks', 'Kindling Cup', 'orchard', 132, 3,
    [[-620,-420],[-180,-560],[240,-380],[620,-560],[760,-120],[380,60],[680,340],[300,560],[-80,380],[-460,600],[-740,260],[-420,-40]],
    { from: 0.12, to: 0.23 }, 'Apple rows and S-bends that reward a patient drift.'),
  T('dunes', 'Sirocco Dunes', 'Kindling Cup', 'desert', 158, 3,
    [[0,-600],[560,-420],[700,60],[420,300],[760,620],[240,820],[-320,680],[-700,820],[-840,300],[-560,-80],[-760,-480],[-360,-700]],
    { from: 0.72, to: 0.83 }, 'Sand spills onto the line; the oasis cut is worth it.'),
  T('frostfall', 'Frostfall Descent', 'Ember Cup', 'snow', 138, 3,
    [[-520,-560],[60,-680],[560,-460],[720,-40],[420,180],[700,520],[260,760],[-220,580],[-640,720],[-800,220],[-560,-140],[-780,-520]],
    { from: 0.38, to: 0.49 }, 'Ice patches glitter on every apex. Brake early.'),
  T('canyon', 'Cinder Canyon', 'Ember Cup', 'canyon', 128, 3,
    [[0,-640],[480,-560],[640,-220],[360,40],[660,360],[520,720],[60,620],[-380,780],[-700,460],[-480,120],[-760,-260],[-420,-620]],
    { from: 0.20, to: 0.31 }, 'Narrow rock walls and a gorge shortcut for the brave.'),
  T('marsh', 'Lantern Marsh', 'Ember Cup', 'marsh', 142, 3,
    [[-680,-300],[-260,-580],[300,-520],[720,-620],[820,-160],[480,80],[760,440],[360,720],[-120,560],[-540,760],[-820,360],[-560,-20]],
    { from: 0.60, to: 0.71 }, 'Fireflies, boardwalks and mud that grabs your wheels.'),
  T('foundry', 'Foundry Yards', 'Ember Cup', 'foundry', 134, 3,
    [[-560,-520],[120,-620],[620,-420],[520,-60],[820,240],[560,640],[80,520],[-360,720],[-760,440],[-580,60],[-820,-320],[-440,-640]],
    { from: 0.45, to: 0.56 }, 'Molten channels light the tightest corners on tour.'),
  T('skyport', 'Skyport Spiral', 'Tempest Cup', 'sky', 130, 3,
    [[0,-680],[520,-560],[760,-160],[480,140],[780,500],[380,820],[-140,660],[-580,840],[-840,420],[-600,20],[-840,-380],[-420,-720]],
    { from: 0.26, to: 0.37 }, 'Runways in the clouds. The spiral climb decides it.'),
  T('bamboo', 'Bamboo Hollow', 'Tempest Cup', 'bamboo', 126, 3,
    [[-640,-460],[-140,-640],[380,-480],[700,-640],[800,-180],[440,40],[720,380],[320,640],[-140,460],[-520,680],[-800,300],[-480,-80]],
    { from: 0.66, to: 0.77 }, 'A green tunnel of switchbacks and shrine gates.'),
  T('volcano', 'Ashfall Caldera', 'Tempest Cup', 'volcano', 136, 3,
    [[-480,-600],[180,-720],[680,-480],[600,-80],[860,300],[520,720],[20,600],[-460,800],[-820,480],[-620,60],[-860,-360],[-460,-680]],
    { from: 0.08, to: 0.19 }, 'Lava rivers, ash drifts, and a rim road with no mercy.'),
  T('neon', 'Neon Underpass', 'Tempest Cup', 'neon', 124, 3,
    [[-700,-380],[-220,-620],[340,-460],[740,-600],[840,-120],[500,120],[780,480],[340,760],[-160,580],[-600,800],[-860,380],[-580,-40]],
    { from: 0.50, to: 0.61 }, 'Rain-slick city corners under a thousand signs.'),
  T('glacier', 'Glacier Teeth', 'Crown Cup', 'glacier', 132, 3,
    [[0,-700],[560,-580],[800,-200],[520,120],[840,520],[420,860],[-120,700],[-620,880],[-880,460],[-640,40],[-880,-420],[-440,-740]],
    { from: 0.33, to: 0.44 }, 'Blue ice and crevasse bridges. Grip is a rumour.'),
  T('ruins', 'Sunken Ruins', 'Crown Cup', 'ruins', 128, 3,
    [[-660,-420],[-180,-660],[360,-520],[720,-680],[820,-220],[460,20],[740,420],[320,700],[-160,520],[-560,740],[-840,340],[-520,-60]],
    { from: 0.58, to: 0.69 }, 'Flooded colonnades and a drowned shortcut.'),
  T('storm', 'Stormwall Coast', 'Crown Cup', 'storm', 138, 3,
    [[-540,-580],[140,-700],[640,-500],[560,-120],[860,260],[560,700],[60,580],[-420,780],[-800,500],[-600,100],[-860,-340],[-460,-680]],
    { from: 0.16, to: 0.27 }, 'Waves break over the seawall straight. Hold on.'),
  T('crown', 'Crown of Cinders', 'Crown Cup', 'crown', 122, 3,
    [[0,-720],[580,-600],[840,-220],[540,140],[880,560],[440,900],[-140,740],[-660,920],[-920,500],[-680,60],[-920,-460],[-460,-780]],
    { from: 0.42, to: 0.53 }, 'The finale: every trick the tour taught you, at once.'),
];

export const CUPS = ['Kindling Cup', 'Ember Cup', 'Tempest Cup', 'Crown Cup']
  .map((name) => ({ name, tracks: TRACKS.filter((t) => t.cup === name).map((t) => t.id) }));

// Championship points for places 1..12.
export const POINTS_TABLE = [15, 12, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1];

export function trackById(id) { return TRACKS.find((t) => t.id === id) || TRACKS[0]; }
export function racerById(id) { return RACERS.find((r) => r.id === id) || RACERS[0]; }
export function itemById(id) { return ITEMS.find((i) => i.id === id) || ITEMS[0]; }

// Weighted item roll for a racer currently in `position` (1 = leading).
export function rollItem(position, rand) {
  let total = 0;
  const weights = ITEMS.map((item) => {
    const w = Math.max(0, item.weight(position));
    total += w;
    return w;
  });
  let pick = rand() * total;
  for (let i = 0; i < ITEMS.length; i++) {
    pick -= weights[i];
    if (pick <= 0) return ITEMS[i].id;
  }
  return ITEMS[0].id;
}
