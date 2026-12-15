import { Ball } from './fidgets/ball.js';
import { Ship } from './fidgets/ship.js';
import { Pendulum } from './fidgets/pendulum.js';
import { Lens } from './fidgets/lens.js';

// Registry. To add a fidget: create a class with resize/update/draw, add it
// here and to FIDGETS in main.js. See README.
const REGISTRY = { ball: Ball, ship: Ship, pendulum: Pendulum, lens: Lens };

const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');
const keys = new Set();
let fidget = null;
let id = 'ball';
let w = 0;
let h = 0;
let hintUntil = 0;
let active = true; // false while the overlay is hidden, so we don't burn CPU/GPU
let last = performance.now();

function resize() {
  const dpr = window.devicePixelRatio || 1;
  w = window.innerWidth;
  h = window.innerHeight;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (fidget) fidget.resize(w, h);
}

function setFidget(next) {
  id = next;
  if (fidget && fidget.destroy) fidget.destroy();
  fidget = new REGISTRY[id](w, h);
  hintUntil = performance.now() + 3500;
}

window.addEventListener('resize', resize);
window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape') { window.fidgetHost.hide(); return; }
  if (e.code === 'Tab') {
    e.preventDefault();
    window.fidgetHost.cycle(e.shiftKey ? -1 : 1);
    return;
  }
  if (e.code === 'KeyR' && !e.repeat) {
    // Reset: rebuild the current fidget from scratch.
    if (fidget.destroy) fidget.destroy();
    fidget = new REGISTRY[id](w, h);
    keys.clear();
    return;
  }
  if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
  keys.add(e.code);
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => keys.clear());
// Any click dismisses; reopen from the tray icon or Ctrl+Alt+F.
window.addEventListener('pointerdown', () => window.fidgetHost.hide());

window.fidgetHost.onFidget((next) => { if (next !== id || !fidget) setFidget(next); });
window.fidgetHost.onShown(() => {
  hintUntil = performance.now() + 3500;
  keys.clear();
  active = true;
  if (fidget && fidget.resume) fidget.resume();
});
window.fidgetHost.onHidden(() => {
  active = false;
  if (fidget && fidget.pause) fidget.pause();
});

function hint(now) {
  const left = hintUntil - now;
  if (left <= 0) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, left / 800) * 0.7;
  ctx.fillStyle = '#dff';
  ctx.font = '14px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(fidget.hint + '  ·  R: reset  ·  Tab: next fidget  ·  click or Esc: close', w / 2, h - 36);
  ctx.restore();
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!active) { requestAnimationFrame(frame); return; }
  ctx.clearRect(0, 0, w, h);
  if (fidget) {
    fidget.update(dt, keys);
    fidget.draw(ctx);
    hint(now);
  }
  requestAnimationFrame(frame);
}

resize();
setFidget(id);
requestAnimationFrame(frame);
