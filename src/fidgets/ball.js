// A ball that bounces forever. WASD / arrows nudge it. Nothing to win.
const R = 28;
const NUDGE = 1400; // px/s^2
const DRAG = 0.15;  // per second; tiny, so it keeps going
const TRAIL = 22;

export class Ball {
  constructor(w, h) {
    this.hint = 'WASD / arrows nudge the ball';
    this.resize(w, h);
    this.x = w / 2;
    this.y = h / 2;
    const a = Math.random() * Math.PI * 2;
    this.vx = Math.cos(a) * 520;
    this.vy = Math.sin(a) * 520;
    this.trail = [];
    this.hue = 170;
  }

  resize(w, h) { this.w = w; this.h = h; }

  update(dt, keys) {
    const ax = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
    const ay = (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0);
    this.vx += ax * NUDGE * dt;
    this.vy += ay * NUDGE * dt;
    const k = Math.max(0, 1 - DRAG * dt);
    this.vx *= k;
    this.vy *= k;

    // Never let it stall completely, it's a fidget.
    const sp = Math.hypot(this.vx, this.vy);
    if (sp === 0) {
      this.vx = 160;
    } else if (sp < 160) {
      this.vx *= 160 / sp;
      this.vy *= 160 / sp;
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;
    let bounced = false;
    if (this.x < R) { this.x = R; this.vx = Math.abs(this.vx); bounced = true; }
    if (this.x > this.w - R) { this.x = this.w - R; this.vx = -Math.abs(this.vx); bounced = true; }
    if (this.y < R) { this.y = R; this.vy = Math.abs(this.vy); bounced = true; }
    if (this.y > this.h - R) { this.y = this.h - R; this.vy = -Math.abs(this.vy); bounced = true; }
    if (bounced) this.hue = (this.hue + 23) % 360;

    this.trail.push({ x: this.x, y: this.y });
    if (this.trail.length > TRAIL) this.trail.shift();
  }

  draw(ctx) {
    for (let i = 0; i < this.trail.length; i++) {
      const t = i / this.trail.length;
      ctx.globalAlpha = t * 0.25;
      ctx.fillStyle = `hsl(${this.hue} 80% 60%)`;
      ctx.beginPath();
      ctx.arc(this.trail[i].x, this.trail[i].y, R * t, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 0.9;
    ctx.shadowColor = `hsl(${this.hue} 90% 60%)`;
    ctx.shadowBlur = 24;
    ctx.fillStyle = `hsl(${this.hue} 80% 62%)`;
    ctx.beginPath();
    ctx.arc(this.x, this.y, R, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(this.x - R * 0.3, this.y - R * 0.3, R * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}
