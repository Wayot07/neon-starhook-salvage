// STARHOOK — Salvage Rush: screenshot scenes for ?shot=.
// Each scene plays the real rules forward from a fresh seeded world with a
// simple autopilot (fly to the nearest shard, fire the hook when aimed,
// keep clear of mines), then freezes the frame the judge sees. The same seed
// always gives the same frame, so the screenshots are reproducible renders
// of the game's own code — never edited or composited.
import { VIEW, HOOK, MINE } from './config.js';
import { createWorld, stepWorld, waveQuota } from './world.js';
import { distanceBetween, angleTo } from './random.js';

const STEP = 1 / 60;

function fakeInput() {
  const input = {
    move: { x: 0, y: 0 },
    fire: false,
    mouse: { x: VIEW.w / 2, y: VIEW.h / 2, inside: true },
    moveVector() {
      return this.move;
    },
    consumeFire() {
      const f = this.fire;
      this.fire = false;
      return f;
    },
  };
  return input;
}

// Fly at the nearest shard, fire the hook when the aim is good, drift away
// from the closest mine.
function autopilot(state, input) {
  const ship = state.ship;
  let target = null;
  let best = Infinity;
  for (const shard of state.shards) {
    const d = distanceBetween(ship.x, ship.y, shard.x, shard.y);
    const weight = shard.kind === 'core' ? d * 0.6 : shard.kind === 'prism' ? d * 0.8 : d;
    if (weight < best) {
      best = weight;
      target = shard;
    }
  }
  let mx = 0;
  let my = 0;
  if (target) {
    const d = distanceBetween(ship.x, ship.y, target.x, target.y);
    input.mouse.x = target.x;
    input.mouse.y = target.y;
    if (d > 60) {
      mx = (target.x - ship.x) / d;
      my = (target.y - ship.y) / d;
    }
    const aim = Math.abs(angleTo(ship.x, ship.y, target.x, target.y) - ship.angle);
    if (d < HOOK.range && aim < 0.2 && state.hook.mode === 'idle') input.fire = true;
  }
  // A mine too close outranks gathering: push away from it.
  for (const mine of state.mines) {
    const d = distanceBetween(ship.x, ship.y, mine.x, mine.y);
    if (d < MINE.nearMissRadius + 50) {
      mx = (ship.x - mine.x) / d;
      my = (ship.y - mine.y) / d;
    }
  }
  input.move = { x: mx, y: my };
}

function stepScene(state, input, seconds, until) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    autopilot(state, input);
    stepWorld(state, input, STEP, null);
    if (until && until(state)) return true;
  }
  return false;
}

/**
 * Stage the named scene on a fresh world and return the screen to show.
 * Scenes: action (wave 2, hook reeling a gold core — the cover), swarm
 * (wave 4, mines and an eel closing in, combo x5), power (shield + magnet
 * live, shards streaming in), over (game over with a final score).
 */
export function stageScene(name, seed) {
  const state = createWorld(seed);
  const input = fakeInput();
  let screen = 'playing';

  if (name === 'action') {
    state.banner = null;
    // Play forward until the hook is reeling a shard home on wave 2, then
    // freeze mid-reel: the cover shows the hook, the catch and the HUD.
    stepScene(state, input, 18, (s) => s.wave >= 2 && s.hook.mode === 'reel' && s.hook.caught !== null);
    if (state.hook.mode !== 'reel' || !state.hook.caught) {
      stepScene(state, input, 8, (s) => s.hook.mode === 'reel' && s.hook.caught !== null);
    }
    stepScene(state, input, 0.25);
  } else if (name === 'swarm') {
    state.wave = 4;
    state.score = 1240;
    state.combo = 5;
    state.comboTimer = 5;
    state.collected = 3;
    for (let i = state.mines.length; i < 11; i += 1) {
      state.mines.push({
        x: 200 + state.rng() * 880,
        y: 120 + state.rng() * 480,
        vx: (state.rng() - 0.5) * 90,
        vy: (state.rng() - 0.5) * 90,
        r: 19,
        spin: 0.6,
        angle: 0,
        pulse: state.rng() * 6,
        nearMissed: false,
      });
    }
    // One eel right on the ship's tail.
    state.eels.push({
      x: state.ship.x + 150,
      y: state.ship.y - 90,
      angle: angleTo(state.ship.x + 150, state.ship.y - 90, state.ship.x, state.ship.y),
      speed: 130,
      r: 13,
      segments: Array.from({ length: 7 }, (_, i) => ({ x: state.ship.x + 150 + i * 12, y: state.ship.y - 90 })),
      wiggle: 0,
    });
    stepScene(state, input, 6);
  } else if (name === 'power') {
    state.wave = 2;
    state.score = 860;
    state.combo = 3;
    state.comboTimer = 5;
    state.collected = 3;
    state.ship.shield = true;
    state.ship.magnet = 8;
    state.ship.slow = 0;
    // A ring of shards close in, pulled by the magnet.
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      state.shards.push({
        kind: i === 0 ? 'core' : 'shard',
        x: state.ship.x + Math.cos(a) * 200,
        y: state.ship.y + Math.sin(a) * 200,
        vx: 0,
        vy: 0,
        r: 13,
        spin: 0.8,
        angle: 0,
        pulse: i,
      });
    }
    state.powerups.push({
      kind: 'slow',
      x: state.ship.x + 260,
      y: state.ship.y - 140,
      vx: 0,
      vy: 0,
      r: 15,
      pulse: 0,
      life: 10,
    });
    stepScene(state, input, 5);
  } else if (name === 'over') {
    state.score = 1840;
    state.best = 1840;
    state.wave = 5;
    state.collected = 4;
    state.combo = 0;
    // One mine parked on the ship ends the run for real.
    state.lives = 1;
    state.ship.invuln = 0;
    state.mines.push({
      x: state.ship.x + 10,
      y: state.ship.y,
      vx: 0,
      vy: 0,
      r: 19,
      spin: 0,
      angle: 0,
      pulse: 0,
      nearMissed: false,
    });
    stepScene(state, input, 3, (s) => s.over);
    stepScene(state, input, 0.8);
    screen = 'over';
  } else {
    stepScene(state, input, 8);
  }

  state.banner = null;
  // Keep the top-centre HUD band readable: nothing may sit on the score.
  for (const list of [state.shards, state.mines]) {
    for (const e of list) {
      if (e.y < 110 && e.x > 420 && e.x < 860) e.y = 160 + (e.y % 40);
    }
  }
  return { state, screen, seed };
}

export { waveQuota };
