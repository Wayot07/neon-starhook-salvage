// STARHOOK — Salvage Rush: everything the player sees. One file, one job:
// the neon field, the entities, the HUD (score top, lives corner, wave
// number) and the title / game-over screens. It never changes game state.
import { VIEW, COLORS, SHIP } from './config.js';
import { shardColor, waveQuota } from './world.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBackground(ctx, state) {
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // Two soft nebula blobs, painted from the seeded stars so the frame is stable.
  const neb = (x, y, r, color) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };
  neb(240, 150, 320, 'rgba(38, 64, 160, 0.20)');
  neb(1050, 560, 360, 'rgba(120, 40, 140, 0.16)');
  neb(700, 90, 260, 'rgba(20, 120, 110, 0.12)');
  for (const s of state.stars) {
    const a = 0.35 + 0.55 * Math.abs(Math.sin(state.time * s.tw + s.phase));
    ctx.globalAlpha = a;
    ctx.fillStyle = COLORS.star;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawShard(ctx, shard) {
  const color = shardColor(shard.kind);
  const pulse = 1 + 0.14 * Math.sin(shard.pulse);
  const r = shard.r * pulse;
  ctx.save();
  ctx.translate(shard.x, shard.y);
  ctx.rotate(shard.angle);
  ctx.shadowColor = color;
  ctx.shadowBlur = 16;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.lineTo(r * 0.72, 0);
  ctx.lineTo(0, r);
  ctx.lineTo(-r * 0.72, 0);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.45);
  ctx.lineTo(r * 0.28, 0);
  ctx.lineTo(0, r * 0.45);
  ctx.lineTo(-r * 0.28, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  if (shard.kind === 'core') {
    ctx.save();
    ctx.strokeStyle = COLORS.core;
    ctx.globalAlpha = 0.7;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(shard.x, shard.y, r + 9 + 3 * Math.sin(shard.pulse), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawMine(ctx, mine) {
  const pulse = 1 + 0.1 * Math.sin(mine.pulse);
  const r = mine.r * pulse;
  ctx.save();
  ctx.translate(mine.x, mine.y);
  ctx.rotate(mine.angle);
  ctx.shadowColor = COLORS.mine;
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#2a0a12';
  ctx.strokeStyle = COLORS.mine;
  ctx.lineWidth = 2.5;
  // Spikes.
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    const a2 = ((i + 0.5) / 8) * Math.PI * 2;
    ctx.moveTo(Math.cos(a) * r * 0.7, Math.sin(a) * r * 0.7);
    ctx.lineTo(Math.cos(a) * r * 1.35, Math.sin(a) * r * 1.35);
    ctx.lineTo(Math.cos(a2) * r * 0.7, Math.sin(a2) * r * 0.7);
  }
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = COLORS.mine;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd7de';
  ctx.beginPath();
  ctx.arc(-r * 0.18, -r * 0.18, r * 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawEel(ctx, eel) {
  ctx.save();
  ctx.shadowColor = COLORS.eel;
  ctx.shadowBlur = 12;
  for (let i = eel.segments.length - 1; i >= 0; i -= 1) {
    const seg = eel.segments[i];
    const t = i / eel.segments.length;
    const r = eel.r * (1 - t * 0.55);
    ctx.fillStyle = i === 0 ? '#d8ffd0' : COLORS.eel;
    ctx.globalAlpha = 1 - t * 0.45;
    ctx.beginPath();
    ctx.arc(seg.x, seg.y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Eyes on the head.
  const hx = eel.x + Math.cos(eel.angle) * eel.r * 0.5;
  const hy = eel.y + Math.sin(eel.angle) * eel.r * 0.5;
  ctx.fillStyle = '#0a1408';
  ctx.beginPath();
  ctx.arc(hx - 4, hy - 4, 2.4, 0, Math.PI * 2);
  ctx.arc(hx + 4, hy + 4, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPowerup(ctx, p) {
  const color = p.kind === 'shield' ? COLORS.shield : p.kind === 'magnet' ? COLORS.magnet : COLORS.slow;
  const pulse = 1 + 0.16 * Math.sin(p.pulse);
  const r = p.r * pulse;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.globalAlpha = Math.min(1, p.life / 2);
  ctx.shadowColor = color;
  ctx.shadowBlur = 16;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = color;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(p.kind === 'shield' ? 'S' : p.kind === 'magnet' ? 'M' : 'T', 0, 1);
  ctx.restore();
}

function drawShip(ctx, state) {
  const ship = state.ship;
  ctx.save();
  ctx.translate(ship.x, ship.y);
  if (ship.invuln > 0 && Math.floor(state.time * 12) % 2 === 0) ctx.globalAlpha = 0.35;
  if (ship.shield) {
    ctx.strokeStyle = COLORS.shield;
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, SHIP.radius + 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.rotate(ship.angle);
  // Thruster flame.
  if (ship.thrusting) {
    const flick = 10 + Math.random() * 8;
    ctx.fillStyle = '#ff9d4d';
    ctx.beginPath();
    ctx.moveTo(-SHIP.radius + 2, -5);
    ctx.lineTo(-SHIP.radius - flick, 0);
    ctx.lineTo(-SHIP.radius + 2, 5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.shadowColor = '#7fd4ff';
  ctx.shadowBlur = 14;
  ctx.fillStyle = COLORS.ship;
  ctx.beginPath();
  ctx.moveTo(SHIP.radius + 6, 0);
  ctx.lineTo(-SHIP.radius * 0.7, SHIP.radius * 0.85);
  ctx.lineTo(-SHIP.radius * 0.35, 0);
  ctx.lineTo(-SHIP.radius * 0.7, -SHIP.radius * 0.85);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#123';
  ctx.beginPath();
  ctx.arc(2, 0, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#37e6ff';
  ctx.beginPath();
  ctx.arc(3, 0, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawHook(ctx, state) {
  const ship = state.ship;
  const hook = state.hook;
  if (hook.mode === 'idle') return;
  ctx.save();
  ctx.strokeStyle = COLORS.hook;
  ctx.lineWidth = 2;
  ctx.shadowColor = COLORS.hook;
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.moveTo(ship.x, ship.y);
  ctx.lineTo(hook.x, hook.y);
  ctx.stroke();
  ctx.shadowBlur = 0;
  // Claw.
  ctx.translate(hook.x, hook.y);
  ctx.rotate(hook.angle);
  ctx.fillStyle = hook.caught ? COLORS.core : COLORS.hook;
  ctx.beginPath();
  ctx.moveTo(9, 0);
  ctx.lineTo(-4, -7);
  ctx.lineTo(-1, 0);
  ctx.lineTo(-4, 7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFloaters(ctx, state) {
  ctx.save();
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.max(0, 1 - f.t / f.life);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.restore();
}

function drawShipIcon(ctx, x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = COLORS.ship;
  ctx.beginPath();
  ctx.moveTo(10, 0);
  ctx.lineTo(-7, 8);
  ctx.lineTo(-3, 0);
  ctx.lineTo(-7, -8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawHUD(ctx, state) {
  ctx.save();
  ctx.textBaseline = 'middle';
  // Score, top centre.
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.hud;
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(String(state.score).padStart(6, '0'), VIEW.w / 2, 34);
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('S C O R E', VIEW.w / 2, 60);
  // Combo bar under the score.
  if (state.combo > 1) {
    const w = 120;
    const frac = state.comboTimer / 6;
    ctx.fillStyle = 'rgba(255,201,60,0.25)';
    roundRect(ctx, VIEW.w / 2 - w / 2, 72, w, 7, 3.5);
    ctx.fill();
    ctx.fillStyle = COLORS.core;
    roundRect(ctx, VIEW.w / 2 - w / 2, 72, w * frac, 7, 3.5);
    ctx.fill();
    ctx.fillStyle = COLORS.core;
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(`COMBO x${state.combo}`, VIEW.w / 2, 94);
  }
  // Lives, top left.
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.dim;
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillText('L I V E S', 24, 26);
  for (let i = 0; i < state.lives; i += 1) drawShipIcon(ctx, 36 + i * 30, 48, 1);
  // Wave, top right.
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.hud;
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`WAVE ${state.wave}`, VIEW.w - 24, 32);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillText(`SALVAGE ${state.collected}/${waveQuota(state.wave)}`, VIEW.w - 24, 58);
  // Active timers, bottom left.
  let ty = VIEW.h - 24;
  ctx.textAlign = 'left';
  ctx.font = 'bold 14px system-ui, sans-serif';
  if (state.ship.shield) {
    ctx.fillStyle = COLORS.shield;
    ctx.fillText('SHIELD READY', 24, ty);
    ty -= 22;
  }
  if (state.ship.magnet > 0) {
    ctx.fillStyle = COLORS.magnet;
    ctx.fillText(`MAGNET ${Math.ceil(state.ship.magnet)}s`, 24, ty);
    ty -= 22;
  }
  if (state.ship.slow > 0) {
    ctx.fillStyle = COLORS.slow;
    ctx.fillText(`SLOW-MO ${Math.ceil(state.ship.slow)}s`, 24, ty);
  }
  // Wave banner.
  if (state.banner) {
    const a = state.banner.t < 0.3 ? state.banner.t / 0.3 : state.banner.t > 1.8 ? (2.2 - state.banner.t) / 0.4 : 1;
    ctx.globalAlpha = Math.max(0, Math.min(1, a));
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.hud;
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.fillText(state.banner.text, VIEW.w / 2, VIEW.h / 2 - 90);
    ctx.font = '600 16px system-ui, sans-serif';
    ctx.fillStyle = COLORS.dim;
    ctx.fillText(state.banner.sub, VIEW.w / 2, VIEW.h / 2 - 52);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function drawTitle(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(5,7,15,0.55)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.core;
  ctx.font = 'bold 76px system-ui, sans-serif';
  ctx.shadowColor = COLORS.core;
  ctx.shadowBlur = 30;
  ctx.fillText('STARHOOK', VIEW.w / 2, 210);
  ctx.shadowBlur = 0;
  ctx.fillStyle = COLORS.hud;
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText('S A L V A G E   R U S H', VIEW.w / 2, 258);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Hook the glowing cargo. Dodge the mines. Chain the combo.', VIEW.w / 2, 316);
  ctx.fillStyle = COLORS.hud;
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText('WASD / arrows — fly      Mouse — aim      Click / Space — fire hook', VIEW.w / 2, 372);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText('Gold cores are worth 100 — they hide beside the mines. Eels can be hooked for 50.', VIEW.w / 2, 404);
  ctx.fillText('Grab a shard, then another: every catch in a row raises the multiplier up to x8.', VIEW.w / 2, 432);
  const blink = 0.55 + 0.45 * Math.sin(state.time * 3.2);
  ctx.globalAlpha = blink;
  ctx.fillStyle = COLORS.core;
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('CLICK TO START', VIEW.w / 2, 510);
  ctx.restore();
}

function drawGameOver(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(5,7,15,0.62)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.mine;
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.shadowColor = COLORS.mine;
  ctx.shadowBlur = 26;
  ctx.fillText('GAME OVER', VIEW.w / 2, 220);
  ctx.shadowBlur = 0;
  ctx.fillStyle = COLORS.hud;
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`FINAL SCORE  ${state.score}`, VIEW.w / 2, 300);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(`Wave reached: ${state.wave}    Best this session: ${state.best}`, VIEW.w / 2, 344);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '18px system-ui, sans-serif';
  const shards = state.score > 0 ? 'The field is still full of cargo. Go again.' : 'The hook never lies — fire it and reel them in.';
  ctx.fillText(shards, VIEW.w / 2, 386);
  const blink = 0.55 + 0.45 * Math.sin(state.time * 3.2);
  ctx.globalAlpha = blink;
  ctx.fillStyle = COLORS.core;
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('PRESS R OR CLICK TO PLAY AGAIN', VIEW.w / 2, 470);
  ctx.restore();
}

function drawPaused(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(5,7,15,0.6)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.hud;
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText('PAUSED', VIEW.w / 2, VIEW.h / 2 - 10);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '19px system-ui, sans-serif';
  ctx.fillText('Press P to resume', VIEW.w / 2, VIEW.h / 2 + 34);
  ctx.restore();
}

export function render(ctx, state, screen) {
  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  }
  drawBackground(ctx, state);
  for (const shard of state.shards) drawShard(ctx, shard);
  for (const mine of state.mines) drawMine(ctx, mine);
  for (const eel of state.eels) drawEel(ctx, eel);
  for (const p of state.powerups) drawPowerup(ctx, p);
  if (screen !== 'title') drawShip(ctx, state);
  drawHook(ctx, state);
  drawParticles(ctx, state);
  drawFloaters(ctx, state);
  ctx.restore();
  if (screen === 'title') {
    drawTitle(ctx, state);
    return;
  }
  drawHUD(ctx, state);
  if (screen === 'over') drawGameOver(ctx, state);
  if (screen === 'paused') drawPaused(ctx);
}
