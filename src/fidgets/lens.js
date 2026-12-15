// A liquid glass bubble you can push around the screen. It refracts whatever is
// actually under it: the main process hides this overlay from screen capture,
// so a live capture of the desktop shows the real windows beneath. The bubble
// is a wide-angle lens (mild magnification in the middle, heavy warping and a
// little colour fringing toward the rim). If capture is unavailable it falls
// back to a plain glass bubble.
const BASE_R = 150;     // px
const ACCEL = 2400;     // px/s^2
const DRAG = 2.0;       // per second
const BOUNCE = 0.55;
const INFLATE = 0.45;   // extra radius fraction while Space is held

const VERT = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const FRAG = `
precision highp float;
uniform sampler2D uTex;
uniform float uHave;      // 1 when the screen texture is valid
uniform vec2 uScreen;     // overlay size in css px
uniform vec2 uOrigin;     // css px position of this canvas on the screen
uniform float uSide;      // canvas size in css px
uniform vec2 uCenter;     // bubble centre, css px, screen space
uniform vec2 uRadii;      // radius along / across the stretch axis
uniform float uAngle;
uniform float uDpr;
uniform float uTime;

vec2 rot(vec2 v, float a) {
  float c = cos(a), s = sin(a);
  return vec2(c * v.x - s * v.y, s * v.x + c * v.y);
}

// Screen sample radius for a point at normalised radius n. One smooth curve
// all the way across (no hard band): nearly 1:1 in the middle, then easing
// into a strong bend at the rim, so the edge shows a compressed, wrapped view
// of the surroundings without any visible seams.
float warp(float n) {
  return n * 0.95 + 0.85 * pow(n, 6.0);
}

// Average several taps across the footprint of this pixel along the radial
// direction. The rim squeezes a lot of screen into few pixels, and without
// this the text there shimmers and aliases.
vec3 lensTap(float n, vec2 dir, float chroma, float Rm) {
  float dn = 1.7 / Rm;
  vec3 acc = vec3(0.0);
  for (int i = 0; i < 7; i++) {
    float t = (float(i) - 3.0) / 3.0 * 0.5;
    float nn = clamp(n + t * dn, 0.0, 1.0);
    vec2 sp = uCenter + rot(dir * warp(nn) * chroma, uAngle) * Rm;
    acc += texture2D(uTex, sp / uScreen).rgb;
  }
  return acc / 7.0;
}

void main() {
  // gl_FragCoord is bottom-up; the canvas is drawn top-down at uOrigin.
  vec2 pos = uOrigin + vec2(gl_FragCoord.x / uDpr, uSide - gl_FragCoord.y / uDpr);
  vec2 p = rot(pos - uCenter, -uAngle);
  vec2 q = p / uRadii;
  float n = length(q);
  if (n >= 1.0) { gl_FragColor = vec4(0.0); return; }
  float Rm = 0.5 * (uRadii.x + uRadii.y);
  // About 1.5 css px of anti-aliasing at the silhouette.
  float edge = clamp((1.0 - n) * Rm / 1.5, 0.0, 1.0);
  vec2 dir = q / max(n, 1e-4);

  vec3 col;
  if (uHave > 0.5) {
    // Faint colour fringing that only shows near the rim.
    float ca = 0.014 * n * n * n;
    col = vec3(
      lensTap(n, dir, 1.0 + ca, Rm).r,
      lensTap(n, dir, 1.0, Rm).g,
      lensTap(n, dir, 1.0 - ca, Rm).b);
  } else {
    col = mix(vec3(0.62, 0.82, 0.95), vec3(0.38, 0.62, 0.85), n);
  }

  // Glass: barely tinted, a touch darker and more reflective at the rim.
  col = mix(col, col * vec3(0.95, 1.0, 1.04), 0.4);
  col *= mix(1.0, 0.9, n * n * n);
  float rim = pow(n, 6.0);
  col += vec3(0.6, 0.78, 0.92) * rim * 0.16;

  // One soft highlight arc, top-left, and a faint return light opposite.
  vec2 L = normalize(vec2(-0.55, -0.8));
  float arc = pow(n, 9.0) * pow(max(dot(dir, L), 0.0), 2.5);
  float back = pow(n, 9.0) * pow(max(dot(dir, -L), 0.0), 3.0);
  col += vec3(1.0) * arc * 0.55 + vec3(0.6, 0.85, 1.0) * back * 0.15;

  float a = edge * (uHave > 0.5 ? 1.0 : 0.38 + 0.4 * rim);
  gl_FragColor = vec4(col * a, a);
}
`;

function compile(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(s));
  }
  return s;
}

export class Lens {
  constructor(w, h) {
    this.hint = 'arrows / WASD push the bubble · hold Space to inflate it';
    this.gl = null;
    this.ready = false;
    this.token = 0;
    this.dirty = false;
    this.lastUpload = 0;
    this.resize(w, h);
    this.x = w / 2;
    this.y = h / 2;
    this.vx = 0;
    this.vy = 0;
    this.r = BASE_R;
    this.stretch = 0;
    this.stretchV = 0;
    this.angle = 0;
    this.t = 0;
    this.initGL();
    this.resume();
  }

  resize(w, h) {
    this.w = w;
    this.h = h;
  }

  initGL() {
    try {
      const c = document.createElement('canvas');
      const gl = c.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: true });
      if (!gl) throw new Error('no webgl');
      const prog = gl.createProgram();
      gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VERT));
      gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FRAG));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
      gl.useProgram(prog);

      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, 'aPos');
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));

      this.canvas = c;
      this.gl = gl;
      this.tex = tex;
      this.u = {};
      for (const n of ['uTex', 'uHave', 'uScreen', 'uOrigin', 'uSide', 'uCenter', 'uRadii', 'uAngle', 'uDpr', 'uTime']) {
        this.u[n] = gl.getUniformLocation(prog, n);
      }
      this.haveTex = false;
    } catch (err) {
      console.warn('lens: WebGL unavailable', err);
      this.gl = null;
    }
  }

  // Start (or restart) the live capture of this display.
  async resume() {
    this.stopCapture();
    const token = ++this.token;
    try {
      const src = await window.fidgetHost.screenSource();
      console.log('lens: source', JSON.stringify(src));
      if (!src || token !== this.token) return;
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          mandatory: {
            chromeMediaSource: 'desktop',
            chromeMediaSourceId: src.id,
            minWidth: 640, minHeight: 360,
            maxWidth: src.width, maxHeight: src.height,
            maxFrameRate: 60,
          },
        },
      });
      if (token !== this.token) { stream.getTracks().forEach((t) => t.stop()); return; }
      const v = document.createElement('video');
      v.muted = true;
      v.srcObject = stream;
      await v.play();
      console.log('lens: playing', v.readyState);
      this.stream = stream;
      this.video = v;
      // A still desktop may never emit another frame, so don't wait for one.
      this.dirty = true;
      const onFrame = () => {
        this.dirty = true;
        if (this.video === v) v.requestVideoFrameCallback(onFrame);
      };
      v.requestVideoFrameCallback(onFrame);
    } catch (err) {
      console.warn('lens: screen capture failed, using plain glass', err);
    }
  }

  stopCapture() {
    if (this.stream) this.stream.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.video = null;
    this.haveTex = false;
    this.dirty = false;
  }

  pause() { this.token++; this.stopCapture(); }
  destroy() { this.pause(); }

  update(dt, keys) {
    this.t += dt;
    const ax = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
    const ay = (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0);
    const len = Math.hypot(ax, ay) || 1;
    this.vx += (ax / len) * (ax || ay ? ACCEL : 0) * dt;
    this.vy += (ay / len) * (ax || ay ? ACCEL : 0) * dt;
    const k = Math.max(0, 1 - DRAG * dt);
    this.vx *= k;
    this.vy *= k;

    const targetR = BASE_R * (1 + (keys.has('Space') ? INFLATE : 0));
    this.r += (targetR - this.r) * Math.min(1, dt * 6);

    this.x += this.vx * dt;
    this.y += this.vy * dt;
    const m = this.r * 0.9;
    let hit = 0;
    if (this.x < m) { this.x = m; hit = Math.abs(this.vx); this.vx = Math.abs(this.vx) * BOUNCE; }
    if (this.x > this.w - m) { this.x = this.w - m; hit = Math.abs(this.vx); this.vx = -Math.abs(this.vx) * BOUNCE; }
    if (this.y < m) { this.y = m; hit = Math.abs(this.vy); this.vy = Math.abs(this.vy) * BOUNCE; }
    if (this.y > this.h - m) { this.y = this.h - m; hit = Math.abs(this.vy); this.vy = -Math.abs(this.vy) * BOUNCE; }

    // Jelly: stretch along the direction of travel, springing back with
    // overshoot; hitting an edge squashes it.
    const sp = Math.hypot(this.vx, this.vy);
    if (sp > 30) this.angle = Math.atan2(this.vy, this.vx);
    const target = Math.min(0.32, sp / 2600);
    this.stretchV += ((target - this.stretch) * 190 - this.stretchV * 9) * dt;
    if (hit > 150) this.stretchV -= hit * 0.0016;
    this.stretch += this.stretchV * dt;
    this.stretch = Math.max(-0.3, Math.min(0.45, this.stretch));
  }

  draw(ctx) {
    const gl = this.gl;
    if (!gl) return;
    const dpr = window.devicePixelRatio || 1;
    const wob = 1 + 0.012 * Math.sin(this.t * 2.3) + 0.008 * Math.sin(this.t * 3.7 + 1);
    const along = this.r * (1 + this.stretch) * wob;
    const across = this.r / (1 + this.stretch * 0.75) * wob;
    const side = Math.ceil(2 * Math.max(along, across) + 6);
    const cw = Math.round(side * dpr);
    if (this.canvas.width !== cw) { this.canvas.width = cw; this.canvas.height = cw; }
    const ox = Math.round(this.x - side / 2);
    const oy = Math.round(this.y - side / 2);

    // Pull the newest captured frame into the texture.
    // Refresh on new frames, and at least every 100ms in case none are announced.
    const now = performance.now();
    if (this.video && this.video.readyState >= 2 && (this.dirty || now - this.lastUpload > 100)) {
      this.lastUpload = now;
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.video);
      if (!this.haveTex) console.log('lens: live capture', this.video.videoWidth + 'x' + this.video.videoHeight);
      this.haveTex = true;
      this.dirty = false;
    }

    gl.viewport(0, 0, cw, cw);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const u = this.u;
    gl.uniform1i(u.uTex, 0);
    gl.uniform1f(u.uHave, this.haveTex ? 1 : 0);
    gl.uniform2f(u.uScreen, this.w, this.h);
    gl.uniform2f(u.uOrigin, ox, oy);
    gl.uniform1f(u.uSide, side);
    gl.uniform2f(u.uCenter, this.x, this.y);
    gl.uniform2f(u.uRadii, along, across);
    gl.uniform1f(u.uAngle, this.angle);
    gl.uniform1f(u.uDpr, dpr);
    gl.uniform1f(u.uTime, this.t);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    ctx.drawImage(this.canvas, ox, oy, side, side);
  }
}
