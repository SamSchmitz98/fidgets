// A pendulum in 3D. The ball hangs on a rope from a fixed pivot and can swing
// anywhere on a sphere around it, so it is never locked to one arc: push it
// sideways and it traces ellipses, give it a bit of sideways and depth push and
// it orbits. Hold Space to reel the rope in; the ball speeds up as it shortens
// (angular momentum), and slows again as you let it out. The rope can go slack.
//
// Screen x/y are as usual; z points away from you. Depth shows up as size,
// a shadow on the floor, and a faint trail.
const R = 26;           // ball radius (at z = 0)
const G = 3000;         // px/s^2
const PUSH = 1700;      // px/s^2 from the keys
const DAMP = 0.07;      // air drag per second
const FOCAL = 1100;     // perspective strength
const SUBSTEPS = 16;
const REEL_IN = 300;    // px/s
const REEL_OUT = 220;   // px/s
const MIN_FRAC = 0.4;   // shortest rope as a fraction of full length
const SEGS = 18;
const STR_SUB = 3;
const STR_ITERS = 14;
const STR_DAMP = 0.992;
const TRAIL = 70;

export class Pendulum {
  constructor(w, h) {
    this.hint = 'A/D push sideways · W/S push away / toward you · hold Space to reel the rope in';
    this.resize(w, h);
    this.hue = 175;
    this.len = this.L;
    // Start at rest, hanging straight down.
    this.p = { x: 0, y: this.L, z: 0 };
    this.v = { x: 0, y: 0, z: 0 };
    this.trail = [];
    this.initString();
  }

  resize(w, h) {
    this.w = w;
    this.h = h;
    this.L = Math.max(140, Math.min(340, h * 0.42));
    this.cx = w / 2;
    this.top = h / 2 - this.L * 0.55;
    this.floor = this.L * 1.18; // floor depth below the pivot, for the shadow
    if (this.len === undefined || this.len > this.L) this.len = this.L;
    if (this.str) this.initString();
  }

  initString() {
    this.str = [];
    for (let k = 0; k <= SEGS; k++) {
      const t = k / SEGS;
      const q = { x: this.p.x * t, y: this.p.y * t, z: this.p.z * t };
      this.str.push({ ...q, px: q.x, py: q.y, pz: q.z });
    }
  }

  // Perspective projection about the pivot.
  proj(x, y, z) {
    const s = FOCAL / (FOCAL + z);
    return { x: this.cx + x * s, y: this.top + y * s, s };
  }

  update(dt, keys) {
    const ax = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
    const az = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
    const reeling = keys.has('Space');

    const h = dt / SUBSTEPS;
    const p = this.p;
    const v = this.v;
    for (let s = 0; s < SUBSTEPS; s++) {
      // Reel the rope. If the ball is hanging taut, keep its angular momentum:
      // tangential speed scales with old radius over new radius.
      const target = reeling ? this.L * MIN_FRAC : this.L;
      const rate = (target < this.len ? REEL_IN : REEL_OUT) * h;
      const newLen = this.len + Math.max(-rate, Math.min(rate, target - this.len));
      if (newLen !== this.len) {
        const r = Math.hypot(p.x, p.y, p.z);
        if (r > 1 && r >= this.len - 1.5) {
          const nx = p.x / r;
          const ny = p.y / r;
          const nz = p.z / r;
          const vr = v.x * nx + v.y * ny + v.z * nz;
          const f = r / Math.max(newLen, 1);
          v.x = vr * nx + (v.x - vr * nx) * f;
          v.y = vr * ny + (v.y - vr * ny) * f;
          v.z = vr * nz + (v.z - vr * nz) * f;
        }
        this.len = newLen;
      }

      v.x += ax * PUSH * h;
      v.z += az * PUSH * h;
      v.y += G * h;
      const k = Math.max(0, 1 - DAMP * h);
      v.x *= k; v.y *= k; v.z *= k;
      p.x += v.x * h;
      p.y += v.y * h;
      p.z += v.z * h;
      if (p.z < -FOCAL * 0.6) { p.z = -FOCAL * 0.6; if (v.z < 0) v.z = 0; }

      // Rope: only pulls. Past its length, put the ball back on the sphere and
      // drop the outward part of its velocity.
      const d = Math.hypot(p.x, p.y, p.z);
      if (d > this.len) {
        const nx = p.x / d;
        const ny = p.y / d;
        const nz = p.z / d;
        p.x = nx * this.len; p.y = ny * this.len; p.z = nz * this.len;
        const vn = v.x * nx + v.y * ny + v.z * nz;
        if (vn > 0) { v.x -= vn * nx; v.y -= vn * ny; v.z -= vn * nz; }
      }
    }

    this.stepString(dt);

    const bp = this.proj(p.x, p.y, p.z);
    this.trail.push({ x: bp.x, y: bp.y, s: bp.s });
    if (this.trail.length > TRAIL) this.trail.shift();
  }

  stepString(dt) {
    const h = dt / STR_SUB;
    const link = this.len / SEGS;
    const st = this.str;
    for (let sub = 0; sub < STR_SUB; sub++) {
      for (let k = 1; k < SEGS; k++) {
        const q = st[k];
        const vx = (q.x - q.px) * STR_DAMP;
        const vy = (q.y - q.py) * STR_DAMP;
        const vz = (q.z - q.pz) * STR_DAMP;
        q.px = q.x; q.py = q.y; q.pz = q.z;
        q.x += vx;
        q.y += vy + G * h * h;
        q.z += vz;
      }
      for (let it = 0; it < STR_ITERS; it++) {
        st[0].x = 0; st[0].y = 0; st[0].z = 0;
        st[SEGS].x = this.p.x; st[SEGS].y = this.p.y; st[SEGS].z = this.p.z;
        for (let k = 0; k < SEGS; k++) {
          const a = st[k];
          const c = st[k + 1];
          const dx = c.x - a.x;
          const dy = c.y - a.y;
          const dz = c.z - a.z;
          const d = Math.hypot(dx, dy, dz);
          if (d <= link || d === 0) continue;
          const f = (d - link) / d;
          const wa = k === 0 ? 0 : 1;
          const wc = k + 1 === SEGS ? 0 : 1;
          const sum = wa + wc;
          if (sum === 0) continue;
          a.x += dx * f * (wa / sum); a.y += dy * f * (wa / sum); a.z += dz * f * (wa / sum);
          c.x -= dx * f * (wc / sum); c.y -= dy * f * (wc / sum); c.z -= dz * f * (wc / sum);
        }
      }
    }
  }

  draw(ctx) {
    const hue = this.hue;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Floor shadow: where the ball is above the floor, scaled by depth.
    const b = this.p;
    const sp = this.proj(b.x, this.floor, b.z);
    const height = Math.max(0, this.floor - b.y);
    const sa = Math.max(0.05, 0.35 - height / (this.floor * 4));
    ctx.fillStyle = `rgba(0,0,0,${sa})`;
    ctx.beginPath();
    ctx.ellipse(sp.x, sp.y, R * sp.s * 1.3, R * sp.s * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Trail.
    for (let i = 0; i < this.trail.length; i++) {
      const t = i / this.trail.length;
      ctx.globalAlpha = t * 0.22;
      ctx.fillStyle = `hsl(${hue} 80% 60%)`;
      ctx.beginPath();
      ctx.arc(this.trail[i].x, this.trail[i].y, R * this.trail[i].s * t * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Pivot.
    ctx.shadowColor = `hsl(${hue} 90% 60%)`;
    ctx.shadowBlur = 12;
    ctx.strokeStyle = 'rgba(220,255,255,0.7)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(this.cx - 40, this.top);
    ctx.lineTo(this.cx + 40, this.top);
    ctx.stroke();

    // Rope.
    ctx.shadowBlur = 0;
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(220,255,255,0.55)';
    const pts = this.str.map((q) => this.proj(q.x, q.y, q.z));
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let k = 1; k < pts.length - 1; k++) {
      ctx.quadraticCurveTo(pts[k].x, pts[k].y, (pts[k].x + pts[k + 1].x) / 2, (pts[k].y + pts[k + 1].y) / 2);
    }
    ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
    ctx.stroke();

    // Ball, bigger when nearer and a touch dimmer when far.
    const bp = this.proj(b.x, b.y, b.z);
    const r = R * bp.s;
    const light = Math.max(0.55, Math.min(1.1, bp.s));
    const g = ctx.createRadialGradient(bp.x - r * 0.35, bp.y - r * 0.35, r * 0.1, bp.x, bp.y, r);
    g.addColorStop(0, `hsl(${hue} 70% ${Math.min(92, 85 * light)}%)`);
    g.addColorStop(1, `hsl(${hue} 70% ${45 * light}%)`);
    ctx.globalAlpha = 0.93;
    ctx.shadowColor = `hsl(${hue} 90% 60%)`;
    ctx.shadowBlur = 18;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(bp.x, bp.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }
}
