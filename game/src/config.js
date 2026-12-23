// CINDER CIRCUIT — static configuration: tracks, racers, items, tuning.
// Everything the race is built from lives here so the other modules stay
// about behaviour, not data. All names, colours and places are original.

export const VIEW = { width: 1280, height: 720 };
export const SEGMENT_LENGTH = 200;          // world units per road segment
export const RUMBLE_LENGTH = 3;             // segments per colour band
export const ROAD_WIDTH = 2100;             // half-width of the road surface
export const CAMERA_HEIGHT = 1180;
export const CAMERA_DEPTH = 0.84;           // ~100 degree field of view
export const PLAYER_Z = CAMERA_HEIGHT * CAMERA_DEPTH;
export const DRAW_DISTANCE = 96;            // segments rendered ahead
export const MAX_SPEED = SEGMENT_LENGTH * 62;
export const LAPS = 3;
export const RACER_COUNT = 8;

// Six pickups. `decision` is the choice each one asks of the driver; the
// HUD shows it while the item is held, so holding is never free of thought.
export const ITEMS = {
  pepper: {
    name: 'Turbo Pepper', icon: 'pepper', colour: '#ff5340',
    blurb: '2.4 s of flame boost',
    decision: 'Burn it on the straight, or save it for the shortcut chute?',
  },
  orb: {
    name: 'Ember Orb', icon: 'orb', colour: '#ffb03a',
    blurb: 'Homes in — spins them once',
    decision: 'Fire now at the kart ahead, or hold it for the leader?',
  },
  slick: {
    name: 'Frost Slick', icon: 'slick', colour: '#7fd8ff',
    blurb: 'Drop it — next kart spins',
    decision: 'Drop it in the racing line now, or carry it to the hairpin?',
  },
  bubble: {
    name: 'Aegis Bubble', icon: 'bubble', colour: '#9be7c4',
    blurb: 'Blocks one hit for 9 s',
    decision: 'Raise it before the pack reaches you, or trust your line?',
  },
  comet: {
    name: 'Comet Crown', icon: 'comet', colour: '#ffe45e',
    blurb: '5 s untouchable, faster',
    decision: 'Spend the comet through the pack, or on the final lap?',
  },
  bell: {
    name: 'Storm Bell', icon: 'bell', colour: '#c9a7ff',
    blurb: 'Karts ahead crawl for 3 s',
    decision: 'Ring it while three karts are ahead, or wait for five?',
  },
};
export const ITEM_KEYS = Object.keys(ITEMS);

// Weighted by race position: leaders mostly draw defence, the tail draws
// comebacks. Index 0 is 1st place, index 7 is 8th.
export const ITEM_TABLE = [
  ['slick', 'slick', 'bubble', 'pepper', 'orb'],
  ['slick', 'bubble', 'pepper', 'orb', 'orb'],
  ['pepper', 'orb', 'slick', 'bubble', 'bell'],
  ['pepper', 'orb', 'orb', 'bell', 'bubble'],
  ['orb', 'pepper', 'bell', 'comet', 'orb'],
  ['comet', 'bell', 'pepper', 'orb', 'comet'],
  ['comet', 'bell', 'comet', 'pepper', 'orb'],
  ['comet', 'comet', 'bell', 'pepper', 'orb'],
];

// The seven rivals. `pace` is their clean-air speed as a fraction of the
// player's top speed before rubber-banding; `nerve` is how late they brake.
export const RIVALS = [
  { name: 'Mira',  colour: '#ffcf3f', suit: '#7a4a00', pace: 0.932, nerve: 0.92 },
  { name: 'Tobin', colour: '#3fa7ff', suit: '#0d3a66', pace: 0.925, nerve: 0.80 },
  { name: 'Sable', colour: '#b06bff', suit: '#3d1a66', pace: 0.919, nerve: 0.88 },
  { name: 'Juno',  colour: '#37d67a', suit: '#0d4d2a', pace: 0.912, nerve: 0.74 },
  { name: 'Kaito', colour: '#ff7ab0', suit: '#66173a', pace: 0.907, nerve: 0.84 },
  { name: 'Petra', colour: '#ff8c42', suit: '#662e0d', pace: 0.901, nerve: 0.70 },
  { name: 'Rook',  colour: '#e8e8f0', suit: '#33333f', pace: 0.894, nerve: 0.78 },
];

export const PLAYER_COLOURS = [
  { name: 'Ember Red', body: '#e63b2e', suit: '#5c130c' },
  { name: 'Lagoon',    body: '#12b5a5', suit: '#06423d' },
  { name: 'Violet',    body: '#7b4dff', suit: '#2a1466' },
  { name: 'Sunbeam',   body: '#ffb400', suit: '#664a00' },
  { name: 'Bubblegum', body: '#ff5fa2', suit: '#66153c' },
  { name: 'Slate',     body: '#5b7a99', suit: '#1e2e3d' },
];

// A track is a list of road sections [enter, hold, leave, curve, hill]:
// segment counts for easing in, holding and easing out of each bend.
// curve is signed (negative bends left); hill is the height change.
export const TRACKS = [
  {
    id: 'ember', name: 'Ember Canyon', tag: 'Sunset hairpins over a lava-lit gorge',
    difficulty: '★★☆', shortcutAt: 0.42,
    palette: {
      skyTop: '#2b1055', skyMid: '#8e2a5c', skyLow: '#ff7e47', sun: '#ffd97a',
      far: '#5c2a52', near: '#8a3b3b', groundA: '#c96f3b', groundB: '#c26838',
      roadA: '#4a4a55', roadB: '#454550', rumbleA: '#f2e3c6', rumbleB: '#c23b2e',
      lane: '#f7f0d8', fog: '#e88a5a', chute: '#8a5a2b',
    },
    scenery: ['cactus', 'rock', 'lantern', 'cactus', 'banner', 'rock'],
    sections: [
      [25, 25, 25, 0, 0], [30, 30, 30, 2, 12], [25, 25, 25, -3, -6],
      [20, 20, 20, 0, 18], [35, 35, 35, 4, -14], [25, 25, 25, -2, 0],
      [30, 30, 30, -5, 10], [20, 20, 20, 0, -20], [30, 30, 30, 3, 6],
      [25, 25, 25, 6, 0], [30, 30, 30, -4, -8], [25, 25, 25, 0, 0],
    ],
  },
  {
    id: 'tide', name: 'Tideglass Coast', tag: 'Sea-glass straights and a lighthouse sweep',
    difficulty: '★☆☆', shortcutAt: 0.63,
    palette: {
      skyTop: '#1b6fb8', skyMid: '#4db8e8', skyLow: '#c8f2f0', sun: '#fff6c9',
      far: '#2e7d8c', near: '#3f9e7a', groundA: '#e8d29a', groundB: '#e3cc92',
      roadA: '#54606e', roadB: '#4f5a67', rumbleA: '#ffffff', rumbleB: '#1b9aaa',
      lane: '#ffffff', fog: '#bfe8ec', chute: '#c9a86a',
    },
    scenery: ['palm', 'umbrella', 'rock', 'palm', 'banner', 'lantern'],
    sections: [
      [30, 30, 30, 0, 0], [35, 35, 35, 2, 6], [25, 25, 25, 0, -4],
      [30, 30, 30, -3, 10], [40, 40, 40, 1, 0], [25, 25, 25, 4, -8],
      [30, 30, 30, 0, 14], [35, 35, 35, -2, -12], [25, 25, 25, -4, 0],
      [30, 30, 30, 2, 4], [25, 25, 25, 0, 0],
    ],
  },
  {
    id: 'frost', name: 'Frostpine Pass', tag: 'Aurora dusk, icy chicanes, crystal pines',
    difficulty: '★★★', shortcutAt: 0.28,
    palette: {
      skyTop: '#0b1030', skyMid: '#1d3a6e', skyLow: '#3fa7a0', sun: '#e8f6ff',
      far: '#24365e', near: '#2e4a5e', groundA: '#dfeaf2', groundB: '#d2e2ee',
      roadA: '#3d4658', roadB: '#394254', rumbleA: '#e8f6ff', rumbleB: '#2e7fc2',
      lane: '#cfeaff', fog: '#9fc4de', chute: '#a8c8de',
    },
    scenery: ['pine', 'crystal', 'lantern', 'pine', 'snowman', 'banner'],
    sections: [
      [25, 25, 25, 0, 8], [25, 25, 25, -4, -10], [20, 20, 20, 5, 0],
      [30, 30, 30, -2, 16], [20, 20, 20, 6, -16], [30, 30, 30, 0, 0],
      [25, 25, 25, -6, 8], [25, 25, 25, 3, -6], [35, 35, 35, -3, 12],
      [20, 20, 20, 0, -14], [25, 25, 25, 4, 0], [25, 25, 25, 0, 0],
    ],
  },
];

export const CONTROLS = [
  ['W / ↑', 'accelerate'], ['S / ↓', 'brake'],
  ['A D / ← →', 'steer'], ['SHIFT', 'hold to drift, release for boost'],
  ['SPACE', 'use held item'], ['mouse', 'hold to steer, click item slot to fire'],
  ['P', 'pause'], ['M', 'mute'], ['R', 'restart race'],
];
