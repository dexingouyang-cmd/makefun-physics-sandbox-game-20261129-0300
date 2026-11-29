// Every tuning number, colour and toolbar layout in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule depends on screen size.

export const FIELD = { width: 1280, height: 720, floorY: 668, toolbarH: 60 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const GRAVITY = { low: 420, normal: 980, high: 1600 };
export const WIND = { off: 0, left: -160, right: 160 };

export const MAX_POINTS = 1500;
export const MAX_BODIES = 60;

/** Loose-particle kinds. */
export const KIND_SAND = 'sand';
export const KIND_WATER = 'water';
export const KIND_SPARK = 'spark';
export const KIND_BALL = 'ball';
export const KIND_STAR = 'star';

/** Tools, in toolbar order. `key` selects it, `brush` is the paint radius for pour tools. */
export const TOOLS = [
  { id: 'sand', label: 'Sand', key: '1', hint: 'Pour sand', color: '#e8c37a', brush: 30 },
  { id: 'water', label: 'Water', key: '2', hint: 'Pour water', color: '#4aa8e8', brush: 30 },
  { id: 'ball', label: 'Ball', key: '3', hint: 'Drop a bouncy ball', color: '#ff6b5e', brush: 0 },
  { id: 'box', label: 'Box', key: '4', hint: 'Drop a crate', color: '#c98a4b', brush: 0 },
  { id: 'plank', label: 'Plank', key: '5', hint: 'Drop a beam', color: '#a9713f', brush: 0 },
  { id: 'wheel', label: 'Wheel', key: '6', hint: 'Drop a wheel', color: '#5e6b7a', brush: 0 },
  { id: 'bomb', label: 'Bomb', key: '7', hint: 'Blast it apart', color: '#3a3f4a', brush: 0 },
  { id: 'grab', label: 'Grab', key: '8', hint: 'Drag things around', color: '#7ddc8a', brush: 0 },
  { id: 'erase', label: 'Erase', key: '9', hint: 'Remove what you touch', color: '#e8e8e8', brush: 34 },
];

export const PRESETS = [
  { id: 'tower', label: 'Tower' },
  { id: 'bridge', label: 'Bridge' },
  { id: 'dominoes', label: 'Dominoes' },
  { id: 'car', label: 'Racer' },
  { id: 'all', label: 'Full yard' },
];

export const PALETTE = {
  backdrop: '#0e1220',
  skyTop: '#7ec8f2',
  skyMid: '#bfe6f7',
  skyBottom: '#ffe9b8',
  hillFar: '#8fb8a0',
  hillNear: '#6da284',
  floor: '#8a5a33',
  floorDark: '#6e4525',
  floorTop: '#b07a45',
  plank: '#a9713f',
  plankDark: '#7d4f27',
  box: '#c98a4b',
  boxDark: '#9a652f',
  ball: '#ff6b5e',
  wheel: '#5e6b7a',
  wheelHub: '#ffd166',
  sand: '#e8c37a',
  sandDark: '#c9a45e',
  water: '#4aa8e8',
  waterDark: '#2b7fc4',
  star: '#ffd166',
  starDark: '#e0a92e',
  panel: 'rgba(14, 18, 32, 0.82)',
  panelEdge: 'rgba(255, 255, 255, 0.16)',
  text: '#f4f7fb',
  muted: '#c3cede',
  accent: '#ffd166',
  danger: '#ff6b5e',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'tumble-yard.best';
