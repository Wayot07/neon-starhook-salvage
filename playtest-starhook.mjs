// Interactive playtest for STARHOOK: opens the real game (no ?shot=),
// clicks through the title screen, flies, fires the hook, checks the score
// actually rises, forces a mine hit to check lives drop, then checks the
// game-over screen and restart. Fails on console errors, page errors or any
// non-local request. Usage: node playtest-starhook.mjs <repo-dir>
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';

const repo = resolve(process.argv[2]);
const PORT = 8933;
const server = spawn('node', ['serve.ts', '--port', String(PORT)], { cwd: repo, stdio: ['ignore', 'pipe', 'pipe'] });

async function waitForServer(tries = 50) {
  for (let i = 0; i < tries; i += 1) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/index.html`);
      if (res.ok) return;
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('server did not come up');
}

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--no-sandbox', '--disable-gpu'] });
let failed = false;
const fail = (msg) => { console.log(`FAIL: ${msg}`); failed = true; };
try {
  await waitForServer();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('pageerror', (err) => errors.push(String(err)));
  page.on('request', (req) => {
    const url = req.url();
    if (!url.startsWith(`http://127.0.0.1:${PORT}`) && !url.startsWith('data:')) errors.push(`external request: ${url}`);
  });
  await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'load' });
  await page.waitForTimeout(800);
  const snap = () => page.evaluate(() => {
    const g = window.__game;
    const s = g.state();
    return { screen: g.screen(), score: s.score, lives: s.lives, wave: s.wave, shards: s.shards.length, mines: s.mines.length, hook: s.hook.mode, over: s.over };
  });
  const title = await snap();
  console.log('title:', JSON.stringify(title));
  if (title.screen !== 'title') fail('expected title screen');

  // Start the game with a click.
  await page.mouse.click(640, 400);
  await page.waitForTimeout(400);
  const started = await snap();
  console.log('started:', JSON.stringify(started));
  if (started.screen !== 'playing') fail('click did not start the game');

  // Play: chase the nearest shard for real, firing the hook when close.
  const t0 = Date.now();
  while (Date.now() - t0 < 25000) {
    const aim = await page.evaluate(() => {
      const s = window.__game.state();
      let best = null;
      let bd = Infinity;
      for (const sh of s.shards) {
        const d = Math.hypot(sh.x - s.ship.x, sh.y - s.ship.y);
        if (d < bd) { bd = d; best = sh; }
      }
      return best ? { x: best.x, y: best.y, d: bd, score: s.score, wave: s.wave, lives: s.lives } : null;
    });
    if (!aim) break;
    if (aim.score >= 300) break;
    await page.mouse.move(aim.x, aim.y);
    const dir = await page.evaluate(() => {
      const s = window.__game.state();
      let best = null;
      let bd = Infinity;
      for (const sh of s.shards) {
        const d = Math.hypot(sh.x - s.ship.x, sh.y - s.ship.y);
        if (d < bd) { bd = d; best = sh; }
      }
      if (!best) return null;
      return { dx: best.x - s.ship.x, dy: best.y - s.ship.y, d: bd };
    });
    if (dir) {
      if (dir.dx > 30) await page.keyboard.down('KeyD'); else await page.keyboard.up('KeyD');
      if (dir.dx < -30) await page.keyboard.down('KeyA'); else await page.keyboard.up('KeyA');
      if (dir.dy > 30) await page.keyboard.down('KeyS'); else await page.keyboard.up('KeyS');
      if (dir.dy < -30) await page.keyboard.down('KeyW'); else await page.keyboard.up('KeyW');
      if (dir.d < 320) await page.mouse.click(aim.x, aim.y);
    }
    await page.waitForTimeout(120);
  }
  await page.keyboard.up('KeyW');
  await page.keyboard.up('KeyA');
  await page.keyboard.up('KeyS');
  await page.keyboard.up('KeyD');
  const played = await snap();
  console.log('after play:', JSON.stringify(played));
  if (played.score < 100) fail(`score too low after playing: ${played.score}`);
  await page.screenshot({ path: '/tmp/starhook-play.png' });

  // Force a mine onto the ship three times (via the live state) to reach
  // game over, checking lives drop each time. This drives the real
  // collision path: teleport a mine onto the ship and clear invulnerability.
  for (let hit = 1; hit <= 3; hit += 1) {
    await page.evaluate(() => {
      const s = window.__game.state();
      s.ship.invuln = 0;
      s.ship.shield = false;
      const m = s.mines[0];
      m.x = s.ship.x + 5;
      m.y = s.ship.y;
      m.vx = 0;
      m.vy = 0;
    });
    await page.waitForTimeout(300);
    const st = await snap();
    console.log(`after hit ${hit}:`, JSON.stringify(st));
    if (hit < 3 && st.lives !== 3 - hit) fail(`lives after hit ${hit}: expected ${3 - hit}, got ${st.lives}`);
  }
  const over = await snap();
  if (over.screen !== 'over' || !over.over) fail('expected game-over screen after 3 hits');
  await page.screenshot({ path: '/tmp/starhook-over.png' });

  // Restart with R.
  await page.keyboard.press('KeyR');
  await page.waitForTimeout(400);
  const restarted = await snap();
  console.log('after restart:', JSON.stringify(restarted));
  if (restarted.screen !== 'playing' || restarted.score !== 0 || restarted.lives !== 3) {
    fail(`restart did not reset: ${JSON.stringify(restarted)}`);
  }
  if (errors.length > 0) fail(`console/page errors: ${errors.slice(0, 5).join(' | ')}`);
} finally {
  await browser.close();
  server.kill();
}
if (failed) process.exit(1);
console.log('playtest OK');
