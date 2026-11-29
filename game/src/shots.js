// The screenshot scenes behind ?shot=cover|bridge|build|win. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, so the frame
// is what a short game really looks like — and the same seed always gives the
// same frame.
import { FIELD, STEP } from './config.js';
import { SCREEN_PLAY } from './render.js';

/** Step the world `seconds` forward with physics running. */
function playFor(world, effects, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    world.step(STEP, true);
    effects.step(STEP);
  }
}

export function stageShot(name, world, input, effects) {
  if (name === 'bridge') return stageBridge(world, effects);
  if (name === 'build') return stageBuild(world, input, effects);
  if (name === 'win') return stageWin(world, effects);
  return stageCover(world, effects);
}

/** Cover: a wrecking ball smashes into the crown's tower mid-collapse. */
function stageCover(world, effects) {
  world.reset('topple');
  // A leaning launcher of beams against the pedestal, and a bomb at its foot.
  world.placePart('beam', 700, FIELD.groundY, 850, 500);
  world.placePart('beam', 850, 500, 920, 420);
  world.placePart('bomb', 820, FIELD.groundY - 20);
  // The wrecking ball, hurled at the tower from the left.
  const ball = world.dropWreckBall(600);
  const p = ball.particles[0];
  // Verlet velocity is per substep (120/s): 4.2 px a substep is ~500 px/s.
  p.px = p.x - 4.2;
  playFor(world, effects, 0.85);
  effects.dust(920, 480, 10);
  return { screen: SCREEN_PLAY };
}

/** Bridge: a beam bridge spans the gap and the runner ball rolls across it. */
function stageBridge(world, effects) {
  world.reset('bridge');
  // One rigid beam spans the gap; its left end runs well onto the cliff, so the
  // ball meets the beam's top surface (and hops on) instead of its end joint.
  world.placePart('beam', 500, 600, 760, 600);
  world.rollRunner();
  playFor(world, effects, 2.1);
  return { screen: SCREEN_PLAY };
}

/** Build: a half-finished crane in free build, with a beam ghost preview. */
function stageBuild(world, input, effects) {
  world.reset('free');
  // A stable A-frame crane: two beams in a triangle, a plank deck on the apex.
  world.placePart('beam', 300, FIELD.groundY, 400, 420);
  world.placePart('beam', 500, FIELD.groundY, 400, 420);
  world.placePart('plank', 400, 404);
  world.placePart('crate', 520, FIELD.groundY - 30);
  world.placePart('crate', 520, FIELD.groundY - 86);
  world.placePart('wheel', 700, FIELD.groundY - 26);
  world.placePart('ball', 760, FIELD.groundY - 20);
  input.selected = 'beam';
  input.ghost = { part: 'beam', x: 400, y: 420, x2: 540, y2: 300, valid: true };
  playFor(world, effects, 0.6);
  return { screen: SCREEN_PLAY };
}

/** Win: the crown lies on the ground, confetti in the air, banner up. */
function stageWin(world, effects) {
  world.reset('topple');
  const crown = world.crown.particles[0];
  crown.x = 740; crown.y = FIELD.groundY - 24; crown.px = 740; crown.py = FIELD.groundY - 24;
  world.placePart('crate', 980, FIELD.groundY - 30);
  world.placePart('plank', 1040, FIELD.groundY - 12);
  const ball = world.dropWreckBall(620);
  ball.particles[0].y = FIELD.groundY - 30;
  ball.particles[0].py = FIELD.groundY - 30;
  ball.particles[0].px = ball.particles[0].x;
  playFor(world, effects, 0.8);
  world.won = true;
  world.winText = 'CROWN TOPPLED!  +100 pts';
  world.score = 160;
  effects.confetti(640, 260, 90);
  effects.step(0.4);
  return { screen: SCREEN_PLAY };
}
