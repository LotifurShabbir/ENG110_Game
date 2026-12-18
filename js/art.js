/* ==========================================================================
   art.js - The Unseen Atlas
   Reusable hand-crafted rendering kit:
     · math / easing / seeded randomness
     · procedural paper grain
     · watercolor wash sprites (layered, deformed polygons - cached)
     · variable-width ink strokes & wobbly hand-drawn shapes
     · glow / sparkle sprites
     · particle system + screen shake
     · articulated characters (Little Prince, Fox, Rose, generic figure)
     · realm emblems for the constellation map & codex
   ========================================================================== */

/* ----------------------------------------------------------------------------
   Palette & math
---------------------------------------------------------------------------- */
export const PALETTE = {
  parchment: '#FAF6EE',
  parchmentDeep: '#F1E6D0',
  cream: '#FFFDF7',
  ink: '#2C2A29',
  gold: '#D4A359',
  goldLight: '#EFCB86',
  terracotta: '#C85A32',
  sage: '#6B8E78',
  sageDeep: '#557562',
  indigo: '#3B426B',
  rose: '#C94C58',
  skin: '#F3DAC0',
  hair: '#E9B949',
  ledger: '#D9D8D3',
  ledgerInk: '#7E7C77',
};

export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const invLerp = (a, b, v) => clamp((v - a) / (b - a));
/** Frame-rate independent smoothing toward a target. */
export const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));

export const Ease = {
  linear: (t) => t,
  inQuad: (t) => t * t,
  outQuad: (t) => 1 - (1 - t) * (1 - t),
  inOutQuad: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  inCubic: (t) => t * t * t,
  outCubic: (t) => 1 - Math.pow(1 - t, 3),
  inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  inOutSine: (t) => -(Math.cos(Math.PI * t) - 1) / 2,
  outExpo: (t) => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  outBack: (t) => {
    const c1 = 1.70158, c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  },
  outElastic: (t) => {
    if (t === 0 || t === 1) return t;
    return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (TAU / 3)) + 1;
  },
};

/** Deterministic PRNG so hand-drawn wobbles stay stable frame to frame. */
export function mulberry32(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const gauss = (rng) => (rng() + rng() + rng() - 1.5) / 1.5;
export const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
export const pick = (arr) => arr[(Math.random() * arr.length) | 0];

/** Smooth 1D value noise built from incommensurate sines (cheap, good enough). */
export function noise1(x, seed = 0) {
  return (
    Math.sin(x * 1.0 + seed * 1.7) * 0.5 +
    Math.sin(x * 2.31 + seed * 3.1) * 0.3 +
    Math.sin(x * 5.17 + seed * 0.7) * 0.2
  );
}

const _rgbCache = new Map();
export function hexToRgb(hex) {
  let c = _rgbCache.get(hex);
  if (c) return c;
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((x) => x + x).join('') : h, 16);
  c = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  _rgbCache.set(hex, c);
  return c;
}
export function rgba(hex, a = 1) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}
export function mixHex(a, b, t) {
  const A = hexToRgb(a), B = hexToRgb(b);
  const c = A.map((v, i) => Math.round(lerp(v, B[i], t)));
  return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
}

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

/* ----------------------------------------------------------------------------
   Paper grain
---------------------------------------------------------------------------- */
/** Tileable warm paper grain (speckle + fibres). Returns a canvas. */
export function createPaperTexture(size = 320, seed = 11, strength = 1) {
  const c = makeCanvas(size, size);
  const g = c.getContext('2d');
  const img = g.createImageData(size, size);
  const rng = mulberry32(seed);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = rng();
    const v = 255 - (r * r * r * 46 + rng() * 6) * strength;
    d[i] = v;
    d[i + 1] = v - 3;
    d[i + 2] = v - 9;
    d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  // fibres - drawn three times with wrap offsets so the tile stays seamless
  for (let k = 0; k < 170; k++) {
    const x = rng() * size, y = rng() * size;
    const len = 6 + rng() * 22, a = rng() * TAU, bend = (rng() - 0.5) * 10;
    g.strokeStyle = `rgba(120,96,60,${(0.035 + rng() * 0.05) * Math.min(1, strength * 1.4)})`;
    g.lineWidth = 0.4 + rng() * 0.7;
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        g.beginPath();
        g.moveTo(x + ox, y + oy);
        g.quadraticCurveTo(
          x + ox + Math.cos(a) * len * 0.5 + bend, y + oy + Math.sin(a) * len * 0.5 - bend,
          x + ox + Math.cos(a) * len, y + oy + Math.sin(a) * len,
        );
        g.stroke();
      }
    }
  }
  return c;
}

/* ----------------------------------------------------------------------------
   Watercolor washes
---------------------------------------------------------------------------- */
function deform(points, depth, variance, rng) {
  let pts = points;
  for (let d = 0; d < depth; d++) {
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      out.push(a);
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const v = (a[2] + b[2]) * 0.5;
      out.push([
        (a[0] + b[0]) / 2 + gauss(rng) * len * variance * v,
        (a[1] + b[1]) / 2 + gauss(rng) * len * variance * v,
        v * (0.85 + rng() * 0.3),
      ]);
    }
    pts = out;
  }
  return pts;
}

function fillPoly(g, pts) {
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.closePath();
}

const _washCache = new Map();
/**
 * A watercolor blot rendered once into an offscreen canvas.
 * opts: seed, layers, alpha, sx, sy (ellipse stretch), edge (pigment edge darkening)
 */
export function getWashSprite(radius, color, opts = {}) {
  const { seed = 1, layers = 20, alpha = 0.05, sx = 1, sy = 1, edge = true, spread = 1 } = opts;
  const r = Math.max(4, Math.round(radius));
  const key = `${r}|${color}|${seed}|${layers}|${alpha}|${sx}|${sy}|${edge}|${spread}`;
  let s = _washCache.get(key);
  if (s) return s;

  const pad = 1.45;
  const w = r * 2 * sx * pad, h = r * 2 * sy * pad;
  const c = makeCanvas(w, h);
  const g = c.getContext('2d');
  const rng = mulberry32(seed * 9973 + r);
  const cx = w / 2, cy = h / 2;
  const base = [];
  const N = 10;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU;
    const rr = r * (0.82 + rng() * 0.12);
    base.push([cx + Math.cos(a) * rr * sx, cy + Math.sin(a) * rr * sy, 0.5 + rng() * 1.1]);
  }
  const shape = deform(base, 2, 0.32 * spread, rng);
  g.fillStyle = color;
  for (let l = 0; l < layers; l++) {
    const poly = deform(shape, 3, 0.22 * spread, rng);
    g.globalAlpha = alpha;
    fillPoly(g, poly);
    g.fill();
    if (edge && l % 3 === 0) {
      g.globalAlpha = alpha * 0.9;
      g.lineWidth = 1.2;
      g.strokeStyle = color;
      g.stroke();
    }
  }
  g.globalAlpha = 1;
  s = { canvas: c, w, h };
  _washCache.set(key, s);
  return s;
}

/** Draw a cached watercolor wash centred at (x,y). `scale` grows it without re-rendering. */
export function drawWash(ctx, x, y, radius, color, opts = {}) {
  const s = getWashSprite(radius, color, opts);
  const sc = opts.scale ?? 1;
  const a = opts.drawAlpha ?? 1;
  if (a <= 0) return;
  const prev = ctx.globalAlpha;
  ctx.globalAlpha = prev * a;
  ctx.drawImage(s.canvas, x - (s.w * sc) / 2, y - (s.h * sc) / 2, s.w * sc, s.h * sc);
  ctx.globalAlpha = prev;
}

/** Soft watercolor cloud sprite composed of several washes and a shaded underside. */
const _cloudCache = new Map();
export function getCloudSprite(w, seed = 1, tint = '#FFFFFF') {
  const key = `${Math.round(w)}|${seed}|${tint}`;
  let s = _cloudCache.get(key);
  if (s) return s;
  const h = w * 0.55;
  const c = makeCanvas(w * 1.3, h * 1.5);
  const g = c.getContext('2d');
  const rng = mulberry32(seed * 31);
  const cx = c.width / 2, cy = c.height / 2;
  // underside shadow
  for (let i = 0; i < 5; i++) {
    const px = cx + (i - 2) * w * 0.16 + (rng() - 0.5) * 10;
    drawWash(g, px, cy + h * 0.16, w * (0.12 + rng() * 0.05), '#BFB3C4', { seed: seed + i, layers: 10, alpha: 0.018, sy: 0.5 });
  }
  for (let i = 0; i < 7; i++) {
    const t = i / 6;
    const px = cx + (t - 0.5) * w * 0.8 + (rng() - 0.5) * 12;
    const py = cy - Math.sin(t * Math.PI) * h * 0.22 + (rng() - 0.5) * 8;
    drawWash(g, px, py, w * (0.12 + Math.sin(t * Math.PI) * 0.1), tint, { seed: seed * 7 + i, layers: 14, alpha: 0.09, sy: 0.75 });
  }
  s = { canvas: c, w: c.width, h: c.height };
  _cloudCache.set(key, s);
  return s;
}

/* ----------------------------------------------------------------------------
   Glow & sparkle sprites
---------------------------------------------------------------------------- */
const _glowCache = new Map();
export function getGlowSprite(color) {
  let c = _glowCache.get(color);
  if (c) return c;
  c = makeCanvas(128, 128);
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, rgba(color, 1));
  grd.addColorStop(0.25, rgba(color, 0.55));
  grd.addColorStop(0.6, rgba(color, 0.14));
  grd.addColorStop(1, rgba(color, 0));
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  _glowCache.set(color, c);
  return c;
}
export function drawGlow(ctx, x, y, r, color, alpha = 1) {
  if (alpha <= 0 || r <= 0) return;
  const prev = ctx.globalAlpha;
  ctx.globalAlpha = prev * alpha;
  ctx.drawImage(getGlowSprite(color), x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = prev;
}

/** Concave four-pointed twinkle. */
export function sparklePath(ctx, x, y, r, rot = 0, pinch = 0.22) {
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = rot + (i / 4) * TAU;
    const a2 = a + TAU / 8;
    const ox = x + Math.cos(a) * r, oy = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(ox, oy);
    else ctx.lineTo(ox, oy);
    ctx.quadraticCurveTo(x + Math.cos(a2) * r * pinch, y + Math.sin(a2) * r * pinch,
      x + Math.cos(a + TAU / 4) * r, y + Math.sin(a + TAU / 4) * r);
  }
  ctx.closePath();
}
export function drawSparkle(ctx, x, y, r, color, alpha = 1, rot = 0) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = color;
  sparklePath(ctx, x, y, r, rot);
  ctx.fill();
  ctx.restore();
}

export function starPath(ctx, x, y, rOuter, rInner, points = 5, rot = -Math.PI / 2) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? rOuter : rInner;
    const a = rot + (i / (points * 2)) * TAU;
    const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

/* ----------------------------------------------------------------------------
   Ink: wobbly lines & variable-width strokes
---------------------------------------------------------------------------- */
/** Points along a line from a→b with seeded perpendicular wobble. */
export function wobblyLine(ax, ay, bx, by, seed = 1, segments = 12, amp = 1.6) {
  const rng = mulberry32(seed);
  const dx = bx - ax, dy = by - ay;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  const pts = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const w = i === 0 || i === segments ? 0 : (rng() - 0.5) * 2 * amp;
    pts.push([ax + dx * t + nx * w, ay + dy * t + ny * w]);
  }
  return pts;
}

/** Points on a hand-drawn circle; overshoots slightly like a real pen loop. */
export function wobblyCircle(cx, cy, r, seed = 1, n = 40, amp = 0.05, overshoot = 0.12) {
  const rng = mulberry32(seed);
  const phase = rng() * TAU;
  const pts = [];
  const total = n + Math.round(n * overshoot);
  for (let i = 0; i <= total; i++) {
    const a = phase + (i / n) * TAU;
    const rr = r * (1 + Math.sin(a * 3 + phase) * amp * 0.5 + (rng() - 0.5) * amp * 0.6 + (i / total) * amp * 0.6);
    pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
  }
  return pts;
}

/** Smooth polyline through points via mid-point quadratics. */
export function smoothPath(ctx, pts, closed = false) {
  if (pts.length < 2) return;
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
    ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
  }
  const last = pts[pts.length - 1];
  ctx.lineTo(last[0], last[1]);
  if (closed) ctx.closePath();
}

/**
 * Variable-width brush/ink stroke along `pts`, filled as a polygon so it tapers
 * like a dip pen. opts: width, color, alpha, taper (0..1), seed.
 */
export function inkStroke(ctx, pts, opts = {}) {
  const { width = 2, color = PALETTE.ink, alpha = 1, taper = 1, seed = 3 } = opts;
  const n = pts.length;
  if (n < 2) return;
  const rng = mulberry32(seed);
  const L = [], R = [];
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    dx /= len; dy /= len;
    const t = i / (n - 1);
    const tap = 1 - taper + taper * Math.sin(Math.PI * clamp(t * 0.92 + 0.04));
    const w = width * 0.5 * tap * (0.8 + rng() * 0.4);
    L.push([p[0] - dy * w, p[1] + dx * w]);
    R.push([p[0] + dy * w, p[1] - dx * w]);
  }
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  smoothPath(ctx, L);
  const Rr = R.reverse();
  ctx.lineTo(Rr[0][0], Rr[0][1]);
  for (let i = 1; i < Rr.length - 1; i++) {
    const mx = (Rr[i][0] + Rr[i + 1][0]) / 2, my = (Rr[i][1] + Rr[i + 1][1]) / 2;
    ctx.quadraticCurveTo(Rr[i][0], Rr[i][1], mx, my);
  }
  ctx.lineTo(Rr[Rr.length - 1][0], Rr[Rr.length - 1][1]);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function inkLine(ctx, ax, ay, bx, by, opts = {}) {
  const len = Math.hypot(bx - ax, by - ay);
  const pts = wobblyLine(ax, ay, bx, by, opts.seed ?? 1, Math.max(3, Math.round(len / 14)), opts.wobble ?? Math.min(2, len * 0.02));
  inkStroke(ctx, pts, opts);
}

export function inkCircle(ctx, cx, cy, r, opts = {}) {
  inkStroke(ctx, wobblyCircle(cx, cy, r, opts.seed ?? 1, opts.n ?? 44, opts.wobble ?? 0.04), { taper: 0.6, ...opts });
}

/** Wrap text to a max width; returns lines. */
export function wrapText(ctx, text, maxW) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line);
      line = w;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

/* ----------------------------------------------------------------------------
   Particles
---------------------------------------------------------------------------- */
/**
 * Lightweight particle system. kinds:
 *  'dust'  - floating ink motes        'mote'  - soft gold glow
 *  'spark' - twinkling 4-point star    'petal' - tumbling coloured leaf
 *  'ember' - rising warm glow
 */
export class ParticleSystem {
  constructor(max = 700) {
    this.max = max;
    this.list = [];
  }
  emit(o) {
    if (this.list.length >= this.max) return null;
    const p = {
      x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1.5, size: 2,
      color: PALETTE.gold, kind: 'mote', rot: Math.random() * TAU, vr: 0,
      drag: 0.6, gravity: 0, flutter: 0, alpha: 1, seed: Math.random() * 100,
      ...o,
    };
    this.list.push(p);
    return p;
  }
  burst(x, y, n, o = {}) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      const sp = (o.speed ?? 120) * (0.35 + Math.random() * 0.65);
      this.emit({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        max: (o.life ?? 1.2) * (0.6 + Math.random() * 0.6),
        size: (o.size ?? 3) * (0.6 + Math.random() * 0.8),
        vr: (Math.random() - 0.5) * 6,
        ...o,
      });
    }
  }
  update(dt) {
    const L = this.list;
    for (let i = L.length - 1; i >= 0; i--) {
      const p = L[i];
      p.life += dt;
      if (p.life >= p.max) {
        L[i] = L[L.length - 1];
        L.pop();
        continue;
      }
      const dragK = Math.exp(-p.drag * dt);
      p.vx *= dragK;
      p.vy *= dragK;
      p.vy += p.gravity * dt;
      if (p.flutter) p.vx += Math.sin(p.life * 3 + p.seed) * p.flutter * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
    }
  }
  render(ctx) {
    for (const p of this.list) {
      const t = p.life / p.max;
      const fade = Math.min(1, t * 6) * (1 - Ease.inQuad(t)) * p.alpha;
      if (fade <= 0.01) continue;
      switch (p.kind) {
        case 'dust':
          ctx.globalAlpha = fade * 0.5;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.ellipse(p.x, p.y, p.size, p.size * 0.7, p.rot, 0, TAU);
          ctx.fill();
          break;
        case 'spark': {
          const tw = 0.6 + 0.4 * Math.sin(p.life * 14 + p.seed);
          ctx.globalAlpha = 1;
          drawGlow(ctx, p.x, p.y, p.size * 5, p.color, fade * 0.5);
          drawSparkle(ctx, p.x, p.y, p.size * 1.6 * tw, '#FFF8E6', fade, p.rot);
          break;
        }
        case 'petal':
          ctx.save();
          ctx.globalAlpha = fade * 0.9;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.scale(1, Math.cos(p.life * 4 + p.seed) * 0.8 + 0.2);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.moveTo(-p.size, 0);
          ctx.quadraticCurveTo(0, -p.size * 0.9, p.size, 0);
          ctx.quadraticCurveTo(0, p.size * 0.9, -p.size, 0);
          ctx.fill();
          ctx.restore();
          break;
        case 'ember':
        case 'mote':
        default:
          ctx.globalAlpha = 1;
          drawGlow(ctx, p.x, p.y, p.size * 4, p.color, fade * 0.7);
          break;
      }
    }
    ctx.globalAlpha = 1;
  }
}

/* ----------------------------------------------------------------------------
   Screen shake (trauma model)
---------------------------------------------------------------------------- */
export class ScreenShake {
  constructor() {
    this.trauma = 0;
    this.t = 0;
  }
  add(amount) {
    this.trauma = Math.min(1, this.trauma + amount);
  }
  update(dt) {
    this.t += dt;
    this.trauma = Math.max(0, this.trauma - dt * 1.4);
  }
  apply(ctx, maxOffset = 16) {
    const s = this.trauma * this.trauma;
    if (s <= 0.0001) return;
    const x = maxOffset * s * noise1(this.t * 28, 1);
    const y = maxOffset * s * noise1(this.t * 28, 7);
    const r = 0.025 * s * noise1(this.t * 22, 3);
    ctx.translate(x, y);
    ctx.rotate(r);
  }
}

/* ----------------------------------------------------------------------------
   Articulated characters
   Coordinate system: origin at the feet, +y down, figure ≈ 64 units tall.
   Angles for limbs are measured from "straight down"; positive swings forward.
---------------------------------------------------------------------------- */
function limb(ctx, x, y, a1, l1, a2, l2, w, color, outline = PALETTE.ink) {
  const kx = x + Math.sin(a1) * l1, ky = y + Math.cos(a1) * l1;
  const fx = kx + Math.sin(a1 + a2) * l2, fy = ky + Math.cos(a1 + a2) * l2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(kx, ky);
  ctx.lineTo(fx, fy);
  ctx.strokeStyle = outline;
  ctx.lineWidth = w + 2.2;
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.stroke();
  return { x: fx, y: fy, a: a1 + a2 };
}

function boot(ctx, x, y, a, color = '#3A302C') {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-a * 0.4);
  ctx.fillStyle = color;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-2.6, -2.2);
  ctx.quadraticCurveTo(-3.2, 1.8, -1, 1.8);
  ctx.lineTo(4.4, 1.8);
  ctx.quadraticCurveTo(5.4, 0.2, 2.6, -1.2);
  ctx.lineTo(2, -2.6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/** Shared walk/idle pose solver. */
function solvePose(st) {
  const t = st.t ?? 0;
  const walk = clamp(st.walk ?? 0);
  const p = st.phase ?? t * 7;
  const legA = Math.sin(p) * 0.55 * walk;
  const legB = Math.sin(p + Math.PI) * 0.55 * walk;
  const kneeA = -Math.max(0, Math.cos(p)) * 0.95 * walk;
  const kneeB = -Math.max(0, Math.cos(p + Math.PI)) * 0.95 * walk;
  const bob = walk > 0.02 ? -Math.abs(Math.sin(p)) * 1.8 * walk : Math.sin(t * 2.1) * 0.5;
  return { t, walk, p, legA, legB, kneeA, kneeB, bob, armA: -legA * 0.9, armB: -legB * 0.9 };
}

/**
 * The Little Prince - golden tousled hair, long sage coat, wind-caught scarf.
 * st: { t, walk (0..1), phase, facing (±1), wind (0..2), lookUp (0..1), armRaise (0..1) }
 */
export function drawLittlePrince(ctx, x, y, s = 1, st = {}) {
  const P = solvePose(st);
  const facing = st.facing ?? 1;
  const wind = st.wind ?? 0.8;
  const lookUp = st.lookUp ?? 0;
  const raise = st.armRaise ?? 0;
  const t = P.t;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s * facing, s);

  // soft contact shadow
  ctx.fillStyle = 'rgba(44,42,41,0.14)';
  ctx.beginPath();
  ctx.ellipse(0, 0.5, 11, 2.4, 0, 0, TAU);
  ctx.fill();

  const hipY = -24 + P.bob;
  // back leg
  const fb = limb(ctx, -1, hipY, P.legB, 12, P.kneeB, 11.5, 4.2, '#4E6B58');
  boot(ctx, fb.x, fb.y, fb.a, '#2F2826');

  // scarf tail (behind body)
  drawScarf(ctx, 0, -42 + P.bob, t, wind, P.walk);

  // back arm
  limb(ctx, -1, -39 + P.bob, P.armB - 0.1, 8, 0.35, 7, 3.6, '#4E6B58');

  // front leg
  const ff = limb(ctx, 1, hipY, P.legA, 12, P.kneeA, 11.5, 4.4, '#5A7C66');
  boot(ctx, ff.x, ff.y, ff.a, '#3A302C');

  // coat
  const sway = Math.sin(t * 3.2) * 0.8 + P.walk * Math.sin(P.p * 2) * 1.2;
  ctx.fillStyle = PALETTE.sage;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-5.5, -41 + P.bob);
  ctx.quadraticCurveTo(-8, -30 + P.bob, -11 - sway, -15 + P.bob);
  ctx.quadraticCurveTo(0, -12 + P.bob, 11.5 - sway * 0.6, -15.5 + P.bob);
  ctx.quadraticCurveTo(8, -30 + P.bob, 5.5, -41 + P.bob);
  ctx.quadraticCurveTo(0, -43.5 + P.bob, -5.5, -41 + P.bob);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // coat shading & opening
  ctx.fillStyle = 'rgba(44,42,41,0.12)';
  ctx.beginPath();
  ctx.moveTo(-5.5, -40 + P.bob);
  ctx.quadraticCurveTo(-8, -30 + P.bob, -11 - sway, -15 + P.bob);
  ctx.lineTo(-6 - sway, -14 + P.bob);
  ctx.quadraticCurveTo(-4, -30 + P.bob, -3, -40 + P.bob);
  ctx.fill();
  ctx.strokeStyle = 'rgba(44,42,41,0.55)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(1.5, -39 + P.bob);
  ctx.quadraticCurveTo(2.5, -27 + P.bob, 2 - sway * 0.4, -13.5 + P.bob);
  ctx.stroke();
  // golden belt + star buttons
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-7.2, -27 + P.bob);
  ctx.quadraticCurveTo(0, -25.5 + P.bob, 7.4, -27.5 + P.bob);
  ctx.stroke();
  for (const by of [-35, -31]) drawSparkle(ctx, 3.6, by + P.bob, 1.4, PALETTE.gold, 1, 0.3);

  // scarf knot over the collar
  ctx.fillStyle = PALETTE.gold;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(0.5, -42 + P.bob, 5.6, 2.6, -0.08, 0, TAU);
  ctx.fill();
  ctx.stroke();

  // head
  const hx = 1.2, hy = -50.5 + P.bob;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(-lookUp * 0.35);
  ctx.fillStyle = PALETTE.skin;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-7.5, 0);
  ctx.bezierCurveTo(-7.8, -6, -3, -8.6, 1, -8.4);
  ctx.bezierCurveTo(6, -8, 8.6, -4, 8.4, 0.5);
  ctx.bezierCurveTo(8.2, 5, 5, 8, 0.5, 8);
  ctx.bezierCurveTo(-4.5, 8, -7.4, 4.5, -7.5, 0);
  ctx.fill();
  ctx.stroke();
  // blush, eye, mouth
  ctx.fillStyle = rgba(PALETTE.rose, 0.28);
  ctx.beginPath();
  ctx.ellipse(4.8, 3, 2.2, 1.4, 0, 0, TAU);
  ctx.fill();
  const blink = (t % 4.2) > 4.05 ? 0.15 : 1;
  ctx.fillStyle = PALETTE.ink;
  ctx.beginPath();
  ctx.ellipse(4.6, -0.8, 0.95, 1.25 * blink, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(4.2, 4.6);
  ctx.quadraticCurveTo(5.5, 5.4, 6.6, 4.5);
  ctx.stroke();
  // hair - flame-like golden tufts that ripple in the wind
  ctx.fillStyle = PALETTE.hair;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 0.9;
  // windswept golden locks, leaning back
  const tufts = [
    [-7.2, 1, -11.5, 1.5], [-7, -2, -12, -4.5], [-6, -5, -11, -9], [-3.5, -7, -8, -12],
    [-0.5, -8, -4, -13], [2.5, -8, 0.5, -12.5], [5, -6.8, 4.5, -11],
  ];
  ctx.beginPath();
  ctx.moveTo(-7.6, 2);
  for (let i = 0; i < tufts.length; i++) {
    const [bx, by, tx, ty] = tufts[i];
    const w = Math.sin(t * 5 + i * 1.3) * 0.9 * wind;
    ctx.quadraticCurveTo(bx - 1.5, by - 2.5, tx + w - wind, ty + Math.abs(w) * 0.3);
    ctx.quadraticCurveTo(bx + 1.5, by - 2.2, bx + 2.4, by + 0.4);
  }
  ctx.quadraticCurveTo(7.5, -4, 6, -3);
  ctx.quadraticCurveTo(0, -4.5, -4, -2.5);
  ctx.quadraticCurveTo(-6, 0, -7.6, 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // front arm (optionally raised toward the stars)
  const armA = lerp(P.armA + 0.1, Math.PI * 0.85, raise);
  const armBend = lerp(-0.45, 0.15, raise);
  const hand = limb(ctx, 1, -39 + P.bob, armA, 8, armBend, 7, 3.8, '#5A7C66');
  ctx.fillStyle = PALETTE.skin;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.ellipse(hand.x, hand.y, 1.9, 2.1, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawScarf(ctx, nx, ny, t, wind, walk) {
  const N = 9;
  const pts = [];
  let x = nx, y = ny, a = Math.PI + 0.25;
  for (let i = 0; i < N; i++) {
    pts.push([x, y]);
    const flap = Math.sin(t * (6 + walk * 3) - i * 0.75) * (0.12 + i * 0.045) * (0.6 + wind);
    a = Math.PI + 0.1 - wind * 0.12 + flap - i * 0.02 * (1 - wind);
    const seg = 3.4 + i * 0.12;
    x += Math.cos(a) * seg;
    y += Math.sin(a) * seg + (1 - wind) * 0.9;
  }
  const L = [], R = [];
  for (let i = 0; i < N; i++) {
    const a0 = pts[Math.max(0, i - 1)], b0 = pts[Math.min(N - 1, i + 1)];
    let dx = b0[0] - a0[0], dy = b0[1] - a0[1];
    const len = Math.hypot(dx, dy) || 1;
    dx /= len; dy /= len;
    const w = lerp(2.4, 1.6, i / (N - 1));
    L.push([pts[i][0] - dy * w, pts[i][1] + dx * w]);
    R.push([pts[i][0] + dy * w, pts[i][1] - dx * w]);
  }
  ctx.fillStyle = PALETTE.gold;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1;
  ctx.beginPath();
  smoothPath(ctx, L);
  const Rr = R.reverse();
  for (const p of Rr) ctx.lineTo(p[0], p[1]);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // forked tip
  const tip = pts[N - 1];
  ctx.beginPath();
  ctx.moveTo(tip[0], tip[1] - 1.5);
  ctx.lineTo(tip[0] - 3, tip[1] - 2.5 + Math.sin(t * 7) * 1.2);
  ctx.lineTo(tip[0] - 1, tip[1]);
  ctx.lineTo(tip[0] - 3, tip[1] + 2.4 + Math.sin(t * 7 + 1) * 1.2);
  ctx.lineTo(tip[0], tip[1] + 1.5);
  ctx.fill();
  ctx.stroke();
}

/**
 * Generic articulated figure for later realms (the boy-hero of Birpurush,
 * cooks, guests...). look: { skin, hair, top, bottom, accent, hat:'none'|'turban'|'crown'|'cap', skirt }
 */
export function drawFigure(ctx, x, y, s = 1, st = {}, look = {}) {
  const P = solvePose(st);
  const L = {
    skin: '#E2B992', hair: '#2C2A29', top: PALETTE.terracotta, bottom: '#E8DCC4',
    accent: PALETTE.gold, hat: 'none', skirt: false, ...look,
  };
  const facing = st.facing ?? 1;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s * facing, s);
  ctx.fillStyle = 'rgba(44,42,41,0.14)';
  ctx.beginPath();
  ctx.ellipse(0, 0.5, 11, 2.4, 0, 0, TAU);
  ctx.fill();
  const hipY = -25 + P.bob;
  const fb = limb(ctx, -1, hipY, P.legB, 12.5, P.kneeB, 12, 4.4, mixHex(L.bottom, '#000000', 0.12));
  boot(ctx, fb.x, fb.y, fb.a);
  limb(ctx, -1, -40 + P.bob, P.armB, 8.5, 0.3, 7.5, 3.8, mixHex(L.top, '#000000', 0.15));
  const ff = limb(ctx, 1, hipY, P.legA, 12.5, P.kneeA, 12, 4.6, L.bottom);
  boot(ctx, ff.x, ff.y, ff.a);
  // torso / tunic
  ctx.fillStyle = L.top;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  const hem = L.skirt ? -6 : -20;
  const flare = L.skirt ? 12 : 8;
  ctx.moveTo(-6, -42 + P.bob);
  ctx.quadraticCurveTo(-8, -32 + P.bob, -flare, hem + P.bob);
  ctx.quadraticCurveTo(0, hem + 3 + P.bob, flare, hem + P.bob);
  ctx.quadraticCurveTo(8, -32 + P.bob, 6, -42 + P.bob);
  ctx.quadraticCurveTo(0, -44 + P.bob, -6, -42 + P.bob);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = L.accent;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-7, -29 + P.bob);
  ctx.quadraticCurveTo(0, -27.5 + P.bob, 7, -29 + P.bob);
  ctx.stroke();
  // head
  const hy = -51 + P.bob;
  ctx.fillStyle = L.skin;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.ellipse(1, hy, 7.6, 8, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.ink;
  ctx.beginPath();
  ctx.ellipse(4.4, hy - 0.5, 0.9, 1.2, 0, 0, TAU);
  ctx.fill();
  // hair / hat
  ctx.fillStyle = L.hair;
  ctx.beginPath();
  ctx.moveTo(-6.8, hy + 1);
  ctx.quadraticCurveTo(-8, hy - 9, 1, hy - 8.6);
  ctx.quadraticCurveTo(8, hy - 8.5, 8.4, hy - 2.5);
  ctx.quadraticCurveTo(2, hy - 5, -6.8, hy + 1);
  ctx.fill();
  if (L.hat === 'turban') {
    ctx.fillStyle = L.accent;
    ctx.beginPath();
    ctx.ellipse(0.5, hy - 7, 9, 5.2, -0.1, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.rose;
    ctx.beginPath();
    ctx.ellipse(3, hy - 10, 1.6, 2.6, 0.3, 0, TAU);
    ctx.fill();
  } else if (L.hat === 'crown') {
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.moveTo(-6, hy - 6);
    ctx.lineTo(-6, hy - 13);
    ctx.lineTo(-3, hy - 9);
    ctx.lineTo(0.5, hy - 15);
    ctx.lineTo(4, hy - 9);
    ctx.lineTo(7, hy - 13);
    ctx.lineTo(7, hy - 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (L.hat === 'cap') {
    ctx.fillStyle = L.accent;
    ctx.beginPath();
    ctx.ellipse(1, hy - 6, 8, 3.6, 0, Math.PI, TAU);
    ctx.fill();
    ctx.stroke();
  }
  const hand = limb(ctx, 1, -40 + P.bob, P.armA, 8.5, -0.4, 7.5, 4, L.top);
  ctx.fillStyle = L.skin;
  ctx.beginPath();
  ctx.ellipse(hand.x, hand.y, 2, 2.2, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** The Fox - terracotta body, cream chest, swishing brush tail. */
export function drawFox(ctx, x, y, s = 1, st = {}) {
  const t = st.t ?? 0;
  const walk = clamp(st.walk ?? 0);
  const p = st.phase ?? t * 8;
  const facing = st.facing ?? 1;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s * facing, s);
  ctx.fillStyle = 'rgba(44,42,41,0.14)';
  ctx.beginPath();
  ctx.ellipse(0, 0.5, 16, 2.4, 0, 0, TAU);
  ctx.fill();
  const bob = walk ? -Math.abs(Math.sin(p)) * 1.2 * walk : Math.sin(t * 2) * 0.3;
  // legs
  const legs = [[-9, p + Math.PI], [-6, p], [7, p], [10, p + Math.PI]];
  legs.forEach(([lx, ph], i) => {
    limb(ctx, lx, -9 + bob, Math.sin(ph) * 0.5 * walk, 5, -Math.max(0, Math.cos(ph)) * 0.6 * walk, 5,
      2.4, i % 2 ? PALETTE.terracotta : '#A9482A');
  });
  // tail
  const sw = Math.sin(t * 3) * 0.25 + walk * Math.sin(p) * 0.15;
  ctx.save();
  ctx.translate(-12, -12 + bob);
  ctx.rotate(-0.5 + sw);
  ctx.fillStyle = PALETTE.terracotta;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-6, -6, -18, -6, -22, 2);
  ctx.bezierCurveTo(-18, 6, -8, 6, 0, 3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.cream;
  ctx.beginPath();
  ctx.moveTo(-17, -2.6);
  ctx.quadraticCurveTo(-21, -1.5, -22, 2);
  ctx.quadraticCurveTo(-19, 4, -16, 3);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // body
  ctx.fillStyle = PALETTE.terracotta;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-13, -12 + bob);
  ctx.bezierCurveTo(-12, -20 + bob, 8, -21 + bob, 12, -15 + bob);
  ctx.bezierCurveTo(14, -10 + bob, 8, -7 + bob, 0, -7.5 + bob);
  ctx.bezierCurveTo(-8, -7.5 + bob, -13, -8 + bob, -13, -12 + bob);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.cream;
  ctx.beginPath();
  ctx.moveTo(6, -8 + bob);
  ctx.quadraticCurveTo(12, -9 + bob, 12.5, -14 + bob);
  ctx.quadraticCurveTo(8, -11 + bob, 2, -8 + bob);
  ctx.fill();
  // head
  const hx = 13, hy = -19 + bob + Math.sin(t * 1.3) * 0.5;
  ctx.fillStyle = PALETTE.terracotta;
  ctx.strokeStyle = PALETTE.ink;
  ctx.beginPath();
  ctx.moveTo(hx - 5, hy + 3);
  ctx.lineTo(hx - 5, hy - 9); // back ear
  ctx.lineTo(hx - 1, hy - 4);
  ctx.lineTo(hx + 2, hy - 10); // front ear
  ctx.lineTo(hx + 4, hy - 3);
  ctx.quadraticCurveTo(hx + 7, hy - 1, hx + 11, hy + 1); // snout
  ctx.quadraticCurveTo(hx + 6, hy + 5, hx + 1, hy + 5);
  ctx.quadraticCurveTo(hx - 4, hy + 5, hx - 5, hy + 3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.cream;
  ctx.beginPath();
  ctx.moveTo(hx + 2, hy + 1.5);
  ctx.quadraticCurveTo(hx + 7, hy + 1.5, hx + 10, hy + 1.6);
  ctx.quadraticCurveTo(hx + 6, hy + 4.6, hx + 1, hy + 4.6);
  ctx.fill();
  ctx.fillStyle = PALETTE.ink;
  ctx.beginPath();
  ctx.ellipse(hx + 11, hy + 1, 1.1, 1, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(hx + 3, hy - 1.5, 0.8, (t % 3.7) > 3.58 ? 0.15 : 1.1, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** The Rose - layered crimson petals, thorns, gentle sway. Optional glass globe. */
export function drawRose(ctx, x, y, s = 1, t = 0, opts = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  const sway = Math.sin(t * 1.6) * 0.06 + (opts.droop || 0) * 0.85;
  // stem
  ctx.strokeStyle = PALETTE.sageDeep;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(3, -12, Math.sin(sway) * 30, -28);
  ctx.stroke();
  // thorns
  ctx.fillStyle = PALETTE.sageDeep;
  for (const [tx, ty, d] of [[1.4, -6, 1], [2.2, -13, -1], [2.4, -19, 1], [1.4, -24, -1]]) {
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(tx + d * 3, ty - 2);
    ctx.lineTo(tx, ty - 2.2);
    ctx.fill();
  }
  // leaves
  for (const [lx, ly, rot] of [[2, -10, -0.6], [1.5, -17, 3.5]]) {
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rot + sway);
    ctx.fillStyle = PALETTE.sage;
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(5, -4, 10, 0);
    ctx.quadraticCurveTo(5, 4, 0, 0);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  // bloom
  ctx.translate(Math.sin(sway) * 30, -30);
  ctx.rotate(sway);
  const petals = [
    [-6, 2, -0.5, '#A93A47'], [6, 2, 0.5, '#A93A47'], [-3.5, -1, -0.2, PALETTE.rose],
    [3.5, -1, 0.2, PALETTE.rose], [0, -3, 0, '#D9636D'],
  ];
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 0.8;
  for (const [px, py, r, col] of petals) {
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(r);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(-4.5, 3);
    ctx.bezierCurveTo(-6, -5, -2, -8, 0, -6);
    ctx.bezierCurveTo(2, -8, 6, -5, 4.5, 3);
    ctx.quadraticCurveTo(0, 5.5, -4.5, 3);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.strokeStyle = 'rgba(44,42,41,0.6)';
  ctx.beginPath();
  ctx.moveTo(-2, -4);
  ctx.quadraticCurveTo(0, -1, 2, -4);
  ctx.stroke();
  ctx.restore();

  if (opts.globe) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.strokeStyle = 'rgba(59,66,107,0.45)';
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-17, 0);
    ctx.lineTo(-17, -28);
    ctx.bezierCurveTo(-17, -50, 17, -50, 17, -28);
    ctx.lineTo(17, 0);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath();
    ctx.moveTo(-12, -10);
    ctx.lineTo(-12, -28);
    ctx.quadraticCurveTo(-12, -38, -5, -42);
    ctx.stroke();
    ctx.restore();
  }
}

/* ----------------------------------------------------------------------------
   Realm emblems - miniature illustrations inside the star medallions.
   Drawn in a box of radius r centred at (x,y).
---------------------------------------------------------------------------- */
export function drawEmblem(ctx, key, x, y, r, t = 0) {
  ctx.save();
  ctx.translate(x, y);
  const k = r / 30; // design space is ±30
  ctx.scale(k, k);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const ink = PALETTE.ink;
  switch (key) {
    case 'asteroid': {
      // planet with volcano and rose
      const g = ctx.createRadialGradient(-6, -2, 2, 0, 6, 18);
      g.addColorStop(0, '#E7A07D');
      g.addColorStop(1, PALETTE.terracotta);
      ctx.fillStyle = g;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 8, 15, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(44,42,41,0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(5, 13, 3, 0.2, Math.PI - 0.2); ctx.stroke();
      ctx.beginPath(); ctx.arc(-6, 6, 2, 0.2, Math.PI - 0.2); ctx.stroke();
      // volcano
      ctx.fillStyle = '#8F4A33';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-13, -1); ctx.lineTo(-10, -8); ctx.lineTo(-6, -8); ctx.lineTo(-3, -5);
      ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(44,42,41,0.4)';
      ctx.beginPath();
      ctx.moveTo(-8, -10);
      ctx.bezierCurveTo(-10, -14, -5, -15, -8, -20 - Math.sin(t * 2) * 1.5);
      ctx.stroke();
      // rose
      ctx.strokeStyle = PALETTE.sageDeep;
      ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(6, -6); ctx.quadraticCurveTo(7, -12, 6 + Math.sin(t * 1.5), -17); ctx.stroke();
      ctx.fillStyle = PALETTE.rose;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(2.5 + Math.sin(t * 1.5), -17);
      ctx.bezierCurveTo(2, -24, 10, -24, 9.5 + Math.sin(t * 1.5), -17);
      ctx.quadraticCurveTo(6, -14.5, 2.5 + Math.sin(t * 1.5), -17);
      ctx.fill(); ctx.stroke();
      drawSparkle(ctx, 14, -18, 3.2, PALETTE.gold, 0.6 + Math.sin(t * 3) * 0.4, t * 0.3);
      break;
    }
    case 'joradighi': {
      // dusk sun over twin ponds, grass, sword, crescent
      ctx.fillStyle = rgba(PALETTE.gold, 0.85);
      ctx.beginPath(); ctx.arc(-4, 8, 11, Math.PI, TAU); ctx.fill();
      ctx.fillStyle = rgba(PALETTE.indigo, 0.35);
      ctx.beginPath(); ctx.ellipse(-12, 13, 7, 2.2, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(5, 14, 7, 2.2, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = PALETTE.sageDeep;
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 9; i++) {
        const gx = -20 + i * 5;
        const sw = Math.sin(t * 2 + i) * 1.5;
        ctx.beginPath(); ctx.moveTo(gx, 18); ctx.quadraticCurveTo(gx + 1, 12, gx + sw + 2, 7 + (i % 3) * 2); ctx.stroke();
      }
      ctx.save();
      ctx.rotate(-0.75);
      ctx.fillStyle = '#C9C4BA';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(-2, 6); ctx.lineTo(-1.6, -20); ctx.lineTo(0, -24); ctx.lineTo(1.6, -20); ctx.lineTo(2, 6); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath(); ctx.moveTo(-7, 6); ctx.lineTo(7, 6); ctx.lineTo(7, 8.5); ctx.lineTo(-7, 8.5); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#6E4A35';
      ctx.fillRect(-1.6, 8.5, 3.2, 8); ctx.strokeRect(-1.6, 8.5, 3.2, 8);
      ctx.restore();
      ctx.fillStyle = PALETTE.indigo;
      ctx.beginPath(); ctx.arc(15, -15, 6, 0, TAU); ctx.fill();
      ctx.fillStyle = PALETTE.cream;
      ctx.beginPath(); ctx.arc(17.5, -17, 5.2, 0, TAU); ctx.fill();
      break;
    }
    case 'labyrinth': {
      ctx.strokeStyle = PALETTE.indigo;
      ctx.lineWidth = 2;
      const rings = [20, 14, 8];
      rings.forEach((rr, i) => {
        const gap = 0.5;
        const off = t * (i % 2 ? -0.25 : 0.2) + i * 1.7;
        ctx.beginPath(); ctx.arc(0, 0, rr, off + gap, off + TAU - gap); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(Math.cos(off + Math.PI) * rr, Math.sin(off + Math.PI) * rr);
        ctx.lineTo(Math.cos(off + Math.PI) * (rr - 6), Math.sin(off + Math.PI) * (rr - 6));
        ctx.stroke();
      });
      ctx.fillStyle = PALETTE.gold;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-5, 3); ctx.lineTo(-5, -3); ctx.lineTo(-2.5, -0.5); ctx.lineTo(0, -5); ctx.lineTo(2.5, -0.5); ctx.lineTo(5, -3); ctx.lineTo(5, 3); ctx.closePath();
      ctx.fill(); ctx.stroke();
      // quill (Cavendish) crossing the maze
      ctx.save();
      ctx.translate(14, 14);
      ctx.rotate(-0.8);
      ctx.fillStyle = PALETTE.cream;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(4, -10, 0, -20); ctx.quadraticCurveTo(-4, -10, 0, 0); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(0, -16); ctx.stroke();
      ctx.restore();
      break;
    }
    case 'kitchen': {
      // steam
      ctx.strokeStyle = 'rgba(44,42,41,0.35)';
      ctx.lineWidth = 1.3;
      for (let i = -1; i <= 1; i++) {
        const ph = t * 1.4 + i;
        ctx.beginPath();
        ctx.moveTo(i * 6, -6);
        ctx.bezierCurveTo(i * 6 + 4 * Math.sin(ph), -12, i * 6 - 4 * Math.sin(ph), -18, i * 6 + 2 * Math.sin(ph * 1.3), -25);
        ctx.stroke();
      }
      // leaping chickpea
      const hop = Math.abs(Math.sin(t * 2.2)) * 7;
      ctx.fillStyle = '#E8C98E';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.ellipse(10, -5 - hop, 2.8, 2.5, 0, 0, TAU); ctx.fill(); ctx.stroke();
      // pot (handi)
      ctx.fillStyle = PALETTE.terracotta;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-14, -4);
      ctx.bezierCurveTo(-24, 4, -18, 20, 0, 20);
      ctx.bezierCurveTo(18, 20, 24, 4, 14, -4);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#8F4A33';
      ctx.beginPath(); ctx.ellipse(0, -4, 14.5, 3.2, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-17, 6); ctx.quadraticCurveTo(0, 10, 17, 6); ctx.stroke();
      // ladle
      ctx.strokeStyle = '#6E4A35';
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(-4, -3); ctx.lineTo(-20, -20); ctx.stroke();
      break;
    }
    case 'supper': {
      // table line
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(-24, 18); ctx.lineTo(24, 18); ctx.stroke();
      // candle
      ctx.fillStyle = PALETTE.cream;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.rect(-14, -2, 7, 20); ctx.fill(); ctx.stroke();
      const fl = Math.sin(t * 9) * 0.6 + Math.sin(t * 13) * 0.4;
      drawGlow(ctx, -10.5, -8, 12, PALETTE.gold, 0.6);
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath();
      ctx.moveTo(-10.5 + fl, -14);
      ctx.quadraticCurveTo(-7, -6, -10.5, -3.5);
      ctx.quadraticCurveTo(-14, -6, -10.5 + fl, -14);
      ctx.fill();
      // goblet
      ctx.fillStyle = PALETTE.rose;
      ctx.beginPath(); ctx.moveTo(1, -2); ctx.quadraticCurveTo(6, 8, 11, -2); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = ink;
      ctx.beginPath(); ctx.moveTo(0, -7); ctx.quadraticCurveTo(0, 6, 6, 7); ctx.quadraticCurveTo(12, 6, 12, -7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(6, 7); ctx.lineTo(6, 15); ctx.moveTo(2, 18); ctx.quadraticCurveTo(6, 14, 10, 18); ctx.stroke();
      // leaves of grass
      ctx.strokeStyle = PALETTE.sageDeep;
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 4; i++) {
        const gx = 17 + i * 2.2;
        ctx.beginPath(); ctx.moveTo(gx, 18); ctx.quadraticCurveTo(gx - 1, 8, gx + 2 + Math.sin(t * 2 + i), -2 + i * 2); ctx.stroke();
      }
      drawSparkle(ctx, 16, -16, 3, PALETTE.gold, 0.7 + Math.sin(t * 2.5) * 0.3, 0);
      break;
    }
    case 'prologue':
    default: {
      // torn ledger page with a star breaking out
      ctx.fillStyle = '#E4E2DC';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-18, -20); ctx.lineTo(4, -20); ctx.lineTo(0, -12); ctx.lineTo(6, -5); ctx.lineTo(-1, 3); ctx.lineTo(5, 10); ctx.lineTo(0, 20); ctx.lineTo(-18, 20); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(44,42,41,0.3)';
      ctx.lineWidth = 0.8;
      for (let i = -14; i <= 16; i += 6) { ctx.beginPath(); ctx.moveTo(-15, i); ctx.lineTo(-3, i); ctx.stroke(); }
      drawGlow(ctx, 12, -4, 16, PALETTE.gold, 0.7);
      ctx.fillStyle = PALETTE.gold;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1;
      starPath(ctx, 12, -4, 9, 4, 5, -Math.PI / 2 + Math.sin(t) * 0.1);
      ctx.fill(); ctx.stroke();
      break;
    }
  }
  ctx.restore();
}
