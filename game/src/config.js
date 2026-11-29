// Every tuning number, colour and cost in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below
// depends on the screen size.
export const FIELD = { width: 1280, height: 720, groundY: 636, toolbarY: 640 };
export const STEP = 1 / 60;
export const GRAVITY = 1500;

/** The three ways to play: topple the crown, bridge the gap, or build free. */
export const MODES = {
  topple: { label: 'TOPPLE', goal: 'Knock the golden crown off its tower!' },
  bridge: { label: 'BRIDGE', goal: 'Span the gap — roll the ball to the flag!' },
  free: { label: 'FREE BUILD', goal: 'Build anything. Press QUAKE to test it!' },
};

/** Toolbar parts: key, name, cost in bolts, and a one-line hint. */
export const PARTS = [
  { id: 'beam', key: '1', name: 'Beam', cost: 4, hint: 'Drag to set length' },
  { id: 'plank', key: '2', name: 'Plank', cost: 3, hint: 'Click to drop' },
  { id: 'ball', key: '3', name: 'Ball', cost: 2, hint: 'Click to drop' },
  { id: 'wheel', key: '4', name: 'Wheel', cost: 6, hint: 'Click to drop — it rolls!' },
  { id: 'crate', key: '5', name: 'Crate', cost: 5, hint: 'Click to drop' },
  { id: 'rope', key: '6', name: 'Rope', cost: 2, hint: 'Drag to string it' },
  { id: 'bomb', key: '7', name: 'Bomb', cost: 8, hint: 'Click — boom in 1.2s' },
];

export const TOOLS = [
  { id: 'grab', key: 'g', name: 'Grab' },
  { id: 'erase', key: 'x', name: 'Erase' },
];

export const BUDGET = { topple: 60, bridge: 80, free: 200 };
export const PALETTE = {
  skyTop: '#7ec8f2', skyMid: '#bfe6f7', skyBot: '#eaf7ee',
  hillFar: '#9ccb8e', hillNear: '#79b468',
  groundTop: '#6fae4e', ground: '#8a5a33', groundDark: '#6e4525',
  wood: '#b07a3f', woodDark: '#8a5c2c', woodLight: '#d09a5c',
  metal: '#7d8aa0', metalDark: '#5a6678', metalLight: '#a7b4c6',
  rope: '#d9c08a', crate: '#c98f3d', crateDark: '#9c6c28',
  ball: '#e5534b', wheel: '#37414f', gold: '#f2c94c', goldDark: '#c79a1e',
  bomb: '#2b2f36', panel: '#20242cd9', panelEdge: '#ffffff2e',
  text: '#f4f7fa', muted: '#c6d0dc', accent: '#ffb02e', good: '#7ee081', bad: '#ff6b5e',
};
export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'tumbleworks.best';
