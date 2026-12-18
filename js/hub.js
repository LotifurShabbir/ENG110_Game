/* ==========================================================================
   hub.js - Intro ("Break the Rules") and the Constellation Map hub
   ========================================================================== */
import { audio } from './audio.js';
import {
  PALETTE, TAU, clamp, lerp, damp, Ease, mulberry32, rgba, makeCanvas,
  drawWash, getWashSprite, drawGlow, drawSparkle, inkStroke, smoothPath, wobblyCircle, getCloudSprite,
  drawLittlePrince, drawRose, drawEmblem, ParticleSystem,
} from './art.js';
import { escapeHTML, showCredits } from './ui.js';
import { openReflectionCard } from './levels/level5.js';
import { FONTS } from './levels/base.js';

const FONT_SERIF = FONTS.serif;
const FONT_DISPLAY = FONTS.display;
const FONT_BN = FONTS.bn;
const FONT_BN_DISPLAY = FONTS.bnDisplay;
const FONT_UI = FONTS.ui;
const FONT_MONO = '"Courier New", Courier, monospace';
const NUMERALS = ['I', 'II', 'III', 'IV', 'V'];
const NODE_NOTES = [0, 2, 4, 5, 7]; // pentatonic steps for the five stars

/* ==========================================================================
   INTRO - The Grown-Up Ledger
   ========================================================================== */
const LEDGER_WORDS = [
  '2 + 2 = 4', '1 + 1 = 2', '4 × 4 = 16', '7 − 3 = 4', '10 ÷ 2 = 5', 'Σ = 0', '9 × 9 = 81',
  'Rules', 'Profit', 'Grammar', 'Noun', 'Verb', 'Debit', 'Credit', 'Balance', 'Obey', 'Correct',
  'Tax §14(b)', 'Interest 3.5%', 'Sit up straight', 'No drawing', 'Spelling 10/10', 'Hat (not a boa)',
  '501,622,731', 'Matters of consequence', 'নিয়ম', 'হিসাব', 'ব্যাকরণ', 'Be serious', 'Total', 'Audit',
];

export class IntroScene {
  constructor(game) {
    this.game = game;
    this.t = 0;
    this.ticks = [];
    this.tickT = 0;
    this.pieces = null;
    this.shattered = false;
  }

  enter() {
    const g = this.game;
    g.hud.setMode('intro');
    g.hud.setTitle('', '');
    audio.setAmbience('intro');
    this.layout(g.w, g.h);
    this._buildUI();
  }

  exit() {
    const ui = this.ui;
    if (ui) {
      ui.classList.add('is-leaving');
      setTimeout(() => ui.remove(), 700);
    }
    this.ui = null;
  }

  resize(w, h) {
    if (!this.shattered) this.layout(w, h);
  }

  _buildUI() {
    const el = document.createElement('div');
    el.className = 'scene-ui intro-ui';
    el.innerHTML = `
      <button class="break-btn" type="button">
        <span class="break-btn__glow" aria-hidden="true"></span>
        <span class="break-btn__en">Break the Rules</span>
        <span class="break-btn__sep" aria-hidden="true">/</span>
        <span class="break-btn__bn" lang="bn">স্বপনদোলা</span>
      </button>
      <p class="intro-hint">Sound on for the full storybook · press <kbd class="kbd">Enter</kbd> or click</p>`;
    this.game.uiLayer.appendChild(el);
    this.ui = el;
    this.btn = el.querySelector('.break-btn');
    this._placeButton();
    this.btn.addEventListener('pointerenter', () => { audio.unlock(); audio.playChime(7, { gain: 0.05 }); });
    this.btn.addEventListener('click', (e) => {
      const r = this.btn.getBoundingClientRect();
      this.shatter(e.clientX || r.left + r.width / 2, e.clientY || r.top + r.height / 2);
    });
    setTimeout(() => this.btn?.focus({ preventScroll: true }), 300);
  }

  _placeButton() {
    if (!this.ui) return;
    this.ui.style.setProperty('--btn-top', `${this.card.y + this.card.h + 46}px`);
  }

  onKeyDown(e) {
    if ((e.code === 'Enter' || e.code === 'Space') && !this.shattered && document.activeElement !== this.btn) {
      const r = this.btn.getBoundingClientRect();
      this.shatter(r.left + r.width / 2, r.top + r.height / 2);
      return true;
    }
    return false;
  }

  /* ---------- the ledger itself ---------- */
  layout(w, h) {
    const dpr = this.game.dpr;
    this.w = w;
    this.h = h;
    const cw = clamp(w / 13, 78, 124);
    const ch = Math.round(cw * 0.56);
    this.cw = cw;
    this.ch = ch;
    this.cols = Math.ceil(w / cw);
    this.rows = Math.ceil(h / ch);

    const cardW = Math.min(780, w * 0.86);
    const cardH = clamp(h * 0.3, 210, 260);
    this.card = { x: (w - cardW) / 2, y: h * 0.44 - cardH / 2, w: cardW, h: cardH };

    const c = makeCanvas(w * dpr, h * dpr);
    const g = c.getContext('2d');
    g.scale(dpr, dpr);
    const rng = mulberry32(42);

    g.fillStyle = '#D7D6D1';
    g.fillRect(0, 0, w, h);
    // faint mottling so the grey still reads as paper
    for (let i = 0; i < 14; i++) {
      drawWash(g, rng() * w, rng() * h, 120 + rng() * 160, '#C9C8C2', { seed: i + 90, alpha: 0.018, layers: 8 });
    }
    // grid
    g.strokeStyle = 'rgba(110,108,102,0.32)';
    g.lineWidth = 1;
    for (let x = 0; x <= w; x += cw) { g.beginPath(); g.moveTo(Math.round(x) + 0.5, 0); g.lineTo(Math.round(x) + 0.5, h); g.stroke(); }
    for (let y = 0; y <= h; y += ch) { g.beginPath(); g.moveTo(0, Math.round(y) + 0.5); g.lineTo(w, Math.round(y) + 0.5); g.stroke(); }
    // ledger margin
    g.strokeStyle = 'rgba(150,90,84,0.35)';
    g.beginPath(); g.moveTo(cw * 0.9, 0); g.lineTo(cw * 0.9, h); g.moveTo(cw * 0.9 + 4, 0); g.lineTo(cw * 0.9 + 4, h); g.stroke();

    // entries
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    for (let r = 2; r < this.rows; r++) {
      for (let col = 1; col < this.cols; col++) {
        const x = col * cw + cw / 2, y = r * ch + ch / 2;
        if (this._inCard(x, y, 10) || rng() < 0.38) continue;
        const word = LEDGER_WORDS[(rng() * LEDGER_WORDS.length) | 0];
        const bn = /[ঀ-৿]/.test(word);
        const size = clamp(cw / (word.length > 12 ? 9.5 : 7.2), 9, 14);
        g.font = bn ? `500 ${size + 2}px ${FONT_BN}` : `${size}px ${FONT_MONO}`;
        g.fillStyle = `rgba(105,103,98,${0.55 + rng() * 0.3})`;
        g.fillText(word, x, y, cw - 10);
      }
    }
    // header
    g.fillStyle = 'rgba(160,158,152,0.35)';
    g.fillRect(0, 0, w, ch * 2);
    g.font = `700 ${clamp(w / 90, 10, 13)}px ${FONT_MONO}`;
    g.fillStyle = 'rgba(86,84,80,0.8)';
    g.textAlign = 'left';
    g.fillText('LEDGER OF MATTERS OF CONSEQUENCE', cw + 8, ch * 0.62);
    g.font = `${clamp(w / 110, 9, 12)}px ${FONT_MONO}`;
    g.fillStyle = 'rgba(86,84,80,0.6)';
    g.fillText('Vol. 501,622,731  ·  Property of a Very Serious Grown-Up  ·  No imagination permitted', cw + 8, ch * 1.42);
    g.textAlign = 'center';
    g.fillText('- ENTRY -      - RULE -      - DEBIT -      - CREDIT -      - BALANCE -', w / 2, ch * 2.5);

    // memorandum card
    const k = this.card;
    g.save();
    g.shadowColor = 'rgba(60,58,54,0.25)';
    g.shadowBlur = 18;
    g.shadowOffsetY = 6;
    g.fillStyle = '#E4E3DE';
    g.fillRect(k.x, k.y, k.w, k.h);
    g.restore();
    g.strokeStyle = 'rgba(100,98,92,0.55)';
    g.lineWidth = 1;
    g.strokeRect(k.x + 0.5, k.y + 0.5, k.w - 1, k.h - 1);
    g.strokeRect(k.x + 6.5, k.y + 6.5, k.w - 13, k.h - 13);
    g.font = `700 ${clamp(k.w / 64, 9, 12)}px ${FONT_MONO}`;
    g.fillStyle = 'rgba(96,94,90,0.75)';
    g.fillText('MEMORANDUM  ·  RE: IMAGINATION (STATUS: DISALLOWED)', k.x + k.w / 2, k.y + 30);
    const qs = clamp(k.w / 26, 17, 29);
    g.font = `500 ${qs}px ${FONT_BN}`;
    g.fillStyle = '#5E5C57';
    g.fillText('নিয়মহারা হিসাব-হীন…', k.x + k.w / 2, k.y + k.h * 0.38, k.w - 40);
    g.fillText('আয়রে তবে ভুলের ভবে, অসম্ভবের ছন্দেতে', k.x + k.w / 2, k.y + k.h * 0.38 + qs * 1.55, k.w - 40);
    g.font = `italic 500 ${clamp(k.w / 46, 13, 18)}px ${FONT_SERIF}`;
    g.fillStyle = '#6E6C67';
    g.fillText('- Sukumar Ray, Abol Tabol', k.x + k.w / 2, k.y + k.h - 32);
    // rubber stamp
    g.save();
    g.translate(k.x + k.w - 92, k.y + k.h - 46);
    g.rotate(-0.16);
    g.strokeStyle = 'rgba(140,70,64,0.45)';
    g.lineWidth = 2;
    g.strokeRect(-62, -17, 124, 34);
    g.font = `700 13px ${FONT_MONO}`;
    g.fillStyle = 'rgba(140,70,64,0.5)';
    g.fillText('NOT APPROVED', 0, 1);
    g.restore();
    // footer
    g.font = `500 ${clamp(w / 100, 11, 14)}px ${FONT_BN}`;
    g.fillStyle = 'rgba(90,88,84,0.55)';
    g.fillText('অদৃশ্য মানচিত্র  ·  The Unseen Atlas', w / 2, h - ch * 0.6);

    this.ledger = c;
    this.pieces = null;
    this._placeButton();
    clearTimeout(this._prebuild);
    this._prebuild = setTimeout(() => {
      if (this.shattered) return;
      if (!this.pieces) this._buildPieces();
      const hub = this.game.hub;
      if (hub && (hub.w !== w || hub.h !== h)) hub.layout(w, h);
    }, 120);
  }

  _inCard(x, y, pad = 0) {
    const k = this.card;
    return x > k.x - pad && x < k.x + k.w + pad && y > k.y - pad && y < k.y + k.h + pad;
  }

  /** Cut the ledger into a seamless mesh of torn scraps (shared jagged edges). */
  _buildPieces() {
    const { w, h } = this;
    const dpr = this.game.dpr;
    const res = Math.min(dpr, 1.5); // face resolution: crisp but memory-friendly
    const lo = 0.75;               // back & shadow need far less detail
    const cols = clamp(Math.round(w / 96), 8, 18);
    const rows = clamp(Math.round(h / 84), 6, 13);
    const rng = mulberry32(777);
    const V = [];
    for (let j = 0; j <= rows; j++) {
      V[j] = [];
      for (let i = 0; i <= cols; i++) {
        let x = (i / cols) * w, y = (j / rows) * h;
        if (i > 0 && i < cols) x += (rng() - 0.5) * (w / cols) * 0.55;
        if (j > 0 && j < rows) y += (rng() - 0.5) * (h / rows) * 0.55;
        V[j][i] = [x, y];
      }
    }
    const edges = new Map();
    const jag = (a, b, key, border) => {
      if (edges.has(key)) return edges.get(key);
      const pts = [a];
      if (!border) {
        const n = 6;
        const dx = b[0] - a[0], dy = b[1] - a[1];
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len, ny = dx / len;
        for (let k = 1; k < n; k++) {
          const tt = k / n + (rng() - 0.5) * 0.06;
          const off = (rng() - 0.5) * 9;
          pts.push([a[0] + dx * tt + nx * off, a[1] + dy * tt + ny * off]);
        }
      }
      pts.push(b);
      edges.set(key, pts);
      return pts;
    };
    const pieces = [];
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const top = jag(V[j][i], V[j][i + 1], `h${i},${j}`, j === 0);
        const right = jag(V[j][i + 1], V[j + 1][i + 1], `v${i + 1},${j}`, i + 1 === cols);
        const bottom = jag(V[j + 1][i], V[j + 1][i + 1], `h${i},${j + 1}`, j + 1 === rows);
        const left = jag(V[j][i], V[j + 1][i], `v${i},${j}`, i === 0);
        const poly = [...top, ...right.slice(1), ...bottom.slice().reverse().slice(1), ...left.slice().reverse().slice(1)];
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity, sx = 0, sy = 0;
        for (const [x, y] of poly) {
          minX = Math.min(minX, x); minY = Math.min(minY, y); maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
          sx += x; sy += y;
        }
        const pad = 3;
        const bx = Math.floor(minX) - pad, by = Math.floor(minY) - pad;
        const bw = Math.ceil(maxX - minX) + pad * 2, bh = Math.ceil(maxY - minY) + pad * 2;
        const tracePoly = (g) => {
          g.beginPath();
          poly.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y)));
          g.closePath();
        };
        // face - the ledger fragment itself
        const c = makeCanvas(bw * res, bh * res);
        const g = c.getContext('2d');
        g.scale(res, res);
        g.translate(-bx, -by);
        tracePoly(g);
        g.save();
        g.clip();
        const sx0 = Math.max(0, bx), sy0 = Math.max(0, by);
        const sw = Math.min(w, bx + bw) - sx0, sh = Math.min(h, by + bh) - sy0;
        if (sw > 0 && sh > 0) g.drawImage(this.ledger, sx0 * dpr, sy0 * dpr, sw * dpr, sh * dpr, sx0, sy0, sw, sh);
        g.strokeStyle = 'rgba(250,249,245,0.85)'; // torn paper fibres
        g.lineWidth = 2.4;
        g.stroke();
        g.restore();
        g.strokeStyle = 'rgba(120,118,112,0.35)';
        g.lineWidth = 0.6;
        g.stroke();
        // back - blank, warmer paper: the world bleeding through
        const back = makeCanvas(bw * lo, bh * lo);
        const bg = back.getContext('2d');
        bg.scale(lo, lo);
        bg.translate(-bx, -by);
        tracePoly(bg);
        bg.fillStyle = '#EFE3C9';
        bg.fill();
        bg.strokeStyle = 'rgba(212,163,89,0.6)';
        bg.lineWidth = 1.5;
        bg.stroke();
        // soft shadow - blurred once here instead of every frame
        const sp = 10;
        const shadow = makeCanvas((bw + sp * 2) * lo, (bh + sp * 2) * lo);
        const sg = shadow.getContext('2d');
        sg.scale(lo, lo);
        sg.translate(-bx + sp, -by + sp);
        sg.shadowColor = 'rgba(44,42,41,0.5)';
        sg.shadowBlur = 7 * lo;
        sg.shadowOffsetX = 4000 * lo;
        sg.translate(-4000, 0);
        tracePoly(sg);
        sg.fillStyle = '#000';
        sg.fill();
        pieces.push({ canvas: c, back, shadow, sp, bx, by, bw, bh, cx: sx / poly.length, cy: sy / poly.length });
      }
    }
    this.pieces = pieces;
  }

  update(dt) {
    this.t += dt;
    if (this.shattered) return;
    this.tickT += dt;
    if (this.tickT >= 1) {
      this.tickT -= 1;
      // the auditor's red pencil ticks another box, relentlessly
      const col = 1 + ((Math.random() * (this.cols - 1)) | 0);
      const row = 3 + ((Math.random() * (this.rows - 3)) | 0);
      const x = col * this.cw + this.cw * 0.82, y = row * this.ch + this.ch * 0.5;
      if (!this._inCard(x, y, 12)) {
        this.ticks.push({ x, y, born: this.t });
        if (this.ticks.length > 36) this.ticks.shift();
      }
    }
  }

  render(ctx) {
    const { w, h } = this.game;
    if (this.ledger) ctx.drawImage(this.ledger, 0, 0, w, h);
    ctx.strokeStyle = 'rgba(150,62,54,0.6)';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    for (const tk of this.ticks) {
      const p = clamp((this.t - tk.born) * 6);
      ctx.beginPath();
      ctx.moveTo(tk.x - 6, tk.y);
      ctx.lineTo(tk.x - 6 + 3 * Math.min(1, p * 2), tk.y + 4 * Math.min(1, p * 2));
      if (p > 0.5) ctx.lineTo(tk.x - 3 + 9 * (p - 0.5) * 2, tk.y + 4 - 12 * (p - 0.5) * 2);
      ctx.stroke();
    }
    // stale grey vignette
    const vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75);
    vg.addColorStop(0, 'rgba(80,80,80,0)');
    vg.addColorStop(1, 'rgba(80,80,80,0.22)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, w, h);
  }

  /* ---------- the moment everything changes ---------- */
  shatter(px, py) {
    if (this.shattered) return;
    const g = this.game;
    audio.unlock();
    if (!this.pieces) this._buildPieces();
    this.shattered = true;
    clearTimeout(this._prebuild);
    audio.playPaperTear();
    setTimeout(() => audio.playPageTurn(), 260);
    g.shake.add(0.55);
    g.fx.burst(px, py, 46, { kind: 'spark', speed: 420, life: 1.4, size: 2.6, color: PALETTE.gold, drag: 2.2 });
    g.fx.burst(px, py, 24, { kind: 'mote', speed: 260, life: 2.2, size: 5, color: PALETTE.goldLight, drag: 1.6 });
    this.ui?.classList.add('is-breaking');
    g.addOverlay(new ScrapStorm(g, this.pieces, px, py));
    g.setScene(g.hub, { transition: 'none', params: { reveal: true } });
    setTimeout(() => {
      if (g.codex.unlock('prologue')) g.ui.toast('A new page has appeared in your Reflective Codex', { icon: '✒' });
    }, 3600);
  }
}

/** Overlay effect: ledger scraps flutter away under paper physics. */
class ScrapStorm {
  constructor(game, pieces, ox, oy) {
    this.game = game;
    this.t = 0;
    this.done = false;
    this.items = pieces.map((p) => {
      const dx = p.cx - ox, dy = p.cy - oy;
      const dist = Math.hypot(dx, dy) || 1;
      const sp = 520 * Math.exp(-dist / 520) + 90 + Math.random() * 80;
      return {
        p, x: p.cx, y: p.cy,
        vx: (dx / dist) * sp + (Math.random() - 0.5) * 60,
        vy: (dy / dist) * sp - 160 - Math.random() * 140,
        rot: 0, vr: (Math.random() - 0.5) * 5,
        flip: 0, fs: 2 + Math.random() * 5,
        flutter: 80 + Math.random() * 160, ph: Math.random() * TAU,
        delay: dist / 1700 + Math.random() * 0.04,
        alpha: 1, emitted: false,
      };
    });
  }
  update(dt) {
    this.t += dt;
    const { w, h } = this.game;
    let alive = 0;
    for (const s of this.items) {
      if (this.t < s.delay) { alive++; continue; }
      const age = this.t - s.delay;
      s.vy += 360 * dt;
      s.vx *= Math.exp(-1.1 * dt);
      s.vy *= Math.exp(-1.4 * dt);
      s.vx += Math.sin(age * 4 + s.ph) * s.flutter * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.rot += s.vr * dt;
      s.flip += s.fs * dt;
      if (age > 1.1) s.alpha = Math.max(0, s.alpha - dt * 0.9);
      if (age > 1.3 && !s.emitted) {
        s.emitted = true;
        if (Math.random() < 0.5) {
          this.game.fx.emit({ kind: 'mote', x: s.x, y: s.y, vx: s.vx * 0.2, vy: -30, max: 2, size: 4, color: PALETTE.gold, drag: 0.8 });
        }
      }
      const off = s.y - 200 > h || s.x < -300 || s.x > w + 300;
      if (s.alpha > 0 && !off) alive++;
    }
    if (!alive) this.done = true;
  }
  render(ctx) {
    for (const s of this.items) {
      if (s.alpha <= 0) continue;
      const p = s.p;
      const released = this.t >= s.delay;
      ctx.save();
      ctx.globalAlpha = s.alpha;
      if (!released) {
        ctx.drawImage(p.canvas, p.bx, p.by, p.bw, p.bh);
      } else {
        const fl = Math.cos(s.flip);
        const sy = 0.25 + Math.abs(fl) * 0.75;
        ctx.translate(s.x, s.y);
        ctx.rotate(s.rot);
        ctx.scale(1, sy);
        const ox = p.bx - p.cx, oy = p.by - p.cy;
        ctx.globalAlpha = s.alpha * 0.5;
        ctx.drawImage(p.shadow, ox - p.sp + 3, oy - p.sp + 7 / sy, p.bw + p.sp * 2, p.bh + p.sp * 2);
        ctx.globalAlpha = s.alpha;
        ctx.drawImage(fl >= 0 ? p.canvas : p.back, ox, oy, p.bw, p.bh);
      }
      ctx.restore();
    }
  }
}

/* ==========================================================================
   HUB - The Constellation Map
   ========================================================================== */
export class HubScene {
  constructor(game) {
    this.game = game;
    this.t = 0;
    this.reveal = 1;
    this.revealT = 10;
    this.hover = -1;
    this.focus = -1;
    this.nodes = [];
    this.particles = new ParticleSystem(300);
    this.armRaise = 0;
    this.w = 0;
    this.h = 0;
  }

  enter(params = {}) {
    const g = this.game;
    g.hud.setMode('hub');
    g.hud.setTitle('The Constellation Map', 'নক্ষত্র-মানচিত্র');
    audio.setAmbience('hub');
    if (this.w !== g.w || this.h !== g.h) this.layout(g.w, g.h);
    this.revealT = params.reveal ? 0 : 10;
    this.reveal = params.reveal ? 0 : 1;
    this._ignited = new Set(params.reveal ? [] : [0, 1, 2, 3, 4]);
    this.hover = -1;
    this.focus = -1;
    this._buildUI(!!params.reveal);
    this.refresh();
  }

  exit() {
    const ui = this.ui;
    if (ui) {
      ui.classList.add('is-leaving');
      setTimeout(() => ui.remove(), 600);
    }
    this.ui = null;
    this.game.setCursor('default');
  }

  resize(w, h) {
    this.layout(w, h);
    this._positionCard();
  }

  /* ---------- layout & cached layers ---------- */
  layout(w, h) {
    this.w = w;
    this.h = h;
    const dpr = this.game.dpr;
    const k = (this.k = clamp(Math.min(w / 1440, h / 860), 0.6, 1.2));
    const levels = this.game.levels;
    const xs = [0.15, 0.325, 0.5, 0.675, 0.85];
    const jig = [0.0, 0.012, 0.0, -0.008, 0.01];
    const base = h * 0.66, amp = h * 0.25;
    const prev = this.nodes;
    this.nodes = levels.map((m, i) => ({
      meta: m,
      x: w * xs[i],
      y: base - Math.sin((i / 4) * Math.PI * 0.86 + Math.PI * 0.07) * amp + jig[i] * h,
      hov: prev[i]?.hov ?? 0,
      ign: prev[i]?.ign ?? 1,
      shake: 0,
    }));
    this.R = 34 * k;

    // constellation paths between consecutive stars
    this.paths = [];
    for (let i = 0; i < this.nodes.length - 1; i++) {
      const a = this.nodes[i], b = this.nodes[i + 1];
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2 - 26 * k;
      const rng = mulberry32(i * 17 + 5);
      const pts = [];
      const n = 26;
      for (let s = 0; s <= n; s++) {
        const tt = s / n;
        const x = (1 - tt) * (1 - tt) * a.x + 2 * (1 - tt) * tt * mx + tt * tt * b.x;
        const y = (1 - tt) * (1 - tt) * a.y + 2 * (1 - tt) * tt * my + tt * tt * b.y;
        const wob = s === 0 || s === n ? 0 : (rng() - 0.5) * 2.2;
        pts.push([x + wob, y + wob]);
      }
      this.paths.push(pts);
    }

    // far stars, decorative clusters, clouds
    const rng = mulberry32(2024);
    this.stars = Array.from({ length: Math.round(110 * (w * h) / (1440 * 860)) + 40 }, () => ({
      x: rng() * w, y: rng() * h * 0.85, r: 0.8 + rng() * 2.2, ph: rng() * TAU, depth: 0.3 + rng() * 0.7,
      col: rng() < 0.6 ? PALETTE.gold : PALETTE.indigo,
    }));
    this.clusters = [
      [[0.06, 0.2], [0.1, 0.27], [0.15, 0.23], [0.2, 0.3], [0.18, 0.38]],
      [[0.8, 0.18], [0.86, 0.14], [0.9, 0.22], [0.95, 0.19]],
      [[0.36, 0.86], [0.4, 0.9], [0.45, 0.87]],
    ].map((c) => c.map(([x, y]) => [x * w, y * h]));
    this.clouds = Array.from({ length: 5 }, (_, i) => ({
      x: rng() * w, y: h * (i < 4 ? 0.06 + rng() * 0.16 : 0.9), cw: (150 + rng() * 170) * k, speed: 4 + rng() * 9,
      depth: 0.4 + rng() * 0.6, seed: i + 3,
    }));
    // warm the sprite caches now, so the first rendered frame never stalls
    this.nodes.forEach((n, i) => getWashSprite(Math.max(4, Math.round(this.R * 1.15)), PALETTE.goldLight, { seed: i + 20, alpha: 0.07, layers: 14 }));
    this.clouds.forEach((c) => getCloudSprite(c.cw, c.seed));

    // cached base: warm sunlit parchment sky
    const bg = makeCanvas(w * dpr, h * dpr);
    const g = bg.getContext('2d');
    g.scale(dpr, dpr);
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#F4EDE2');
    sky.addColorStop(0.45, '#FAF6EE');
    sky.addColorStop(1, '#F6EBD8');
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    this.bg = bg;

    // cached watercolor washes (revealed during the intro transition)
    const wash = makeCanvas(w * dpr, h * dpr);
    const wg = wash.getContext('2d');
    wg.scale(dpr, dpr);
    const M = Math.max(w, h);
    // layered, translucent glazes: many soft passes rather than one heavy blot
    const glaze = (x, y, r, col, seed, a, sx = 1, sy = 1) =>
      drawWash(wg, x, y, r, col, { seed, alpha: a, layers: 24, sx, sy, spread: 1.25 });
    glaze(w * 0.04, h * 0.02, M * 0.17, PALETTE.indigo, 1, 0.011, 1.5, 1);
    glaze(w * 0.16, h * 0.08, M * 0.09, PALETTE.indigo, 11, 0.012, 1.3, 0.8);
    glaze(w * 0.97, h * 0.06, M * 0.15, PALETTE.indigo, 2, 0.011, 1.2, 1.1);
    glaze(w * 0.84, h * 0.02, M * 0.08, PALETTE.rose, 12, 0.01, 1.4, 0.8);
    glaze(w * 0.5, h * 0.3, M * 0.17, PALETTE.gold, 3, 0.011, 1.7, 0.75);
    glaze(w * 0.42, h * 0.22, M * 0.08, PALETTE.goldLight, 13, 0.016, 1.4, 0.9);
    glaze(w * 0.6, h * 0.36, M * 0.07, PALETTE.goldLight, 14, 0.016, 1.3, 0.9);
    glaze(w * 0.08, h * 0.96, M * 0.13, PALETTE.sage, 4, 0.013, 1.6, 0.7);
    glaze(w * 0.24, h * 1.0, M * 0.08, PALETTE.sage, 15, 0.012, 1.5, 0.6);
    glaze(w * 0.9, h * 0.95, M * 0.13, PALETTE.rose, 5, 0.011, 1.5, 0.7);
    glaze(w * 0.74, h * 1.0, M * 0.08, PALETTE.terracotta, 16, 0.011, 1.6, 0.6);
    glaze(w * 0.5, h * 1.02, M * 0.16, PALETTE.terracotta, 6, 0.008, 2.2, 0.5);
    // edge vignette, like a page edge
    const vg = wg.createRadialGradient(w / 2, h * 0.48, Math.min(w, h) * 0.35, w / 2, h / 2, M * 0.78);
    vg.addColorStop(0, 'rgba(120,90,50,0)');
    vg.addColorStop(1, 'rgba(120,90,50,0.16)');
    wg.fillStyle = vg;
    wg.fillRect(0, 0, w, h);
    this.washLayer = wash;

    // asteroid of the narrator-prince, bottom-left
    this.asteroid = { x: w * 0.07, y: h + 18 * k, r: 92 * k };
  }

  /* ---------- DOM: star card, virtue tray ---------- */
  _buildUI(delayed) {
    this.ui?.remove();
    const el = document.createElement('div');
    el.className = `scene-ui hub-ui${delayed ? ' is-delayed' : ''}`;
    const virtues = this.game.levels.map((m) => `
      <li class="virtue" data-id="${m.id}">
        <span class="virtue__gem" aria-hidden="true"></span>
        <span class="virtue__name">${escapeHTML(m.virtue)}</span>
        <span class="virtue__bn" lang="bn">${escapeHTML(m.virtueBn)}</span>
      </li>`).join('');
    el.innerHTML = `
      <div class="star-card" role="tooltip" aria-hidden="true"></div>
      <section class="virtue-tray paper-card" aria-label="Virtues gathered">
        <header class="virtue-tray__head">
          <span class="virtue-tray__title">Virtues Gathered</span>
          <span class="virtue-tray__count">0 / 5</span>
        </header>
        <ul class="virtue-tray__list">${virtues}</ul>
        <button type="button" class="btn btn--gold virtue-tray__refl" hidden>Personal Reflection Card ✦</button>
      </section>
      <button type="button" class="hub-credits" aria-label="About and credits">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.1 5.6 6 .3-4.7 3.7 1.6 5.8L12 15.6l-5 3.3 1.6-5.8-4.7-3.7 6-.3z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>
        About &amp; Credits
      </button>
      <p class="hub-hint">Hover a star to hear it sing · Click to enter a realm · <kbd class="kbd">←</kbd><kbd class="kbd">→</kbd> browse · <kbd class="kbd">Enter</kbd> open</p>`;
    this.game.uiLayer.appendChild(el);
    this.ui = el;
    this.card = el.querySelector('.star-card');
    el.querySelector('.hub-credits').addEventListener('click', () => {
      if (this.game.inputBlocked) return;
      showCredits();
    });
    el.querySelector('.virtue-tray__refl').addEventListener('click', async () => {
      const g = this.game;
      if (g.inputBlocked) return;
      const choice = await openReflectionCard(g);
      if (choice === 'codex' && g.scene === this) g.codex.open('asteroid');
    });
  }

  refresh() {
    const g = this.game;
    if (!this.ui) return;
    let n = 0;
    this.ui.querySelectorAll('.virtue').forEach((li) => {
      const done = !!g.state.completed[li.dataset.id];
      li.classList.toggle('is-on', done);
      if (done) n++;
    });
    this.ui.querySelector('.virtue-tray__count').textContent = `${n} / 5`;
    this.ui.classList.toggle('is-complete', n === 5);
    const refl = this.ui.querySelector('.virtue-tray__refl');
    if (refl) refl.hidden = n !== 5;
    if (this.hover >= 0) this._showCard(this.hover);
  }

  _showCard(i) {
    const node = this.nodes[i];
    if (!node || !this.card) return;
    const m = node.meta;
    const g = this.game;
    const done = !!g.state.completed[m.id];
    const open = g.isUnlocked(m.id);
    const status = done
      ? `<p class="star-card__status is-done">Virtue collected: <strong>${escapeHTML(m.virtue)}</strong>. Click to revisit</p>`
      : open
        ? `<p class="star-card__status is-open">Virtue to collect: <strong>${escapeHTML(m.virtue)}</strong>. Click to begin</p>`
        : `<p class="star-card__status is-locked">Sealed: complete Chapter ${NUMERALS[m.id - 2]} first</p>`;
    this.card.innerHTML = `
      <p class="star-card__eyebrow">${escapeHTML(m.numeral)}</p>
      <h3 class="star-card__title">${escapeHTML(m.realm)}</h3>
      <p class="star-card__bn" lang="bn">${escapeHTML(m.realmBn)}</p>
      <p class="star-card__texts">${m.texts.map((t) => `<em>${escapeHTML(t)}</em>`).join(' <span>&amp;</span> ')}</p>
      ${status}`;
    this.card.dataset.node = String(i);
    this.card.classList.add('is-visible');
    this.card.setAttribute('aria-hidden', 'false');
    this._positionCard();
  }

  _positionCard() {
    if (!this.card || !this.card.classList.contains('is-visible')) return;
    const node = this.nodes[Number(this.card.dataset.node)];
    if (!node) return;
    const cw = this.card.offsetWidth || 280;
    const ch = this.card.offsetHeight || 150;
    const titleBottom = Math.max(104, this.h * 0.14) + 84 * this.k;
    const above = node.y - this.R * 1.9 - ch > titleBottom;
    const x = clamp(node.x, cw / 2 + 12, this.w - cw / 2 - 12);
    const y = above ? node.y - this.R * 1.9 : node.y + this.R * 3.6;
    this.card.style.left = `${x}px`;
    this.card.style.top = `${y}px`;
    this.card.classList.toggle('is-below', !above);
  }

  _hideCard() {
    if (!this.card) return;
    this.card.classList.remove('is-visible');
    this.card.setAttribute('aria-hidden', 'true');
  }

  /* ---------- input ---------- */
  _hit(x, y) {
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i];
      if (Math.hypot(x - n.x, y - n.y) < this.R * 1.45) return i;
    }
    return -1;
  }

  _setHover(i) {
    if (i === this.hover) return;
    this.hover = i;
    if (i >= 0) {
      audio.playChime(NODE_NOTES[i], { gain: 0.08 });
      audio.playChime(NODE_NOTES[i] + 2, { gain: 0.035, delay: 0.09, force: true });
      this._showCard(i);
      this.game.setCursor('pointer');
    } else {
      this._hideCard();
      this.game.setCursor('default');
    }
  }

  onPointerMove(x, y) {
    if (this.reveal < 0.95) return;
    const i = this._hit(x, y);
    if (i >= 0) this.focus = i;
    this._setHover(i);
  }

  onPointerDown(x, y) {
    if (this.reveal < 0.95) return;
    const i = this._hit(x, y);
    if (i >= 0) this._activate(i);
  }

  onKeyDown(e) {
    if (this.reveal < 0.95) return false;
    const n = this.nodes.length;
    if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') {
      const d = e.code === 'ArrowRight' ? 1 : -1;
      this.focus = this.focus < 0 ? (d > 0 ? 0 : n - 1) : (this.focus + d + n) % n;
      this._setHover(this.focus);
      return true;
    }
    if ((e.code === 'Enter' || e.code === 'Space') && this.focus >= 0) {
      this._activate(this.focus);
      return true;
    }
    return false;
  }

  _activate(i) {
    const node = this.nodes[i];
    const g = this.game;
    if (!g.isUnlocked(node.meta.id)) {
      audio.playWarningTone();
      node.shake = 0.45;
      return;
    }
    audio.playChime(NODE_NOTES[i] + 5, { gain: 0.1, force: true });
    this.particles.burst(node.x, node.y, 26, { kind: 'spark', speed: 200, life: 1, size: 2.2, color: PALETTE.gold, drag: 2 });
    this._hideCard();
    this.hover = -1;
    g.setCursor('default');
    g.startLevel(node.meta.id);
  }

  /* ---------- update ---------- */
  update(dt) {
    this.t += dt;
    const g = this.game;

    // intro reveal timeline
    if (this.revealT < 10) {
      this.revealT += dt;
      this.reveal = clamp(this.revealT / 3.2);
      this.nodes.forEach((n, i) => {
        const start = 0.9 + i * 0.26;
        n.ign = Ease.outBack(clamp((this.revealT - start) / 0.6));
        if (this.revealT >= start && !this._ignited.has(i)) {
          this._ignited.add(i);
          audio.playChime(NODE_NOTES[i], { gain: 0.07, force: true });
          this.particles.burst(n.x, n.y, 14, { kind: 'spark', speed: 120, life: 1, size: 2, color: PALETTE.gold, drag: 2 });
        }
      });
      if (this.revealT > 2.3 && this.ui?.classList.contains('is-delayed')) this.ui.classList.remove('is-delayed');
      if (this.revealT >= 3.4) this.revealT = 10;
    } else {
      for (const n of this.nodes) n.ign = 1;
    }

    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i];
      n.hov = damp(n.hov, i === this.hover ? 1 : 0, 9, dt);
      n.shake = Math.max(0, n.shake - dt);
    }
    this.armRaise = damp(this.armRaise, this.hover >= 0 ? 1 : 0, 4, dt);

    // drifting ink dust and golden motes
    if (Math.random() < dt * 10) {
      const gold = Math.random() < 0.45;
      this.particles.emit({
        kind: gold ? 'mote' : 'dust', x: Math.random() * g.w, y: g.h * (0.15 + Math.random() * 0.85),
        vx: 6 + Math.random() * 12, vy: -8 - Math.random() * 10, max: 5 + Math.random() * 4,
        size: gold ? 2 + Math.random() * 2 : 0.8 + Math.random() * 1.4,
        color: gold ? PALETTE.gold : PALETTE.ink, drag: 0.05, flutter: 8,
      });
    }
    // sparks drifting off a hovered star
    if (this.hover >= 0 && Math.random() < dt * 18) {
      const n = this.nodes[this.hover];
      const a = Math.random() * TAU;
      this.particles.emit({
        kind: 'spark', x: n.x + Math.cos(a) * this.R, y: n.y + Math.sin(a) * this.R,
        vx: Math.cos(a) * 30, vy: Math.sin(a) * 30 - 20, max: 1, size: 1.6, color: PALETTE.gold, drag: 1,
      });
    }
    this.particles.update(dt);
  }

  /* ---------- render ---------- */
  render(ctx) {
    const { w, h } = this;
    const t = this.t;
    const k = this.k;
    const ptr = this.game.pointer;
    const R = this.R;
    const rv = this.reveal;

    ctx.drawImage(this.bg, 0, 0, w, h);

    // sunlight bloom that washes over the torn ledger
    if (this.revealT < 10) {
      const bloom = Math.sin(clamp(this.revealT / 2.4) * Math.PI);
      drawGlow(ctx, w / 2, h * 0.42, Math.max(w, h) * (0.35 + rv * 0.4), PALETTE.goldLight, bloom * 0.75);
    }

    // watercolor washes bloom in
    const wa = Ease.outCubic(clamp(rv * 1.6));
    if (wa > 0) {
      ctx.save();
      ctx.globalAlpha = wa;
      const sc = lerp(1.06, 1, wa);
      const px = -ptr.nx * 4, py = -ptr.ny * 3;
      ctx.translate(w / 2 + px, h / 2 + py);
      ctx.scale(sc, sc);
      ctx.drawImage(this.washLayer, -w / 2, -h / 2, w, h);
      ctx.restore();
    }

    // far twinkling stars (parallax)
    const sa = Ease.outCubic(clamp((rv - 0.15) * 1.6));
    if (sa > 0) {
      for (const s of this.stars) {
        const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * (1 + s.depth) + s.ph));
        drawSparkle(ctx, s.x - ptr.nx * 10 * s.depth, s.y - ptr.ny * 7 * s.depth, s.r * 1.5, s.col, tw * 0.55 * sa, s.ph);
      }
      // decorative mini-constellations
      ctx.save();
      ctx.globalAlpha = 0.28 * sa;
      ctx.setLineDash([2, 5]);
      ctx.strokeStyle = PALETTE.indigo;
      ctx.lineWidth = 1;
      for (const c of this.clusters) {
        ctx.beginPath();
        c.forEach(([x, y], i) => (i ? ctx.lineTo(x - ptr.nx * 6, y - ptr.ny * 4) : ctx.moveTo(x - ptr.nx * 6, y - ptr.ny * 4)));
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.restore();
      for (const c of this.clusters) {
        c.forEach(([x, y], i) => drawSparkle(ctx, x - ptr.nx * 6, y - ptr.ny * 4, 3.4, PALETTE.indigo, 0.5 * sa * (0.7 + 0.3 * Math.sin(t * 2 + i)), 0));
      }
    }

    // parallax clouds
    for (const c of this.clouds) {
      const sp = getCloudSprite(c.cw, c.seed);
      const span = w + sp.w;
      const x = ((c.x + t * c.speed) % span + span) % span - sp.w / 2;
      ctx.globalAlpha = 0.6 * wa;
      ctx.drawImage(sp.canvas, x - sp.w / 2 - ptr.nx * 16 * c.depth, c.y - sp.h / 2 - ptr.ny * 8 * c.depth);
    }
    ctx.globalAlpha = 1;

    this._renderTitle(ctx);
    this._renderPaths(ctx);
    this._renderNodes(ctx);
    this._renderAsteroid(ctx);
    this.particles.render(ctx);
  }

  _renderTitle(ctx) {
    const { w, h, k } = this;
    const a = Ease.outCubic(clamp((this.revealT < 10 ? (this.revealT - 1.4) / 1.2 : 1)));
    if (a <= 0) return;
    const y = Math.max(104, h * 0.14);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `700 ${Math.round(46 * k)}px ${FONT_DISPLAY}`;
    ctx.fillText('The Unseen Atlas', w / 2, y + (1 - a) * 10);
    ctx.font = `400 ${Math.round(25 * k)}px ${FONT_BN_DISPLAY}`;
    ctx.fillStyle = rgba(PALETTE.terracotta, 0.9);
    ctx.fillText('অদৃশ্য মানচিত্র', w / 2, y + 36 * k);
    // flourish
    const fw = 120 * k;
    inkStroke(ctx, [[w / 2 - fw, y + 52 * k], [w / 2 - fw * 0.5, y + 49 * k], [w / 2, y + 53 * k], [w / 2 + fw * 0.5, y + 49 * k], [w / 2 + fw, y + 52 * k]],
      { width: 1.8, color: PALETTE.gold, alpha: 0.9, seed: 4 });
    drawSparkle(ctx, w / 2, y + 51 * k, 5 * k, PALETTE.gold, 1, this.t * 0.4);
    ctx.font = `600 ${Math.round(Math.max(10, 11.5 * k))}px ${FONT_UI}`;
    ctx.fillStyle = rgba(PALETTE.ink, 0.55);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '3px';
    ctx.fillText('A STORYBOOK OF FIVE REALMS', w / 2, y + 74 * k);
    ctx.restore();
  }

  _renderPaths(ctx) {
    const g = this.game;
    const k = this.k;
    const lineA = clamp((this.revealT < 10 ? (this.revealT - 1.0) / 1.6 : 1));
    if (lineA <= 0) return;
    this.paths.forEach((pts, i) => {
      const a = this.nodes[i], b = this.nodes[i + 1];
      const frac = clamp(lineA * 4 - i);
      if (frac <= 0) return;
      const n = Math.max(2, Math.round(pts.length * frac));
      const part = pts.slice(0, n);
      const traveled = g.state.completed[a.meta.id] && (g.state.completed[b.meta.id] || g.isUnlocked(b.meta.id));
      const glow = Math.max(a.hov, b.hov);
      // ink dashes
      ctx.save();
      ctx.setLineDash(traveled ? [] : [3 * k, 7 * k]);
      ctx.lineCap = 'round';
      ctx.strokeStyle = traveled ? rgba(PALETTE.gold, 0.85) : rgba(PALETTE.ink, 0.45 + glow * 0.3);
      ctx.lineWidth = (traveled ? 2.2 : 1.4) * k + glow * 1.2;
      ctx.beginPath();
      smoothPath(ctx, part);
      ctx.stroke();
      ctx.restore();
      // illumination on hover - a gilded wash and a running spark
      if (glow > 0.02) {
        ctx.save();
        ctx.globalAlpha = glow * 0.55;
        ctx.strokeStyle = PALETTE.gold;
        ctx.lineWidth = 6 * k;
        ctx.lineCap = 'round';
        ctx.beginPath();
        smoothPath(ctx, part);
        ctx.stroke();
        ctx.restore();
        const dir = a.hov > b.hov ? 1 : -1;
        const u = ((this.t * 0.7) % 1);
        const idx = Math.floor((dir > 0 ? u : 1 - u) * (part.length - 1));
        const p = part[idx];
        drawGlow(ctx, p[0], p[1], 18 * k, PALETTE.gold, glow * 0.9);
        drawSparkle(ctx, p[0], p[1], 4 * k, '#FFF8E6', glow, this.t * 3);
      }
    });
  }

  _renderNodes(ctx) {
    const g = this.game;
    const t = this.t;
    const k = this.k;
    const R = this.R;
    this.nodes.forEach((n, i) => {
      if (n.ign <= 0.001) return;
      const m = n.meta;
      const open = g.isUnlocked(m.id);
      const done = !!g.state.completed[m.id];
      const hov = n.hov;
      const sx = n.shake > 0 ? Math.sin(n.shake * 60) * 5 * (n.shake / 0.45) : 0;
      const x = n.x + sx;
      const y = n.y + Math.sin(t * 1.2 + i * 1.3) * 3 * k;
      const sc = n.ign * (1 + hov * 0.1);
      const pulse = 0.5 + 0.5 * Math.sin(t * 2 + i);

      ctx.save();
      ctx.globalAlpha = clamp(n.ign);
      // glow
      drawGlow(ctx, x, y, R * (2.6 + hov * 0.9 + pulse * 0.2) * sc, open ? PALETTE.gold : '#B9AE9C', open ? 0.55 + hov * 0.35 : 0.3);
      // golden rays
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(t * 0.08 + i);
      ctx.fillStyle = rgba(PALETTE.gold, open ? 0.55 + hov * 0.3 : 0.2);
      for (let r = 0; r < 8; r++) {
        ctx.rotate(TAU / 8);
        const len = R * (r % 2 ? 1.45 : 1.85) * (1 + hov * 0.25 + pulse * 0.05) * sc;
        ctx.beginPath();
        ctx.moveTo(-2.4 * k, -R * 0.95 * sc);
        ctx.lineTo(0, -len);
        ctx.lineTo(2.4 * k, -R * 0.95 * sc);
        ctx.fill();
      }
      ctx.restore();
      // medallion
      drawWash(ctx, x, y, R * 1.15, open ? PALETTE.goldLight : '#CFC6B7', { seed: i + 20, alpha: 0.07, layers: 14, scale: sc });
      ctx.fillStyle = PALETTE.cream;
      ctx.beginPath();
      ctx.arc(x, y, R * 0.98 * sc, 0, TAU);
      ctx.fill();
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, R * 0.96 * sc, 0, TAU);
      ctx.clip();
      drawEmblem(ctx, m.key, x, y, R * 0.82 * sc, t);
      if (!open) {
        ctx.fillStyle = 'rgba(236,230,218,0.72)';
        ctx.fillRect(x - R * sc, y - R * sc, R * 2 * sc, R * 2 * sc);
      }
      ctx.restore();
      inkStroke(ctx, wobblyCircle(x, y, R * sc, i * 7 + 3, 40, 0.035, 0.1), {
        width: (1.6 + hov * 0.8) * k, color: done ? PALETTE.gold : PALETTE.ink, alpha: open ? 0.85 : 0.45, taper: 0.5, seed: i,
      });
      if (!open) this._drawPadlock(ctx, x + R * 0.62 * sc, y + R * 0.62 * sc, 9 * k);
      if (done) this._drawVirtueSeal(ctx, x - R * 0.72 * sc, y + R * 0.7 * sc, 11 * k, m.virtue[0]);

      // labels
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = rgba(PALETTE.terracotta, open ? 0.9 : 0.45);
      ctx.font = `700 ${Math.round(13 * k)}px ${FONT_DISPLAY}`;
      ctx.fillText(NUMERALS[i], x, y - R * 2.0 * sc);
      ctx.fillStyle = rgba(PALETTE.ink, open ? 1 : 0.5);
      ctx.font = `700 ${Math.round(17 * k)}px ${FONT_DISPLAY}`;
      ctx.fillText(m.realm, x, y + R + 30 * k);
      ctx.font = `italic 500 ${Math.round(14.5 * k)}px ${FONT_SERIF}`;
      ctx.fillStyle = rgba(PALETTE.ink, open ? 0.68 : 0.38);
      ctx.fillText(m.texts.join(' & '), x, y + R + 50 * k);
      if (done) {
        ctx.font = `700 ${Math.round(Math.max(9.5, 10.5 * k))}px ${FONT_UI}`;
        ctx.fillStyle = PALETTE.gold;
        if ('letterSpacing' in ctx) ctx.letterSpacing = '2px';
        ctx.fillText(`✦ ${m.virtue.toUpperCase()}`, x, y + R + 69 * k);
        if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
      }
      ctx.restore();
    });
  }

  _drawPadlock(ctx, x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = PALETTE.parchmentDeep;
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, -s * 0.35, s * 0.5, Math.PI, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(-s * 0.75, -s * 0.35, s * 1.5, s * 1.15, s * 0.2) : ctx.rect(-s * 0.75, -s * 0.35, s * 1.5, s * 1.15);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.ink;
    ctx.beginPath();
    ctx.arc(0, s * 0.12, s * 0.16, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  _drawVirtueSeal(ctx, x, y, r, letter) {
    ctx.save();
    drawWash(ctx, x, y, r * 1.1, PALETTE.rose, { seed: 50, alpha: 0.12, layers: 10 });
    ctx.fillStyle = '#B23E4B';
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * TAU;
      const rr = r * (i % 2 ? 0.9 : 1);
      i ? ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F7D9C9';
    ctx.font = `700 ${Math.round(r * 1.0)}px ${FONT_DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(letter, x, y + 1);
    ctx.restore();
  }

  _renderAsteroid(ctx) {
    const a = this.asteroid;
    const k = this.k;
    const t = this.t;
    const al = Ease.outCubic(clamp((this.revealT < 10 ? (this.revealT - 1.8) / 1 : 1)));
    if (al <= 0) return;
    ctx.save();
    ctx.globalAlpha = al;
    drawWash(ctx, a.x, a.y, a.r * 1.15, PALETTE.terracotta, { seed: 61, alpha: 0.06, layers: 16 });
    const grd = ctx.createRadialGradient(a.x - a.r * 0.3, a.y - a.r * 0.4, a.r * 0.1, a.x, a.y, a.r);
    grd.addColorStop(0, '#E9AE8A');
    grd.addColorStop(1, '#C0643E');
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.arc(a.x, a.y, a.r, 0, TAU);
    ctx.fill();
    inkStroke(ctx, wobblyCircle(a.x, a.y, a.r, 88, 50, 0.02, 0.05), { width: 2 * k, alpha: 0.8, taper: 0.4 });
    // tiny volcano + rose on the horizon
    const top = a.y - a.r;
    drawRose(ctx, a.x + a.r * 0.45, top + a.r * 0.12, 0.75 * k, t);
    ctx.fillStyle = '#8F4A33';
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1;
    ctx.beginPath();
    const vx = a.x - a.r * 0.55, vy = top + a.r * 0.18;
    ctx.moveTo(vx - 12 * k, vy + 6 * k);
    ctx.lineTo(vx - 5 * k, vy - 6 * k);
    ctx.lineTo(vx + 4 * k, vy - 6 * k);
    ctx.lineTo(vx + 10 * k, vy + 6 * k);
    ctx.fill();
    ctx.stroke();
    // the prince gazes up at the constellation, pointing toward any star you touch
    drawLittlePrince(ctx, a.x + 2 * k, top + 2 * k, 1.05 * k, {
      t, walk: 0, facing: 1, wind: 1.1, lookUp: 0.55 + this.armRaise * 0.2, armRaise: this.armRaise * 0.9,
    });
    ctx.restore();
  }
}
