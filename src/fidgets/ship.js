// A ship drifting around the screen. A/D or left/right rotate, W/up thrust, S/down brake.
const TURN = 4.2;     // rad/s
const THRUST = 380;   // px/s^2
const DRAG = 0.25;    // per second
const BRAKE = 3.5;    // extra drag per second while braking

export class Ship {
  constructor(w, h) {
    this.hint = 'A/D turn · W thrust · S brake';
    this.resize(w, h);
    this.x = w / 2;
    this.y = h / 2;
    this.vx = 0;
    this.vy = 0;
    this.angle = -Math.PI / 2;
    this.thrusting = false;
  }

  resize(w, h) { this.w = w; this.h = h; }

  wrap(o, pad) {
    if (o.x < -pad) o.x = this.w + pad;
    if (o.x > this.w + pad) o.x = -pad;
    if (o.y < -pad) o.y = this.h + pad;
    if (o.y > this.h + pad) o.y = -pad;
  }

  update(dt, keys) {
    const left = keys.has('KeyA') || keys.has('ArrowLeft');
    const right = keys.has('KeyD') || keys.has('ArrowRight');
    const braking = keys.has('KeyS') || keys.has('ArrowDown');
    this.thrusting = keys.has('KeyW') || keys.has('ArrowUp');
    this.angle += ((right ? 1 : 0) - (left ? 1 : 0)) * TURN * dt;
    if (this.thrusting) {
      this.vx += Math.cos(this.angle) * THRUST * dt;
      this.vy += Math.sin(this.angle) * THRUST * dt;
    }
    const k = Math.max(0, 1 - (DRAG + (braking ? BRAKE : 0)) * dt);
    this.vx *= k;
    this.vy *= k;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.wrap(this, 20);
  }

  draw(ctx) {
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.shadowColor = '#7ff';
    ctx.shadowBlur = 10;
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-14, -11);
    ctx.lineTo(-8, 0);
    ctx.lineTo(-14, 11);
    ctx.closePath();
    ctx.stroke();
    if (this.thrusting) {
      ctx.strokeStyle = 'rgba(255,180,90,0.9)';
      ctx.beginPath();
      ctx.moveTo(-9, -5);
      ctx.lineTo(-20 - Math.random() * 8, 0);
      ctx.lineTo(-9, 5);
      ctx.stroke();
    }
    ctx.restore();
    ctx.shadowBlur = 0;
  }
}
