// The world: modes, goals, budget, bombs, and the scripted scenery each mode
// starts with. The physics engine owns the motion; this file owns the rules.
import { BUDGET, FIELD, MODES, PARTS } from './config.js';
import { createEngine, explode } from './physics.js';
import {
  createBall, createBeam, createBomb, createCrate, createCrown,
  createPlank, createRope, createStaticBox, createWheel,
} from './parts.js';

export const EVENT_WIN = 1;
export const EVENT_BOOM = 2;

const TOWER_X = 920;
const FLAG_X = 1150;
const WIN_X = 1050;
const GAP = { x0: 560, x1: 740 };

export function createWorld(random, hooks = {}) {
  const engine = createEngine();
  const world = {
    engine, mode: 'topple', budget: BUDGET.topple, score: 0, time: 0,
    won: false, winText: '', message: '', runner: null, crown: null,
    quakeAt: -1, shake: 0, placed: 0, reset, step, placePart, dropWreckBall,
    eraseAt, grabAt, rollRunner, quake, modeGoal, budgetLeft,
  };
  reset('topple');
  return world;

  function budgetLeft() { return world.budget; }
  function modeGoal() { return MODES[world.mode].goal; }

  function reset(mode) {
    world.mode = mode;
    world.budget = BUDGET[mode];
    world.score = 0;
    world.time = 0;
    world.won = false;
    world.winText = '';
    world.message = '';
    world.runner = null;
    world.crown = null;
    world.quakeAt = -1;
    world.shake = 0;
    world.placed = 0;
    engine.clear();
    engine.gaps = mode === 'bridge' ? [GAP] : [];
    if (mode === 'topple') buildToppleScene();
    else if (mode === 'bridge') buildBridgeScene();
    else buildFreeScene();
  }

  function buildToppleScene() {
    // A stone pedestal, then a tower of crates and planks, crowned in gold.
    engine.addBody(createStaticBox(TOWER_X, FIELD.groundY - 14, 260, 28, 'stone'));
    const stack = (x, y, w, h, kind) => {
      const b = kind === 'crate' ? createCrate(x, y) : createPlank(x, y);
      b.cost = 0; engine.addBody(b); return b;
    };
    stack(TOWER_X - 60, FIELD.groundY - 56, 52, 52, 'crate');
    stack(TOWER_X + 60, FIELD.groundY - 56, 52, 52, 'crate');
    stack(TOWER_X, FIELD.groundY - 96, 110, 16, 'plank');
    stack(TOWER_X - 60, FIELD.groundY - 132, 52, 52, 'crate');
    stack(TOWER_X + 60, FIELD.groundY - 132, 52, 52, 'crate');
    stack(TOWER_X, FIELD.groundY - 172, 110, 16, 'plank');
    stack(TOWER_X, FIELD.groundY - 208, 52, 52, 'crate');
    stack(TOWER_X, FIELD.groundY - 248, 110, 16, 'plank');
    world.crown = createCrown(TOWER_X, FIELD.groundY - 282);
    world.crown.cost = 0;
    engine.addBody(world.crown);
    world.message = 'Build a launcher — or drop wrecking balls (B) — and knock the crown down!';
  }

  function buildBridgeScene() {
    // Two cliffs with a gap between them; a runner ball waits on the left.
    engine.addBody(createStaticBox(300, FIELD.groundY - 14, 520, 28, 'stone'));
    engine.addBody(createStaticBox(1010, FIELD.groundY - 14, 500, 28, 'stone'));
    engine.addBody(createStaticBox(FLAG_X, FIELD.groundY - 44, 90, 16, 'wood'));
    // The runner waits at the cliff edge, so its launch hop lands on the bridge.
    world.runner = createBall(460, FIELD.groundY - 46);
    world.runner.kind = 'runner';
    world.runner.cost = 0;
    world.runner.particles[0].pinned = true; // held until ROLL
    engine.addBody(world.runner);
    world.message = 'Build a bridge over the gap, then press ROLL!';
  }

  function buildFreeScene() {
    engine.addBody(createStaticBox(240, FIELD.groundY - 14, 200, 28, 'stone'));
    const b1 = createCrate(240, FIELD.groundY - 56); b1.cost = 0; engine.addBody(b1);
    const b2 = createPlank(240, FIELD.groundY - 96); b2.cost = 0; engine.addBody(b2);
    world.message = 'Free build! Stack high, then press QUAKE to test your tower.';
  }

  /** A beam end near another beam's end joins that joint: shared particle. */
  function snapBeamEnd(x, y) {
    for (const body of engine.bodies) {
      if (body.kind !== 'beam') continue;
      for (const p of body.particles) {
        if (Math.hypot(p.x - x, p.y - y) < 16) return p;
      }
    }
    return null;
  }

  function placePart(id, x, y, x2, y2) {
    const def = PARTS.find((p) => p.id === id);    if (!def || world.budget < def.cost) return null;
    if (y > FIELD.groundY + 4 || y < 70) return null;
    let body = null;
    if (id === 'beam') {
      const len = Math.hypot(x2 - x, y2 - y);
      if (len < 30 || len > 320) return null;
      if (y2 > FIELD.groundY + 4 || y2 < 70) return null;
      const snapA = snapBeamEnd(x, y);
      let snapB = snapBeamEnd(x2, y2);
      if (snapB === snapA) snapB = null;
      body = createBeam(x, y, x2, y2, snapA, snapB);
    } else if (id === 'plank') body = createPlank(x, y);
    else if (id === 'ball') body = createBall(x, y);
    else if (id === 'wheel') body = createWheel(x, y);
    else if (id === 'crate') body = createCrate(x, y);
    else if (id === 'bomb') body = createBomb(x, y);
    else if (id === 'rope') {
      const n = Math.max(2, Math.floor(Math.hypot(x2 - x, y2 - y) / 22));
      const pts = [];
      for (let i = 0; i <= n; i += 1) pts.push([x + ((x2 - x) * i) / n, y + ((y2 - y) * i) / n]);
      body = createRope(pts);
    }
    if (!body) return null;
    body.cost = def.cost;
    body.playerMade = true;
    world.budget -= def.cost;
    world.placed += 1;
    engine.addBody(body);
    return body;
  }

  function dropWreckBall(x) {
    const ball = createBall(Math.max(60, Math.min(FIELD.width - 60, x)), 70, true);
    ball.cost = 0;
    ball.playerMade = true;
    engine.addBody(ball);
    return ball;
  }

  function eraseAt(x, y) {
    let best = null;
    let bestD = 34;
    for (const body of engine.bodies) {
      if (body.cost === 0 && !body.playerMade) continue;
      for (const p of body.particles) {
        const d = Math.hypot(p.x - x, p.y - y);
        if (d < bestD) { bestD = d; best = body; }
      }
    }
    if (!best) return false;
    engine.removeBody(best);
    if (best.cost) world.budget = Math.min(BUDGET[world.mode], world.budget + best.cost);
    return true;
  }

  function grabAt(x, y) {
    let best = null;
    let bestD = 30;
    for (const body of engine.bodies) {
      for (const p of body.particles) {
        if (p.pinned) continue;
        const d = Math.hypot(p.x - x, p.y - y);
        if (d < bestD) { bestD = d; best = p; }
      }
    }
    return best;
  }

  function rollRunner() {
    if (world.mode !== 'bridge') return;
    if (!world.runner) {
      world.runner = createBall(460, FIELD.groundY - 46);
      world.runner.kind = 'runner';
      world.runner.cost = 0;
      engine.addBody(world.runner);
    }
    world.runner.particles[0].pinned = false;
    // A launch shove with a little hop, so the ball clears the bridge's end
    // joint and lands on the beams instead of bouncing off it. Verlet velocity
    // is per substep (120/s): 3.5 px a substep is ~420 px/s, 2 px up ~240 px/s.
    world.runner.particles[0].px = world.runner.particles[0].x - 3.5;
    world.runner.particles[0].py = world.runner.particles[0].y + 2;
    world.message = 'Rolling! Get the ball to the flag!';
  }

  function quake() {
    if (world.mode !== 'free') return;
    world.quakeAt = world.time;
    explode(engine, FIELD.width / 2, FIELD.groundY - 10, 900, 260);
    world.shake = 10;
    world.message = 'QUAKE! How much of your tower is still standing?';
  }

  function step(dt, running) {
    world.time += dt;
    if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 30);
    if (running) {
      engine.step(dt, (x, y, s) => hooks.onImpact && hooks.onImpact(x, y, s));
      // Bombs tick and blow.
      for (const body of [...engine.bodies]) {
        if (body.kind === 'bomb') {
          body.fuse -= dt;
          if (body.fuse <= 0) {
            const p = body.particles[0];
            engine.removeBody(body);
            explode(engine, p.x, p.y, 190, 520);
            if (hooks.onBoom) hooks.onBoom(p.x, p.y);
          }
        }
      }
      // Anything that fell into the pit is gone.
      for (const body of [...engine.bodies]) {
        const cy = body.particles.reduce((s, p) => s + p.y, 0) / body.particles.length;
        if (cy > FIELD.height + 40) {
          if (body === world.runner) {
            world.message = 'The ball fell in the gap! Press ROLL to try again.';
            world.runner = null;
          }
          engine.removeBody(body);
        }
      }
      checkGoals();
    }
  }

  function checkGoals() {
    if (world.won) return;
    if (world.mode === 'topple' && world.crown) {
      const c = world.crown.particles[0];
      if (c.y > FIELD.groundY - 34 || Math.abs(c.x - TOWER_X) > 230) {
        world.won = true;
        world.score += 100 + world.budget;
        world.winText = 'CROWN TOPPLED!  +100 pts';
        if (hooks.onWin) hooks.onWin();
      }
    } else if (world.mode === 'bridge' && world.runner) {
      const r = world.runner.particles[0];
      if (r.x > WIN_X && r.y < FIELD.groundY - 10) {
        world.won = true;
        world.score += 100 + world.budget;
        world.winText = 'BRIDGE CROSSED!  +100 pts';
        if (hooks.onWin) hooks.onWin();
      }
    }
  }
}
