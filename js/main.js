/* ==========================================================================
   main.js - The Unseen Atlas (অদৃশ্য মানচিত্র)
   Boot, persistent state, delta-time game loop, scene router with
   page-turn / fade transitions, input routing and global overlays.

   Scene interface (all optional except render):
     enter(params) · exit() · resize(w,h) · update(dt) · render(ctx)
     onPointerMove(x,y) · onPointerDown(x,y) · onPointerUp(x,y) · onKeyDown(e) → bool
   ========================================================================== */
import { audio } from './audio.js';
import {
  createPaperTexture, ParticleSystem, ScreenShake, Ease, clamp, PALETTE,
  drawWash, drawEmblem, inkCircle,
} from './art.js';
import * as UI from './ui.js';
import { Codex } from './codex.js';
import { IntroScene, HubScene } from './hub.js';
import * as L1 from './levels/level1.js';
import * as L2 from './levels/level2.js';
import * as L3 from './levels/level3.js';
import * as L4 from './levels/level4.js';
import * as L5 from './levels/level5.js';

const LEVEL_MODULES = [L1, L2, L3, L4, L5];
const STORAGE_KEY = 'unseen-atlas:v1';
// keep in step with the #device-gate media query in styles/main.css
const GATE_QUERY = '(max-width: 899.98px), (hover: none) and (pointer: coarse)';
const DEFAULT_STATE = { completed: {}, codexUnlocked: [], codexRead: [], notes: {}, stats: {}, fails: {}, demo: false, muted: false, volume: 0.8 };

class Game {
  constructor() {
    this.canvas = document.getElementById('stage');
    this.ctx = this.canvas.getContext('2d', { alpha: false });
    this.uiLayer = document.getElementById('scene-ui-root');
    this.w = 0;
    this.h = 0;
    this.dpr = 1;
    this.time = 0;
    this.scene = null;
    this.overlays = [];
    this.transition = null;
    this.inputLocks = 0;
    this.keys = new Set();
    this.pointer = { x: 0, y: 0, nx: 0, ny: 0, tnx: 0, tny: 0, down: false };
    this.shake = new ScreenShake();
    this.fx = new ParticleSystem(500); // global overlay particles (survive scene changes)
    this.ui = UI;

    this.state = this._load();
    audio.muted = !!this.state.muted;
    audio.volume = this.state.volume ?? 0.8;

    this.levels = LEVEL_MODULES.map((m) => m.meta);
  }

  /* ---------- persistence ---------- */
  _load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return { ...structuredClone(DEFAULT_STATE), ...JSON.parse(raw) };
    } catch { /* private mode or corrupt data: start fresh */ }
    return structuredClone(DEFAULT_STATE);
  }
  save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state)); } catch { /* ignore */ }
  }

  /* ---------- boot ---------- */
  async boot() {
    // Paper grain: one procedural tile shared by the canvas overlay and the paper cards.
    const grain = createPaperTexture(320).toDataURL('image/png');
    const grainSoft = createPaperTexture(320, 23, 0.4).toDataURL('image/png');
    document.documentElement.style.setProperty('--paper-grain', `url(${grain})`);
    document.documentElement.style.setProperty('--paper-grain-soft', `url(${grainSoft})`);

    this._watchDeviceGate();
    await this._loadFonts();

    this.hud = new UI.HUD(this);
    this.strip = new UI.ControlStrip();
    this.codex = new Codex(this);
    this.hud.setUnread(this.codex.unreadCount());

    this._resize();
    window.addEventListener('resize', () => this._resize());
    this._bindInput();

    this.hub = new HubScene(this);
    this.setScene(new IntroScene(this), { transition: 'fade', duration: 0.9 });

    document.body.classList.add('is-ready');
    const loader = document.getElementById('loader');
    loader?.classList.add('is-done');
    setTimeout(() => loader?.remove(), 900);

    this._last = performance.now();
    requestAnimationFrame((ts) => this._frame(ts));
  }

  /**
   * Desktop-only gate. The CSS media query alone shows the parchment notice (it works before
   * any script runs); here we pause the game beneath it and keep keys and focus out of it.
   */
  _watchDeviceGate() {
    const mq = window.matchMedia(GATE_QUERY);
    const app = document.getElementById('app');
    const apply = () => {
      this.gated = mq.matches;
      if (app) app.inert = this.gated;
      document.getElementById('device-gate')?.setAttribute('aria-hidden', String(!this.gated));
      if (this.gated) { this.keys?.clear(); audio.suspend(); } else { audio.resume(); }
    };
    mq.addEventListener('change', apply);
    apply();
  }

  async _loadFonts() {
    if (!document.fonts?.load) return;
    const loads = [
      document.fonts.load('700 40px "Cinzel"'),
      document.fonts.load('600 40px "Cinzel"'),
      document.fonts.load('italic 600 40px "Crimson Text"'),
      document.fonts.load('italic 400 20px "Crimson Text"'),
      document.fonts.load('600 20px "Crimson Text"'),
      document.fonts.load('500 20px "Hind Siliguri"', 'নিয়মহারা হিসাব অদৃশ্য মানচিত্র'),
      document.fonts.load('400 40px "Galada"', 'অদৃশ্য মানচিত্র'),
      document.fonts.load('600 14px "Nunito"'),
      document.fonts.load('800 14px "Nunito"'),
    ];
    // Never hang on a slow or offline font CDN: fall back gracefully.
    await Promise.race([Promise.allSettled(loads), new Promise((r) => setTimeout(r, 2500))]);
  }

  _resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth, h = window.innerHeight;
    if (w === this.w && h === this.h && dpr === this.dpr) return;
    this.dpr = dpr;
    this.w = w;
    this.h = h;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.transition = null; // snapshot no longer matches
    this.scene?.resize?.(w, h);
    if (this.hub && this.scene !== this.hub) this.hub.w = 0; // re-layout lazily on next visit
  }

  /* ---------- input ---------- */
  get inputBlocked() {
    return this.gated || this.inputLocks > 0 || UI.isModalOpen() || (this.transition && this.transition.p < 0.6);
  }
  isDown(code) {
    return !this.inputBlocked && this.keys.has(code);
  }
  setCursor(c) {
    if (this.canvas.style.cursor !== c) this.canvas.style.cursor = c;
  }

  _bindInput() {
    const c = this.canvas;
    const pos = (e) => {
      const r = c.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    };
    c.addEventListener('pointermove', (e) => {
      const [x, y] = pos(e);
      this.pointer.x = x;
      this.pointer.y = y;
      this.pointer.tnx = (x / this.w) * 2 - 1;
      this.pointer.tny = (y / this.h) * 2 - 1;
      if (!this.inputBlocked && !this.scene?.failed) this.scene?.onPointerMove?.(x, y);
    });
    c.addEventListener('pointerdown', (e) => {
      audio.unlock();
      const [x, y] = pos(e);
      this.pointer.down = true;
      if (!this.inputBlocked && !this.scene?.failed) this.scene?.onPointerDown?.(x, y);
    });
    window.addEventListener('pointerup', (e) => {
      this.pointer.down = false;
      const [x, y] = pos(e);
      if (!this.inputBlocked && !this.scene?.failed) this.scene?.onPointerUp?.(x, y);
    });
    window.addEventListener('keydown', (e) => {
      if (this.gated) return;
      audio.unlock();
      const tag = document.activeElement?.tagName;
      const typing = tag === 'INPUT' || tag === 'TEXTAREA';
      if (typing) return;
      if (e.code === 'KeyM' && !e.metaKey && !e.ctrlKey) {
        this.hud.soundBtn.click();
        return;
      }
      if (e.code === 'KeyJ' && !this.inputBlocked && !this.codex.isOpen) {
        this.codex.open();
        return;
      }
      this.keys.add(e.code);
      if (this.inputBlocked || this.scene?.failed) return;
      // Let focused buttons handle their own Enter/Space.
      if ((e.code === 'Enter' || e.code === 'Space') && tag === 'BUTTON') return;
      const handled = this.scene?.onKeyDown?.(e);
      if (handled || ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
    document.addEventListener('visibilitychange', () => {
      this._last = performance.now();
    });
  }

  /* ---------- scenes & transitions ---------- */
  /**
   * @param scene  new scene instance
   * @param opts   { transition: 'page' | 'fade' | 'none', duration, params }
   */
  setScene(scene, { transition = 'page', duration, params = {} } = {}) {
    const old = this.scene;
    if (transition !== 'none' && old) {
      // Snapshot the outgoing frame; the new scene renders live underneath it.
      const snap = document.createElement('canvas');
      snap.width = this.canvas.width;
      snap.height = this.canvas.height;
      snap.getContext('2d').drawImage(this.canvas, 0, 0);
      this.transition = { type: transition, snap, p: 0, dur: duration ?? (transition === 'page' ? 1.05 : 0.7) };
      if (transition === 'page') audio.playPageTurn();
    } else if (transition === 'fade' && !old) {
      this.transition = { type: 'fadeIn', p: 0, dur: duration ?? 0.9 };
    } else {
      this.transition = null;
    }
    old?.exit?.();
    this.keys.clear();
    this.scene = scene;
    scene.enter?.(params);
  }

  addOverlay(o) {
    this.overlays.push(o);
  }

  isUnlocked(id) {
    return this.state.demo || id === 1 || !!this.state.completed[id - 1] || !!this.state.completed[id];
  }

  setDemoMode(on) {
    this.state.demo = on;
    this.save();
    this.hud.syncDemo();
    this.hub?.refresh();
    audio.playChime(on ? 7 : 2, { force: true });
    UI.toast(on ? 'Demo Mode: every realm and Codex page is unlocked' : 'Demo Mode off: realms unlock as you travel', { icon: on ? '✧' : '·' });
  }

  async startLevel(id) {
    if (!this.isUnlocked(id) || this._starting) return;
    const mod = LEVEL_MODULES[id - 1];
    const meta = mod.meta;
    this._starting = true;
    const go = await UI.showLevelBriefing({
      ...meta.briefing,
      drawEmblem: (c, x, y, t) => this._drawBriefEmblem(c, meta.key, x, y, t),
    });
    this._starting = false;
    if (!go) return;
    this.setScene(mod.createLevel(this), { transition: 'page' });
  }

  /** Retry: a fresh instance of the same chapter, no briefing. */
  restartLevel(id) {
    const mod = LEVEL_MODULES[id - 1];
    if (!mod) return;
    this.setScene(mod.createLevel(this), { transition: 'page', duration: 0.85 });
  }

  _drawBriefEmblem(c, key, x, y, t) {
    drawWash(c, x, y, 64, PALETTE.goldLight, { seed: 12, alpha: 0.08, layers: 16 });
    c.fillStyle = PALETTE.cream;
    c.beginPath();
    c.arc(x, y, 54, 0, Math.PI * 2);
    c.fill();
    drawEmblem(c, key, x, y, 46, t);
    inkCircle(c, x, y, 55, { width: 1.8, color: PALETTE.ink, alpha: 0.85, seed: 5 });
  }

  completeLevel(id) {
    const meta = this.levels[id - 1];
    this.state.completed[id] = true;
    this.save();
    this.codex.unlock(meta.key);
    this.hub?.refresh();
  }

  goToHub() {
    if (this.scene === this.hub) return;
    this.setScene(this.hub, { transition: 'page' });
  }

  /* ---------- loop ---------- */
  _frame(ts) {
    let dt = (ts - this._last) / 1000;
    this._last = ts;
    if (!(dt > 0)) dt = 0;
    dt = Math.min(dt, 1 / 20); // clamp long frames (tab switches, GC hiccups)
    if (this.gated) { requestAnimationFrame((t) => this._frame(t)); return; } // paused behind the device gate
    this.time += dt;
    this._update(dt);
    this._render();
    requestAnimationFrame((t) => this._frame(t));
  }

  _update(dt) {
    const p = this.pointer;
    p.nx += (p.tnx - p.nx) * (1 - Math.exp(-4 * dt));
    p.ny += (p.tny - p.ny) * (1 - Math.exp(-4 * dt));
    this.shake.update(dt);
    if (this.transition) {
      this.transition.p += dt / this.transition.dur;
      if (this.transition.p >= 1) this.transition = null;
    }
    if (this.scene?.step) this.scene.step(dt);
    else this.scene?.update?.(dt);
    for (const o of this.overlays) o.update(dt);
    if (this.overlays.length) this.overlays = this.overlays.filter((o) => !o.done);
    this.fx.update(dt);
  }

  _render() {
    const ctx = this.ctx;
    const { w, h, dpr } = this;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.save();
    this.shake.apply(ctx);
    if (this.scene) {
      this.scene.render(ctx);
      this.scene.renderAfter?.(ctx);
    }
    else {
      ctx.fillStyle = PALETTE.parchment;
      ctx.fillRect(0, 0, w, h);
    }
    for (const o of this.overlays) o.render(ctx);
    this.fx.render(ctx);
    ctx.restore();
    if (this.transition) this._renderTransition(ctx);
  }

  _renderTransition(ctx) {
    const tr = this.transition;
    const { w, h, dpr } = this;
    const p = clamp(tr.p);
    if (tr.type === 'fadeIn') {
      ctx.fillStyle = `rgba(250,246,238,${1 - Ease.inOutSine(p)})`;
      ctx.fillRect(0, 0, w, h);
      return;
    }
    if (tr.type === 'fade') {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1 - Ease.inOutSine(p);
      ctx.drawImage(tr.snap, 0, 0);
      ctx.restore();
      return;
    }
    // Page turn: the old page peels from right to left, revealing the new one.
    const e = Ease.inOutCubic(p);
    const lift = Math.sin(p * Math.PI);
    const foldX = w * (1 - e) * 1.15 - w * 0.05;
    const slant = lift * h * 0.12;
    const topX = foldX + slant, botX = foldX - slant;

    // shadow cast by the lifting page onto the new page
    const shadowW = 40 + lift * 90;
    const sg = ctx.createLinearGradient(foldX, 0, foldX + shadowW, 0);
    sg.addColorStop(0, `rgba(44,42,41,${0.28 * lift + 0.05})`);
    sg.addColorStop(1, 'rgba(44,42,41,0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(topX, 0);
    ctx.lineTo(topX + shadowW, 0);
    ctx.lineTo(botX + shadowW, h);
    ctx.lineTo(botX, h);
    ctx.closePath();
    ctx.fill();

    // the remaining (unturned) old page
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(topX, 0);
    ctx.lineTo(botX, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.clip();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(tr.snap, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // darken toward the fold - the page is curving up
    const cg = ctx.createLinearGradient(foldX - 160, 0, foldX, 0);
    cg.addColorStop(0, 'rgba(44,42,41,0)');
    cg.addColorStop(1, `rgba(44,42,41,${0.18 * lift})`);
    ctx.fillStyle = cg;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();

    // the curled flap: back side of the turning page
    const flapW = lift * Math.min(w * 0.16, 220);
    if (flapW > 1) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(topX, 0);
      ctx.quadraticCurveTo(topX - flapW * 1.1, h * 0.04, topX - flapW, h * 0.1);
      ctx.lineTo(botX - flapW * 0.6, h);
      ctx.lineTo(botX, h);
      ctx.closePath();
      const fg = ctx.createLinearGradient(foldX - flapW, 0, foldX, 0);
      fg.addColorStop(0, '#E9DDC6');
      fg.addColorStop(0.55, '#FBF6EC');
      fg.addColorStop(1, '#EFE4CF');
      ctx.fillStyle = fg;
      ctx.shadowColor = 'rgba(44,42,41,0.25)';
      ctx.shadowBlur = 18;
      ctx.shadowOffsetX = -4;
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = 'rgba(44,42,41,0.25)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }
  }
}

/* ---------- start ---------- */
const game = new Game();
window.__atlas = game; // handy for live-presentation debugging from the console
game.boot().catch((err) => {
  console.error('[Unseen Atlas] boot failed:', err);
});
