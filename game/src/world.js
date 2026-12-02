// STARHOOK — Salvage Rush: the simulation. One file, one job: every entity,
// the hook, the combo, the waves, collisions and scoring. Rendering lives in
// render.js; this file only moves numbers and decides what happened.
import {
  VIEW, SHIP, HOOK, SHARD, MINE, EEL, POWERUP, WAVES, LIVES,
  COMBO_MAX, COMBO_WINDOW, COLORS,
} from './config.js';
import { mulberry32, range, pick, clampNumber, distanceBetween, angleTo, turnToward } from './random.js';

export function waveQuota(wave) {
  return WAVES.quotaBase + (wave - 1) * WAVES.quotaPerWave;
}

export function mineTarget(wave) {
  return Math.min(WAVES.minesMax, WAVES.minesBase + (wave - 1) * WAVES.minesPerWave);
}

export function eelTarget(wave) {
  if (wave < EEL.firstWave) return 0;
  return Math.min(WAVES.eelMax, WAVES.eelBase + (wave - EEL.firstWave + 1) * WAVES.eelPerWave);
}

export function createWorld(seed = 1) {
  const rng = mulberry32(seed);
  const stars = [];
  for (let i = 0; i < 130; i += 1) {
    stars.push({
      x: rng() * VIEW.w,
      y: rng() * VIEW.h,
      r: range(rng, 0.6, 2.2),
      tw: range(rng, 0.4, 1.6),
      phase: rng() * Math.PI * 2,
    });
  }
  const state = {
    rng,
    time: 0,
    score: 0,
    best: 0,
    lives: LIVES,
    wave: 1,
    collected: 0, // shards collected this wave
    combo: 0,
    comboTimer: 0,
    ship: {
      x: VIEW.w / 2,
      y: VIEW.h / 2 + 80,
      vx: 0,
      vy: 0,
      r: SHIP.radius,
      angle: -Math.PI / 2,
      invuln: 0,
      shield: false,
      magnet: 0,
      slow: 0,
      thrusting: false,
    },
    hook: { mode: 'idle', x: 0, y: 0, angle: 0, caught: null, cooldown: 0 },
    shards: [],
    mines: [],
    eels: [],
    powerups: [],
    particles: [],
    floaters: [], // floating score popups
    stars,
    banner: null, // { text, sub, t }
    shake: 0,
    powerupTimer: POWERUP.everySeconds,
    over: false,
    overAt: 0,
  };
  spawnShards(state, SHARD.baseCount);
  spawnMines(state, mineTarget(1));
  return state;
}

function randomEdgePoint(state) {
  const rng = state.rng;
  const side = Math.floor(rng() * 4);
  const margin = 60;
  if (side === 0) return { x: range(rng, margin, VIEW.w - margin), y: margin };
  if (side === 1) return { x: range(rng, margin, VIEW.w - margin), y: VIEW.h - margin };
  if (side === 2) return { x: margin, y: range(rng, margin, VIEW.h - margin) };
  return { x: VIEW.w - margin, y: range(rng, margin, VIEW.h - margin) };
}

function shardKind(rng) {
  const roll = rng();
  if (roll < SHARD.coreChance) return 'core';
  if (roll < SHARD.coreChance + SHARD.prismChance) return 'prism';
  return 'shard';
}

function spawnShard(state, at) {
  const rng = state.rng;
  const p = at ?? randomEdgePoint(state);
  const kind = shardKind(rng);
  const speed = range(rng, SHARD.driftMin, SHARD.driftMax);
  const dir = rng() * Math.PI * 2;
  state.shards.push({
    kind,
    x: p.x,
    y: p.y,
    vx: Math.cos(dir) * speed,
    vy: Math.sin(dir) * speed,
    r: SHARD.radius + (kind === 'core' ? 5 : kind === 'prism' ? 2 : 0),
    spin: range(rng, -1.4, 1.4),
    angle: rng() * Math.PI * 2,
    pulse: rng() * Math.PI * 2,
  });
}

function spawnShards(state, count) {
  for (let i = 0; i < count; i += 1) spawnShard(state);
}

function spawnMine(state, at) {
  const rng = state.rng;
  const p = at ?? randomEdgePoint(state);
  const speed = range(rng, MINE.driftMin, MINE.driftMax);
  const dir = rng() * Math.PI * 2;
  state.mines.push({
    x: p.x,
    y: p.y,
    vx: Math.cos(dir) * speed,
    vy: Math.sin(dir) * speed,
    r: MINE.radius,
    spin: range(rng, -0.9, 0.9),
    angle: rng() * Math.PI * 2,
    pulse: rng() * Math.PI * 2,
    nearMissed: false,
  });
}

function spawnMines(state, count) {
  for (let i = 0; i < count; i += 1) spawnMine(state);
}

function spawnEel(state) {
  const rng = state.rng;
  const p = randomEdgePoint(state);
  const segments = [];
  for (let i = 0; i < 7; i += 1) segments.push({ x: p.x, y: p.y });
  state.eels.push({
    x: p.x,
    y: p.y,
    angle: angleTo(p.x, p.y, state.ship.x, state.ship.y),
    speed: range(rng, EEL.speedMin, EEL.speedMax),
    r: EEL.radius,
    segments,
    wiggle: rng() * Math.PI * 2,
  });
}

function spawnPowerup(state) {
  const rng = state.rng;
  const p = randomEdgePoint(state);
  state.powerups.push({
    kind: pick(rng, POWERUP.kinds),
    x: p.x,
    y: p.y,
    vx: range(rng, -24, 24),
    vy: range(rng, -24, 24),
    r: POWERUP.radius,
    pulse: rng() * Math.PI * 2,
    life: 12,
  });
}

export function addFloater(state, x, y, text, color) {
  state.floaters.push({ x, y, text, color: color ?? COLORS.hud, t: 0, life: 1.1 });
}

function burst(state, x, y, color, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const a = state.rng() * Math.PI * 2;
    const s = range(state.rng, speed * 0.3, speed);
    state.particles.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      r: range(state.rng, 1.5, 4),
      color,
      t: 0,
      life: range(state.rng, 0.4, 0.9),
    });
  }
}

function loseLife(state, audio, x, y) {
  const ship = state.ship;
  if (ship.invuln > 0 || state.over) return;
  if (ship.shield) {
    ship.shield = false;
    ship.invuln = SHIP.invulnSeconds;
    burst(state, x, y, COLORS.shield, 26, 260);
    addFloater(state, ship.x, ship.y - 30, 'SHIELD DOWN', COLORS.shield);
    audio?.hit();
    state.shake = 8;
    return;
  }
  state.lives -= 1;
  state.combo = 0;
  state.comboTimer = 0;
  ship.invuln = SHIP.invulnSeconds;
  state.shake = 14;
  burst(state, x, y, COLORS.mine, 40, 320);
  burst(state, x, y, '#ffffff', 14, 200);
  audio?.hit();
  if (state.lives <= 0) {
    state.over = true;
    state.overAt = state.time;
    state.best = Math.max(state.best, state.score);
    audio?.gameOver();
  }
}

function collectShard(state, shard, audio) {
  const base = SHARD.points[shard.kind];
  state.combo = Math.min(state.combo + 1, COMBO_MAX);
  state.comboTimer = COMBO_WINDOW;
  const gained = base * state.combo;
  state.score += gained;
  state.collected += 1;
  burst(state, shard.x, shard.y, shardColor(shard.kind), 16, 200);
  addFloater(
    state,
    shard.x,
    shard.y - 18,
    `+${gained}${state.combo > 1 ? `  x${state.combo}` : ''}`,
    shardColor(shard.kind),
  );
  audio?.grab(state.combo);
  state.shards.splice(state.shards.indexOf(shard), 1);
  spawnShard(state);
  if (state.collected >= waveQuota(state.wave)) {
    state.score += WAVES.waveClearBonus;
    addFloater(state, VIEW.w / 2, VIEW.h / 2 - 60, `WAVE BONUS +${WAVES.waveClearBonus}`, COLORS.core);
    state.wave += 1;
    state.collected = 0;
    state.banner = { text: `WAVE ${state.wave}`, sub: 'more mines. faster drift.', t: 0 };
    spawnMines(state, mineTarget(state.wave) - state.mines.length);
    const eels = eelTarget(state.wave);
    while (state.eels.length < eels) spawnEel(state);
    audio?.waveClear();
  }
}

export function shardColor(kind) {
  if (kind === 'core') return COLORS.core;
  if (kind === 'prism') return COLORS.prism;
  return COLORS.shard;
}

function stepHook(state, input, dt, audio) {
  const ship = state.ship;
  const hook = state.hook;
  hook.cooldown = Math.max(0, hook.cooldown - dt);
  if (hook.mode === 'idle') {
    hook.x = ship.x;
    hook.y = ship.y;
    if (input.consumeFire() && hook.cooldown <= 0) {
      hook.mode = 'out';
      hook.angle = ship.angle;
      hook.caught = null;
      hook.cooldown = HOOK.cooldown;
      audio?.fire();
    }
    return;
  }
  const speed = hook.mode === 'out' ? HOOK.outSpeed : HOOK.reelSpeed;
  if (hook.mode === 'out') {
    hook.x += Math.cos(hook.angle) * speed * dt;
    hook.y += Math.sin(hook.angle) * speed * dt;
  } else {
    // Reel home to where the ship is NOW, not where it was when fired.
    hook.angle = angleTo(hook.x, hook.y, ship.x, ship.y);
    hook.x += Math.cos(hook.angle) * speed * dt;
    hook.y += Math.sin(hook.angle) * speed * dt;
  }
  if (hook.caught) {
    hook.caught.x = hook.x;
    hook.caught.y = hook.y;
  }
  const dist = distanceBetween(ship.x, ship.y, hook.x, hook.y);
  if (hook.mode === 'out') {
    // Catch a shard, an eel, or a power-up on the way out.
    let hit = null;
    for (const shard of state.shards) {
      if (distanceBetween(hook.x, hook.y, shard.x, shard.y) < shard.r + 8) { hit = { type: 'shard', obj: shard }; break; }
    }
    if (!hit) {
      for (const eel of state.eels) {
        if (distanceBetween(hook.x, hook.y, eel.x, eel.y) < eel.r + 8) { hit = { type: 'eel', obj: eel }; break; }
      }
    }
    if (hit?.type === 'shard') {
      hook.mode = 'reel';
      hook.caught = hit.obj;
      return;
    }
    if (hit?.type === 'eel') {
      const eel = hit.obj;
      state.eels.splice(state.eels.indexOf(eel), 1);
      state.score += EEL.hookPoints;
      burst(state, eel.x, eel.y, COLORS.eel, 24, 260);
      addFloater(state, eel.x, eel.y - 16, `+${EEL.hookPoints} EEL POP`, COLORS.eel);
      audio?.eelPop();
      hook.mode = 'reel';
      hook.caught = null;
      return;
    }
    if (dist >= HOOK.range || hook.x < 8 || hook.x > VIEW.w - 8 || hook.y < 8 || hook.y > VIEW.h - 8) {
      hook.mode = 'reel';
      hook.caught = null;
      audio?.miss();
      state.combo = 0;
      state.comboTimer = 0;
    }
  } else if (hook.mode === 'reel') {
    if (dist < ship.r + 10) {
      if (hook.caught) collectShard(state, hook.caught, audio);
      hook.mode = 'idle';
      hook.caught = null;
    }
  }
}

function drift(entity, dt) {
  entity.x += entity.vx * dt;
  entity.y += entity.vy * dt;
  if (entity.x < -30) entity.x = VIEW.w + 30;
  if (entity.x > VIEW.w + 30) entity.x = -30;
  if (entity.y < -30) entity.y = VIEW.h + 30;
  if (entity.y > VIEW.h + 30) entity.y = -30;
}

export function stepWorld(state, input, dt, audio) {
  if (state.over) {
    // The wreck drifts on: particles and floaters keep animating behind the
    // game-over panel.
    stepParticles(state, dt);
    return;
  }
  const slowFactor = state.ship.slow > 0 ? 0.45 : 1;
  const worldDt = dt * slowFactor;
  state.time += dt;
  const ship = state.ship;

  // --- ship ---
  const mv = input.moveVector();
  ship.thrusting = mv.x !== 0 || mv.y !== 0;
  ship.vx += mv.x * SHIP.thrust * dt;
  ship.vy += mv.y * SHIP.thrust * dt;
  const damp = Math.pow(SHIP.drag, dt * 60);
  ship.vx *= damp;
  ship.vy *= damp;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x = clampNumber(ship.x + ship.vx * dt, SHIP.radius, VIEW.w - SHIP.radius);
  ship.y = clampNumber(ship.y + ship.vy * dt, SHIP.radius, VIEW.h - SHIP.radius);
  if (input.mouse.inside) ship.angle = angleTo(ship.x, ship.y, input.mouse.x, input.mouse.y);
  ship.invuln = Math.max(0, ship.invuln - dt);
  ship.magnet = Math.max(0, ship.magnet - dt);
  ship.slow = Math.max(0, ship.slow - dt);
  if (ship.thrusting && state.rng() < 0.6) {
    state.particles.push({
      x: ship.x - Math.cos(ship.angle) * 18,
      y: ship.y - Math.sin(ship.angle) * 18,
      vx: -ship.vx * 0.2 + range(state.rng, -20, 20),
      vy: -ship.vy * 0.2 + range(state.rng, -20, 20),
      r: range(state.rng, 1.5, 3),
      color: '#ff9d4d',
      t: 0,
      life: 0.35,
    });
  }

  // --- combo decay ---
  if (state.combo > 0) {
    state.comboTimer -= dt;
    if (state.comboTimer <= 0) {
      state.combo = 0;
      state.comboTimer = 0;
    }
  }

  // --- hook ---
  stepHook(state, input, worldDt, audio);

  // --- shards drift; magnet pulls them in ---
  for (const shard of state.shards) {
    shard.angle += shard.spin * worldDt;
    shard.pulse += worldDt * 3;
    if (state.hook.caught === shard) continue; // the hook owns its position now
    if (ship.magnet > 0) {
      const d = distanceBetween(ship.x, ship.y, shard.x, shard.y);
      if (d < 260 && d > 1) {
        const pull = 320 * (1 - d / 260);
        shard.x += ((ship.x - shard.x) / d) * pull * worldDt;
        shard.y += ((ship.y - shard.y) / d) * pull * worldDt;
      }
    }
    drift(shard, worldDt);
  }

  // --- mines drift and pulse; near misses pay ---
  for (const mine of state.mines) {
    mine.angle += mine.spin * worldDt;
    mine.pulse += worldDt * 4;
    drift(mine, worldDt);
    const d = distanceBetween(ship.x, ship.y, mine.x, mine.y);
    if (!mine.nearMissed && d < MINE.nearMissRadius && d > mine.r + ship.r) {
      mine.nearMissed = true;
      state.score += MINE.nearMissPoints;
      addFloater(state, ship.x, ship.y - 28, `CLOSE +${MINE.nearMissPoints}`, COLORS.dim);
    }
    if (d > MINE.nearMissRadius + 60) mine.nearMissed = false;
  }

  // --- eels chase the ship ---
  for (const eel of state.eels) {
    eel.wiggle += worldDt * 6;
    const want = angleTo(eel.x, eel.y, ship.x, ship.y);
    eel.angle = turnToward(eel.angle, want, 2.2 * worldDt);
    eel.x += Math.cos(eel.angle) * eel.speed * worldDt;
    eel.y += Math.sin(eel.angle) * eel.speed * worldDt;
    eel.segments.unshift({ x: eel.x, y: eel.y });
    eel.segments.pop();
  }

  // --- power-ups ---
  state.powerupTimer -= dt;
  if (state.powerupTimer <= 0) {
    spawnPowerup(state);
    state.powerupTimer = POWERUP.everySeconds;
  }
  for (let i = state.powerups.length - 1; i >= 0; i -= 1) {
    const p = state.powerups[i];
    p.pulse += worldDt * 3;
    p.life -= dt;
    drift(p, worldDt);
    if (p.life <= 0) state.powerups.splice(i, 1);
  }

  // --- collisions: ship vs mines / eels / power-ups / shards (touch grab) ---
  if (ship.invuln <= 0) {
    for (const mine of state.mines) {
      if (distanceBetween(ship.x, ship.y, mine.x, mine.y) < mine.r + ship.r - 2) {
        loseLife(state, audio, mine.x, mine.y);
        break;
      }
    }
  }
  if (!state.over && ship.invuln <= 0) {
    for (const eel of state.eels) {
      if (distanceBetween(ship.x, ship.y, eel.x, eel.y) < eel.r + ship.r - 2) {
        loseLife(state, audio, eel.x, eel.y);
        break;
      }
    }
  }
  if (!state.over) {
    for (let i = state.powerups.length - 1; i >= 0; i -= 1) {
      const p = state.powerups[i];
      if (distanceBetween(ship.x, ship.y, p.x, p.y) < p.r + ship.r) {
        if (p.kind === 'shield') {
          ship.shield = true;
          addFloater(state, ship.x, ship.y - 28, 'SHIELD UP', COLORS.shield);
        } else if (p.kind === 'magnet') {
          ship.magnet = POWERUP.magnetSeconds;
          addFloater(state, ship.x, ship.y - 28, 'MAGNET 8s', COLORS.magnet);
        } else {
          ship.slow = POWERUP.slowSeconds;
          addFloater(state, ship.x, ship.y - 28, 'SLOW-MO 6s', COLORS.slow);
        }
        audio?.power();
        burst(state, p.x, p.y, COLORS.hud, 14, 180);
        state.powerups.splice(i, 1);
      }
    }
    // Touching a shard with the hull also collects it (half points, no combo).
    for (const shard of [...state.shards]) {
      if (state.hook.caught === shard) continue; // the hook delivers it, full combo points
      if (distanceBetween(ship.x, ship.y, shard.x, shard.y) < shard.r + ship.r - 2) {
        state.score += Math.floor(SHARD.points[shard.kind] / 2);
        addFloater(state, shard.x, shard.y - 18, `+${Math.floor(SHARD.points[shard.kind] / 2)}`, shardColor(shard.kind));
        burst(state, shard.x, shard.y, shardColor(shard.kind), 10, 160);
        state.shards.splice(state.shards.indexOf(shard), 1);
        spawnShard(state);
      }
    }
  }

  // --- banner, shake, particles, floaters ---
  if (state.banner) {
    state.banner.t += dt;
    if (state.banner.t > 2.2) state.banner = null;
  }
  state.shake = Math.max(0, state.shake - dt * 30);
  stepParticles(state, dt);
}

function stepParticles(state, dt) {
  for (let i = state.particles.length - 1; i >= 0; i -= 1) {
    const p = state.particles[i];
    p.t += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.t >= p.life) state.particles.splice(i, 1);
  }
  for (let i = state.floaters.length - 1; i >= 0; i -= 1) {
    const f = state.floaters[i];
    f.t += dt;
    f.y -= 26 * dt;
    if (f.t >= f.life) state.floaters.splice(i, 1);
  }
}
