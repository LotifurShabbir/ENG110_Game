/* ==========================================================================
   levels/base.js - shared level scaffolding
   Every realm extends BaseLevel, which provides:
     · scene-scoped timers (after / cancel): they die with the scene, so no
       stray setTimeouts survive a return to the Atlas
     · canvas banners, speech bubbles, floating text and key hints
     · touch controls for coarse-pointer (mobile) devices
     · chapter completion (virtue, codex unlock, completion card)
     · Codex reflection notes written from the player's own choices
   Realms not yet written fall back to the "prototype stage": walk the
   Little Prince to the glowing seal and press SPACE.
   ========================================================================== */
import { audio } from '../audio.js';
import {
  PALETTE, TAU, clamp, damp, Ease, mulberry32, rgba, mixHex, wrapText,
  drawWash, drawGlow, drawSparkle, inkStroke, wobblyLine, getCloudSprite,
  drawLittlePrince, drawEmblem, ParticleSystem,
} from '../art.js';
import { escapeHTML } from '../ui.js';

// keep in step with the --font-* variables in styles/main.css
export const FONTS = {
  display: '"Cinzel", Georgia, serif',
  serif: '"Crimson Text", Georgia, serif',
  bn: '"Hind Siliguri", "Crimson Text", sans-serif',
  bnDisplay: '"Galada", "Hind Siliguri", serif',
  ui: '"Nunito", system-ui, sans-serif',
};

const WALK_SPEED = 270;

export const STANDARD_CONTROLS = [
  { keys: ['A', 'D'], alt: ['←', '→'], label: 'Walk' },
  { keys: ['SPACE'], label: 'Interact' },
  { keys: ['ESC'], label: 'Return to Atlas' },
];

/** Shortest signed angular difference a − b, in (−π, π]. */
export function angDiff(a, b) {
  let d = (a - b) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d <= -Math.PI) d += TAU;
  return d;
}

export class BaseLevel {
  /**
   * @param {Game} game
   * @param {object} meta  level metadata exported by each levelN.js
   */
  constructor(game, meta) {
    this.game = game;
    this.meta = meta;
    this.t = 0;
    this.particles = new ParticleSystem(600);
    this.completed = false;
    this.timers = [];
    this.banner = null;
    this.floaters = [];
    this.touch = null;
    this.hitStop = 0;
  }

  /* ======================================================================
     Shared infrastructure
     ====================================================================== */
  /** Schedule fn after `sec` seconds of *scene* time (pauses with the scene). */
  after(sec, fn) {
    const tm = { t: sec, fn };
    this.timers.push(tm);
    return tm;
  }
  cancel(tm) {
    const i = this.timers.indexOf(tm);
    if (i >= 0) this.timers.splice(i, 1);
  }
  _tickTimers(dt) {
    for (let i = this.timers.length - 1; i >= 0; i--) {
      const tm = this.timers[i];
      if (!tm) continue;
      tm.t -= dt;
      if (tm.t <= 0) {
        this.timers.splice(i, 1);
        tm.fn();
      }
    }
  }

  /** Common per-frame upkeep: timers, banner, floaters, particles. */
  updateInfra(dt) {
    this._tickTimers(dt);
    if (this.banner) {
      this.banner.t += dt;
      if (this.banner.t > this.banner.dur) this.banner = null;
    }
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i];
      f.t += dt;
      if (f.t > f.dur) this.floaters.splice(i, 1);
    }
    this.particles.update(dt);
  }

  /** A paper ribbon across the top of the stage. opts: sub, lang ('bn'), dur, accent */
  showBanner(text, opts = {}) {
    this.banner = {
      text, sub: opts.sub || '', lang: opts.lang || 'en', dur: opts.dur ?? 4.8, t: 0,
      accent: opts.accent || PALETTE.gold, subLang: opts.subLang || 'en',
    };
  }

  floatText(x, y, text, color = PALETTE.ink, opts = {}) {
    this.floaters.push({ x, y, text, color, t: 0, dur: opts.dur ?? 1.4, size: opts.size ?? 18, lang: opts.lang || 'en' });
  }

  renderBanner(ctx) {
    const b = this.banner;
    if (!b) return;
    const { w, h } = this.game;
    const fadeIn = Ease.outCubic(clamp(b.t / 0.45));
    const fadeOut = 1 - clamp((b.t - (b.dur - 0.5)) / 0.5);
    const a = fadeIn * fadeOut;
    if (a <= 0) return;
    const maxW = Math.min(w * 0.86, 720);
    const bn = b.lang === 'bn';
    const size = clamp(w / 48, 17, 25);
    ctx.save();
    ctx.font = `${bn ? '500' : 'italic 500'} ${bn ? size * 0.88 : size}px ${bn ? FONTS.bn : FONTS.serif}`;
    const lines = wrapText(ctx, b.text, maxW - 56);
    ctx.font = `500 ${clamp(w / 105, 11.5, 13.5)}px ${b.subLang === 'bn' ? FONTS.bn : FONTS.ui}`;
    const subLines = b.sub ? wrapText(ctx, b.sub, maxW - 56) : [];
    const lh = size * (bn ? 1.6 : 1.3);
    const sh = 19;
    let bw = 0;
    ctx.font = `${bn ? '500' : 'italic 500'} ${bn ? size * 0.88 : size}px ${bn ? FONTS.bn : FONTS.serif}`;
    for (const l of lines) bw = Math.max(bw, ctx.measureText(l).width);
    ctx.font = `500 ${clamp(w / 105, 11.5, 13.5)}px ${b.subLang === 'bn' ? FONTS.bn : FONTS.ui}`;
    for (const l of subLines) bw = Math.max(bw, ctx.measureText(l).width);
    bw = Math.min(maxW, bw + 56);
    const bh = lines.length * lh + subLines.length * sh + 30;
    const x = w / 2 - bw / 2;
    const y = (w < 700 ? 156 : 78) + (1 - fadeIn) * -10;
    ctx.globalAlpha = a;
    ctx.shadowColor = 'rgba(60,44,24,0.25)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;
    ctx.fillStyle = 'rgba(255,253,247,0.94)';
    roundRect(ctx, x, y, bw, bh, 14);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = rgba(PALETTE.ink, 0.16);
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = b.accent;
    ctx.fillRect(x + 18, y + 10, bw - 36, 2);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `${bn ? '500' : 'italic 500'} ${bn ? size * 0.88 : size}px ${bn ? FONTS.bn : FONTS.serif}`;
    lines.forEach((l, i) => ctx.fillText(l, w / 2, y + 18 + i * lh));
    ctx.fillStyle = rgba(PALETTE.ink, 0.66);
    ctx.font = `500 ${clamp(w / 105, 11.5, 13.5)}px ${b.subLang === 'bn' ? FONTS.bn : FONTS.ui}`;
    subLines.forEach((l, i) => ctx.fillText(l, w / 2, y + 20 + lines.length * lh + i * sh));
    ctx.restore();
  }

  renderFloaters(ctx) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const f of this.floaters) {
      const p = f.t / f.dur;
      ctx.globalAlpha = Math.min(1, p * 8) * (1 - Ease.inQuad(p));
      ctx.font = `700 ${f.size}px ${f.lang === 'bn' ? FONTS.bn : FONTS.serif}`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(255,253,247,0.85)';
      const y = f.y - Ease.outCubic(p) * 40;
      ctx.strokeText(f.text, f.x, y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, y);
    }
    ctx.restore();
  }

  /** Paper speech bubble whose tail points at (x, y). */
  drawBubble(ctx, x, y, text, opts = {}) {
    const { alpha = 1, lang = 'en', maxW = 230, size = 16, tone = PALETTE.ink } = opts;
    if (alpha <= 0.01) return;
    const bn = lang === 'bn';
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.font = `${bn ? '600' : 'italic 600'} ${bn ? size * 0.9 : size}px ${bn ? FONTS.bn : FONTS.serif}`;
    const lines = wrapText(ctx, text, maxW);
    const lh = size * (bn ? 1.55 : 1.25);
    let bw = 0;
    for (const l of lines) bw = Math.max(bw, ctx.measureText(l).width);
    bw += 24;
    const bh = lines.length * lh + 14;
    const { w } = this.game;
    const bx = clamp(x - bw / 2, 8, w - bw - 8);
    const by = y - bh - 14;
    ctx.fillStyle = 'rgba(255,253,247,0.96)';
    ctx.strokeStyle = rgba(PALETTE.ink, 0.55);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    roundRectPath(ctx, bx, by, bw, bh, 10);
    const tx = clamp(x, bx + 14, bx + bw - 14);
    ctx.moveTo(tx - 7, by + bh);
    ctx.lineTo(tx, by + bh + 11);
    ctx.lineTo(tx + 7, by + bh);
    ctx.fill();
    ctx.beginPath();
    roundRectPath(ctx, bx, by, bw, bh, 10);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,253,247,0.96)';
    ctx.fillRect(tx - 6, by + bh - 1.5, 12, 3);
    ctx.beginPath();
    ctx.moveTo(tx - 7, by + bh);
    ctx.lineTo(tx, by + bh + 11);
    ctx.lineTo(tx + 7, by + bh);
    ctx.stroke();
    ctx.fillStyle = tone;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    lines.forEach((l, i) => ctx.fillText(l, bx + bw / 2, by + 7 + i * lh));
    ctx.restore();
  }

  /** Small paper pill with a keycap, e.g. [E] Water. */
  drawKeyHint(ctx, x, y, key, label, alpha = 1) {
    if (alpha <= 0.01) return;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.font = `700 11px ${FONTS.ui}`;
    const kw = Math.max(20, ctx.measureText(key).width + 12);
    ctx.font = `600 12px ${FONTS.ui}`;
    const lw = label ? ctx.measureText(label).width + 10 : 0;
    const W = kw + lw + 10, H = 28;
    const x0 = x - W / 2, y0 = y - H / 2;
    ctx.fillStyle = 'rgba(255,253,247,0.92)';
    ctx.strokeStyle = rgba(PALETTE.ink, 0.25);
    ctx.lineWidth = 1;
    roundRect(ctx, x0, y0, W, H, 14);
    ctx.fill();
    ctx.stroke();
    // keycap
    ctx.fillStyle = 'rgba(44,42,41,0.28)';
    roundRect(ctx, x0 + 5, y0 + 6, kw, 18, 4);
    ctx.fill();
    ctx.fillStyle = '#FFFDF7';
    roundRect(ctx, x0 + 5, y0 + 4, kw, 18, 4);
    ctx.fill();
    ctx.strokeStyle = rgba(PALETTE.ink, 0.4);
    ctx.stroke();
    ctx.fillStyle = PALETTE.ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 11px ${FONTS.ui}`;
    ctx.fillText(key, x0 + 5 + kw / 2, y0 + 13.5);
    if (label) {
      ctx.textAlign = 'left';
      ctx.font = `600 12px ${FONTS.ui}`;
      ctx.fillStyle = rgba(PALETTE.ink, 0.8);
      ctx.fillText(label, x0 + kw + 12, y0 + 14.5);
    }
    ctx.restore();
  }

  /** Desaturate everything drawn so far by `amount` (0..1). */
  desaturate(ctx, amount) {
    if (amount <= 0.01) return;
    const { w, h } = this.game;
    ctx.save();
    ctx.globalCompositeOperation = 'saturation';
    ctx.globalAlpha = clamp(amount);
    ctx.fillStyle = '#808080';
    ctx.fillRect(-50, -50, w + 100, h + 100);
    ctx.restore();
  }

  /** Persist a personal reflection that the Codex shows under "Your Journey". */
  setNote(text) {
    const s = this.game.state;
    s.notes = s.notes || {};
    s.notes[this.meta.key] = text;
    this.game.save();
  }

  /* ---------- touch controls (coarse pointers only) ---------- */
  /**
   * buttons: [{ code:'KeyA', label:'◀', hold:true, side:'move' }, { code:'Space', label:'Uproot', side:'act' }]
   */
  mountTouch(buttons, opts = {}) {
    this.unmountTouch();
    if (!BaseLevel.isCoarse()) return;
    const g = this.game;
    const el = document.createElement('div');
    el.className = 'touch-pad';
    const btn = (b) => `<button type="button" class="touch-btn${b.hold ? ' touch-btn--dir' : ''}" data-code="${b.code}" data-hold="${b.hold ? 1 : 0}"${b.area ? ` style="grid-area:${b.area}"` : ''} aria-label="${escapeHTML(b.aria || b.label)}">${escapeHTML(b.label)}</button>`;
    el.innerHTML = `
      <div class="touch-pad__move${opts.dpad ? ' is-dpad' : ''}">${buttons.filter((b) => b.side === 'move').map(btn).join('')}</div>
      <div class="touch-pad__act">${buttons.filter((b) => b.side !== 'move').map(btn).join('')}</div>`;
    el.querySelectorAll('.touch-btn').forEach((b) => {
      const code = b.dataset.code;
      const hold = b.dataset.hold === '1';
      const release = () => {
        g.keys.delete(code);
        b.classList.remove('is-down');
      };
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        audio.unlock();
        b.setPointerCapture?.(e.pointerId);
        b.classList.add('is-down');
        if (hold) g.keys.add(code);
        else if (!g.inputBlocked) this.onKeyDown?.({ code, repeat: false, preventDefault() {} });
      });
      b.addEventListener('pointerup', release);
      b.addEventListener('pointercancel', release);
      b.addEventListener('lostpointercapture', release);
    });
    g.uiLayer.appendChild(el);
    this.touch = el;
  }
  static isCoarse() {
    return !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  }
  setTouchLabel(code, label) {
    const b = this.touch?.querySelector(`[data-code="${code}"]`);
    if (b && b.textContent !== label) b.textContent = label;
  }
  /** Mount a scene-owned DOM element in the UI layer; removed automatically on exit. */
  mountDOM(el) {
    this.domEls = this.domEls || [];
    this.domEls.push(el);
    this.game.uiLayer.appendChild(el);
    return el;
  }
  setTouchVisible(code, visible) {
    const b = this.touch?.querySelector(`[data-code="${code}"]`);
    if (b) b.hidden = !visible;
  }
  unmountTouch() {
    if (this.touch) {
      this.touch.querySelectorAll('[data-code]').forEach((b) => this.game.keys.delete(b.dataset.code));
      this.touch.remove();
    }
    this.touch = null;
  }

  /** Persist this chapter's numbers for the finale's Personal Reflection Card. */
  saveStats(obj) {
    const s = this.game.state;
    s.stats = s.stats || {};
    s.stats[this.meta.key] = { ...(s.stats[this.meta.key] || {}), ...obj };
    this.game.save();
  }

  /* ---------- failure ---------- */
  /**
   * The chapter is lost: the world slows to a stop, the page greys and singes,
   * then the Chapter Failed card offers an instant retry.
   * opts: { line, sub, x, y }
   */
  failChapter({ line, sub, x, y } = {}) {
    if (this.completed || this.failed) return;
    const g = this.game;
    this.failed = true;
    this.failState = { t: 0, opened: false, line, sub, x: x ?? g.w / 2, y: y ?? g.h / 2 };
    const s = g.state;
    s.fails = s.fails || {};
    s.fails[this.meta.key] = (s.fails[this.meta.key] || 0) + 1;
    g.save();
    g._attempts = g._attempts || {};
    g._attempts[this.meta.key] = (g._attempts[this.meta.key] || 0) + 1;
    audio.playFail();
    g.shake.add(0.45);
    this.unmountTouch();
    for (const el of this.domEls || []) el.classList?.add('is-dimmed');
    g.strip.setGoal('Chapter failed');
    this.particles.burst(this.failState.x, this.failState.y, 26, { kind: 'mote', speed: 90, life: 2.2, size: 4, color: '#6E6A66', gravity: -20, drag: 1 });
  }

  /** Called by the main loop instead of update(): handles the failure slow-down. */
  step(dt) {
    const fs = this.failState;
    if (!fs) return this.update(dt);
    fs.t += dt;
    const scale = Math.max(0, 1 - fs.t / 0.75) ** 2;
    this.update(dt * scale);
    if (!fs.opened && fs.t >= 1.05) {
      fs.opened = true;
      const g = this.game, meta = this.meta;
      g.ui.showChapterFailed({
        chapter: meta.numeral, realm: meta.realm, line: fs.line, sub: fs.sub,
        attempt: g._attempts?.[meta.key] || 1, accent: meta.palette.accent,
      }).then((choice) => {
        if (g.scene !== this) return;
        if (choice === 'retry') g.restartLevel(meta.id);
        else g.goToHub();
      });
    }
  }

  /** Drawn by the main loop after render(): the singed, greying page of a failed chapter. */
  renderAfter(ctx) {
    const fs = this.failState;
    if (!fs) return;
    const { w, h } = this.game;
    const a = Ease.outCubic(clamp(fs.t / 0.9));
    this.desaturate(ctx, a * 0.8);
    ctx.save();
    const gr = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.25, w / 2, h / 2, Math.hypot(w, h) * 0.62);
    gr.addColorStop(0, 'rgba(60,20,20,0)');
    gr.addColorStop(1, `rgba(70,22,24,${0.55 * a})`);
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  /* ---------- completion ---------- */
  /** Award the virtue, unlock the Codex page, then show the completion card. */
  completeChapter({ line, x, y, delay = 1.6 } = {}) {
    if (this.completed || this.failed) return;
    if (this.game._attempts) this.game._attempts[this.meta.key] = 0;
    this.completed = true;
    this.completeT = this.t;
    const g = this.game;
    const meta = this.meta;
    audio.playSuccessChord();
    g.shake.add(0.2);
    const cx = x ?? g.w / 2, cy = y ?? g.h / 2;
    this.particles.burst(cx, cy, 60, { kind: 'spark', speed: 240, life: 1.6, size: 2.4, color: PALETTE.gold, drag: 1.6 });
    this.particles.burst(cx, cy, 28, { kind: 'petal', speed: 170, life: 2.4, size: 5, color: meta.palette.accent, drag: 1.2, gravity: 40, flutter: 30 });
    g.strip.setProgress(1);
    g.strip.setGoal(`Virtue collected: ${meta.virtueLabel || meta.virtue}`);
    g.completeLevel(meta.id);
    this.after(delay, async () => {
      const choice = await g.ui.showChapterComplete({
        chapter: meta.numeral, realm: meta.realm, virtue: meta.virtueLabel || meta.virtue,
        virtueBn: meta.virtueBn, line: line ?? meta.completeLine,
      });
      if (g.scene !== this) return;
      g.goToHub();
      if (choice === 'codex') setTimeout(() => g.codex.open(meta.key), 900);
    });
  }

  /* ======================================================================
     Scene lifecycle - the defaults implement the prototype stage
     ====================================================================== */
  enter() {
    const { game, meta } = this;
    game.hud.setMode('level');
    game.hud.setTitle(`${meta.numeral} · ${meta.realm}`, meta.realmBn);
    audio.setAmbience(meta.ambience);
    this.layout(game.w, game.h);
    this.hero = { x: game.w * 0.16, vx: 0, facing: 1, phase: 0, walk: 0 };
    this.sealPulse = 0;
    game.strip.set({ controls: STANDARD_CONTROLS, goal: 'Walk to the glowing chapter seal', progress: 0 });
    this.mountTouch([
      { code: 'KeyA', label: '◀', hold: true, side: 'move' },
      { code: 'KeyD', label: '▶', hold: true, side: 'move' },
      { code: 'Space', label: 'Seal' },
    ]);
  }

  exit() {
    this.game.strip.hide();
    audio.playDistortion(false);
    this.unmountTouch();
    for (const el of this.domEls || []) el.remove();
    this.domEls = [];
    this.timers.length = 0;
    this.game.setCursor('default');
  }

  resize(w, h) {
    this.layout(w, h);
  }

  layout(w, h) {
    this.groundY = h * 0.78;
    this.sealX = w * 0.82;
    const rng = mulberry32(this.meta.id * 101);
    this.hills = [0, 1, 2].map((layer) => {
      const pts = [];
      const n = 14;
      const base = h * (0.6 + layer * 0.07);
      for (let i = 0; i <= n; i++) {
        pts.push([(i / n) * (w + 80) - 40, base - Math.sin(i * 0.8 + layer * 2 + rng() * 2) * h * 0.04 - rng() * h * 0.02]);
      }
      return pts;
    });
    this.stars = Array.from({ length: 50 }, () => ({ x: rng() * w, y: rng() * h * 0.5, r: 1 + rng() * 2.4, ph: rng() * TAU }));
    this.clouds = Array.from({ length: 4 }, (_, i) => ({ x: rng() * w, y: h * (0.12 + rng() * 0.25), w: 160 + rng() * 140, speed: 6 + rng() * 8, seed: i + this.meta.id * 10 }));
  }

  onKeyDown(e) {
    if (e.code === 'Escape') {
      this.game.goToHub();
      return true;
    }
    if (e.code === 'Space' || e.code === 'Enter') {
      if (this.nearSeal && !this.completed) this.completeChapter({ x: this.sealX, y: this.groundY - 62, delay: 1.1 });
      return true;
    }
    return false;
  }

  update(dt) {
    this.t += dt;
    const g = this.game;
    const h = this.hero;
    if (!this.completed) {
      const left = g.isDown('KeyA') || g.isDown('ArrowLeft');
      const right = g.isDown('KeyD') || g.isDown('ArrowRight');
      const dir = (right ? 1 : 0) - (left ? 1 : 0);
      h.vx = damp(h.vx, dir * WALK_SPEED, 10, dt);
      if (dir) h.facing = dir;
    } else {
      h.vx = damp(h.vx, 0, 8, dt);
    }
    h.x = clamp(h.x + h.vx * dt, g.w * 0.05, g.w * 0.95);
    const speed = Math.abs(h.vx) / WALK_SPEED;
    h.walk = damp(h.walk, speed > 0.08 ? 1 : 0, 10, dt);
    h.phase += dt * (5 + speed * 6) * (speed > 0.05 ? 1 : 0);

    const dist = Math.abs(h.x - this.sealX);
    this.nearSeal = dist < 70;
    this.sealPulse = damp(this.sealPulse, this.nearSeal ? 1 : 0, 6, dt);
    if (!this.completed) {
      const p = clamp(1 - (this.sealX - h.x) / (this.sealX - g.w * 0.16));
      g.strip.setProgress(this.nearSeal ? 1 : p * 0.95);
      g.strip.setGoal(this.nearSeal ? 'Press SPACE to seal the chapter' : 'Walk to the glowing chapter seal');
    }
    if (Math.random() < dt * 8) {
      this.particles.emit({
        kind: Math.random() < 0.6 ? 'dust' : 'mote', x: Math.random() * g.w, y: g.h * (0.2 + Math.random() * 0.6),
        vx: 8 + Math.random() * 10, vy: -6 - Math.random() * 6, max: 4 + Math.random() * 3,
        size: 1 + Math.random() * 1.8, color: Math.random() < 0.5 ? PALETTE.ink : PALETTE.gold, drag: 0.1, flutter: 6,
      });
    }
    if (this.nearSeal && Math.random() < dt * 14) {
      this.particles.emit({
        kind: 'spark', x: this.sealX + (Math.random() - 0.5) * 40, y: this.groundY - 60 + (Math.random() - 0.5) * 40,
        vx: 0, vy: -20, max: 1.2, size: 2, color: PALETTE.gold,
      });
    }
    this.updateInfra(dt);
  }

  render(ctx) {
    const { w, h } = this.game;
    const pal = this.meta.palette;
    const t = this.t;
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, pal.skyTop);
    sky.addColorStop(0.7, pal.skyBottom);
    sky.addColorStop(1, PALETTE.parchment);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    drawWash(ctx, w * 0.78, h * 0.18, Math.max(w, h) * 0.14, pal.accent, { seed: this.meta.id, alpha: 0.01, layers: 24, sx: 1.5, sy: 0.8, spread: 1.25 });
    drawWash(ctx, w * 0.22, h * 0.14, Math.max(w, h) * 0.12, PALETTE.gold, { seed: this.meta.id + 4, alpha: 0.012, layers: 24, sx: 1.6, sy: 0.7, spread: 1.25 });
    for (const s of this.stars) {
      const a = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(t * 1.6 + s.ph));
      drawSparkle(ctx, s.x, s.y, s.r * 1.4, pal.star, a, s.ph);
    }
    for (const c of this.clouds) {
      const sp = getCloudSprite(c.w, c.seed);
      const x = ((c.x + t * c.speed) % (w + sp.w)) - sp.w / 2;
      ctx.globalAlpha = 0.85;
      ctx.drawImage(sp.canvas, x - sp.w / 2, c.y - sp.h / 2);
      ctx.globalAlpha = 1;
    }
    this.hills.forEach((pts, i) => {
      ctx.fillStyle = mixHex(pal.ground, PALETTE.parchment, 0.55 - i * 0.22);
      ctx.beginPath();
      ctx.moveTo(pts[0][0], h);
      for (const p of pts) ctx.lineTo(p[0], p[1]);
      ctx.lineTo(pts[pts.length - 1][0], h);
      ctx.closePath();
      ctx.fill();
      inkStroke(ctx, pts, { width: 1.6, color: PALETTE.ink, alpha: 0.18 + i * 0.1, taper: 0.3, seed: i + 3 });
    });
    ctx.fillStyle = mixHex(pal.ground, PALETTE.parchment, 0.1);
    ctx.fillRect(0, this.groundY, w, h - this.groundY);
    inkStroke(ctx, wobblyLine(0, this.groundY, w, this.groundY, 9, 30, 2), { width: 2.4, color: PALETTE.ink, alpha: 0.7, taper: 0.2 });

    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = rgba(PALETTE.ink, 0.75);
    ctx.font = `italic 500 ${Math.round(clamp(w / 52, 16, 26))}px ${FONTS.serif}`;
    ctx.fillText('This chapter is being written…', w / 2, h * 0.3);
    ctx.font = `600 ${Math.round(clamp(w / 110, 11, 13))}px ${FONTS.ui}`;
    ctx.fillStyle = rgba(PALETTE.ink, 0.5);
    ctx.fillText(`PROTOTYPE STAGE · ${this.meta.realm.toUpperCase()}`, w / 2, h * 0.3 + 28);
    ctx.restore();

    const sx = this.sealX, sy = this.groundY - 62 + Math.sin(t * 2) * 5;
    drawGlow(ctx, sx, sy, 90 + this.sealPulse * 40 + Math.sin(t * 3) * 6, PALETTE.gold, 0.55 + this.sealPulse * 0.35);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(t * 0.15);
    for (let i = 0; i < 8; i++) {
      ctx.rotate(TAU / 8);
      ctx.fillStyle = rgba(PALETTE.gold, 0.5);
      ctx.beginPath();
      ctx.moveTo(-3, -34);
      ctx.lineTo(0, -52 - this.sealPulse * 8);
      ctx.lineTo(3, -34);
      ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = PALETTE.cream;
    ctx.beginPath();
    ctx.arc(sx, sy, 32, 0, TAU);
    ctx.fill();
    drawEmblem(ctx, this.meta.key, sx, sy, 26, t);
    inkStroke(ctx, wobbleRing(sx, sy, 33, this.meta.id), { width: 1.8, color: PALETTE.ink, alpha: 0.8, taper: 0.5 });
    if (this.nearSeal && !this.completed) this.drawKeyHint(ctx, sx, sy - 66, 'Space', 'Seal', this.sealPulse);

    const hero = this.hero;
    const scale = clamp(h / 420, 1.2, 2.2);
    drawLittlePrince(ctx, hero.x, this.groundY + 2, scale, {
      t, walk: hero.walk, phase: hero.phase, facing: hero.facing, wind: 0.9,
      lookUp: this.completed ? 0.8 : 0, armRaise: this.completed ? Ease.outCubic(clamp((t - this.completeT) * 2)) : 0,
    });
    this.particles.render(ctx);
    this.renderBanner(ctx);
  }
}

/* ---------- small canvas helpers ---------- */
export function roundRectPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  roundRectPath(ctx, x, y, w, h, r);
}

function wobbleRing(cx, cy, r, seed) {
  const rng = mulberry32(seed * 13);
  const pts = [];
  const n = 40;
  for (let i = 0; i <= n + 4; i++) {
    const a = (i / n) * TAU;
    const rr = r + (rng() - 0.5) * 1.6;
    pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
  }
  return pts;
}
