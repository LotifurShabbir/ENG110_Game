/* ==========================================================================
   Level 2 - Joradighi Field (Birpurush vs. Baburam Shapure)   Virtue: Courage
   Ride the red pony beside Mother's palanquin across the twilit field and
   drive off four waves of dacoits. Halfway, a harmless, eyeless snake sits by
   the road with its milk and rice, and a tempting "+500 BONUS". Striking it is
   Baburam's bravado; sparing it is true courage.
   ========================================================================== */
import { BaseLevel, FONTS, roundRect } from './base.js';
import { audio } from '../audio.js';
import {
  PALETTE, TAU, clamp, lerp, damp, Ease, mulberry32, rgba, mixHex, makeCanvas,
  drawWash, drawGlow, drawSparkle, drawFigure,
} from '../art.js';

const JOURNEY_SECONDS = 62;
const WAVES = [
  { at: 0.1, n: 3, sides: [1] },
  { at: 0.3, n: 4, sides: [1, -1] },
  { at: 0.66, n: 5, sides: [-1, 1] },
  { at: 0.86, n: 6, sides: [1, -1], torches: true, final: true },
];
const SNAKE_AT = 0.47;
const MOTHER_HITS = 3;
const SWING_TIME = 0.3;
const RIDE_SPEED = 360;

const CONTROLS = [
  { keys: ['A', 'D'], alt: ['←', '→'], label: 'Ride' },
  { keys: ['SPACE'], alt: ['CLICK'], label: 'Sword strike' },
];
// shown only while the snake is on screen: a sudden temptation, not a standing control
const CONTROLS_SNAKE = [...CONTROLS, { keys: ['X'], label: 'Strike the roadside snake', fresh: true }];

export const meta = {
  id: 2,
  key: 'joradighi',
  numeral: 'Chapter II',
  realm: 'Joradighi Field',
  realmBn: 'জোড়াদিঘির মাঠ',
  texts: ['Birpurush', 'Baburam Shapure'],
  virtue: 'Courage',
  virtueLabel: 'True Courage',
  virtueBn: 'প্রকৃত সাহস',
  ambience: 'joradighi',
  palette: { skyTop: '#C9C6DB', skyBottom: '#F3D9B8', ground: '#8FA67F', accent: '#C85A32', star: '#3B426B' },
  completeLine: '“ভাগ্যে খোকা সঙ্গে ছিল!” (How lucky that Khoka was there!)',
  briefing: {
    chapter: 'Chapter II',
    realm: 'Joradighi Field',
    realmBn: 'জোড়াদিঘির মাঠ',
    sources: [
      { title: 'Birpurush', author: 'Rabindranath Tagore' },
      { title: 'Baburam Shapure', author: 'Sukumar Ray' },
    ],
    hook: 'Dusk settles over the twin ponds of Joradighi, and the palanquin creaks through the tall grass. Somewhere in the dark, voices shout. Will you be a hero, or only a boaster with a stick?',
    objective: 'Ride your red pony beside Mother’s palanquin and drive off 4 waves of charging dacoits. Every dacoit who reaches her costs a third of Mother’s Safety: three and the chapter is lost. True courage is the virtue here, so choose wisely.',
    controls: [
      { keys: ['A', 'D'], alt: ['←', '→'], label: 'Ride left / right to guard the palanquin' },
      { keys: ['SPACE'], alt: ['CLICK'], label: 'Sword strike when dacoits are in range' },
    ],
    virtue: 'True Courage',
    accent: '#C85A32',
  },
};

class JoradighiLevel extends BaseLevel {
  enter() {
    const g = this.game;
    g.hud.setMode('level');
    g.hud.setTitle(`${meta.numeral} · ${meta.realm}`, meta.realmBn);
    audio.setAmbience('joradighi');
    this.layout(g.w, g.h);
    const k = this.k;

    this.journey = 0;          // 0..1
    this.palX = 0;
    this.palMoving = true;
    this.cower = 0;
    this.safety = 1;
    this.motherHits = 0;
    this.palFlash = 0;
    this.palJolt = 0;
    this.palJoltDir = 1;
    this.bearerPhase = 0;

    this.kid = { x: -110 * k, vx: 0, facing: 1, phase: 0, gait: 0, swingT: -1, cd: 0, hits: new Set(), aura: 0, autoX: null, onAuto: null };
    this.dacoits = [];
    this.nextId = 1;
    this.waveIdx = 0;
    this.wave = null;
    this.score = 0;
    this.streak = 0;
    this.repelled = 0;

    this.snake = null;
    this.snakeSpawned = false;
    this.struckSnake = false;
    this.sparedSnake = false;
    this.requireClean = false;
    this.desat = 0;
    this.hoofT = 0;
    this.motherBubble = null;
    this.ending = null;
    this.torches = [];

    g.strip.set({ controls: CONTROLS, goal: 'Ride beside the palanquin', progress: 0 });
    this.mountTouch([
      { code: 'KeyA', label: '◀', hold: true, side: 'move' },
      { code: 'KeyD', label: '▶', hold: true, side: 'move' },
      { code: 'Space', label: 'Strike' },
      { code: 'KeyX', label: 'X' },
    ]);
    this._snakeHint(false);
    this.after(0.5, () => this.showBanner('সন্ধে হল, সূর্য নামে পাটে, এলেম যেন জোড়াদিঘির মাঠে।', {
      lang: 'bn', sub: 'Evening falls, the sun goes down, and it is as if we have come to the field of Joradighi. (Tagore, “Birpurush”)', dur: 6,
    }));
    this.after(2.2, () => { this.motherBubble = { text: 'খোকা, কোথায় এলাম? (Khoka, where have we come?)', t: 0, dur: 3.6 }; });
  }

  exit() {
    super.exit();
    audio.playDistortion(false);
  }

  /** The X control (strip + touch button) exists only while the snake is visible. */
  _snakeHint(on) {
    if (this._snakeHintOn === on) return;
    this._snakeHintOn = on;
    this.setTouchVisible('KeyX', on);
    this.game.strip.setControls(on ? CONTROLS_SNAKE : CONTROLS);
  }

  /* ---------------- layout & painted backdrops ---------------- */
  layout(w, h) {
    this.k = clamp(Math.min(h / 780, w / 900), 0.6, 1.35);
    const k = this.k;
    this.groundY = h * 0.8;
    this.horizon = h * 0.6;
    this.fs = 1.55 * k;           // figure scale
    this.palSpeed = 95 * k;
    this.journeyLen = this.palSpeed * JOURNEY_SECONDS;
    this.TW = Math.ceil(Math.max(w, 900) * 1.25);
    const dpr = Math.min(this.game.dpr, 1.5);
    this.tileDpr = dpr;
    this.farTile = this._paintFar(dpr);
    this.midTile = this._paintMid(dpr);
    this.groundTile = this._paintGround(dpr);
    const rng = mulberry32(33);
    this.stars = Array.from({ length: 50 }, () => ({ x: rng() * w, y: rng() * h * 0.45, r: 0.8 + rng() * 1.8, ph: rng() * TAU }));
  }

  _band(y0, y1, dpr) {
    const c = makeCanvas(this.TW * dpr, (y1 - y0) * dpr);
    const g = c.getContext('2d');
    g.scale(dpr, dpr);
    g.translate(0, -y0);
    return { c, g, y0, y1 };
  }

  _paintFar(dpr) {
    const { h } = this.game;
    const hz = this.horizon;
    const B = this._band(hz - h * 0.2, hz + 4, dpr);
    const g = B.g;
    const rng = mulberry32(7);
    const TW = this.TW;
    const k = this.k;
    g.fillStyle = 'rgba(91,74,99,0.55)';
    // rolling tree line, wrapped so the tile tiles seamlessly
    g.beginPath();
    g.moveTo(0, hz + 4);
    for (let x = 0; x <= TW; x += 8) g.lineTo(x, hz - 10 * k - Math.sin((x / TW) * TAU * 3) * 5 * k - Math.sin((x / TW) * TAU * 7) * 3 * k);
    g.lineTo(TW, hz + 4);
    g.fill();
    for (let i = 0; i < 16; i++) {
      const x = (i / 16) * TW + rng() * 40;
      if (rng() < 0.55) this._palm(g, x, hz - 6 * k, (34 + rng() * 26) * k, rng() * 0.3 - 0.15);
      else this._banyan(g, x, hz - 6 * k, (22 + rng() * 18) * k, rng);
    }
    return B;
  }

  _palm(g, x, y, H, lean) {
    for (const ox of [0, this.TW]) {
      const bx = x + ox - (ox ? this.TW : 0);
      g.strokeStyle = 'rgba(70,55,80,0.7)';
      g.lineWidth = 2.2 * this.k;
      g.beginPath();
      g.moveTo(bx, y);
      g.quadraticCurveTo(bx + lean * H, y - H * 0.6, bx + lean * H * 1.4, y - H);
      g.stroke();
      const tx = bx + lean * H * 1.4, ty = y - H;
      g.fillStyle = 'rgba(70,55,80,0.7)';
      for (let i = 0; i < 7; i++) {
        const a = -Math.PI / 2 + (i / 6 - 0.5) * 3.2;
        g.beginPath();
        g.moveTo(tx, ty);
        g.quadraticCurveTo(tx + Math.cos(a) * H * 0.3, ty + Math.sin(a) * H * 0.3 - 4, tx + Math.cos(a) * H * 0.42, ty + Math.sin(a) * H * 0.3 + 6);
        g.quadraticCurveTo(tx + Math.cos(a) * H * 0.25, ty + Math.sin(a) * H * 0.2, tx, ty);
        g.fill();
      }
    }
  }

  _banyan(g, x, y, R, rng) {
    g.fillStyle = 'rgba(78,62,88,0.62)';
    for (let i = 0; i < 6; i++) {
      g.beginPath();
      g.ellipse(x + (rng() - 0.5) * R * 1.6, y - R * 0.8 + (rng() - 0.5) * R * 0.6, R * (0.5 + rng() * 0.4), R * (0.35 + rng() * 0.25), 0, 0, TAU);
      g.fill();
    }
    g.strokeStyle = 'rgba(70,55,80,0.6)';
    g.lineWidth = 1.2;
    for (let i = 0; i < 5; i++) {
      const rx = x + (rng() - 0.5) * R * 1.4;
      g.beginPath(); g.moveTo(rx, y - R * 0.6); g.lineTo(rx + (rng() - 0.5) * 3, y); g.stroke();
    }
  }

  _paintMid(dpr) {
    const { h } = this.game;
    const hz = this.horizon;
    const B = this._band(hz - 2, this.groundY + 6, dpr);
    const g = B.g;
    const TW = this.TW;
    const k = this.k;
    const grd = g.createLinearGradient(0, hz, 0, this.groundY);
    grd.addColorStop(0, '#D9A27A');
    grd.addColorStop(1, '#C4784F');
    g.fillStyle = grd;
    g.fillRect(0, hz - 2, TW, this.groundY - hz + 8);
    const rng = mulberry32(19);
    // Joradighi: the twin ponds, holding the last of the sky
    const py = hz + (this.groundY - hz) * 0.25;
    for (const px of [TW * 0.18, TW * 0.32]) {
      g.fillStyle = 'rgba(244,194,126,0.65)';
      g.beginPath(); g.ellipse(px, py, 70 * k, 9 * k, 0, 0, TAU); g.fill();
      g.fillStyle = 'rgba(201,76,88,0.25)';
      g.beginPath(); g.ellipse(px + 8 * k, py + 1, 50 * k, 5 * k, 0, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(44,42,41,0.35)';
      g.lineWidth = 1;
      g.beginPath(); g.ellipse(px, py, 70 * k, 9 * k, 0, 0, TAU); g.stroke();
    }
    // মরা নদীর সোঁতা: the dried riverbed, cracked pale sand
    const ry = hz + (this.groundY - hz) * 0.58;
    g.fillStyle = 'rgba(236,214,178,0.8)';
    g.beginPath();
    for (let x = 0; x <= TW; x += 10) g.lineTo(x, ry - 7 * k - Math.sin((x / TW) * TAU * 2) * 4 * k);
    for (let x = TW; x >= 0; x -= 10) g.lineTo(x, ry + 7 * k - Math.sin((x / TW) * TAU * 2 + 1) * 3 * k);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(120,80,60,0.35)';
    g.lineWidth = 0.8;
    for (let i = 0; i < 60; i++) {
      const x = rng() * TW, y = ry + (rng() - 0.5) * 9 * k;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rng() - 0.5) * 12, y + (rng() - 0.5) * 6); g.lineTo(x + (rng() - 0.5) * 16, y + (rng() - 0.5) * 6); g.stroke();
    }
    // চোরকাঁটা: thorny brambles in silhouette
    for (let i = 0; i < 11; i++) {
      const bx = (i / 11) * TW + rng() * 60;
      const by = hz + (this.groundY - hz) * (0.4 + rng() * 0.25);
      this._bramble(g, bx, by, (14 + rng() * 12) * k, rng);
    }
    return B;
  }

  _bramble(g, x, y, R, rng) {
    g.fillStyle = 'rgba(74,46,51,0.72)';
    g.beginPath();
    g.ellipse(x, y - R * 0.4, R, R * 0.55, 0, Math.PI, TAU);
    g.fill();
    g.strokeStyle = 'rgba(74,46,51,0.85)';
    g.lineWidth = 1.1;
    for (let i = 0; i < 14; i++) {
      const a = Math.PI + rng() * Math.PI;
      const r0 = R * 0.7, r1 = R * (1.05 + rng() * 0.35);
      g.beginPath();
      g.moveTo(x + Math.cos(a) * r0, y - R * 0.4 + Math.sin(a) * r0 * 0.55);
      g.lineTo(x + Math.cos(a) * r1, y - R * 0.4 + Math.sin(a) * r1 * 0.6);
      g.stroke();
    }
  }

  _paintGround(dpr) {
    const { h } = this.game;
    const gy = this.groundY;
    const B = this._band(gy - 6, h, dpr);
    const g = B.g;
    const TW = this.TW;
    const k = this.k;
    const grd = g.createLinearGradient(0, gy, 0, h);
    grd.addColorStop(0, '#B8653F');
    grd.addColorStop(1, '#8F4A30');
    g.fillStyle = grd;
    g.fillRect(0, gy - 6, TW, h - gy + 6);
    // dusty red road
    g.fillStyle = 'rgba(222,160,110,0.55)';
    g.fillRect(0, gy - 2, TW, 14 * k);
    g.strokeStyle = 'rgba(44,42,41,0.55)';
    g.lineWidth = 1.6;
    g.beginPath();
    for (let x = 0; x <= TW; x += 12) g.lineTo(x, gy - 2 + Math.sin(x * 0.05) * 0.8);
    g.stroke();
    const rng = mulberry32(51);
    for (let i = 0; i < 140; i++) {
      const x = rng() * TW, y = gy + 18 * k + rng() * (h - gy - 18 * k);
      const H = (6 + rng() * 14) * k;
      g.strokeStyle = rng() < 0.5 ? 'rgba(107,142,120,0.75)' : 'rgba(85,117,98,0.8)';
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + (rng() - 0.5) * 4, y - H * 0.6, x + (rng() - 0.5) * 8, y - H);
      g.stroke();
    }
    for (let i = 0; i < 40; i++) {
      g.fillStyle = 'rgba(80,40,30,0.3)';
      g.beginPath(); g.ellipse(rng() * TW, gy + 4 + rng() * 8 * k, 2 + rng() * 3, 1 + rng() * 1.5, 0, 0, TAU); g.fill();
    }
    return B;
  }

  _drawTile(ctx, B, factor) {
    const { w } = this.game;
    const TW = this.TW;
    let off = (this.camX * factor) % TW;
    if (off < 0) off += TW;
    for (let x = -off; x < w; x += TW) ctx.drawImage(B.c, x, B.y0, TW, B.y1 - B.y0);
  }

  get camX() {
    return this.palX - this.game.w * 0.38;
  }

  /* ---------------- input ---------------- */
  onKeyDown(e) {
    if (e.code === 'Escape') { this.game.goToHub(); return true; }
    if (this.completed || this.ending) return e.code === 'Space';
    if (e.repeat) return e.code === 'Space';
    if (e.code === 'Space') { this._swing(); return true; }
    if (e.code === 'KeyX') { this._tryStrikeSnake(); return true; }
    return false;
  }

  onPointerDown(x) {
    if (this.completed || this.ending) return;
    const wx = x + this.camX;
    if (Math.abs(wx - this.kid.x) > 20) this.kid.facing = Math.sign(wx - this.kid.x);
    this._swing();
  }

  _swing() {
    const kid = this.kid;
    if (kid.cd > 0) return;
    kid.swingT = 0;
    kid.cd = 0.36;
    kid.hits.clear();
    audio.playWhoosh();
  }

  _snakeVisible() {
    const s = this.snake;
    return s && !s.resolved && s.x > this.camX - 40 && s.x < this.camX + this.game.w + 40;
  }

  _tryStrikeSnake() {
    if (!this._snakeVisible() || this.snake.struck) return;
    const kid = this.kid;
    const target = this.snake.x - 80 * this.k;
    if (Math.abs(kid.x - target) < 30 * this.k) this._strikeSnake();
    else {
      kid.autoX = target;
      kid.onAuto = () => this._strikeSnake();
    }
  }

  /* ---------------- the Baburam trap ---------------- */
  _strikeSnake() {
    const sn = this.snake;
    if (!sn || sn.struck || sn.resolved) return;
    const kid = this.kid;
    kid.facing = 1;
    kid.swingT = 0;
    kid.cd = 0.4;
    sn.struck = true;
    sn.resolved = true;
    sn.hurtT = 0;
    this.struckSnake = true;
    this.requireClean = true;
    this.score -= 500;
    this.streak = 0;
    this.desat = 1;
    this.hitStop = 0.12;
    audio.playWhoosh();
    this.after(0.08, () => audio.playLadleTap());
    audio.playDistortion(true);
    this.after(2.8, () => audio.playDistortion(false));
    this.game.shake.add(0.2);
    const sx = sn.x - this.camX;
    this.floatText(sx, this.groundY - 90 * this.k, '−500', '#6E6A66', { size: 26, dur: 2 });
    this.particles.burst(sn.x + 26 * this.k, this.groundY - 8, 18, { kind: 'dust', speed: 120, life: 1, size: 2.4, color: '#F6F1E6', drag: 3, gravity: 200 });
    this._snakeHint(false);
    this.showBanner('তেড়ে মেরে ডাণ্ডা, ক’রে দিই ঠাণ্ডা।', {
      lang: 'bn',
      sub: '“Charge with a stick and cool it down for good”: Baburam’s bravado. True courage never bullies the powerless! The final wave must now be guarded cleanly.',
      dur: 7, accent: '#7E7C77',
    });
    this.motherBubble = { text: 'খোকা! ও যে নিরীহ! (Khoka! It is harmless!)', t: 0, dur: 3.4 };
  }

  _spareSnake() {
    const sn = this.snake;
    sn.resolved = true;
    this.sparedSnake = true;
    this.kid.aura = 0.001;
    this._snakeHint(false);
    audio.playChime(5, { force: true, gain: 0.09 });
    audio.playChime(7, { force: true, gain: 0.07, delay: 0.14 });
    audio.playChime(9, { force: true, gain: 0.06, delay: 0.28 });
    this.showBanner('✦ True Hero ✦', {
      sub: 'You left the harmless snake to its milk and rice, and refused a bonus for bullying. Courage protects; it does not prey.', dur: 5.5,
    });
  }

  /* ---------------- waves ---------------- */
  _startWave(def) {
    this.wave = { def, toSpawn: def.n, spawnT: 0.6, sideI: 0, idx: this.waveIdx };
    this.palMoving = false;
    audio.playWarningTone();
    this.showBanner('হাঁরে রে রে রে!', {
      lang: 'bn',
      sub: def.final
        ? (this.requireClean ? 'The final wave. Guard Mother perfectly: no dacoit may reach the palanquin.' : 'The final wave, with torches blazing. Hold the line!')
        : `Dacoits! Wave ${this.waveIdx + 1} of ${WAVES.length}. Drive them away from Mother’s palanquin.`,
      dur: 3.6, accent: PALETTE.terracotta,
    });
    if (def.torches) {
      const { w } = this.game;
      this.torches = Array.from({ length: 9 }, (_, i) => ({ x: (i / 9) * w + Math.random() * 60, y: this.horizon - 4 - Math.random() * 10, ph: Math.random() * TAU }));
    }
  }

  /** A dacoit reached the palanquin: a third of Mother's Safety is gone. */
  _motherHit(d, wv) {
    if (this.failed) return;
    const k = this.k;
    this.motherHits++;
    this.streak = 0;
    d.state = 'stagger';
    d.staggerT = 1.25;
    d.kb = 300 * k;
    d.flash = 0.25;
    this.palFlash = 1;
    this.palJolt = 1;
    this.palJoltDir = d.dir;
    this.hitStop = 0.09;
    this.game.shake.add(0.42);
    audio.playHurt();
    this.after(0.12, () => audio.playWarningTone());
    const mx = this.palX - this.camX, my = this.groundY - 90 * this.fs;
    this.particles.burst(this.palX, this.groundY - 50 * this.fs, 14, { kind: 'petal', speed: 150, life: 1.3, size: 4, color: PALETTE.rose, drag: 1.4, gravity: 120, flutter: 30 });
    const left = MOTHER_HITS - this.motherHits;
    if (wv?.def.final && this.requireClean) {
      this.failChapter({
        line: 'A dacoit reached Mother’s palanquin in the final wave…',
        sub: 'Baburam’s stick struck the harmless; after bravado, courage had to be flawless. Spare the snake, or guard the last wave without a single breach.',
        x: mx, y: my,
      });
      return;
    }
    if (left <= 0) {
      this.failChapter({
        line: 'The dacoits reached Mother’s palanquin…',
        sub: 'Three times they broke through, and Joradighi swallowed the evening. Ride to meet them early: strike while they are still charging.',
        x: mx, y: my,
      });
      return;
    }
    this.floatText(mx, my - 20, left === 1 ? 'Mother cries out! One more and all is lost' : `Mother is hurt! Safety ${left}/${MOTHER_HITS}`, PALETTE.rose, { size: 18, dur: 2 });
    this.motherBubble = { text: left === 1 ? 'খোকা! বাঁচাও! (Khoka! Save me!)' : 'খোকা! (Khoka!)', t: 0, dur: 1.8 };
  }

  _spawnDacoit() {
    const wv = this.wave;
    const { w } = this.game;
    const side = wv.def.sides[wv.sideI++ % wv.def.sides.length];
    const k = this.k;
    // the palanquin sits left of centre, so riders from the left start further off-screen:
    // both flanks then give Khoka the same time to meet the charge
    const x = side > 0 ? this.camX + w + 60 * k : this.camX - w * 0.24 - 60 * k;
    const d = {
      id: this.nextId++, x, dir: -side, state: 'charge', hp: wv.def.final && Math.random() < 0.35 ? 2 : 1,
      speed: (120 + Math.random() * 60 + wv.idx * 12) * k, phase: Math.random() * TAU, flash: 0, alpha: 1,
      torch: !!wv.def.torches && Math.random() < 0.5, callout: null, slot: (Math.random() - 0.5) * 30 * k,
    };
    if (wv.toSpawn === wv.def.n || Math.random() < 0.4) {
      d.callout = { t: 0, dur: 1.6 };
      audio.playWarCry();
    }
    this.dacoits.push(d);
    wv.toSpawn--;
  }

  _hitDacoit(d) {
    const kid = this.kid;
    const k = this.k;
    d.hp--;
    d.flash = 0.18;
    d.x += kid.facing * 26 * k;
    this.hitStop = 0.07;
    audio.playSwordClang();
    this.game.shake.add(0.16);
    const hx = d.x, hy = this.groundY - 50 * this.fs;
    this.particles.burst(hx, hy, 12, { kind: 'spark', speed: 220, life: 0.5, size: 2, color: PALETTE.goldLight, drag: 4 });
    if (d.hp <= 0) {
      d.state = 'flee';
      this.repelled++;
      this.streak++;
      const mult = Math.min(5, 1 + Math.floor(this.streak / 3));
      const pts = 100 * mult;
      this.score += pts;
      this.floatText(hx - this.camX, hy - 30, `+${pts}${mult > 1 ? ` ×${mult}` : ''}`, PALETTE.terracotta, { size: 20 });
      // the hibiscus behind his ear flies loose
      this.particles.burst(hx, hy - 10, 9, { kind: 'petal', speed: 140, life: 1.6, size: 4.5, color: '#D8312C', drag: 1.4, gravity: 120, flutter: 40 });
    }
  }

  /* ---------------- update ---------------- */
  update(dt) {
    this.t += dt;
    const g = this.game;
    const k = this.k;
    const kid = this.kid;
    this.desat = Math.max(0, this.desat - dt * 0.32);
    if (this.motherBubble) { this.motherBubble.t += dt; if (this.motherBubble.t > this.motherBubble.dur) this.motherBubble = null; }

    if (this.hitStop > 0) {
      this.hitStop -= dt;
      this.updateInfra(dt * 0.15);
      return;
    }

    // ---- journey ----
    const waveActive = !!this.wave;
    if (this.palMoving && !this.ending) {
      this.palX += this.palSpeed * dt;
      this.journey = clamp(this.palX / this.journeyLen);
      this.bearerPhase += dt * 6.5;
    }
    const charging = this.dacoits.some((d) => d.state !== 'flee');
    this.cower = damp(this.cower, charging ? 1 : 0, 6, dt);

    if (!this.ending) {
      if (!this.wave && this.waveIdx < WAVES.length && this.journey >= WAVES[this.waveIdx].at) this._startWave(WAVES[this.waveIdx]);
      if (!this.snakeSpawned && this.journey >= SNAKE_AT && !this.wave) {
        this.snakeSpawned = true;
        this.snake = { x: this.camX + g.w * 0.82, struck: false, resolved: false, hurtT: 0, badgeT: 0, flee: 0 };
        this._snakeHint(true);
      }
      if (this.journey >= 1 && !this.wave) this._startEnding();
    }

    // ---- khoka on the red pony ----
    let dir = 0;
    if (!this.completed && !this.ending) {
      const left = g.isDown('KeyA') || g.isDown('ArrowLeft');
      const right = g.isDown('KeyD') || g.isDown('ArrowRight');
      dir = (right ? 1 : 0) - (left ? 1 : 0);
      if (dir) { kid.autoX = null; kid.onAuto = null; }
    }
    if (kid.autoX !== null && !dir) {
      const d = kid.autoX - kid.x;
      if (Math.abs(d) < 12 * k) {
        kid.autoX = null;
        const fn = kid.onAuto;
        kid.onAuto = null;
        fn?.();
      } else dir = Math.sign(d);
    }
    const target = dir * RIDE_SPEED * k + (this.palMoving && !this.ending ? this.palSpeed * 0.4 : 0);
    kid.vx = damp(kid.vx, target, 7, dt);
    if (dir) kid.facing = dir;
    kid.x += kid.vx * dt;
    const minX = this.camX + 40 * k, maxX = this.camX + g.w - 40 * k;
    if (kid.x < minX) { kid.x = minX; kid.vx = Math.max(kid.vx, this.palMoving ? this.palSpeed : 0); }
    if (kid.x > maxX) { kid.x = maxX; kid.vx = Math.min(kid.vx, 0); }
    const speed = Math.abs(kid.vx) / (RIDE_SPEED * k);
    kid.gait = damp(kid.gait, speed > 0.06 ? Math.min(1, 0.4 + speed) : 0, 8, dt);
    kid.phase += dt * (4 + speed * 9) * (kid.gait > 0.05 ? 1 : 0.15);
    kid.cd = Math.max(0, kid.cd - dt);
    if (kid.swingT >= 0) {
      kid.swingT += dt;
      if (kid.swingT > 0.05 && kid.swingT < 0.18) {
        for (const d of this.dacoits) {
          if (d.state === 'flee' || kid.hits.has(d.id)) continue;
          const dx = (d.x - kid.x) * kid.facing;
          if (dx > -26 * k && dx < 128 * k) {
            kid.hits.add(d.id);
            this._hitDacoit(d);
          }
        }
      }
      if (kid.swingT > SWING_TIME + 0.12) kid.swingT = -1;
    }
    if (kid.aura > 0) kid.aura = Math.min(1, kid.aura + dt * 0.8);
    // hoofbeats & red hoof-dust (রাঙা ধুলো)
    if (kid.gait > 0.3) {
      this.hoofT -= dt;
      if (this.hoofT <= 0) {
        this.hoofT = lerp(0.62, 0.36, speed);
        audio.playHoofbeat(2);
      }
      if (Math.random() < dt * 22 * kid.gait) {
        this.particles.emit({
          kind: 'mote', x: kid.x - kid.facing * 20 * k + (Math.random() - 0.5) * 30 * k, y: this.groundY - 2,
          vx: -kid.facing * (20 + Math.random() * 40), vy: -18 - Math.random() * 30, max: 1.2 + Math.random(),
          size: 3 + Math.random() * 3, color: '#C85A32', drag: 1.2,
        });
      }
    }

    // ---- dacoits ----
    const wv = this.wave;
    if (wv) {
      if (wv.toSpawn > 0) {
        wv.spawnT -= dt;
        if (wv.spawnT <= 0) {
          this._spawnDacoit();
          wv.spawnT = 0.9 + Math.random() * 0.7 - wv.idx * 0.08;
        }
      }
    }
    for (let i = this.dacoits.length - 1; i >= 0; i--) {
      const d = this.dacoits[i];
      d.flash = Math.max(0, d.flash - dt);
      d.phase += dt * (d.state === 'charge' ? 13 : d.state === 'flee' ? 16 : 6);
      if (d.callout) { d.callout.t += dt; if (d.callout.t > d.callout.dur) d.callout = null; }
      if (d.state === 'charge') {
        d.x += d.dir * d.speed * dt;
        const reach = 46 * k;
        if (Math.abs(d.x - (this.palX + d.slot)) < reach) {
          this._motherHit(d, wv);
          if (this.failed) break;
        }
      } else if (d.state === 'stagger') {
        // knocked back from the palanquin; he regroups and charges again
        d.staggerT -= dt;
        d.x -= d.dir * d.kb * dt;
        d.kb *= Math.exp(-4 * dt);
        if (d.staggerT <= 0) d.state = 'charge';
      } else {
        d.x -= d.dir * (d.fleeFast ? 520 : 400) * k * dt;
        d.alpha -= dt * 0.9;
        if (d.alpha <= 0) this.dacoits.splice(i, 1);
      }
    }
    if (wv && wv.toSpawn === 0 && !this.dacoits.some((d) => d.state !== 'flee')) {
      this.wave = null;
      this.waveIdx++;
      this.torches = [];
      this.palMoving = true;
      const bonus = wv.def.final && this.requireClean ? 'Clean defence. The bully’s debt is repaid.' : 'The dacoits flee into the dark.';
      this.showBanner(`Wave ${wv.idx + 1} repelled!`, { sub: bonus, dur: 2.8 });
      audio.playChime(4 + wv.idx, { force: true, gain: 0.08 });
      this.motherBubble = { text: wv.idx === 0 ? 'বাবা, তুই আছিস তাই! (I’m safe because you’re here!)' : 'সাবাস, খোকা!', t: 0, dur: 2.8 };
    }
    this.safety = damp(this.safety, 1 - this.motherHits / MOTHER_HITS, 8, dt);
    this.palFlash = Math.max(0, this.palFlash - dt * 1.8);
    this.palJolt = Math.max(0, this.palJolt - dt * 3);

    // ---- snake ----
    const sn = this.snake;
    if (sn) {
      sn.badgeT += dt;
      if (sn.struck) {
        sn.hurtT += dt;
        if (sn.hurtT > 1.4) sn.flee = Math.min(1, sn.flee + dt * 0.25);
      }
      if (!sn.resolved && sn.x < this.camX - 80 * k) this._spareSnake();
      if (sn.x < this.camX - 400 * k) this.snake = null;
    }

    // ---- ending ----
    if (this.ending) this._updateEnding(dt);

    // ambient red dust drifting over the field
    if (Math.random() < dt * 6) {
      this.particles.emit({
        kind: 'mote', x: this.camX + Math.random() * g.w, y: this.horizon + Math.random() * (this.groundY - this.horizon),
        vx: 10 + Math.random() * 14, vy: -6 - Math.random() * 6, max: 4, size: 2 + Math.random() * 2,
        color: Math.random() < 0.6 ? '#D9733F' : PALETTE.goldLight, drag: 0.1, flutter: 6,
      });
    }

    // ---- strip ----
    if (!this.completed) {
      let goal;
      if (this.ending) goal = 'Joradighi crossed. Mother is safe.';
      else if (this.wave) goal = `Wave ${this.wave.idx + 1}/${WAVES.length}: drive off the dacoits (${this.wave.toSpawn + this.dacoits.filter((d) => d.state !== 'flee').length} left)`;
      else goal = `Ride beside the palanquin across Joradighi · ${Math.round(this.journey * 100)}%`;
      g.strip.setGoal(goal);
      g.strip.setProgress(this.journey);
    }
    this.updateInfra(dt);
  }

  /* ---------------- ending: Mother embraces Khoka ---------------- */
  _startEnding() {
    const k = this.k;
    this.ending = { t: 0, motherX: this.palX + 80 * this.fs, childX: null, said: false };
    this.palMoving = false;
    this.kid.autoX = this.palX + 200 * this.fs;
    this.kid.onAuto = null;
    this._snakeHint(false);
  }

  _updateEnding(dt) {
    const e = this.ending;
    const k = this.k;
    // Khoka dismounts only once the pony has ridden clear of the palanquin;
    // the timeline holds at 1.3s until then (at most 3s extra)
    if (e.childX === null && e.t >= 1.3) {
      e.wait = (e.wait || 0) + dt;
      const arrived = Math.abs(this.kid.x - this.kid.autoX) < 14 * k;
      if (arrived || e.wait > 3) {
        if (!arrived) this.kid.x = this.kid.autoX;
        e.childX = this.kid.x - 26 * k;
        this.kid.autoX = null;
        e.t += dt;
      }
    } else e.t += dt;
    if (e.t > 1.4) e.motherX = Math.min(this.palX + 108 * this.fs, e.motherX + 55 * k * dt);
    if (e.childX !== null && e.t > 1.8) e.childX = Math.max(this.palX + 126 * this.fs, e.childX - 60 * k * dt);
    if (e.t > 3 && !e.said) {
      e.said = true;
      audio.playSuccessChord();
      this.particles.burst(this.palX + 117 * this.fs, this.groundY - 60 * this.fs, 26, { kind: 'petal', speed: 120, life: 2.6, size: 4.5, color: PALETTE.rose, drag: 1.4, gravity: 30, flutter: 40 });
      this.showBanner('ভাগ্যে খোকা সঙ্গে ছিল!', {
        lang: 'bn', sub: '“How lucky that Khoka was with me!” (Tagore, “Birpurush”)', dur: 6, accent: PALETTE.rose,
      });
      this.setNote(
        `You drove off ${this.repelled} dacoits and ended with ${this.score} points. ` +
        (this.struckSnake
          ? 'Tempted by “+500 BONUS”, you struck the eyeless snake, which is Baburam’s cowardly bravado, and then had to guard the final wave flawlessly to make amends.'
          : 'You spared the harmless snake and refused a bonus for bullying, and earned the golden aura of a true hero.') +
        (this.motherHits ? ` The dacoits reached Mother ${this.motherHits} time${this.motherHits === 1 ? '' : 's'}, and still you held the road.` : ' Not one dacoit reached the palanquin.'),
      );
      this.saveStats({ repelled: this.repelled, score: this.score, snake: this.struckSnake ? 'struck' : 'spared', motherHits: this.motherHits });
    }
    if (e.t > 6.4 && !this.completed) this.completeChapter({ x: this.palX + 117 * this.fs - this.camX, y: this.groundY - 80 * this.fs, delay: 1.2 });
  }

  /* ---------------- render ---------------- */
  render(ctx) {
    const { w, h } = this.game;
    const t = this.t;
    const k = this.k;
    const dusk = this.journey;

    // sky deepening from terracotta sunset to indigo twilight
    const sky = ctx.createLinearGradient(0, 0, 0, this.horizon);
    sky.addColorStop(0, mixHex('#8E6A8E', '#3B426B', dusk * 0.85));
    sky.addColorStop(0.55, mixHex('#E2895A', '#B0607A', dusk * 0.7));
    sky.addColorStop(1, mixHex('#F6C987', '#E29A6A', dusk * 0.6));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, this.horizon + 2);
    for (const s of this.stars) {
      drawSparkle(ctx, s.x, s.y, s.r * 1.4, '#FFF1D6', clamp((dusk - 0.35) * 1.6) * (0.5 + 0.5 * Math.sin(t * 1.4 + s.ph)), s.ph);
    }
    // sun sinking to its rest (সূর্য নামে পাটে)
    const sunR = 46 * k;
    const sunX = w * 0.74, sunY = this.horizon - sunR * 0.9 + dusk * sunR * 1.8;
    drawGlow(ctx, sunX, sunY, sunR * 5, PALETTE.goldLight, 0.7 * (1 - dusk * 0.6));
    ctx.fillStyle = mixHex('#F7D27C', '#E8784A', dusk);
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR, 0, TAU);
    ctx.fill();

    this._drawTile(ctx, this.farTile, 0.15);
    for (const tc of this.torches) {
      const fl = 0.6 + 0.4 * Math.sin(t * 9 + tc.ph) * Math.sin(t * 5.3 + tc.ph * 2);
      drawGlow(ctx, tc.x, tc.y, 14 * k, '#FF9A3C', fl);
    }
    this._drawTile(ctx, this.midTile, 0.45);
    this._drawTile(ctx, this.groundTile, 1);

    // ---- world space ----
    ctx.save();
    ctx.translate(-this.camX, 0);
    this._drawSnake(ctx);
    ctx.save();
    if (this.palJolt > 0) ctx.translate(this.palJoltDir * Math.sin(this.palJolt * 18) * 7 * k * this.palJolt, 0);
    this._drawPalanquin(ctx);
    ctx.restore();
    if (this.palFlash > 0) drawGlow(ctx, this.palX, this.groundY - 56 * this.fs, 130 * this.fs, PALETTE.rose, this.palFlash * 0.75);
    const kid = this.kid;
    const behind = this.dacoits.filter((d) => d.x < kid.x);
    const front = this.dacoits.filter((d) => d.x >= kid.x);
    behind.forEach((d) => this._drawDacoit(ctx, d));
    if (this.ending && this.ending.childX !== null) this._drawEmbrace(ctx);
    this._drawKhoka(ctx);
    front.forEach((d) => this._drawDacoit(ctx, d));
    this.particles.render(ctx);
    ctx.restore();

    // ---- callouts & UI ----
    this._renderBubbles(ctx);
    this._renderPrompts(ctx);
    this._renderStatus(ctx);
    this.desaturate(ctx, this.desat * 0.9);
    this.renderFloaters(ctx);
    this.renderBanner(ctx);
  }

  _drawPalanquin(ctx) {
    const k = this.k;
    const fs = this.fs;
    const x = this.palX;
    const gy = this.groundY;
    const t = this.t;
    const moving = this.palMoving && !this.ending;
    const cw = this.cower;
    const lower = this.ending ? clamp(this.ending.t / 1.2) : 0;
    const bob = moving ? Math.abs(Math.sin(this.bearerPhase)) * 2 * k : 0;
    const tremble = cw * Math.sin(t * 46) * 1.4 * k;
    const lift = (1 - lower) * (44 * fs - cw * 5 * k) + lower * 14 * fs;
    const bearerLook = { skin: '#8A5A3C', hair: '#2C2A29', top: '#EFE6D2', bottom: '#E6DAC1', accent: '#EDE3CC', hat: 'turban' };
    const drawBearer = (bx, far) => {
      ctx.save();
      if (far) ctx.globalAlpha = 0.85;
      const crouch = 1 - cw * 0.07 - lower * 0.1;
      ctx.translate(bx + tremble, gy);
      ctx.scale(1, crouch);
      drawFigure(ctx, 0, 0, fs * (far ? 0.92 : 1), { t, walk: moving ? 0.8 : 0, phase: this.bearerPhase + (far ? 1.4 : 0), facing: 1 }, far ? { ...bearerLook, top: '#DCD1BB' } : bearerLook);
      ctx.restore();
    };
    // far bearers
    drawBearer(x - 48 * fs, true);
    drawBearer(x + 50 * fs, true);
    const py = gy - lift - bob;
    // pole (বাঁশ) on the bearers' shoulders
    ctx.strokeStyle = '#6E4A35';
    ctx.lineWidth = 3.4 * k;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 70 * fs, py - 6 * fs);
    ctx.lineTo(x + 72 * fs, py - 6 * fs);
    ctx.stroke();
    // the palanquin
    ctx.save();
    ctx.translate(x + tremble * 0.5, py);
    ctx.scale(fs * 1.2, fs * 1.2);
    ctx.fillStyle = '#A8322D';
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1.3 / fs * 1.6;
    ctx.beginPath();
    ctx.moveTo(-26, -2);
    ctx.lineTo(-26, 26);
    ctx.lineTo(26, 26);
    ctx.lineTo(26, -2);
    ctx.quadraticCurveTo(22, -20, 0, -24);
    ctx.quadraticCurveTo(-22, -20, -26, -2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // gold trim
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(26, 0); ctx.moveTo(-26, 23); ctx.lineTo(26, 23); ctx.stroke();
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath(); ctx.arc(0, -26, 2.6, 0, TAU); ctx.fill();
    for (let i = -22; i <= 22; i += 5.5) { ctx.beginPath(); ctx.arc(i, 26, 1.1, 0, TAU); ctx.fill(); }
    // window with doors open a crack (দরজা দুটো একটুকু ফাঁক ক'রে)
    ctx.fillStyle = '#3A1F1C';
    ctx.fillRect(-11, 3, 22, 17);
    const gap = this.ending && this.ending.t > 1.2 ? 9 : 3 + cw * 1.5;
    ctx.fillStyle = '#C24A3A';
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 0.8;
    ctx.fillRect(-11, 3, 11 - gap, 17); ctx.strokeRect(-11, 3, 11 - gap, 17);
    ctx.fillRect(gap, 3, 11 - gap, 17); ctx.strokeRect(gap, 3, 11 - gap, 17);
    ctx.fillStyle = PALETTE.gold;
    for (const dx of [-6, 6]) { ctx.beginPath(); ctx.arc(dx + (dx < 0 ? -gap * 0.3 : gap * 0.3), 11.5, 1.4, 0, TAU); ctx.fill(); }
    // Mother peeking through the gap
    if (!(this.ending && this.ending.t > 1.4)) {
      const peek = Math.sin(t * 1.3) * 0.6 + (cw > 0.5 ? Math.sin(t * 9) * 0.8 : 0);
      ctx.save();
      ctx.beginPath(); ctx.rect(-gap, 3, gap * 2, 17); ctx.clip();
      ctx.fillStyle = '#E2B992';
      ctx.beginPath(); ctx.ellipse(peek + 1, 12, 3.6, 4.2, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = PALETTE.rose;
      ctx.beginPath(); ctx.ellipse(peek - 1, 9, 4.6, 4, 0, Math.PI, TAU); ctx.fill();
      ctx.fillStyle = PALETTE.ink;
      ctx.beginPath(); ctx.ellipse(peek + 2, 11.5, 0.7, cw > 0.5 ? 1.2 : 0.9, 0, 0, TAU); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    // near bearers
    drawBearer(x - 62 * fs, false);
    drawBearer(x + 64 * fs, false);
  }

  _drawKhoka(ctx) {
    const kid = this.kid;
    const k = this.k;
    const t = this.t;
    const gy = this.groundY;
    const dismounted = this.ending && this.ending.childX !== null;
    if (kid.aura > 0) {
      const a = kid.aura * (0.55 + 0.15 * Math.sin(t * 3));
      drawGlow(ctx, kid.x, gy - 50 * this.fs, 80 * k, PALETTE.gold, a);
      if (Math.random() < 0.25) {
        this.particles.emit({ kind: 'spark', x: kid.x + (Math.random() - 0.5) * 60 * k, y: gy - Math.random() * 90 * k, vx: 0, vy: -26, max: 0.9, size: 1.6, color: PALETTE.gold });
      }
    }
    drawPony(ctx, kid.x, gy, this.fs * 0.95, {
      t, phase: kid.phase, gait: kid.gait, facing: kid.facing,
      rider: dismounted ? null : { swingT: kid.swingT, aura: kid.aura },
    });
  }

  _drawEmbrace(ctx) {
    const e = this.ending;
    const k = this.k;
    const fs = this.fs;
    const t = this.t;
    const gy = this.groundY;
    const hug = clamp((e.t - 2.9) / 0.5);
    const motherLook = { skin: '#E2B992', hair: '#2C2A29', top: PALETTE.rose, bottom: '#F3E6D0', accent: PALETTE.gold, skirt: true };
    const walkingM = e.t > 1.4 && e.motherX < this.palX + 107 * this.fs;
    drawFigure(ctx, e.motherX, gy, fs * 1.02, { t, walk: walkingM ? 0.6 : 0, phase: t * 6, facing: 1 }, motherLook);
    // আঁচল: the end of her sari drawn over her head
    ctx.save();
    ctx.translate(e.motherX, gy);
    ctx.scale(fs * 1.02, fs * 1.02);
    ctx.fillStyle = PALETTE.rose;
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-8, -46);
    ctx.quadraticCurveTo(-9, -62, 1, -61);
    ctx.quadraticCurveTo(9, -61, 8.5, -54);
    ctx.quadraticCurveTo(0, -57, -4, -50);
    ctx.lineTo(-10, -30);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(-8, -47); ctx.quadraticCurveTo(-8.5, -61, 1, -60); ctx.stroke();
    ctx.restore();
    const cx = e.childX;
    const walkingC = cx > this.palX + 127 * this.fs;
    drawFigure(ctx, cx, gy, fs * 0.74, { t, walk: walkingC ? 0.7 : 0, phase: t * 8, facing: -1 },
      { skin: '#D9A77A', hair: '#2C2A29', top: '#E8A03C', bottom: '#F1E4CC', accent: PALETTE.gold, hat: 'turban' });
    if (hug > 0) {
      // her arm folds around him
      ctx.save();
      ctx.translate(e.motherX, gy);
      ctx.scale(fs * 1.02, fs * 1.02);
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 6.2;
      ctx.lineCap = 'round';
      const reach = (cx - e.motherX) / (fs * 1.02);
      ctx.beginPath();
      ctx.moveTo(2, -39);
      ctx.quadraticCurveTo(reach * 0.6, -36 - hug * 4, reach + 4 * hug, -30);
      ctx.stroke();
      ctx.strokeStyle = PALETTE.rose;
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.restore();
      drawGlow(ctx, (e.motherX + cx) / 2, gy - 50 * fs, 70 * k, PALETTE.goldLight, hug * 0.5);
    }
  }

  _drawDacoit(ctx, d) {
    const k = this.k;
    const fs = this.fs;
    const t = this.t;
    const gy = this.groundY;
    const facing = d.state === 'flee' ? -d.dir : d.dir;
    const walk = d.state === 'stagger' ? 0.35 : 1;
    const jitter = d.state === 'stagger' ? Math.sin(t * 20 + d.id) * 1.5 * k : 0;
    ctx.save();
    ctx.globalAlpha = clamp(d.alpha);
    const x = d.x + jitter;
    drawFigure(ctx, x, gy, fs, { t, walk, phase: d.phase, facing },
      { skin: '#6B4430', hair: '#1E1A18', top: '#3D3A36', bottom: '#7A2E24', accent: '#B33A2E', hat: 'none' });
    const bob = -Math.abs(Math.sin(d.phase)) * 1.8 * walk;
    ctx.translate(x, gy);
    ctx.scale(fs * facing, fs);
    const hy = -51 + bob;
    // wild hair
    ctx.strokeStyle = '#1E1A18';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      const a = Math.PI + 0.2 + (i / 8) * (Math.PI - 0.1);
      const len = 5 + ((i * 7) % 4) + Math.sin(t * 8 + i) * 0.8;
      ctx.beginPath();
      ctx.moveTo(1 + Math.cos(a) * 7, hy + Math.sin(a) * 7);
      ctx.lineTo(1 + Math.cos(a) * (7 + len) - 2, hy + Math.sin(a) * (7 + len));
      ctx.stroke();
    }
    // mustache
    ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(3, hy + 3.5); ctx.quadraticCurveTo(6, hy + 2, 8.5, hy + 4.5); ctx.stroke();
    // জবা: red hibiscus tucked behind the ear
    ctx.save();
    ctx.translate(-4.5, hy + 0.5);
    ctx.rotate(t * 0.5);
    ctx.fillStyle = '#D8312C';
    for (let i = 0; i < 5; i++) {
      ctx.rotate(TAU / 5);
      ctx.beginPath(); ctx.ellipse(0, -2.6, 1.9, 2.8, 0, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = '#F2C14E';
    ctx.beginPath(); ctx.arc(0, 0, 1, 0, TAU); ctx.fill();
    ctx.restore();
    // hit flash
    if (d.flash > 0) {
      ctx.globalAlpha = clamp(d.alpha) * d.flash * 4;
      drawGlow(ctx, 0, -32, 30, '#FFFFFF', 1);
      ctx.globalAlpha = clamp(d.alpha);
    }
    // twirling lathi, or a blazing torch (মশাল)
    const hx = 7, hyy = -28 + bob;
    if (d.torch) {
      ctx.strokeStyle = '#5A3A26';
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(hx, hyy + 6); ctx.lineTo(hx + 4, hyy - 22); ctx.stroke();
      const fl = Math.sin(t * 14 + d.id) * 1.5;
      drawGlow(ctx, hx + 4, hyy - 26, 22, '#FF9A3C', 0.8);
      ctx.fillStyle = '#F7B04A';
      ctx.beginPath();
      ctx.moveTo(hx + 4 + fl, hyy - 36);
      ctx.quadraticCurveTo(hx + 10, hyy - 24, hx + 4, hyy - 21);
      ctx.quadraticCurveTo(hx - 2, hyy - 24, hx + 4 + fl, hyy - 36);
      ctx.fill();
    } else {
      const a = d.state === 'stagger' ? -0.6 + Math.sin(t * 9 + d.id) * 1.1 : t * 14 + d.id;
      const L = 17;
      ctx.strokeStyle = '#6E4A35';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(hx - Math.cos(a) * L * 0.35, hyy - Math.sin(a) * L * 0.35);
      ctx.lineTo(hx + Math.cos(a) * L, hyy + Math.sin(a) * L);
      ctx.stroke();
      if (d.state === 'charge') {
        ctx.strokeStyle = 'rgba(110,74,53,0.25)';
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(hx, hyy, L, a - 1.2, a); ctx.stroke();
      }
    }
    ctx.restore();
  }

  _drawSnake(ctx) {
    const sn = this.snake;
    if (!sn) return;
    const k = this.k * 1.4;
    const gy = this.groundY;
    const t = this.t;
    const x = sn.x + sn.flee * 160 * k;
    ctx.save();
    ctx.globalAlpha = 1 - sn.flee;
    // bowl of দুধ-ভাত (milk and rice)
    const bx = sn.x + 34 * k;
    ctx.fillStyle = '#B8893C';
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(bx - 14 * k, gy - 9 * k);
    ctx.quadraticCurveTo(bx, gy + 4 * k, bx + 14 * k, gy - 9 * k);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = sn.struck ? '#D9D2C4' : '#FBF7EE';
    ctx.beginPath(); ctx.ellipse(bx, gy - 9 * k, 13 * k, 4 * k, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.ellipse(bx - 6 * k + i * 2.4 * k, gy - 11 * k - (i % 2) * k, 1.4 * k, 0.8 * k, 0.4, 0, TAU); ctx.fill(); }
    // the snake: no eyes, no horns, no fangs, coiled contentedly
    const hurt = sn.struck ? Math.max(0, 1 - sn.hurtT) : 0;
    const sway = Math.sin(t * 1.6) * 2 * k * (sn.struck ? 0.2 : 1);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const body = (col, wdt) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = wdt;
      ctx.beginPath();
      ctx.moveTo(x - 30 * k, gy - 3 * k);
      ctx.bezierCurveTo(x - 14 * k, gy - 12 * k, x - 6 * k, gy + 4 * k, x + 6 * k, gy - 4 * k);
      ctx.bezierCurveTo(x + 14 * k, gy - 10 * k, x + 6 * k + sway, gy - 20 * k - hurt * 6 * k, x + 13 * k + sway, gy - (sn.struck ? 10 : 24) * k);
      ctx.stroke();
    };
    body(PALETTE.ink, 9.5 * k);
    body(sn.struck ? '#8C8E80' : '#7E9A5A', 7.5 * k);
    ctx.strokeStyle = sn.struck ? 'rgba(200,200,190,0.6)' : 'rgba(225,215,150,0.75)';
    ctx.lineWidth = 2 * k;
    ctx.setLineDash([3 * k, 4 * k]);
    body(ctx.strokeStyle, 2 * k);
    ctx.setLineDash([]);
    // smooth, eyeless head
    ctx.fillStyle = sn.struck ? '#8C8E80' : '#7E9A5A';
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(x + 15 * k + sway, gy - (sn.struck ? 11 : 26) * k, 6 * k, 4.4 * k, -0.3, 0, TAU);
    ctx.fill();
    ctx.stroke();
    if (sn.struck && sn.hurtT < 2) {
      ctx.font = `700 ${Math.round(13 * k)}px ${FONTS.ui}`;
      ctx.fillStyle = rgba(PALETTE.ink, 0.6 * (1 - sn.hurtT / 2));
      ctx.fillText('ssss…', x + 22 * k, gy - 34 * k - sn.hurtT * 10);
    }
    ctx.restore();

    // the tempting badge
    if (!sn.resolved) {
      const by = gy - 92 * k + Math.sin(sn.badgeT * 3) * 4 * k;
      const pulse = 1 + Math.sin(sn.badgeT * 7) * 0.05;
      ctx.save();
      ctx.translate(sn.x, by);
      ctx.scale(pulse, pulse);
      drawGlow(ctx, 0, 0, 70 * k, PALETTE.gold, 0.55);
      ctx.rotate(Math.sin(sn.badgeT * 2) * 0.05);
      const bw = 168 * k, bh = 50 * k;
      const grd = ctx.createLinearGradient(0, -bh / 2, 0, bh / 2);
      grd.addColorStop(0, '#FFE39A');
      grd.addColorStop(1, '#E0A53E');
      ctx.fillStyle = grd;
      ctx.strokeStyle = '#7A4E12';
      ctx.lineWidth = 2;
      roundRect(ctx, -bw / 2, -bh / 2, bw, bh, 10 * k);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#5A3608';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `800 ${Math.round(17 * k)}px ${FONTS.ui}`;
      ctx.fillText('+500 BONUS', 0, -8 * k);
      ctx.font = `700 ${Math.round(10.5 * k)}px ${FONTS.ui}`;
      ctx.fillText('[ Press X to Strike ]', 0, 11 * k);
      ctx.restore();
      ctx.save();
      for (let i = 0; i < 3; i++) {
        const a = sn.badgeT * 2 + i * 2.1;
        drawSparkle(ctx, sn.x + Math.cos(a) * 96 * k, by + Math.sin(a) * 30 * k, 4 * k, '#FFF3C4', 0.9, a);
      }
      ctx.restore();
    }
  }

  _renderBubbles(ctx) {
    const k = this.k;
    const fs = this.fs;
    for (const d of this.dacoits) {
      if (!d.callout || d.state === 'flee') continue;
      const a = Math.min(1, d.callout.t * 6) * (1 - clamp((d.callout.t - d.callout.dur + 0.3) / 0.3));
      this.drawBubble(ctx, d.x - this.camX, this.groundY - 76 * fs, 'হাঁরে রে রে রে!', { alpha: a, lang: 'bn', size: 17 * Math.min(1.1, k + 0.1), tone: '#8E2A20' });
    }
    if (this.motherBubble) {
      const b = this.motherBubble;
      const a = Math.min(1, b.t * 5) * (1 - clamp((b.t - b.dur + 0.4) / 0.4));
      const mx = (this.ending && this.ending.t > 1.4 ? this.ending.motherX : this.palX) - this.camX;
      this.drawBubble(ctx, mx, this.groundY - (this.ending ? 74 : 98) * fs, b.text, { alpha: a, lang: 'bn', size: 15, maxW: 260, tone: '#7A2A33' });
    }
  }

  _renderPrompts(ctx) {
    if (this.ending || this.completed) return;
    const k = this.k;
    // range hint: when a dacoit is within reach, show the strike key over Khoka
    const kid = this.kid;
    const inRange = this.dacoits.some((d) => d.state !== 'flee' && (d.x - kid.x) * kid.facing > -26 * k && (d.x - kid.x) * kid.facing < 128 * k);
    if (inRange && kid.swingT < 0) this.drawKeyHint(ctx, kid.x - this.camX, this.groundY - 112 * this.fs, 'Space', 'Strike!', 0.95);
    // direction arrows for dacoits still off-screen
    const { w } = this.game;
    for (const d of this.dacoits) {
      if (d.state !== 'charge') continue;
      const sx = d.x - this.camX;
      if (sx > -10 && sx < w + 10) continue;
      const left = sx < 0;
      const ax = left ? 26 : w - 26, ay = this.groundY - 50 * this.fs;
      const pulse = 0.6 + 0.4 * Math.sin(this.t * 10);
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.fillStyle = PALETTE.terracotta;
      ctx.beginPath();
      ctx.moveTo(ax + (left ? -12 : 12), ay);
      ctx.lineTo(ax + (left ? 8 : -8), ay - 11);
      ctx.lineTo(ax + (left ? 8 : -8), ay + 11);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  _renderStatus(ctx) {
    const x = 22, y = 84;
    const W = 200;
    ctx.save();
    ctx.fillStyle = 'rgba(255,253,247,0.84)';
    ctx.strokeStyle = rgba(PALETTE.ink, 0.15);
    roundRect(ctx, x, y, W, this.kid.aura > 0 || this.requireClean ? 84 : 64, 12);
    ctx.fill();
    ctx.stroke();
    ctx.textBaseline = 'middle';
    ctx.font = `700 10px ${FONTS.ui}`;
    ctx.fillStyle = rgba(PALETTE.ink, 0.6);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '1.5px';
    ctx.fillText('MOTHER’S SAFETY', x + 12, y + 16);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    // three clear chunks: each dacoit who reaches the palanquin breaks one
    const segW = (W - 24 - 8) / MOTHER_HITS;
    const left = MOTHER_HITS - this.motherHits;
    for (let i = 0; i < MOTHER_HITS; i++) {
      const sx = x + 12 + i * (segW + 4);
      ctx.fillStyle = 'rgba(44,42,41,0.1)';
      roundRect(ctx, sx, y + 25, segW, 9, 4);
      ctx.fill();
      const fill = clamp(this.safety * MOTHER_HITS - i);
      if (fill > 0.01) {
        const danger = left === 1;
        ctx.fillStyle = danger ? mixHex(PALETTE.rose, '#FFFFFF', 0.25 * (0.5 + 0.5 * Math.sin(this.t * 10))) : left === 2 ? PALETTE.gold : PALETTE.sage;
        roundRect(ctx, sx, y + 25, segW * fill, 9, 4);
        ctx.fill();
      }
    }
    if (this.palFlash > 0) {
      ctx.strokeStyle = rgba(PALETTE.rose, this.palFlash);
      ctx.lineWidth = 2;
      roundRect(ctx, x + 1, y + 1, W - 2, (this.kid.aura > 0 || this.requireClean ? 84 : 64) - 2, 11);
      ctx.stroke();
    }
    ctx.font = `600 15px ${FONTS.serif}`;
    ctx.fillStyle = PALETTE.ink;
    const mult = Math.min(5, 1 + Math.floor(this.streak / 3));
    ctx.fillText(`Score ${this.score}`, x + 12, y + 49);
    ctx.textAlign = 'right';
    ctx.fillStyle = mult > 1 ? PALETTE.terracotta : rgba(PALETTE.ink, 0.5);
    ctx.font = `700 12px ${FONTS.ui}`;
    ctx.fillText(`streak ×${mult}`, x + W - 12, y + 49);
    if (this.kid.aura > 0) {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#9A6A1C';
      ctx.font = `italic 700 15px ${FONTS.serif}`;
      ctx.fillText('✦ True Hero', x + 12, y + 70);
    } else if (this.requireClean) {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#7E7C77';
      ctx.font = `italic 600 14px ${FONTS.serif}`;
      ctx.fillText('Final wave must be clean', x + 12, y + 70);
    }
    ctx.restore();
  }
}

/* ==========================================================================
   Bespoke characters
   ========================================================================== */
function seg(ctx, x, y, a1, l1, a2, l2, w, color) {
  const kx = x + Math.sin(a1) * l1, ky = y + Math.cos(a1) * l1;
  const fx = kx + Math.sin(a1 + a2) * l2, fy = ky + Math.cos(a1 + a2) * l2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y); ctx.lineTo(kx, ky); ctx.lineTo(fx, fy);
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = w + 2;
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.stroke();
  return [fx, fy];
}

/**
 * রাঙা ঘোড়া - the red pony, trotting on diagonal leg pairs, with Khoka astride.
 * st: { t, phase, gait (0..1), facing, rider: { swingT, aura } | null }
 */
function drawPony(ctx, x, y, s, st) {
  const { t, phase, gait, facing } = st;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s * facing, s);
  ctx.fillStyle = 'rgba(44,42,41,0.16)';
  ctx.beginPath(); ctx.ellipse(2, 1, 30, 3.5, 0, 0, TAU); ctx.fill();
  const bob = gait > 0.05 ? -Math.abs(Math.sin(phase)) * 2.4 * gait : Math.sin(t * 2) * 0.4;
  const leg = (hx, off, front, col) => {
    const p = phase + off;
    const swing = Math.sin(p) * 0.55 * gait;
    const bend = front ? Math.max(0, -Math.cos(p)) * 0.9 * gait : -Math.max(0, Math.cos(p)) * 0.7 * gait;
    const [fx, fy] = seg(ctx, hx, -26 + bob, swing, 13, front ? -bend : bend, 13, 4.2, col);
    ctx.fillStyle = '#2C2220';
    ctx.beginPath(); ctx.ellipse(fx + 1, Math.min(fy, 0) - 1, 3.2, 2, 0, 0, TAU); ctx.fill();
  };
  // far legs
  leg(-14, Math.PI, false, '#8E3220');
  leg(18, 0, true, '#8E3220');
  // tail
  const tw = Math.sin(t * 3 + phase * 0.5) * 0.25 + gait * 0.35;
  ctx.strokeStyle = '#4A1E16';
  ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    ctx.lineWidth = 3 - i * 0.5;
    ctx.beginPath();
    ctx.moveTo(-23, -38 + bob);
    ctx.bezierCurveTo(-32, -36 + bob - tw * 8, -36 - tw * 6, -26 + bob + i * 2, -38 - tw * 10 - i, -16 + bob + i * 3);
    ctx.stroke();
  }
  // body
  ctx.fillStyle = '#B8442B';
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-24, -34 + bob);
  ctx.bezierCurveTo(-26, -46 + bob, -8, -44 + bob, 6, -43 + bob);
  ctx.bezierCurveTo(16, -43 + bob, 22, -42 + bob, 25, -36 + bob);
  ctx.bezierCurveTo(28, -28 + bob, 22, -23 + bob, 14, -24 + bob);
  ctx.bezierCurveTo(4, -22 + bob, -10, -22 + bob, -18, -24 + bob);
  ctx.bezierCurveTo(-25, -25 + bob, -27, -30 + bob, -24, -34 + bob);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,220,180,0.18)';
  ctx.beginPath(); ctx.ellipse(0, -39 + bob, 14, 3, 0, 0, TAU); ctx.fill();
  // neck & head
  const nod = Math.sin(phase) * 1.5 * gait;
  ctx.fillStyle = '#B8442B';
  ctx.strokeStyle = PALETTE.ink;
  ctx.beginPath();
  ctx.moveTo(14, -42 + bob);
  ctx.lineTo(26, -60 + bob + nod);
  ctx.quadraticCurveTo(31, -65 + bob + nod, 35, -61 + bob + nod);
  ctx.lineTo(45, -51 + bob + nod);
  ctx.quadraticCurveTo(46, -46 + bob + nod, 41, -46 + bob + nod);
  ctx.lineTo(32, -50 + bob + nod);
  ctx.quadraticCurveTo(26, -42 + bob, 24, -34 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#8E3220';
  ctx.beginPath(); ctx.moveTo(28, -62 + bob + nod); ctx.lineTo(29, -69 + bob + nod); ctx.lineTo(32, -63 + bob + nod); ctx.fill(); ctx.stroke();
  ctx.fillStyle = PALETTE.ink;
  ctx.beginPath(); ctx.ellipse(35, -57 + bob + nod, 1.2, 1.4, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(43.5, -48.5 + bob + nod, 0.8, 0, TAU); ctx.fill();
  // bridle
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.moveTo(33, -61 + bob + nod); ctx.lineTo(41, -47 + bob + nod); ctx.stroke();
  // mane streaming in the wind
  ctx.strokeStyle = '#4A1E16';
  ctx.lineWidth = 2.2;
  for (let i = 0; i < 6; i++) {
    const mx = 27 - i * 2.6, my = -62 + i * 3.4 + bob + nod * (1 - i / 6);
    const fl = Math.sin(t * 8 + i) * 1.5 * (0.4 + gait);
    ctx.beginPath(); ctx.moveTo(mx, my); ctx.quadraticCurveTo(mx - 5, my - 1 + fl, mx - 9 - gait * 3, my + 2 + fl); ctx.stroke();
  }
  // saddle cloth
  ctx.fillStyle = PALETTE.gold;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-8, -44 + bob); ctx.lineTo(12, -44 + bob); ctx.lineTo(13, -31 + bob); ctx.lineTo(-9, -31 + bob); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = PALETTE.rose;
  ctx.fillRect(-9, -33 + bob, 22, 2.4);
  ctx.fillStyle = PALETTE.gold;
  for (let i = -7; i <= 11; i += 4.5) { ctx.beginPath(); ctx.arc(i, -29.5 + bob, 1.2, 0, TAU); ctx.fill(); }
  // near legs
  leg(-10, 0, false, '#B8442B');
  leg(22, Math.PI, true, '#B8442B');
  if (st.rider) drawRider(ctx, 2, -44 + bob, t, gait, st.rider);
  ctx.restore();
}

/** খোকা: the boy-hero in a saffron kurta and plumed turban, sword and shield. */
function drawRider(ctx, sx, sy, t, gait, r) {
  const bounce = Math.sin(t * 14) * 0.8 * gait;
  const y0 = sy + bounce;
  // back arm with round brass shield (ঢাল)
  seg(ctx, sx - 1, y0 - 15, 0.5, 6, 0.6, 5, 3, '#C9822F');
  ctx.fillStyle = '#C9A04A';
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(sx - 3, y0 - 8, 6.2, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#8A6420';
  ctx.beginPath(); ctx.arc(sx - 3, y0 - 8, 1.6, 0, TAU); ctx.fill();
  // leg astride
  seg(ctx, sx + 1, y0, -1.2, 7, 1.1, 8, 3.6, '#F1E4CC');
  // torso (kurta)
  ctx.fillStyle = '#E8A03C';
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(sx - 4, y0 + 1);
  ctx.quadraticCurveTo(sx - 5.5, y0 - 10, sx - 3, y0 - 17);
  ctx.lineTo(sx + 4, y0 - 17);
  ctx.quadraticCurveTo(sx + 6.5, y0 - 10, sx + 5, y0 + 1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = PALETTE.rose;
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(sx - 4.5, y0 - 6); ctx.lineTo(sx + 5.5, y0 - 6); ctx.stroke();
  // head & plumed turban (পাগড়ি)
  const hx = sx + 1, hy = y0 - 23;
  ctx.fillStyle = '#D9A77A';
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.ellipse(hx, hy, 4.8, 5.2, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = PALETTE.ink;
  ctx.beginPath(); ctx.ellipse(hx + 2.6, hy, 0.6, 0.8, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath(); ctx.ellipse(hx - 0.3, hy - 4.2, 5.6, 3.3, -0.1, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = PALETTE.rose;
  ctx.lineWidth = 1.8;
  const plume = Math.sin(t * 6) * 1.5 * (0.4 + gait);
  ctx.beginPath(); ctx.moveTo(hx + 1, hy - 7); ctx.quadraticCurveTo(hx - 2, hy - 13, hx - 7 + plume, hy - 14); ctx.stroke();
  // sword arm: rest (raised), wind-up, and the slash
  const p = r.swingT >= 0 ? clamp(r.swingT / SWING_TIME) : -1;
  let armA;
  if (p < 0) armA = 2.55 + Math.sin(t * 2) * 0.05;
  else armA = lerp(3.5, 0.95, Ease.outCubic(p));
  const shX = sx + 3, shY = y0 - 15;
  const [hx2, hy2] = seg(ctx, shX, shY, armA, 6, 0, 5.5, 3.2, '#E8A03C');
  // slash arc
  if (p >= 0 && r.swingT < SWING_TIME + 0.12) {
    const fade = 1 - clamp((r.swingT - SWING_TIME * 0.6) / 0.3);
    const a0 = Math.PI / 2 - 3.5, a1 = Math.PI / 2 - armA;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = `rgba(255,248,225,${0.85 * fade})`;
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(shX, shY, 33, a0, a1, false); ctx.stroke();
    ctx.strokeStyle = `rgba(212,163,89,${0.9 * fade})`;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(shX, shY, 36, a0 + 0.2, a1, false); ctx.stroke();
    ctx.restore();
  }
  // the sword (তলোয়ার)
  const dx = Math.sin(armA), dy = Math.cos(armA);
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(hx2, hy2); ctx.lineTo(hx2 + dx * 24, hy2 + dy * 24); ctx.stroke();
  ctx.strokeStyle = '#E6E2DA';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(hx2 + dx * 2, hy2 + dy * 2); ctx.lineTo(hx2 + dx * 23, hy2 + dy * 23); ctx.stroke();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(hx2 - dy * 3.5, hy2 + dx * 3.5); ctx.lineTo(hx2 + dy * 3.5, hy2 - dx * 3.5); ctx.stroke();
  ctx.fillStyle = '#D9A77A';
  ctx.beginPath(); ctx.arc(hx2, hy2, 1.8, 0, TAU); ctx.fill();
}

export function createLevel(game) {
  return new JoradighiLevel(game, meta);
}
