// Asteroids, minus the dying. A/D or left/right rotate, W/up thrust, Space fires.
// The ship passes through rocks; shot rocks split and eventually respawn.
const TURN = 4.2;     // rad/s
const THRUST = 380;   // px/s^2
const DRAG = 0.25;    // per second
const BULLET_SPEED = 680;
const BULLET_LIFE = 1.1;
const FIRE_GAP = 0.18;
const MIN_ROCKS = 6;

function makeRock(w, h, r = 28 + Math.random() * 28, x, y) {
  const n = 9 + Math.floor(Math.random() * 4);
  const shape = [];
  for (let i = 0; i < n; i++) shape.push(r * (0.75 + Math.random() * 0.4));
  const a = Math.random() * Math.PI * 2;
  const s = 30 + Math.random() * 70;
  return {
    x: x ?? Math.random() * w,
    y: y ?? Math.random() * h,
    vx: Math.cos(a) * s,
    vy: Math.sin(a) * s,
    r,
    shape,
    rot: Math.random() * 6.28,
    spin: (Math.random() - 0.5) * 1.2,
  };
}

export class Ship {
  constructor(w, h) {
    this.hint = 'A/D turn · W thrust · Space fire';
    this.resize(w, h);
    this.x = w / 2;
    this.y = h / 2;
    this.vx = 0;
    this.vy = 0;
    this.angle = -Math.PI / 2;
    this.cool = 0;
    this.bullets = [];
    this.rocks = [];
    for (let i = 0; i < MIN_ROCKS; i++) this.rocks.push(makeRock(w, h));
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
    this.thrusting = keys.has('KeyW') || keys.has('ArrowUp');
    this.angle += ((right ? 1 : 0) - (left ? 1 : 0)) * TURN * dt;
    if (this.thrusting) {
      this.vx += Math.cos(this.angle) * THRUST * dt;
      this.vy += Math.sin(this.angle) * THRUST * dt;
    }
    const k = Math.max(0, 1 - DRAG * dt);
    this.vx *= k;
    this.vy *= k;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.wrap(this, 20);

    this.cool -= dt;
    if (keys.has('Space') && this.cool <= 0) {
      this.cool = FIRE_GAP;
      this.bullets.push({
        x: this.x + Math.cos(this.angle) * 18,
        y: this.y + Math.sin(this.angle) * 18,
        vx: this.vx + Math.cos(this.angle) * BULLET_SPEED,
        vy: this.vy + Math.sin(this.angle) * BULLET_SPEED,
        life: BULLET_LIFE,
      });
    }

    for (const b of this.bullets) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      this.wrap(b, 0);
    }
    for (const r of this.rocks) {
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      r.rot += r.spin * dt;
      this.wrap(r, r.r);
    }

    // Bullet vs rock.
    for (const b of this.bullets) {
      for (const r of this.rocks) {
        if (r.dead || b.life <= 0) continue;
        if (Math.hypot(b.x - r.x, b.y - r.y) < r.r) {
          b.life = 0;
          r.dead = true;
          if (r.r > 18) {
            this.rocks.push(makeRock(this.w, this.h, r.r * 0.55, r.x, r.y));
            this.rocks.push(makeRock(this.w, this.h, r.r * 0.55, r.x, r.y));
          }
        }
      }
    }
    this.bullets = this.bullets.filter((b) => b.life > 0);
    this.rocks = this.rocks.filter((r) => !r.dead);
    while (this.rocks.length < MIN_ROCKS) {
      // Respawn just off an edge so they drift in.
      const edge = Math.random() < 0.5;
      this.rocks.push(makeRock(this.w, this.h, undefined,
        edge ? -40 : Math.random() * this.w, edge ? Math.random() * this.h : -40));
    }
  }

  draw(ctx) {
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.shadowColor = '#7ff';
    ctx.shadowBlur = 10;
    ctx.strokeStyle = 'rgba(190,255,255,0.75)';

    for (const r of this.rocks) {
      ctx.beginPath();
      const n = r.shape.length;
      for (let i = 0; i < n; i++) {
        const a = r.rot + (i / n) * Math.PI * 2;
        const px = r.x + Math.cos(a) * r.shape[i];
        const py = r.y + Math.sin(a) * r.shape[i];
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }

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

    ctx.fillStyle = '#fff';
    for (const b of this.bullets) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
  }
}
