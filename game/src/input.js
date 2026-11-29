// Mouse and keyboard: toolbar buttons, mode tabs, part placement (click to drop,
// drag to size a beam or rope), grabbing live parts, and erasing. The renderer
// asks this file where the buttons are, so the two can never drift apart.
import { FIELD, MODES, PARTS, TOOLS } from './config.js';

export const BUTTON_H = 56;
const PART_W = 88;
const GAP = 8;

export function toolbarLayout() {
  const y = FIELD.toolbarY + 8;
  const parts = PARTS.map((p, i) => ({ ...p, x: 12 + i * (PART_W + GAP), y, w: PART_W, h: BUTTON_H }));
  let x = 12 + PARTS.length * (PART_W + GAP) + 8;
  const tools = TOOLS.map((t) => { const b = { ...t, x, y, w: 76, h: BUTTON_H }; x += 76 + GAP; return b; });
  return { parts, tools, y };
}

export function actionLayout(mode) {
  const y = FIELD.toolbarY + 8;
  const list = [];
  if (mode === 'bridge') list.push({ id: 'roll', name: '▶ ROLL', w: 92 });
  if (mode === 'free') list.push({ id: 'quake', name: 'QUAKE', w: 92 });
  if (mode === 'topple') list.push({ id: 'wreck', name: '💣 WRECK', w: 96 });
  list.push({ id: 'pause', name: '⏸ PAUSE', w: 96 });
  list.push({ id: 'clear', name: 'CLEAR', w: 76 });
  list.push({ id: 'sound', name: '🔊', w: 52 });
  let x = FIELD.width - 12;
  for (let i = list.length - 1; i >= 0; i -= 1) { x -= list[i].w; list[i].x = x; list[i].y = y; list[i].h = BUTTON_H; x -= GAP; }
  return list;
}

export function modeTabLayout() {
  const keys = Object.keys(MODES);
  return keys.map((k, i) => ({ id: k, name: MODES[k].label, x: 12 + i * 128, y: 10, w: 120, h: 34 }));
}

function inside(b, x, y) { return x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h; }

export function createInput(canvas, world, actions) {
  const input = {
    selected: 'beam', tool: null, pointer: { x: 0, y: 0, down: false },
    ghost: null, grabbed: null, prevPointer: { x: 0, y: 0 },
  };
  let dragStart = null;

  function toLogical(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * FIELD.width,
      y: ((e.clientY - rect.top) / rect.height) * FIELD.height,
    };
  }

  function hitToolbar(p) {
    for (const b of toolbarLayout().parts) if (inside(b, p.x, p.y)) return { type: 'part', id: b.id };
    for (const b of toolbarLayout().tools) if (inside(b, p.x, p.y)) return { type: 'tool', id: b.id };
    for (const b of actionLayout(world.mode)) if (inside(b, p.x, p.y)) return { type: 'action', id: b.id };
    for (const b of modeTabLayout()) if (inside(b, p.x, p.y)) return { type: 'mode', id: b.id };
    return null;
  }

  function doAction(id) {
    if (id === 'pause') actions.onPause();
    else if (id === 'clear') actions.onClear();
    else if (id === 'roll') actions.onRoll();
    else if (id === 'quake') actions.onQuake();
    else if (id === 'wreck') actions.onWreck();
    else if (id === 'sound') actions.onMute();
  }

  function placeAt(p, q) {
    const id = input.selected;
    if (id === 'beam' || id === 'rope') {
      if (!q) return;
      const body = world.placePart(id, dragStart.x, dragStart.y, q.x, q.y);
      if (body) actions.onPlaced();
    } else {
      const body = world.placePart(id, p.x, p.y);
      if (body) actions.onPlaced();
    }
  }

  canvas.addEventListener('pointerdown', (e) => {
    const p = toLogical(e);
    input.pointer = { ...p, down: true };
    input.prevPointer = { ...p };
    canvas.setPointerCapture(e.pointerId);
    const hit = hitToolbar(p);
    if (hit) {
      if (hit.type === 'part') { input.selected = hit.id; input.tool = null; }
      else if (hit.type === 'tool') { input.tool = input.tool === hit.id ? null : hit.id; }
      else if (hit.type === 'action') doAction(hit.id);
      else if (hit.type === 'mode') actions.onMode(hit.id);
      return;
    }
    if (p.y > FIELD.toolbarY) return;
    if (input.tool === 'erase') { world.eraseAt(p.x, p.y); return; }
    if (input.tool === 'grab') {
      input.grabbed = world.grabAt(p.x, p.y);
      return;
    }
    if (input.selected === 'beam' || input.selected === 'rope') {
      dragStart = p;
      input.ghost = { part: input.selected, x: p.x, y: p.y, x2: p.x, y2: p.y, valid: false };
    } else {
      placeAt(p);
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    const p = toLogical(e);
    input.prevPointer = { ...input.pointer };
    input.pointer = { ...p, down: input.pointer.down };
    if (input.grabbed) {
      input.grabbed.x = p.x; input.grabbed.y = p.y;
      input.grabbed.px = input.prevPointer.x; input.grabbed.py = input.prevPointer.y;
    }
    if (dragStart && input.ghost) {
      const len = Math.hypot(p.x - dragStart.x, p.y - dragStart.y);
      input.ghost = { part: input.selected, x: dragStart.x, y: dragStart.y, x2: p.x, y2: p.y, valid: len >= 30 && len <= 320 };
    }
    if (input.tool === 'erase' && input.pointer.down) world.eraseAt(p.x, p.y);
  });

  canvas.addEventListener('pointerup', (e) => {
    const p = toLogical(e);
    input.pointer = { ...p, down: false };
    if (dragStart && input.ghost) placeAt(p, p);
    dragStart = null;
    input.ghost = null;
    input.grabbed = null;
  });

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const part = PARTS.find((p) => p.key === e.key);
    if (part) { input.selected = part.id; input.tool = null; return; }
    if (e.key === 'g' || e.key === 'G') { input.tool = input.tool === 'grab' ? null : 'grab'; return; }
    if (e.key === 'x' || e.key === 'X') { input.tool = input.tool === 'erase' ? null : 'erase'; return; }
    if (e.key === ' ') { e.preventDefault(); actions.onPause(); return; }
    if (e.key === 'r' || e.key === 'R') { actions.onReset(); return; }
    if (e.key === 'c' || e.key === 'C') { actions.onClear(); return; }
    if (e.key === 'm' || e.key === 'M') { actions.onMute(); return; }
    if (e.key === 'b' || e.key === 'B') { actions.onWreck(); return; }
    if (e.key === 'Enter') { actions.onRoll(); }
  });

  return input;
}
