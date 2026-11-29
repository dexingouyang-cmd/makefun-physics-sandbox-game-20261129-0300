// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The
// game moves between three screens: title, play and paused.
//
// ?seed=N fixes the random pattern. ?shot=start|play|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
// Sound is synthesized with WebAudio — no audio files, no network.

import { BEST_KEY, GRAVITY, STEP, WIND } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import { ACTION_CLEAR, ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESET, createInput } from './input.js';
import { createRenderer, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

let muted = false;
let audio = null;
let lastBlip = 0;

function blip(speed) {
  if (muted || speed < 8) return;
  const now = performance.now();
  if (now - lastBlip < 90) return;
  lastBlip = now;
  try {
    audio = audio ?? new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') void audio.resume();
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = 'sine';
    osc.frequency.value = 140 + Math.min(420, speed * 22);
    gain.gain.setValueAtTime(0.08, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.09);
    osc.connect(gain).connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + 0.1);
  } catch {
    // Audio is decoration: a blocked context never stops the game.
  }
}

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, Math.max(scene.best, readBest()), { x: -100, y: -100, down: false }, muted);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    screen = SCREEN_PLAY;
    announce('Playing. Knock all three stars loose.');
  }

  input.on({
    onTool: (id) => { world.selectTool(id); announce(`Tool: ${id}.`); },
    onPreset: (id) => {
      world.reset();
      world.buildPreset(id);
      screen = SCREEN_PLAY;
      announce(`Scene: ${id}.`);
    },
    onGravity: () => {
      const order = ['low', 'normal', 'high'];
      world.state.gravity = order[(order.indexOf(world.state.gravity) + 1) % order.length];
    },
    onWind: () => {
      const order = ['off', 'right', 'left'];
      world.state.wind = order[(order.indexOf(world.state.wind) + 1) % order.length];
    },
    onMute: () => { muted = !muted; },
    onPause: () => {
      if (screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; announce('Paused.'); }
      else if (screen === SCREEN_PAUSED) { screen = SCREEN_PLAY; announce('Playing.'); }
    },
    onClear: () => { world.reset(); screen = SCREEN_PLAY; announce('Yard cleared.'); },
  });

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && screen === SCREEN_TITLE) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; announce('Paused.'); }
    else if (actions & ACTION_PAUSE && screen === SCREEN_PAUSED) { screen = SCREEN_PLAY; announce('Playing.'); }
    if (actions & ACTION_CLEAR) { world.reset(); screen = SCREEN_PLAY; }
    if (actions & ACTION_RESET) { world.reset(); world.buildSceneAll(); screen = SCREEN_PLAY; }
  }

  function step() {
    const press = input.takePress();
    const action = screen === SCREEN_PLAY
      ? {
        tool: world.state.tool,
        x: press ? press.x : input.pointer.x,
        y: press ? press.y : input.pointer.y,
        down: input.pointer.down,
        pressed: press !== null,
      }
      : null;
    const impacts = world.step(STEP, action);
    for (const hit of impacts) blip(hit.speed);
    if (world.state.score > best) { best = world.state.score; saveBest(best); }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) { step(); accumulator -= STEP; }
    } else {
      accumulator = 0;
      input.takePress(); // a press off-screen never fires when play resumes
      if (screen === SCREEN_TITLE) world.step(STEP, null);
    }
    renderer.draw(world, screen, best, input.pointer, muted);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; announce('Paused.'); }
  });

  world.buildSceneAll();
  announce('Tumble Yard. Pick a tool, then drag in the yard. Press Space to play.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
