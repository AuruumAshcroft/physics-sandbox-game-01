// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between three screens: title, play and
// paused; a win is a banner over play, not a screen of its own.
//
// ?seed=N fixes the random pattern. ?shot=cover|bridge|build|win (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import { createInput } from './input.js';
import { createRenderer, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createEffects } from './particles.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 7;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const audio = createAudio();
const effects = createEffects();
const world = createWorld(createRandom(seed), {
  onImpact(x, y, strength) {
    if (strength < 0.2) return;
    audio.thud(strength);
    effects.dust(x, y, Math.round(strength * 8));
  },
  onBoom(x, y) {
    audio.boom();
    effects.burst(x, y);
    world.shake = 14;
  },
  onWin() {
    audio.win();
    effects.confetti(640, 240, 90);
    saveBest(world.score);
  },
});

let screen = SCREEN_TITLE;
let best = readBest();
let paused = false;

// A click (or Space/Enter) on the title screen starts the game and eats the
// click, so it never also places a part. Registered before input's listeners.
canvas.addEventListener('pointerdown', (e) => {
  if (screen === SCREEN_TITLE) {
    screen = SCREEN_PLAY;
    announce('Playing. Build with the toolbar, or press Space to pause.');
    e.stopImmediatePropagation();
    e.preventDefault();
  }
});
window.addEventListener('keydown', (e) => {
  if (screen === SCREEN_TITLE && (e.key === ' ' || e.key === 'Enter')) {
    screen = SCREEN_PLAY;
    e.stopImmediatePropagation();
    e.preventDefault();
  }
});

const input = createInput(canvas, world, {
  onPause() {
    if (screen !== SCREEN_PLAY) return;
    paused = !paused;
    announce(paused ? 'Paused.' : 'Playing.');
  },
  onReset() { world.reset(world.mode); paused = false; screen = SCREEN_PLAY; announce('Challenge restarted.'); },
  onClear() {
    for (const body of [...world.engine.bodies]) {
      if (body.playerMade && body.cost) {
        world.engine.removeBody(body);
        world.budget += body.cost;
      }
    }
    announce('Cleared your parts. Budget refunded.');
  },
  onRoll() { world.rollRunner(); },
  onQuake() { world.quake(); },
  onWreck() {
    const x = input.pointer.x || 640;
    world.dropWreckBall(x);
    audio.pop();
  },
  onMute() { input.muted = !audio.toggle(); },
  onMode(mode) { world.reset(mode); paused = false; screen = SCREEN_PLAY; announce(`Mode: ${mode}.`); },
  onPlaced() { audio.pop(); },
});
input.muted = false;

const renderer = createRenderer(canvas);
renderer.resize();
window.addEventListener('resize', () => renderer.resize());

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}
function saveBest(value) {
  if (value <= best) return;
  best = value;
  try { window.localStorage.setItem(BEST_KEY, String(value)); } catch { /* storage off: best lasts this visit */ }
}

function announce(message) { status.textContent = message; }

function runShot(name) {
  let scene;
  try {
    scene = stageShot(name, world, input, effects);
  } catch (err) {
    window.__shotError = String(err && err.message ? err.message : err);
    return;
  }
  let painted = 0;
  function paint() {
    renderer.draw(world, input, effects, scene.screen, best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let accumulator = 0;
  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const running = screen === SCREEN_PLAY && !paused;
    while (accumulator >= STEP) {
      if (running) world.step(STEP, true);
      else world.step(STEP, false);
      effects.step(STEP);
      accumulator -= STEP;
    }
    renderer.draw(world, input, effects, paused ? SCREEN_PAUSED : screen, best);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) paused = true;
  });
  announce('Tumbleworks. Click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
