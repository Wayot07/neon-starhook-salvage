// STARHOOK — Salvage Rush: the entry point. One file, one job: the game
// loop, the title / playing / paused / game-over state machine, and the
// ?shot= mode the screenshots are taken from. The rules live in world.js,
// the drawing in render.js.
import { VIEW, KEYS } from './config.js';
import { createWorld, stepWorld } from './world.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { render } from './render.js';
import { stageScene } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

function fitCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = VIEW.w * dpr;
  canvas.height = VIEW.h * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  // The canvas element itself is sized by CSS to the window; the game draws
  // in a fixed 1280x720 logical space, letterboxed by the browser.
}
fitCanvas();
window.addEventListener('resize', fitCanvas);

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') ?? 1) || 1;

const audio = createAudio();
const input = createInput(canvas);

let state;
let screen;

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

function newRun() {
  state = createWorld(seed);
  screen = 'title';
  announce('STARHOOK Salvage Rush. Click to start. Hook the cargo, dodge the mines.');
}

if (shotName) {
  // Screenshot mode: stage one frozen scene, render it once, signal ready.
  // No audio, no input, no loop — one deterministic frame.
  const staged = stageScene(shotName, seed);
  state = staged.state;
  screen = staged.screen;
  render(ctx, state, screen);
  window.__shotReady = true;
  window.__game = {
    state: () => state,
    screen: () => screen,
  };
} else {
  newRun();
  window.__game = {
    state: () => state,
    screen: () => screen,
    start: () => {
      if (screen === 'title') {
        screen = 'playing';
        audio.unlock();
      }
    },
  };

  let last = performance.now();
  let pHeld = false;
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const pDown = input.isDown(KEYS.pause[0]);
    const pPressed = pDown && !pHeld;
    pHeld = pDown;
    if (screen === 'title') {
      state.time += dt;
      if (input.consumeFire() || input.consumeAnyKey()) {
        audio.unlock();
        screen = 'playing';
        announce('Playing. Score at the top, lives top left, wave top right.');
      }
    } else if (screen === 'playing') {
      if (pPressed) {
        screen = 'paused';
        announce('Paused.');
      } else {
        stepWorld(state, input, dt, audio);
        if (state.over) {
          screen = 'over';
          announce(`Game over. Final score ${state.score}. Press R or click to play again.`);
        }
      }
    } else if (screen === 'paused') {
      if (pPressed) {
        screen = 'playing';
        announce('Resumed.');
      }
    } else if (screen === 'over') {
      state.time += dt;
      stepWorld(state, input, dt, audio);
      if (input.isDown(KEYS.restart[0]) || input.consumeFire()) {
        newRun();
        screen = 'playing';
        audio.unlock();
        announce('Playing. Score at the top, lives top left, wave top right.');
      }
    }
    render(ctx, state, screen);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}
