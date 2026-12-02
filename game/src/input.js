// STARHOOK — Salvage Rush: keyboard + mouse input, read by the world step.
// The canvas reports its own size, so mouse aim stays correct when the page
// is letterboxed at any window size.
import { KEYS } from './config.js';

export function createInput(canvas) {
  const held = new Set();
  const mouse = { x: 0, y: 0, down: false, inside: false };
  let firePressed = false; // edge-triggered: true once per press
  let anyKeyPressed = false;

  function toGameCoords(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / Math.max(1, rect.width);
    const scaleY = canvas.height / Math.max(1, rect.height);
    return { x: (clientX - rect.left) * scaleX, y: (clientY - rect.top) * scaleY };
  }

  function onKeyDown(event) {
    if (event.repeat) return;
    held.add(event.code);
    anyKeyPressed = true;
    if (KEYS.fire.includes(event.code)) firePressed = true;
    if (KEYS.fire.includes(event.code) || event.code === 'ArrowUp' || event.code === 'ArrowDown') {
      event.preventDefault();
    }
  }

  function onKeyUp(event) {
    held.delete(event.code);
  }

  function onMouseMove(event) {
    const p = toGameCoords(event.clientX, event.clientY);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.inside = true;
  }

  function onMouseDown(event) {
    if (event.button !== 0) return;
    const p = toGameCoords(event.clientX, event.clientY);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.down = true;
    firePressed = true;
  }

  function onMouseUp(event) {
    if (event.button !== 0) return;
    mouse.down = false;
  }

  function onBlur() {
    held.clear();
    mouse.down = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('blur', onBlur);

  const has = (codes) => codes.some((c) => held.has(c));

  return {
    // Held-state movement vector, normalised.
    moveVector() {
      let x = 0;
      let y = 0;
      if (has(KEYS.left)) x -= 1;
      if (has(KEYS.right)) x += 1;
      if (has(KEYS.up)) y -= 1;
      if (has(KEYS.down)) y += 1;
      if (x !== 0 && y !== 0) {
        const inv = 1 / Math.hypot(x, y);
        x *= inv;
        y *= inv;
      }
      return { x, y };
    },
    mouse,
    // Consume the edge-triggered fire press (click or Space).
    consumeFire() {
      const pressed = firePressed || mouse.down;
      firePressed = false;
      return pressed;
    },
    isDown(code) {
      return held.has(code);
    },
    consumeAnyKey() {
      const pressed = anyKeyPressed;
      anyKeyPressed = false;
      return pressed;
    },
    detach() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('mousemove', onMouseMove);
      canvas.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('blur', onBlur);
    },
  };
}
