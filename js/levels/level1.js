/* ==========================================================================
   Level 1 - Asteroid B 612 (The Little Prince)              Virtue: Care
   Phase 1 · Self-discipline & care: uproot baobab shoots before they crack
             the planet; water the rose whenever she needs it.
   Phase 2 · Taming the fox: approach gently, stand still in the golden ring,
             and let the heartbeat fill the taming meter, three times.
   ========================================================================== */
import { BaseLevel, FONTS, angDiff, roundRect } from './base.js';
import { audio } from '../audio.js';
import {
  PALETTE, TAU, clamp, lerp, damp, Ease, mulberry32, rgba, mixHex, makeCanvas,
  drawWash, drawGlow, drawSparkle, inkStroke, wobblyCircle,
  drawLittlePrince, drawRose, drawFox,
} from '../art.js';

const UPROOT_GOAL = 8;
const WATER_GOAL = 3;
const TAME_STEPS = 3;
const REACH = 0.3;            // radians: how close the prince must stand to tend something
const RING_OFFSETS = [1.0, 0.62, 0.3];
const RING_SIZE = 0.13;
const ROSE_PETALS = 4;
const PETAL_FALL = 5.5;        // seconds of full thirst before each petal falls

const CONTROLS_P1 = [
  { keys: ['A', 'D'], alt: ['←', '→'], label: 'Walk around' },
  { keys: ['SPACE'], label: 'Uproot baobab' },
  { keys: ['E'], label: 'Water the rose' },
  { keys: ['CLICK'], label: 'Walk to & tend' },
];
const CONTROLS_P2 = [
  { keys: ['A', 'D'], alt: ['←', '→'], label: 'Tap to tiptoe (don’t hold)' },
  { keys: [], label: '· In the golden ring: stand still to tame' },
];

export const meta = {
  id: 1,
  key: 'asteroid',
  numeral: 'Chapter I',
  realm: 'Asteroid B 612',
  realmBn: 'গ্রহাণু বি-৬১২',
  texts: ['The Little Prince'],
  virtue: 'Care',
  virtueBn: 'যত্ন',
  ambience: 'asteroid',
  palette: { skyTop: '#E9E4F2', skyBottom: '#F8EEDF', ground: '#D9A07F', accent: '#C94C58', star: '#3B426B' },
  completeLine: '“It is the time you have wasted for your rose that makes your rose so important.”',
  briefing: {
    chapter: 'Chapter I',
    realm: 'Asteroid B 612',
    realmBn: 'গ্রহাণু বি-৬১২',
    sources: [{ title: 'The Little Prince', author: 'Antoine de Saint-Exupéry' }],
    hook: 'On a planet scarcely larger than a house, three volcanoes smoulder and a single proud rose shivers in the wind. The baobabs are always waiting, and whatever goes untended is lost.',
    objective: 'Phase 1: uproot 8 baobab shoots before they crack the planet (5 cracks and it splits apart), and water the rose 3 times when she is thirsty (left thirsty, she drops her 4 petals one by one). Phase 2: tame the fox. Walk gently into the golden ring, then stand still while the heartbeat fills, three patient times.',
    controls: [
      { keys: ['A', 'D'], alt: ['←', '→'], label: 'Walk around the asteroid' },
      { keys: ['SPACE'], alt: ['CLICK'], label: 'Uproot a baobab (big ones need several tugs)' },
      { keys: ['E'], alt: ['CLICK'], label: 'Water the rose' },
      { keys: [], label: 'Fox: tap to tiptoe, then stand still to tame' },
    ],
    virtue: 'Care',
    accent: '#C94C58',
  },
};

const FOX_LINES = {
  hello: 'I can’t play with you. I haven’t been tamed.',
  startle: 'Be patient… sit a little closer each day.',
  rush: 'Not so fast! You must be very patient.',
  step1: 'Words are the source of misunderstandings.',
  step2: 'If you tame me, then we shall need each other.',
  tamed: 'To me, you will be unique in all the world.',
};

class AsteroidLevel extends BaseLevel {
  enter() {
    const g = this.game;
    g.hud.setMode('level');
    g.hud.setTitle(`${meta.numeral} · ${meta.realm}`, meta.realmBn);
    audio.setAmbience('asteroid');

    this.phase = 1;
    this.theta = -0.55;
    this.vel = 0;
    this.facing = 1;
    this.walk = 0;
    this.stepPhase = 0;
    this.holdT = 0;
    this.action = null; // { kind, t } - short animation lock (watering / tugging)
    this.autoTarget = null;

    this.baobabs = [];
    this.uprooted = 0;
    this.waters = 0;
    this.health = 5;
    this.cracks = [];
    this.spawnT = 1.2;
    this.nextId = 1;
    this.overruns = 0;
    this.rose = { thirst: 0.45, globe: 0, droop: 0, bubble: null, coughT: 4, watering: 0, petals: ROSE_PETALS, petalT: 0, hurt: 0 };
    this.cracksTotal = 0;

    this.cycle = 0;
    this.sunsets = 0;
    this.night = 0;
    this.fox = null;
    this.tame = { step: 0, meter: 0, ring: null, startles: 0, beatT: 0, pulse: 0 };
    this.constellation = 0;

    this.layout(g.w, g.h);
    g.strip.set({ controls: CONTROLS_P1, goal: this._goalP1(), progress: 0 });
    this.mountTouch([
      { code: 'KeyA', label: '◀', hold: true, side: 'move' },
      { code: 'KeyD', label: '▶', hold: true, side: 'move' },
      { code: 'Space', label: 'Uproot' },
      { code: 'KeyE', label: 'Water' },
    ]);
    this.after(0.5, () => this.showBanner('“It is a question of discipline.”', {
      sub: 'Tend your planet each morning: pull up the baobabs while they are small, and care for your rose.',
    }));
  }

  /* ---------------- layout & cached art ---------------- */
  layout(w, h) {
    this.cx = w / 2;
    this.cy = h * 0.55;
    this.Rp = clamp(Math.min(w * 0.27, h * 0.26), 100, 235);
    this.s = this.Rp / 170;
    const rng = mulberry32(612);
    this.stars = Array.from({ length: Math.round(90 * (w * h) / (1440 * 860)) + 30 }, () => ({
      x: rng() * w, y: rng() * h, r: 0.8 + rng() * 2.2, ph: rng() * TAU,
    }));
    // the fox's constellation - a fox's face drawn in stars
    // placed in the open sky beside the planet, clear of the banner
    const cxP = w / 2, side = Math.max(60, cxP - this.Rp - 30);
    const wide = side > 150;
    const C = wide ? { x: side * 0.55, y: h * 0.36 } : { x: w * 0.5, y: Math.max(200, this.cy - this.Rp - 110) };
    const u = wide ? clamp(side * 0.16, 22, 60) : clamp(Math.min(w, h) * 0.05, 18, 40);
    this.constPts = [[-1.6, -1.4], [-0.9, 0.2], [0, 1.4], [0.9, 0.2], [1.6, -1.4], [0.6, -0.5], [-0.6, -0.5]]
      .map(([x, y]) => [C.x + x * u, C.y + y * u]);
    this.constLines = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 0], [6, 1], [5, 3]];
    this._buildPlanet();
  }

  _buildPlanet() {
    const dpr = this.game.dpr;
    const R = this.Rp;
    const D = (R + 10) * 2;
    const c = makeCanvas(D * dpr, D * dpr);
    const g = c.getContext('2d');
    g.scale(dpr, dpr);
    const o = D / 2;
    const grd = g.createRadialGradient(o - R * 0.35, o - R * 0.4, R * 0.1, o, o, R);
    grd.addColorStop(0, '#EDBB97');
    grd.addColorStop(0.6, '#D98A64');
    grd.addColorStop(1, '#B4583A');
    g.fillStyle = grd;
    g.beginPath();
    g.arc(o, o, R, 0, TAU);
    g.fill();
    g.save();
    g.beginPath();
    g.arc(o, o, R, 0, TAU);
    g.clip();
    const rng = mulberry32(44);
    for (let i = 0; i < 9; i++) {
      const a = rng() * TAU, d = rng() * R * 0.75;
      drawWash(g, o + Math.cos(a) * d, o + Math.sin(a) * d, R * (0.18 + rng() * 0.2),
        [PALETTE.terracotta, '#9C4A30', PALETTE.rose, PALETTE.gold][i % 4], { seed: 70 + i, alpha: 0.011, layers: 16, spread: 1.25 });
    }
    // craters
    for (let i = 0; i < 7; i++) {
      const a = rng() * TAU, d = rng() * R * 0.7, r = R * (0.04 + rng() * 0.06);
      const x = o + Math.cos(a) * d, y = o + Math.sin(a) * d;
      g.fillStyle = 'rgba(120,50,30,0.16)';
      g.beginPath(); g.ellipse(x, y, r, r * 0.8, a, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(44,42,41,0.35)';
      g.lineWidth = 1;
      g.beginPath(); g.arc(x, y, r, 0.3, Math.PI - 0.3); g.stroke();
    }
    // terminator shading
    const sh = g.createRadialGradient(o - R * 0.5, o - R * 0.5, R * 0.6, o, o, R * 1.15);
    sh.addColorStop(0, 'rgba(59,66,107,0)');
    sh.addColorStop(1, 'rgba(59,66,107,0.32)');
    g.fillStyle = sh;
    g.fillRect(0, 0, D, D);
    g.restore();
    inkStroke(g, wobblyCircle(o, o, R, 5, 64, 0.012, 0.06), { width: 2.2, color: PALETTE.ink, alpha: 0.85, taper: 0.4 });
    this.planetSprite = { canvas: c, D };
  }

  /** Point on (or above) the surface at angle a; 0 = top, clockwise positive. */
  surf(a, h = 0) {
    const r = this.Rp + h;
    return [this.cx + Math.sin(a) * r, this.cy - Math.cos(a) * r];
  }

  /* ---------------- input ---------------- */
  onKeyDown(e) {
    if (e.code === 'Escape') { this.game.goToHub(); return true; }
    if (this.completed || e.repeat) return e.code === 'Space';
    if (e.code === 'Space') { this._tryUproot(); return true; }
    if (e.code === 'KeyE') { this._tryWater(); return true; }
    return false;
  }

  onPointerDown(x, y) {
    if (this.completed || this.phase !== 1) return;
    const s = this.s;
    for (const b of this.baobabs) {
      const H = this._baobabHeight(b);
      const [bx, by] = this.surf(b.a, H * 0.5);
      if (Math.hypot(x - bx, y - by) < Math.max(28 * s + 6, H * 0.65)) {
        this._goAndDo(b.a, () => this.baobabs.includes(b) && this._tug(b));
        return;
      }
    }
    const [rx, ry] = this.surf(0, 26 * s);
    if (Math.hypot(x - rx, y - ry) < 40 * s + 12) this._goAndDo(0, () => this._water());
  }

  onPointerMove(x, y) {
    if (this.phase !== 1 || this.completed) return;
    let over = false;
    for (const b of this.baobabs) {
      const H = this._baobabHeight(b);
      const [bx, by] = this.surf(b.a, H * 0.5);
      if (Math.hypot(x - bx, y - by) < Math.max(28 * this.s + 6, H * 0.65)) { over = true; break; }
    }
    const [rx, ry] = this.surf(0, 26 * this.s);
    if (Math.hypot(x - rx, y - ry) < 40 * this.s + 12) over = true;
    this.game.setCursor(over ? 'pointer' : 'default');
  }

  _goAndDo(a, act) {
    if (Math.abs(angDiff(a, this.theta)) < REACH) act();
    else this.autoTarget = { a, act };
  }

  _nearestBaobab() {
    let best = null, bd = REACH;
    for (const b of this.baobabs) {
      const d = Math.abs(angDiff(b.a, this.theta));
      if (d < bd) { bd = d; best = b; }
    }
    return best;
  }

  _tryUproot() {
    if (this.phase !== 1) return;
    const b = this._nearestBaobab();
    if (b) this._tug(b);
    else {
      audio.playTick(0.04);
      const [x, y] = this.surf(this.theta, 80 * this.s);
      this.floatText(x, y, 'No shoot within reach', rgba(PALETTE.ink, 0.7), { size: 14 });
    }
  }

  _tryWater() {
    if (this.phase !== 1) {
      const [x, y] = this.surf(0, 80 * this.s);
      this.floatText(x, y, 'She is safe under her globe', rgba(PALETTE.ink, 0.7), { size: 14 });
      return;
    }
    if (Math.abs(angDiff(0, this.theta)) < REACH) this._water();
    else {
      audio.playTick(0.04);
      const [x, y] = this.surf(this.theta, 80 * this.s);
      this.floatText(x, y, 'Walk to the rose first', rgba(PALETTE.ink, 0.7), { size: 14 });
    }
  }

  /* ---------------- tending ---------------- */
  _tugsNeeded(b) {
    return b.g < 0.4 ? 1 : b.g < 0.75 ? 2 : 3;
  }

  _tug(b) {
    if (this.phase !== 1) return;
    this.facing = Math.sign(angDiff(b.a, this.theta)) || this.facing;
    this.action = { kind: 'tug', t: 0 };
    b.tugs++;
    b.shake = 0.3;
    const need = this._tugsNeeded(b);
    const [x, y] = this.surf(b.a, 4);
    const nx = Math.sin(b.a), ny = -Math.cos(b.a);
    for (let i = 0; i < 10; i++) {
      const sp = 60 + Math.random() * 90, spread = (Math.random() - 0.5) * 1.6;
      this.particles.emit({
        kind: 'dust', x, y, vx: (nx + -ny * spread) * sp, vy: (ny + nx * spread) * sp,
        max: 0.8 + Math.random() * 0.5, size: 2 + Math.random() * 2.5, color: '#7A4A30', drag: 3,
      });
    }
    if (b.tugs >= need) {
      audio.playPluck(520, 0.18);
      audio.playChime(5 + (this.uprooted % 4), { gain: 0.05 });
      this.baobabs.splice(this.baobabs.indexOf(b), 1);
      this.uprooted++;
      const [tx, ty] = this.surf(b.a, this._baobabHeight(b) * 0.6);
      for (let i = 0; i < 14; i++) {
        this.particles.emit({
          kind: 'petal', x: tx, y: ty, vx: nx * (80 + Math.random() * 120) + (Math.random() - 0.5) * 120,
          vy: ny * (80 + Math.random() * 120) + (Math.random() - 0.5) * 120, max: 1.4, size: 3 + Math.random() * 3,
          color: Math.random() < 0.5 ? PALETTE.sage : '#3E5B45', drag: 1.5, vr: (Math.random() - 0.5) * 8,
        });
      }
      this.floatText(tx, ty - 10, `Uprooted ${this.uprooted}/${UPROOT_GOAL}`, PALETTE.sageDeep, { size: 16 });
      // a crack under a fully-grown baobab slowly closes once it is gone
      this.cracks.forEach((c) => { if (Math.abs(angDiff(c.a, b.a)) < 0.2) c.heal = true; });
      this._checkPhase1();
    } else {
      audio.playPluck(lerp(300, 150, b.g), 0.16);
      const [tx, ty] = this.surf(b.a, this._baobabHeight(b) + 18);
      this.floatText(tx, ty, `Tug ${b.tugs}/${need}`, PALETTE.terracotta, { size: 15, dur: 0.9 });
    }
  }

  _water() {
    if (this.phase !== 1) return;
    const r = this.rose;
    this.facing = Math.sign(angDiff(0, this.theta)) || this.facing;
    this.action = { kind: 'water', t: 0 };
    r.watering = 1.3;
    [0, 0.22, 0.45].forEach((d) => this.after(d, () => audio.playWaterDrop()));
    const needed = r.thirst > 0.3;
    if (needed) {
      r.thirst = 0;
      r.petalT = 0;
      this.waters++;
      r.bubble = { text: this.waters === 1 ? 'Thank you… I was just going to ask.' : 'Ah, how fresh the water is!', t: 0, dur: 2.6 };
      const [x, y] = this.surf(0, 90 * this.s);
      this.floatText(x, y, `Watered ${this.waters}/${WATER_GOAL}`, PALETTE.indigo, { size: 16 });
      this._checkPhase1();
    } else {
      r.thirst = Math.max(0, r.thirst - 0.2);
      r.bubble = { text: 'I am not at all thirsty. But I have a horror of drafts.', t: 0, dur: 3.2 };
    }
  }

  _checkPhase1() {
    if (this.phase === 1 && this.uprooted >= UPROOT_GOAL && this.waters >= WATER_GOAL) {
      this.phase = 1.5;
      this.after(1.2, () => this._startPhase2());
    }
  }

  _goalP1() {
    return `Uproot baobabs ${Math.min(this.uprooted, UPROOT_GOAL)}/${UPROOT_GOAL} · Water the rose ${Math.min(this.waters, WATER_GOAL)}/${WATER_GOAL}`;
  }

  _spawnBaobab() {
    const avoid = [0, -2.05, 2.1, Math.PI, ...this.baobabs.map((b) => b.a)];
    for (let tries = 0; tries < 30; tries++) {
      const a = (Math.random() - 0.5) * TAU;
      if (avoid.some((x) => Math.abs(angDiff(a, x)) < 0.42)) continue;
      if (Math.abs(angDiff(a, this.theta)) < 0.35) continue;
      this.baobabs.push({ id: this.nextId++, a, g: 0, tugs: 0, shake: 0, crackT: 0, seed: (Math.random() * 1000) | 0 });
      audio.playBubble();
      return;
    }
  }

  _crack(b) {
    if (this.failed) return;
    this.health--;
    this.cracksTotal++;
    this.cracks.push({ a: b.a + (Math.random() - 0.5) * 0.08, len: 0.35 + Math.random() * 0.2, seed: (Math.random() * 999) | 0, grow: 0, heal: false, life: 1 });
    this.game.shake.add(0.35);
    audio.playRumble();
    const [x, y] = this.surf(b.a, 30 * this.s);
    this.floatText(x, y, 'The planet cracks!', PALETTE.rose, { size: 17 });
    if (this.health <= 0) {
      this.game.shake.add(0.6);
      this.failChapter({
        line: 'The baobabs tore the little planet apart…',
        sub: '“A baobab is something you will never, never be able to get rid of if you attend to it too late.” Pull the shoots while they are small: one or two tugs, not three.',
        x, y,
      });
    } else if (this.health === 2) {
      audio.playWarningTone();
      this.showBanner('The planet cannot take much more', { sub: 'Two more cracks and the baobabs will split it apart.', dur: 3.2, accent: PALETTE.rose });
    }
  }

  /** At full thirst the rose drops a petal every few seconds; the last petal ends the chapter. */
  _dropPetal() {
    const r = this.rose;
    r.petals--;
    r.hurt = 1;
    audio.playHurt();
    const [x, y] = this.surf(0, 40 * this.s);
    this.particles.emit({ kind: 'petal', x, y, vx: (Math.random() - 0.5) * 40, vy: -30, gravity: 60, max: 2.6, size: 6, color: PALETTE.rose, drag: 0.8, flutter: 40, vr: 4 });
    if (r.petals <= 0) {
      this.failChapter({
        line: 'The rose let her last petal fall while you were busy elsewhere…',
        sub: '“You become responsible, forever, for what you have tamed.” Watch her water drop: when it pales, walk to her and press E.',
        x, y,
      });
      return;
    }
    this.floatText(x, y - 30 * this.s, `A petal falls… (${r.petals} left)`, PALETTE.rose, { size: 16, dur: 1.8 });
    r.bubble = { text: r.petals === 1 ? 'I… I am not at all well.' : 'You have forgotten me!', t: 0, dur: 2.4 };
  }

  /* ---------------- phase 2: the fox ---------------- */
  _startPhase2() {
    this.phase = 2;
    this.phase2At = this.t;
    const g = this.game;
    // the remaining shoots wither away - the planet is tidy for a visitor
    for (const b of this.baobabs) {
      const [x, y] = this.surf(b.a, 10);
      this.particles.burst(x, y, 8, { kind: 'petal', speed: 80, life: 1.2, size: 3, color: PALETTE.sage, drag: 2 });
    }
    this.baobabs.length = 0;
    this.cracks.forEach((c) => (c.heal = true));
    this.fox = { a: this.theta + Math.PI, targetA: null, walk: 0, phase: 0, facing: -1, bubble: null, sit: 0, appear: 0 };
    this.fox.bubble = { text: FOX_LINES.hello, t: 0, dur: 4.2 };
    this._placeRing();
    audio.playChime(2, { force: true });
    audio.playChime(4, { force: true, delay: 0.15 });
    g.strip.set({ controls: CONTROLS_P2, goal: this._goalP2(), progress: 0 });
    this.mountTouch([
      { code: 'KeyA', label: '◀', hold: true, side: 'move' },
      { code: 'KeyD', label: '▶', hold: true, side: 'move' },
    ]);
    this.showBanner('A fox is watching from the far side of the planet.', {
      sub: 'Tread gently: tap, don’t hold. Step into the golden ring, then stand perfectly still.', dur: 6,
    });
  }

  _placeRing() {
    const f = this.fox;
    const side = Math.sign(angDiff(this.theta, f.a)) || 1;
    this.tame.ring = { a: f.a + side * RING_OFFSETS[this.tame.step], side, appear: 0 };
    this.tame.meter = 0;
  }

  _goalP2() {
    return `Tame the fox · step ${Math.min(this.tame.step + 1, TAME_STEPS)}/${TAME_STEPS}: walk gently into the ring, then stand still`;
  }

  _startle(line) {
    const f = this.fox;
    const tm = this.tame;
    tm.startles++;
    tm.meter = 0;
    audio.playWarningTone();
    const away = -Math.sign(angDiff(this.theta, f.a)) || 1;
    f.targetA = f.a + away * 1.25;
    f.bubble = { text: line, t: 0, dur: 3.4 };
    tm.ring = null;
    const [x, y] = this.surf(f.a, 20 * this.s);
    this.particles.burst(x, y, 10, { kind: 'dust', speed: 90, life: 0.8, size: 2.4, color: '#8A6A50', drag: 3 });
  }

  _tameStepDone() {
    const tm = this.tame;
    const f = this.fox;
    tm.step++;
    audio.playChime(tm.step * 2, { force: true, gain: 0.1 });
    audio.playChime(tm.step * 2 + 2, { force: true, gain: 0.06, delay: 0.12 });
    const [x, y] = this.surf(tm.ring.a, 10);
    this.particles.burst(x, y, 30, { kind: 'spark', speed: 160, life: 1.2, size: 2.2, color: PALETTE.gold, drag: 2 });
    tm.ring = null;
    if (tm.step >= TAME_STEPS) {
      f.bubble = { text: FOX_LINES.tamed, t: 0, dur: 4.5 };
      const side = Math.sign(angDiff(this.theta, f.a)) || 1;
      f.targetA = this.theta - side * 0.16;
      this.phase = 3;
      this.game.strip.setProgress(1);
      this.game.strip.setGoal('Tamed. Look up at the stars…');
      this.after(1.6, () => {
        this.constellationOn = true;
        this.showBanner('“We only really see with our hearts. What matters is invisible to the eyes.”', {
          sub: 'You become responsible, forever, for what you have tamed.', dur: 6.5,
        });
        this.constPts.forEach((_, i) => this.after(0.25 * i, () => audio.playChime(i + 2, { gain: 0.06, force: true })));
      });
      this.after(6.2, () => this._finish());
    } else {
      f.bubble = { text: tm.step === 1 ? FOX_LINES.step1 : FOX_LINES.step2, t: 0, dur: 3.6 };
      this.after(1.0, () => { if (this.phase === 2) this._placeRing(); });
    }
  }

  _finish() {
    const tm = this.tame;
    this.setNote(
      `You uprooted ${this.uprooted} baobab shoots and watered your rose ${this.waters} time${this.waters === 1 ? '' : 's'}` +
      `${this.cracksTotal ? `, though the planet cracked ${this.cracksTotal} time${this.cracksTotal === 1 ? '' : 's'}` : ''}` +
      `${this.rose.petals < ROSE_PETALS ? ` and your rose lost ${ROSE_PETALS - this.rose.petals} petal${ROSE_PETALS - this.rose.petals === 1 ? '' : 's'}` : ''}. ` +
      `The fox was startled ${tm.startles} time${tm.startles === 1 ? '' : 's'} before it trusted you: ` +
      `${tm.startles === 0 ? 'you understood patience from the start.' : 'taming takes the time it takes.'}`,
    );
    this.saveStats({
      uprooted: this.uprooted, waters: this.waters, startles: tm.startles, sunsets: this.sunsets,
      cracks: this.cracksTotal, petalsLost: ROSE_PETALS - this.rose.petals,
      tameSecs: Math.round(this.t - (this.phase2At || 0)),
    });
    const [x, y] = this.surf(this.theta, 40 * this.s);
    this.completeChapter({ x, y, delay: 1.8 });
  }

  /* ---------------- update ---------------- */
  _baobabHeight(b) {
    return lerp(12, 74, Ease.outQuad(b.g)) * this.s;
  }

  update(dt) {
    this.t += dt;
    const g = this.game;
    const s = this.s;

    // sky: a short day on a tiny planet - dusk, starlight, dusk again
    if (this.phase === 1 || this.phase === 1.5) {
      const prev = this.cycle;
      this.cycle = (this.cycle + dt / 26) % 1;
      if (this.cycle < prev) this.sunsets++;
      this.night = 0.5 - 0.5 * Math.cos(this.cycle * TAU);
    } else {
      this.night = damp(this.night, 0.9, 0.8, dt);
    }

    // ---- movement (radial gravity: walk along the tangent) ----
    const maxV = 250 * s;
    let dir = 0;
    if (!this.completed && this.phase !== 3) {
      const left = g.isDown('KeyA') || g.isDown('ArrowLeft');
      const right = g.isDown('KeyD') || g.isDown('ArrowRight');
      dir = (right ? 1 : 0) - (left ? 1 : 0);
      if (dir) this.autoTarget = null;
      if (!dir && this.autoTarget) {
        const d = angDiff(this.autoTarget.a, this.theta);
        if (Math.abs(d) < REACH * 0.55) {
          const act = this.autoTarget.act;
          this.autoTarget = null;
          act();
        } else dir = Math.sign(d);
      }
    }
    if (this.action) {
      this.action.t += dt;
      if (this.action.t > (this.action.kind === 'water' ? 0.9 : 0.25)) this.action = null;
      else dir = 0;
    }
    let speedFactor = 1;
    if (this.phase === 2 && this.fox) {
      const inZone = Math.abs(angDiff(this.theta, this.fox.a)) < 1.65;
      this.holdT = dir ? this.holdT + dt : 0;
      if (inZone) speedFactor = lerp(0.3, 1.1, clamp(this.holdT / 1.4));
    }
    this.vel = damp(this.vel, dir * maxV * speedFactor, 9, dt);
    if (dir) this.facing = dir;
    this.theta += (this.vel / this.Rp) * dt;
    const speedFrac = Math.abs(this.vel) / maxV;
    this.walk = damp(this.walk, speedFrac > 0.05 ? Math.min(1, speedFrac * 1.4) : 0, 10, dt);
    this.stepPhase += dt * (3 + speedFrac * 8) * (speedFrac > 0.04 ? 1 : 0);

    // ---- phase 1: baobabs & rose ----
    if (this.phase === 1) {
      this.spawnT -= dt;
      const live = this.baobabs.length;
      if (this.spawnT <= 0 && live < 5) {
        this._spawnBaobab();
        this.spawnT = Math.max(2.4, 4.6 - this.uprooted * 0.25) + Math.random() * 1.2;
      }
      const rate = 1 / Math.max(10, 17 - this.uprooted * 0.8);
      for (const b of [...this.baobabs]) {
        b.g = Math.min(1, b.g + rate * dt);
        b.shake = Math.max(0, b.shake - dt);
        if (b.g >= 1) {
          b.crackT += dt;
          if (b.crackT > 3.2) {
            b.crackT = 0;
            this._crack(b);
            if (this.phase !== 1) break;
          }
        }
      }
      const r = this.rose;
      r.thirst = Math.min(1, r.thirst + dt / (r.globe > 0.5 ? 40 : 24));
      if (r.thirst >= 1) {
        r.petalT += dt;
        if (r.petalT >= PETAL_FALL) { r.petalT = 0; this._dropPetal(); }
        r.coughT -= dt;
        if (r.coughT <= 0) {
          r.coughT = 7;
          r.bubble = { text: 'Ahem! Ahem!', t: 0, dur: 2.2 };
          audio.playTick(0.06);
        }
      }
    }
    const r = this.rose;
    r.droop = damp(r.droop, this.phase === 1 ? clamp((r.thirst - 0.55) / 0.45) : 0, 3, dt);
    r.globe = damp(r.globe, this.phase !== 1 || this.night > 0.6 ? 1 : 0, 3, dt);
    r.watering = Math.max(0, r.watering - dt);
    r.hurt = Math.max(0, r.hurt - dt * 1.5);
    if (r.bubble) { r.bubble.t += dt; if (r.bubble.t > r.bubble.dur) r.bubble = null; }
    if (r.watering > 0.3 && Math.random() < dt * 40) {
      const [x, y] = this.surf(0, 70 * s);
      this.particles.emit({ kind: 'dust', x: x + 12 * s + Math.random() * 6, y, vx: -20 + Math.random() * 10, vy: 60, gravity: 500, max: 0.5, size: 1.8, color: '#6E9CC4', drag: 0.2 });
    }
    for (let i = this.cracks.length - 1; i >= 0; i--) {
      const c = this.cracks[i];
      c.grow = Math.min(1, c.grow + dt * 3);
      if (c.heal) { c.life -= dt * 0.35; if (c.life <= 0) this.cracks.splice(i, 1); }
    }

    // ---- phase 2: taming ----
    if (this.fox) this._updateFox(dt, dir, speedFrac);

    // ---- volcano smoke & ambient dust ----
    for (const va of [-2.05, 2.1]) {
      if (Math.random() < dt * 3.5) {
        const [x, y] = this.surf(va, 24 * s);
        const nx = Math.sin(va), ny = -Math.cos(va);
        this.particles.emit({ kind: 'mote', x, y, vx: nx * 18 + (Math.random() - 0.5) * 6, vy: ny * 18 - 4, max: 2.6, size: 4 + Math.random() * 3, color: '#A79A92', drag: 0.4 });
      }
    }
    if (Math.random() < dt * 5) {
      this.particles.emit({
        kind: 'mote', x: Math.random() * g.w, y: Math.random() * g.h, vx: 4, vy: -5, max: 4, size: 1.6,
        color: PALETTE.gold, drag: 0.1, flutter: 5,
      });
    }

    if (this.constellationOn) this.constellation = Math.min(1, this.constellation + dt / 2.4);

    // ---- strip ----
    if (this.phase === 1) {
      g.strip.setGoal(this._goalP1());
      g.strip.setProgress((Math.min(this.uprooted, UPROOT_GOAL) / UPROOT_GOAL) * 0.7 + (Math.min(this.waters, WATER_GOAL) / WATER_GOAL) * 0.3);
    } else if (this.phase === 2) {
      g.strip.setGoal(this._goalP2());
      g.strip.setProgress((this.tame.step + this.tame.meter) / TAME_STEPS);
    }
    this.updateInfra(dt);
  }

  _updateFox(dt, dir, speedFrac) {
    const f = this.fox;
    const tm = this.tame;
    f.appear = Math.min(1, f.appear + dt * 1.5);
    if (f.bubble) { f.bubble.t += dt; if (f.bubble.t > f.bubble.dur) f.bubble = null; }
    if (f.targetA !== null) {
      const d = angDiff(f.targetA, f.a);
      const step = Math.sign(d) * Math.min(Math.abs(d), 1.7 * dt);
      f.a += step;
      f.walk = damp(f.walk, 1, 10, dt);
      f.phase += dt * 12;
      f.facing = Math.sign(d) || f.facing;
      if (Math.abs(d) < 0.01) {
        f.targetA = null;
        if (this.phase === 2 && !tm.ring) this._placeRing();
      }
      return;
    }
    f.walk = damp(f.walk, 0, 8, dt);
    f.facing = Math.sign(angDiff(this.theta, f.a)) || f.facing;
    if (this.phase !== 2 || !tm.ring) return;

    const ring = tm.ring;
    ring.appear = Math.min(1, ring.appear + dt * 2);
    const toFox = angDiff(f.a, this.theta);
    const dist = Math.abs(toFox);
    const movingToward = Math.sign(this.vel) === Math.sign(toFox) && Math.abs(this.vel) > 1;
    // rushing at the fox, or crowding it before it is ready, startles it
    if (dist < 1.6 && movingToward && speedFrac > 0.8) return this._startle(FOX_LINES.rush);
    if (dist < RING_OFFSETS[tm.step] - RING_SIZE - 0.06) return this._startle(FOX_LINES.startle);

    const inRing = Math.abs(angDiff(this.theta, ring.a)) < RING_SIZE;
    const still = !dir && speedFrac < 0.08;
    tm.pulse = Math.max(0, tm.pulse - dt * 1.6);
    if (inRing && still) {
      tm.meter = Math.min(1, tm.meter + dt / 3.4);
      tm.beatT -= dt;
      if (tm.beatT <= 0) {
        tm.beatT = 1.0;
        tm.pulse = 1;
        audio.playHeartbeat();
      }
      if (tm.meter >= 1) this._tameStepDone();
    } else {
      tm.beatT = 0.25;
      tm.meter = Math.max(0, tm.meter - dt * 0.35);
    }
  }

  /* ---------------- render ---------------- */
  render(ctx) {
    const { w, h } = this.game;
    const t = this.t;
    const s = this.s;
    const n = this.night;

    // sky
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, mixHex('#D9A6A0', '#2F365C', n));
    sky.addColorStop(0.55, mixHex('#F2CFA8', '#5A5880', n));
    sky.addColorStop(1, mixHex('#F8E6C6', '#8E809F', n));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    for (const st of this.stars) {
      const tw = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * 1.5 + st.ph));
      drawSparkle(ctx, st.x, st.y, st.r * 1.5, n > 0.5 ? '#F6E7C1' : PALETTE.indigo, (0.15 + n * 0.75) * tw, st.ph);
    }

    // the setting sun sinks behind the planet as dusk turns to starlight
    const sunX = this.cx + this.Rp * 1.25, sunY = this.cy - this.Rp * 0.55 + n * this.Rp * 1.3;
    drawGlow(ctx, sunX, sunY, this.Rp * 1.5, PALETTE.goldLight, 0.65 * (1 - n));
    ctx.fillStyle = rgba('#F4C46B', 0.95 * (1 - n * 0.9));
    ctx.beginPath();
    ctx.arc(sunX, sunY, this.Rp * 0.18, 0, TAU);
    ctx.fill();

    this._renderConstellation(ctx);

    // planet halo + body
    drawGlow(ctx, this.cx, this.cy, this.Rp * 1.6, n > 0.5 ? '#B9B2DA' : PALETTE.goldLight, 0.45);
    const P = this.planetSprite;
    ctx.drawImage(P.canvas, this.cx - P.D / 2, this.cy - P.D / 2, P.D, P.D);
    this._renderCracks(ctx);

    // the fox's watchful circle: inside it, the prince must tiptoe
    if (this.phase === 2 && this.fox && this.fox.targetA === null) {
      ctx.save();
      ctx.strokeStyle = rgba(PALETTE.gold, 0.4 + 0.15 * Math.sin(t * 2));
      ctx.setLineDash([3, 7]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(this.cx, this.cy, this.Rp + 9 * s, this.fox.a - 1.65 - Math.PI / 2, this.fox.a + 1.65 - Math.PI / 2);
      ctx.stroke();
      ctx.restore();
    }

    // surface objects (each drawn in its own rotated frame)
    this._onSurface(ctx, -2.05, () => this._drawVolcano(ctx, true, 1));
    this._onSurface(ctx, 2.1, () => this._drawVolcano(ctx, true, 2));
    this._onSurface(ctx, Math.PI, () => this._drawVolcano(ctx, false, 3));
    for (const b of this.baobabs) this._onSurface(ctx, b.a, () => this._drawBaobab(ctx, b));
    this._onSurface(ctx, 0, () => this._drawRose(ctx));
    if (this.tame.ring) this._onSurface(ctx, this.tame.ring.a, () => this._drawRing(ctx));
    if (this.fox) {
      const f = this.fox;
      this._onSurface(ctx, f.a, () => {
        ctx.globalAlpha = f.appear;
        drawFox(ctx, 0, 0, s * 1.25, { t, walk: f.walk, phase: f.phase, facing: f.facing });
        ctx.globalAlpha = 1;
      });
    }
    const watering = this.action?.kind === 'water';
    this._onSurface(ctx, this.theta, () => {
      drawLittlePrince(ctx, 0, 0, s * 1.15, {
        t, walk: this.walk, phase: this.stepPhase, facing: this.facing, wind: 0.6 + this.walk * 0.6,
        lookUp: this.phase === 3 ? 0.9 : 0, armRaise: this.phase === 3 ? 0.9 : watering ? 0.45 : this.action?.kind === 'tug' ? 0.25 : 0,
      });
    });
    if (watering) this._drawWateringCan(ctx);

    this.particles.render(ctx);
    this._renderPrompts(ctx);
    this._renderBubbles(ctx);
    this._renderStatus(ctx);
    this.renderFloaters(ctx);
    this.renderBanner(ctx);
  }

  _onSurface(ctx, a, fn) {
    const [x, y] = this.surf(a, -1);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    fn();
    ctx.restore();
  }

  _renderCracks(ctx) {
    for (const c of this.cracks) {
      const rng = mulberry32(c.seed);
      const pts = [];
      const steps = 7;
      for (let i = 0; i <= steps * c.grow; i++) {
        const depth = (i / steps) * this.Rp * c.len;
        const a = c.a + (rng() - 0.5) * 0.12;
        const r = this.Rp - depth;
        pts.push([this.cx + Math.sin(a) * r, this.cy - Math.cos(a) * r]);
      }
      if (pts.length > 1) inkStroke(ctx, pts, { width: 3.2 * this.s, color: '#3A2420', alpha: 0.8 * c.life, taper: 0.9, seed: c.seed });
    }
  }

  _drawVolcano(ctx, active, seed) {
    const s = this.s;
    const W = 26 * s, H = (active ? 20 : 13) * s;
    ctx.fillStyle = active ? '#9A4E35' : '#8A7A70';
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-W, 2);
    ctx.quadraticCurveTo(-W * 0.5, -H * 0.4, -W * 0.32, -H);
    ctx.lineTo(W * 0.32, -H);
    ctx.quadraticCurveTo(W * 0.5, -H * 0.4, W, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(44,42,41,0.3)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-W * 0.15, -H * 0.9); ctx.lineTo(-W * 0.3, -H * 0.2);
    ctx.moveTo(W * 0.12, -H * 0.85); ctx.lineTo(W * 0.35, -H * 0.15);
    ctx.stroke();
    ctx.fillStyle = active ? '#E8743B' : '#6E625A';
    ctx.beginPath();
    ctx.ellipse(0, -H, W * 0.3, 3 * s, 0, 0, TAU);
    ctx.fill();
    if (active) drawGlow(ctx, 0, -H, 16 * s, '#F09A4A', 0.45 + 0.2 * Math.sin(this.t * 3 + seed));
  }

  _drawBaobab(ctx, b) {
    const s = this.s;
    const g = b.g;
    const H = this._baobabHeight(b);
    const sh = b.shake > 0 ? Math.sin(b.shake * 70) * 0.12 : 0;
    const quake = g >= 1 ? Math.sin(this.t * 40) * 0.04 : 0;
    ctx.save();
    ctx.rotate(sh + quake);
    // roots grip the planet as the baobab matures
    if (g > 0.5) {
      const rootLen = (g - 0.5) * 2 * 46 * s;
      ctx.strokeStyle = '#3B2A22';
      ctx.lineCap = 'round';
      for (let i = 0; i < 5; i++) {
        const side = i % 2 ? 1 : -1;
        ctx.lineWidth = (3.4 - i * 0.4) * s;
        ctx.beginPath();
        ctx.moveTo(side * 2 * s, -1);
        ctx.quadraticCurveTo(side * rootLen * 0.5, 6 * s + i * 2 * s, side * rootLen * (0.7 + i * 0.08), 4 * s + i * 5 * s);
        ctx.stroke();
      }
    }
    if (g < 0.35) {
      // a shoot that looks innocently like a rosebud
      const k = g / 0.35;
      const hh = lerp(8, 24, k) * s;
      ctx.strokeStyle = PALETTE.sageDeep;
      ctx.lineWidth = 2 * s;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(2 * s, -hh * 0.5, 0, -hh); ctx.stroke();
      ctx.fillStyle = PALETTE.sage;
      for (const sd of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(sd * 4 * s, -hh * 0.55, 4.5 * s, 2 * s, sd * -0.5, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = mixHex('#8DAA6A', '#B4564E', 0.35);
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.ellipse(0, -hh - 2 * s, 2.6 * s, 3.6 * s, 0, 0, TAU); ctx.fill(); ctx.stroke();
    } else {
      // gnarled trunk
      const tw = lerp(3, 15, Ease.inQuad(g)) * s;
      const trunk = mixHex('#7A5A40', '#3E2C24', g);
      ctx.fillStyle = trunk;
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-tw, 0);
      ctx.bezierCurveTo(-tw * 1.3, -H * 0.4, -tw * 0.4, -H * 0.6, -tw * 0.5, -H * 0.82);
      ctx.lineTo(tw * 0.5, -H * 0.82);
      ctx.bezierCurveTo(tw * 0.4, -H * 0.6, tw * 1.3, -H * 0.4, tw, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,240,220,0.18)';
      ctx.beginPath(); ctx.moveTo(-tw * 0.3, -H * 0.1); ctx.quadraticCurveTo(-tw * 0.6, -H * 0.4, -tw * 0.2, -H * 0.7); ctx.stroke();
      // crown of dark leaves
      const blobs = Math.floor(3 + g * 4);
      const rng = mulberry32(b.seed);
      for (let i = 0; i < blobs; i++) {
        const a = -Math.PI / 2 + (i / (blobs - 1) - 0.5) * 2.4;
        const rr = lerp(6, 18, g) * s;
        const bx = Math.cos(a) * rr * 1.1, by = -H * 0.85 + Math.sin(a) * rr * 0.7;
        ctx.fillStyle = mixHex(PALETTE.sage, '#2F4A36', g * (0.6 + rng() * 0.4));
        ctx.beginPath();
        ctx.ellipse(bx, by, rr * (0.7 + rng() * 0.3), rr * 0.55, a, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = 'rgba(44,42,41,0.5)';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
    }
    ctx.restore();
    // danger halo for overgrown shoots
    if (g > 0.7) {
      const pulse = 0.5 + 0.5 * Math.sin(this.t * (g >= 1 ? 12 : 6));
      ctx.strokeStyle = rgba(PALETTE.rose, (g >= 1 ? 0.75 : 0.4) * pulse);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 2, 24 * s, 7 * s, 0, 0, TAU);
      ctx.stroke();
    }
  }

  _drawRose(ctx) {
    const s = this.s;
    const r = this.rose;
    drawRose(ctx, 0, 0, s * 1.1, this.t, { droop: Math.max(r.droop, (1 - r.petals / ROSE_PETALS) * 0.55) });
    if (r.hurt > 0) drawGlow(ctx, 0, -30 * s, 46 * s, PALETTE.rose, r.hurt * 0.6);
    if (r.globe > 0.02) {
      ctx.save();
      ctx.globalAlpha = r.globe;
      ctx.scale(s * 1.1, s * 1.1);
      ctx.strokeStyle = 'rgba(59,66,107,0.55)';
      ctx.fillStyle = 'rgba(235,240,255,0.22)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-18, 0);
      ctx.lineTo(-18, -30);
      ctx.bezierCurveTo(-18, -53, 18, -53, 18, -30);
      ctx.lineTo(18, 0);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.moveTo(-12, -10);
      ctx.lineTo(-12, -30);
      ctx.quadraticCurveTo(-12, -40, -5, -44);
      ctx.stroke();
      ctx.fillStyle = 'rgba(59,66,107,0.6)';
      ctx.beginPath(); ctx.ellipse(0, -48, 3, 2, 0, 0, TAU); ctx.fill();
      ctx.restore();
    }
  }

  _drawRing(ctx) {
    const s = this.s;
    const tm = this.tame;
    const ring = tm.ring;
    const a = Ease.outBack(clamp(ring.appear));
    const W = 30 * s * a;
    drawGlow(ctx, 0, -30 * s, 60 * s, PALETTE.gold, 0.35 + tm.meter * 0.4);
    // column of light
    const col = ctx.createLinearGradient(0, 0, 0, -80 * s);
    col.addColorStop(0, rgba(PALETTE.gold, 0.35 * a));
    col.addColorStop(1, rgba(PALETTE.gold, 0));
    ctx.fillStyle = col;
    ctx.fillRect(-W * 0.8, -80 * s, W * 1.6, 80 * s);
    ctx.strokeStyle = rgba(PALETTE.gold, 0.95);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, W, 8 * s * a, 0, 0, TAU);
    ctx.stroke();
    // heartbeat pulse
    if (tm.pulse > 0) {
      const k = 1 - tm.pulse;
      ctx.strokeStyle = rgba(PALETTE.rose, tm.pulse * 0.8);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, W * (1 + k * 0.9), 8 * s * (1 + k * 0.9), 0, 0, TAU);
      ctx.stroke();
    }
    // taming meter arc
    if (tm.meter > 0) {
      ctx.strokeStyle = PALETTE.rose;
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, -64 * s, 13 * s, -Math.PI / 2, -Math.PI / 2 + TAU * tm.meter);
      ctx.stroke();
      ctx.strokeStyle = rgba(PALETTE.ink, 0.15);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, -64 * s, 13 * s, 0, TAU);
      ctx.stroke();
      // tiny heart
      ctx.save();
      ctx.translate(0, -64 * s);
      const hb = 1 + tm.pulse * 0.25;
      ctx.scale(s * hb, s * hb);
      ctx.fillStyle = PALETTE.rose;
      ctx.beginPath();
      ctx.moveTo(0, 4);
      ctx.bezierCurveTo(-7, -1, -4, -7, 0, -3);
      ctx.bezierCurveTo(4, -7, 7, -1, 0, 4);
      ctx.fill();
      ctx.restore();
    }
  }

  _drawWateringCan(ctx) {
    const s = this.s;
    const [x, y] = this.surf(0, 72 * s);
    const tilt = Math.sin(clamp(this.action.t / 0.9) * Math.PI) * 0.6;
    ctx.save();
    ctx.translate(x + 26 * s, y);
    ctx.rotate(-tilt);
    ctx.scale(s, s);
    ctx.fillStyle = '#8FA7B8';
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    roundRect(ctx, -9, -8, 18, 15, 3);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-9, -2); ctx.lineTo(-22, -9); ctx.lineTo(-23, -6); ctx.lineTo(-9, 3); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(2, -9, 6, Math.PI, TAU); ctx.stroke();
    ctx.restore();
  }

  _renderConstellation(ctx) {
    if (this.constellation <= 0) return;
    const c = this.constellation;
    const P = this.constPts;
    ctx.save();
    ctx.strokeStyle = rgba(PALETTE.goldLight, 0.85);
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    this.constLines.forEach(([a, b], i) => {
      const k = clamp(c * this.constLines.length - i);
      if (k <= 0) return;
      ctx.beginPath();
      ctx.moveTo(P[a][0], P[a][1]);
      ctx.lineTo(lerp(P[a][0], P[b][0], k), lerp(P[a][1], P[b][1], k));
      ctx.stroke();
    });
    ctx.restore();
    P.forEach(([x, y], i) => {
      const k = clamp(c * 2 - i * 0.12);
      drawGlow(ctx, x, y, 26, PALETTE.gold, 0.7 * k);
      drawSparkle(ctx, x, y, 6 + Math.sin(this.t * 3 + i) * 1.5, '#FFF3D2', k, this.t * 0.4);
    });
  }

  _renderPrompts(ctx) {
    if (this.completed) return;
    const s = this.s;
    if (this.phase === 1) {
      const b = this._nearestBaobab();
      if (b) {
        const [x, y] = this.surf(b.a, this._baobabHeight(b) + 30 * s);
        const need = this._tugsNeeded(b);
        this.drawKeyHint(ctx, x, y, 'Space', need > 1 ? `Uproot (${b.tugs}/${need})` : 'Uproot');
      }
      if (Math.abs(angDiff(0, this.theta)) < REACH && this.rose.thirst > 0.3) {
        const [x, y] = this.surf(0, 108 * s);
        this.drawKeyHint(ctx, x, y, 'E', 'Water the rose');
      }
      // thirst gauge above the rose
      const r = this.rose;
      if (r.thirst > 0.4) {
        const [x, y] = this.surf(0, 82 * s);
        const pulse = r.thirst > 0.8 ? 0.75 + 0.25 * Math.sin(this.t * 8) : 1;
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(pulse, pulse);
        ctx.beginPath();
        ctx.moveTo(0, -11);
        ctx.bezierCurveTo(7, -2, 8, 3, 0, 8);
        ctx.bezierCurveTo(-8, 3, -7, -2, 0, -11);
        ctx.fillStyle = 'rgba(255,253,247,0.9)';
        ctx.fill();
        ctx.save();
        ctx.clip();
        ctx.fillStyle = '#6E9CC4';
        const lvl = 1 - r.thirst;
        ctx.fillRect(-9, 8 - 19 * lvl, 18, 19 * lvl);
        ctx.restore();
        ctx.strokeStyle = r.thirst > 0.8 ? PALETTE.rose : PALETTE.indigo;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
      }
    } else if (this.phase === 2 && this.tame.ring && this.fox?.targetA === null) {
      const tm = this.tame;
      const inRing = Math.abs(angDiff(this.theta, tm.ring.a)) < RING_SIZE;
      const [x, y] = this.surf(tm.ring.a, 104 * s);
      if (inRing) {
        ctx.save();
        ctx.textAlign = 'center';
        ctx.font = `italic 600 ${Math.round(16 + 2 * s)}px ${FONTS.serif}`;
        ctx.fillStyle = rgba(PALETTE.rose, 0.7 + 0.3 * tm.pulse);
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(255,253,247,0.85)';
        ctx.strokeText('Stand still to tame…', x, y);
        ctx.fillText('Stand still to tame…', x, y);
        ctx.restore();
      } else {
        this.drawKeyHint(ctx, x, y + 14, 'tap', 'Tiptoe into the ring', 0.85);
      }
    }
  }

  _renderBubbles(ctx) {
    const s = this.s;
    const r = this.rose;
    if (r.bubble) {
      const [x, y] = this.surf(0, 60 * s);
      const a = Math.min(1, r.bubble.t * 5) * (1 - clamp((r.bubble.t - r.bubble.dur + 0.4) / 0.4));
      this.drawBubble(ctx, x, y, r.bubble.text, { alpha: a, size: 15, tone: '#7A2A33' });
    }
    const f = this.fox;
    if (f && f.bubble) {
      const [x, y] = this.surf(f.a, (this.phase === 3 ? 100 : 46) * s);
      const a = Math.min(1, f.bubble.t * 5) * (1 - clamp((f.bubble.t - f.bubble.dur + 0.4) / 0.4));
      this.drawBubble(ctx, x, y, f.bubble.text, { alpha: a, size: 16, tone: '#8A3A1A' });
    }
  }

  _renderStatus(ctx) {
    if (this.phase !== 1 && this.phase !== 1.5) return;
    const x = 22, y = 84;
    ctx.save();
    ctx.fillStyle = 'rgba(255,253,247,0.8)';
    ctx.strokeStyle = rgba(PALETTE.ink, 0.15);
    roundRect(ctx, x, y, 176, 80, 12);
    ctx.fill();
    ctx.stroke();
    ctx.font = `700 10px ${FONTS.ui}`;
    ctx.fillStyle = rgba(PALETTE.ink, 0.6);
    ctx.textBaseline = 'middle';
    if ('letterSpacing' in ctx) ctx.letterSpacing = '1.5px';
    ctx.fillText('PLANET', x + 12, y + 18);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    for (let i = 0; i < 5; i++) {
      const on = i < this.health;
      const px = x + 74 + i * 20, py = y + 18;
      ctx.fillStyle = on ? '#D98A64' : 'rgba(44,42,41,0.12)';
      ctx.beginPath(); ctx.arc(px, py, 6.5, 0, TAU); ctx.fill();
      ctx.strokeStyle = on ? PALETTE.ink : 'rgba(44,42,41,0.3)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.font = `700 10px ${FONTS.ui}`;
    ctx.fillStyle = rgba(PALETTE.ink, 0.6);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '1.5px';
    ctx.fillText('ROSE', x + 12, y + 40);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    const rose = this.rose;
    const warn = rose.thirst >= 1 ? 0.5 + 0.5 * Math.sin(this.t * 9) : 0;
    for (let i = 0; i < ROSE_PETALS; i++) {
      const on = i < rose.petals;
      const px = x + 78 + i * 24, py = y + 40;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(-0.5);
      ctx.beginPath();
      ctx.moveTo(0, 7);
      ctx.bezierCurveTo(-8, 1, -6, -8, 0, -7);
      ctx.bezierCurveTo(6, -8, 8, 1, 0, 7);
      ctx.fillStyle = on ? (i === rose.petals - 1 && warn ? mixHex(PALETTE.rose, '#FFFFFF', warn * 0.5) : PALETTE.rose) : 'rgba(44,42,41,0.1)';
      ctx.fill();
      ctx.strokeStyle = on ? '#7A2A33' : 'rgba(44,42,41,0.3)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }
    ctx.font = `italic 600 14px ${FONTS.serif}`;
    ctx.fillStyle = rgba(PALETTE.ink, 0.75);
    ctx.fillText(`Sunsets watched today: ${this.sunsets}`, x + 12, y + 63);
    ctx.restore();
  }
}

export function createLevel(game) {
  return new AsteroidLevel(game, meta);
}
