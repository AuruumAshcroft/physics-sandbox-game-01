// A small verlet physics engine: points with mass, distance constraints between
// them, and circle collisions. Boxes and planks are four corner points held rigid
// by edge and diagonal constraints; beams are two points and one constraint; balls
// and wheels are a single heavy point with a radius. Constraints can snap when
// stretched too far, which is how towers collapse.
import { FIELD, GRAVITY } from './config.js';

const ITERATIONS = 4;
const SUBSTEPS = 2;

export function makeParticle(x, y, invMass, radius) {
  return { x, y, px: x, py: y, invMass, r: radius, pinned: invMass === 0 };
}

export function makeConstraint(a, b, stiff = 1, breakAt = 0) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return { a, b, rest: Math.hypot(dx, dy), stiff, breakAt, broken: false };
}

export function createEngine() {
  const bodies = [];
  const engine = { bodies, gaps: [], step, addBody, removeBody, clear };
  return engine;

  function addBody(body) { bodies.push(body); return body; }
  function removeBody(body) {
    const i = bodies.indexOf(body);
    if (i >= 0) bodies.splice(i, 1);
  }
  function clear() { bodies.length = 0; }

  function step(dt, onImpact) {
    const h = dt / SUBSTEPS;
    for (let s = 0; s < SUBSTEPS; s += 1) {
      integrate(h);
      for (let i = 0; i < ITERATIONS; i += 1) solveConstraints();
      collide(h, onImpact);
    }
  }

  function integrate(h) {
    for (const body of bodies) {
      for (const p of body.particles) {
        if (p.pinned) continue;
        const vx = (p.x - p.px) * 0.999;
        const vy = (p.y - p.py) * 0.999;
        p.px = p.x; p.py = p.y;
        p.x += vx;
        p.y += vy + GRAVITY * h * h;
      }
    }
  }

  function solveConstraints() {
    for (const body of bodies) {
      for (const c of body.constraints) {
        if (c.broken) continue;
        const dx = c.b.x - c.a.x;
        const dy = c.b.y - c.a.y;
        const dist = Math.hypot(dx, dy) || 0.0001;
        if (c.breakAt > 0 && dist > c.rest * c.breakAt) { c.broken = true; continue; }
        const diff = (dist - c.rest) / dist;
        const w = c.a.invMass + c.b.invMass;
        if (w === 0) continue;
        const k = c.stiff * 0.5;
        const ox = dx * diff * k;
        const oy = dy * diff * k;
        const wa = c.a.invMass / w;
        const wb = c.b.invMass / w;
        if (!c.a.pinned) { c.a.x += ox * wa * 2; c.a.y += oy * wa * 2; }
        if (!c.b.pinned) { c.b.x -= ox * wb * 2; c.b.y -= oy * wb * 2; }
      }
    }
  }

  function collide(h, onImpact) {
    // Every live particle against the ground, the walls, and every other particle.
    const all = [];
    const owner = new Map();
    for (const body of bodies) {
      if (body.dead) continue;
      for (const p of body.particles) { all.push(p); owner.set(p, body); }
    }
    for (const p of all) {
      if (p.pinned) continue;
      const inGap = engine.gaps.some((g) => p.x > g.x0 && p.x < g.x1);
      if (!inGap && p.y + p.r > FIELD.groundY) {
        const impact = Math.abs((p.y - p.py) / h);
        if (impact > 260 && onImpact) onImpact(p.x, FIELD.groundY, Math.min(1, impact / 900));
        p.y = FIELD.groundY - p.r;
        p.px = p.x - (p.x - p.px) * 0.4; // ground friction
      }
      if (p.x - p.r < 6) { p.x = 6 + p.r; }
      if (p.x + p.r > FIELD.width - 6) { p.x = FIELD.width - 6 - p.r; }
      if (p.y - p.r < 6) { p.y = 6 + p.r; }
    }
    for (let i = 0; i < all.length; i += 1) {
      const a = all[i];
      for (let j = i + 1; j < all.length; j += 1) {
        const b = all[j];
        if (a.pinned && b.pinned) continue;
        // A box's corner particles are vertices of a solid, not balls: face and
        // edge collision (below) already rests things on them, and the corner
        // spheres would bump a beam end off a cliff edge. Skip them here.
        const ka = owner.get(a).kind;
        const kb = owner.get(b).kind;
        if (ka === 'plank' || ka === 'crate' || ka === 'stone' || ka === 'wood') continue;
        if (kb === 'plank' || kb === 'crate' || kb === 'stone' || kb === 'wood') continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const min = a.r + b.r;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min || d2 === 0) continue;
        const dist = Math.sqrt(d2);
        // Cap one substep's push: a deep first-frame overlap (a part placed
        // resting on another) must settle over a few steps, not explode upward —
        // a verlet position change is a velocity change.
        const push = Math.min(4, min - dist) / dist;
        const w = a.invMass + b.invMass;
        if (w === 0) continue;
        const wa = a.invMass / w;
        const wb = b.invMass / w;
        a.x -= dx * push * wa; a.y -= dy * push * wa;
        b.x += dx * push * wb; b.y += dy * push * wb;
      }
    }
    collideSegments(all, owner);
  }

  // Particles against the solid edges of other bodies, so a ball can roll along
  // a beam, a plank can rest on a cliff, and boxes stack on faces, not corners.
  // Boxes are also solid inside: a particle that sinks into one is pushed out
  // along the smallest penetration axis, so nothing can tunnel through a cliff.
  function collideSegments(all, owner) {
    const segments = [];
    const boxes = [];
    for (const body of bodies) {
      if (body.dead) continue;
      const pts = body.particles;
      if (body.kind === 'beam') segments.push({ body, a: pts[0], b: pts[1], r: 6 });
      else if (body.kind === 'plank' || body.kind === 'crate' || body.kind === 'stone' || body.kind === 'wood') {
        for (let i = 0; i < 4; i += 1) {
          segments.push({ body, a: pts[i], b: pts[(i + 1) % 4], r: 3 });
        }
        boxes.push(body);
      } else if (body.kind === 'rope') {
        for (let i = 0; i + 1 < pts.length; i += 1) segments.push({ body, a: pts[i], b: pts[i + 1], r: 2 });
      }
    }
    for (const p of all) {
      if (p.pinned) continue;
      for (const box of boxes) {
        if (box.particles.includes(p)) continue;
        pushOutOfBox(p, box, owner.get(p));
      }
    }
    if (segments.length === 0) return;
    for (const p of all) {
      if (p.pinned) continue;
      for (const s of segments) {
        if (s.body.particles.includes(p)) continue;
        const abx = s.b.x - s.a.x;
        const aby = s.b.y - s.a.y;
        const len2 = abx * abx + aby * aby;
        if (len2 === 0) continue;
        let t = ((p.x - s.a.x) * abx + (p.y - s.a.y) * aby) / len2;
        t = Math.max(0, Math.min(1, t));
        const qx = s.a.x + abx * t;
        const qy = s.a.y + aby * t;
        let dx = p.x - qx;
        let dy = p.y - qy;
        let dist = Math.hypot(dx, dy);
        const min = p.r + s.r;
        if (dist >= min) continue;
        if (dist < 0.001) { dx = -aby; dy = abx; dist = Math.hypot(dx, dy); }
        const nx = dx / dist;
        const ny = dy / dist;
        // Cap one substep's correction (see the particle pass above).
        const pen = Math.min(1.5, min - dist);
        const w = p.invMass + 0.5 * (s.a.invMass + s.b.invMass);
        if (w === 0) continue;
        const share = p.invMass / w;
        // A positional correction must not become velocity: keep the particle's
        // velocity as it was, then let friction damp its tangential part.
        const pvx = p.x - p.px;
        const pvy = p.y - p.py;
        p.x += nx * pen * share;
        p.y += ny * pen * share;
        p.px = p.x - pvx;
        p.py = p.y - pvy;
        applySurfaceFriction(p, nx, ny, pen, owner.get(p));
        const pushA = pen * (1 - share) * 0.5;
        if (!s.a.pinned) {
          const avx = s.a.x - s.a.px;
          const avy = s.a.y - s.a.py;
          s.a.x -= nx * pushA; s.a.y -= ny * pushA;
          s.a.px = s.a.x - avx; s.a.py = s.a.y - avy;
        }
        if (!s.b.pinned) {
          const bvx = s.b.x - s.b.px;
          const bvy = s.b.y - s.b.py;
          s.b.x -= nx * pushA; s.b.y -= ny * pushA;
          s.b.px = s.b.x - bvx; s.b.py = s.b.y - bvy;
        }
      }
    }
  }

  /** Push a particle out of a box it has sunk into, along the least deep axis. */
  function pushOutOfBox(p, box, pBody) {
    const pts = box.particles;
    const cx = (pts[0].x + pts[1].x + pts[2].x + pts[3].x) / 4;
    const cy = (pts[0].y + pts[1].y + pts[2].y + pts[3].y) / 4;
    const angle = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x);
    const cos = Math.cos(-angle);
    const sin = Math.sin(-angle);
    const dx = p.x - cx;
    const dy = p.y - cy;
    const lx = dx * cos - dy * sin;
    const ly = dx * sin + dy * cos;
    const hx = box.w / 2 + p.r;
    const hy = box.h / 2 + p.r;
    if (Math.abs(lx) >= hx || Math.abs(ly) >= hy) return;
    const penX = hx - Math.abs(lx);
    const penY = hy - Math.abs(ly);
    const cap = 1.5;
    // Like the segment push, a correction here keeps the velocity it had.
    const pvx = p.x - p.px;
    const pvy = p.y - p.py;
    if (penX < penY) {
      const push = Math.min(cap, penX) * Math.sign(lx);
      p.x += Math.cos(angle) * push;
      p.y += Math.sin(angle) * push;
      p.px = p.x - pvx;
      p.py = p.y - pvy;
      applySurfaceFriction(p, Math.cos(angle) * Math.sign(lx), Math.sin(angle) * Math.sign(lx), push, pBody);
    } else {
      const push = Math.min(cap, penY) * Math.sign(ly);
      p.x += -Math.sin(angle) * push;
      p.y += Math.cos(angle) * push;
      p.px = p.x - pvx;
      p.py = p.y - pvy;
      applySurfaceFriction(p, -Math.sin(angle) * Math.sign(ly), Math.cos(angle) * Math.sign(ly), push, pBody);
    }
  }

  /**
   * Friction proportional to the normal push, past a resting threshold: a gentle
   * rest (a ball rolling on a cliff) barely slows anything, a hard shove grips —
   * so a ball keeps rolling while a beam end that is being shoved sideways stops
   * creeping along its support. Flat parts (beams, boxes) also get a small base
   * grip, since their faces rest on surfaces; round parts roll on with none.
   */
  function applySurfaceFriction(p, nx, ny, pen, pBody) {
    const round = !pBody || pBody.kind === 'ball' || pBody.kind === 'wheel' || pBody.kind === 'runner' || pBody.kind === 'bomb' || pBody.kind === 'crown' || pBody.kind === 'wreckball';
    const grip = Math.min(0.5, Math.max(0, Math.abs(pen) - 0.5) * 0.15 + (round ? 0 : 0.12));
    const vx = p.x - p.px;
    const vy = p.y - p.py;
    let vn = vx * nx + vy * ny;
    // A surface stops what falls onto it: kill inward normal velocity, so a
    // fast ball lands on a beam instead of tunnelling through it. A hard hit
    // bounces a little; a gentle rest just stops sinking.
    if (vn < 0) vn = vn < -200 ? -vn * 0.3 : 0;
    if (grip <= 0 && vn === vx * nx + vy * ny) return;
    const tx = vx - (vx * nx + vy * ny) * nx;
    const ty = vy - (vx * nx + vy * ny) * ny;
    p.px = p.x - (vn * nx + tx * (1 - grip));
    p.py = p.y - (vn * ny + ty * (1 - grip));
  }
}

/** Apply an outward shove to every particle near (x, y): bombs and quakes. */
export function explode(engine, x, y, radius, power) {
  for (const body of engine.bodies) {
    for (const p of body.particles) {
      if (p.pinned) continue;
      const dx = p.x - x;
      const dy = p.y - y;
      const d = Math.hypot(dx, dy) || 1;
      if (d > radius) continue;
      const fall = 1 - d / radius;
      const kick = power * fall;
      p.px -= (dx / d) * kick * 0.016;
      p.py -= (dy / d) * kick * 0.016 - kick * 0.008;
    }
  }
}
