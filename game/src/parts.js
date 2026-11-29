// Part factories: each part is a body of verlet particles plus the drawing hints
// the renderer needs. A body also carries its kind, its cost, and (for bombs) a
// fuse. Static scenery (pedestals, the flag) is built the same way, pinned.
import { makeConstraint, makeParticle } from './physics.js';

let nextId = 1;

function boxBody(kind, cx, cy, w, h, opts = {}) {
  const hw = w / 2;
  const hh = h / 2;
  const m = opts.invMass ?? 1 / (w * h * 0.004);
  const pts = [
    makeParticle(cx - hw, cy - hh, m, 7),
    makeParticle(cx + hw, cy - hh, m, 7),
    makeParticle(cx + hw, cy + hh, m, 7),
    makeParticle(cx - hw, cy + hh, m, 7),
  ];
  const c = [];
  const link = (a, b, stiff = 1, breakAt = 0) => c.push(makeConstraint(pts[a], pts[b], stiff, breakAt));
  link(0, 1); link(1, 2); link(2, 3); link(3, 0); link(0, 2); link(1, 3);
  return { id: nextId += 1, kind, particles: pts, constraints: c, w, h, ...opts };
}

export function createBeam(x1, y1, x2, y2, endA = null, endB = null) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  const m = 1 / (20 + len * 0.05);
  // Small joint radius: a beam end must not stick up like a wall where a ball
  // rolls from a cliff onto the beam — it is a joint, not a ball.
  const a = endA ?? makeParticle(x1, y1, m, 4);
  const b = endB ?? makeParticle(x2, y2, m, 4);
  const body = {
    id: nextId += 1, kind: 'beam', particles: [a, b],
    constraints: [makeConstraint(a, b, 1, 1.12)], length: len,
  };
  return body;
}

export function createPlank(cx, cy) { return boxBody('plank', cx, cy, 110, 16); }
export function createCrate(cx, cy) { return boxBody('crate', cx, cy, 52, 52); }

export function createBall(cx, cy, heavy = false) {
  const r = heavy ? 26 : 17;
  const m = heavy ? 1 / 60 : 1 / 26;
  return {
    id: nextId += 1, kind: heavy ? 'wreckball' : 'ball',
    particles: [makeParticle(cx, cy, m, r)], constraints: [], radius: r, heavy,
  };
}

export function createWheel(cx, cy) {
  return {
    id: nextId += 1, kind: 'wheel',
    particles: [makeParticle(cx, cy, 1 / 30, 24)], constraints: [], radius: 24, spin: 0,
  };
}

export function createRope(points) {
  const particles = points.map(([x, y], i) => makeParticle(x, y, i === 0 ? 0 : 1 / 8, 4));
  const constraints = [];
  for (let i = 0; i + 1 < particles.length; i += 1) {
    constraints.push(makeConstraint(particles[i], particles[i + 1], 1, 0));
  }
  return { id: nextId += 1, kind: 'rope', particles, constraints };
}

export function createBomb(cx, cy) {
  const body = createBall(cx, cy);
  body.kind = 'bomb';
  body.fuse = 1.2;
  return body;
}

/** A pinned box: pedestals, bridge anchors and the goal flag's base. */
export function createStaticBox(cx, cy, w, h, kind = 'stone') {
  const body = boxBody(kind, cx, cy, w, h, { invMass: 0 });
  for (const p of body.particles) p.pinned = true;
  return body;
}

/** The golden crown: a small heavy ball with a star drawn on it. */
export function createCrown(cx, cy) {
  const body = createBall(cx, cy);
  body.kind = 'crown';
  body.radius = 20;
  body.particles[0].invMass = 1 / 34;
  body.particles[0].r = 20;
  return body;
}
