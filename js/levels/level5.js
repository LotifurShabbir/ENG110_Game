/* ==========================================================================
   Level 5 - The Midnight Supper (Inviting a Friend to Supper & Song of Myself)
   Virtue: Connection (বন্ধুত্ব)

   A candlelit Jacobean banquet table that melts upward into a starry sky.
   Part A · Spot Pooley & Parrot: listen to each guest; the two disguised
            informers ask about the King and take notes. Dismiss them, but
            wrongly dismiss two friends and the feast loses its warmth.
   Part B · "Sup free, but moderately": 25 seconds to fill Warmth / Mirth to
            100% while the Moderation needle stays out of the red.
   Finale · the table dissolves into stardust that links all five realms;
            then the Personal Reflection Card.
   ========================================================================== */
import { BaseLevel, FONTS, roundRect } from './base.js';
import { drawHatimi } from './level3.js';
import { audio } from '../audio.js';
import { escapeHTML, keycap } from '../ui.js';
import {
  PALETTE, TAU, clamp, lerp, damp, Ease, mulberry32, rgba, mixHex, makeCanvas,
  drawWash, drawGlow, drawSparkle, inkStroke, wobblyLine,
  drawLittlePrince, drawFox, drawEmblem,
} from '../art.js';

/* ---------------------------------------------------------------------------
   Tuning
--------------------------------------------------------------------------- */
const MAX_WRONGED = 2;        // innocent friends dismissed before the feast is lost
const FEAST_SECONDS = 25;
const RED_LINE = 0.86;        // Moderation: cross it and "our cups make guilty men"
const GOLD_LINE = 0.6;
const GLOBAL_CD = 0.9;        // one course at a time
const ACTIONS = {
  wine: { key: 'Digit1', n: 1, label: 'Serve Canary Wine', short: 'Canary', warmth: 12, mod: 0.24, kick: 0.7, cd: 2.0 },
  food: { key: 'Digit2', n: 2, label: 'Share Cates', short: 'Cates', warmth: 5, mod: -0.03, kick: 0, cd: 1.2 },
  read: { key: 'Digit3', n: 3, label: 'Read Virgil / Livy', short: 'Virgil', warmth: 4, mod: -0.17, kick: -0.2, cd: 2.0 },
};
const WARMTH_DECAY = 1.2;     // per second
const MOD_DRIFT = 0.02;       // the needle calms by itself, slowly

const WHITMAN = 'Every atom belonging to me as good belongs to you.';

/* ---------------------------------------------------------------------------
   The guests. Spies wear disguises until they are dismissed.
--------------------------------------------------------------------------- */
const GUESTS = [
  {
    id: 'prince', name: 'The Little Prince & the Fox', src: 'The Little Prince', tone: '#3E6A55',
    lines: [
      'It is only with the heart that one can see rightly. Still, my eyes can see the olives. May I?',
      'On my planet there are three volcanoes and one rose. She would love this candlelight.',
      'The Fox says: “You become responsible, forever, for what you have tamed.” So, who tamed this table?',
    ],
  },
  {
    id: 'parrot', name: 'A Soft-Spoken Parson', reveal: 'Parrot', src: 'an informer, in a borrowed collar', tone: '#3A3540', spy: true,
    lines: [
      'Do go on about the King. I am only writing down the recipe.',
      'Which of you called the Crown “a dull dish”? I ask for the… parish newsletter.',
      'I never drink. I prefer to listen. Very, very carefully.',
    ],
  },
  {
    id: 'khoka', name: 'Khoka', src: 'Birpurush', tone: '#9A4E14',
    lines: [
      'I rode through Joradighi beside Mother’s palanquin. I would ride it again for a supper like this!',
      'Mother says courage is guarding people, not boasting. A true hero shares his cheese.',
      'Pass the mutton, please? Sword-work makes a boy terribly hungry.',
    ],
  },
  {
    id: 'empress', name: 'The Empress', src: 'The Blazing World', tone: '#2F3A6E',
    lines: [
      'In my Blazing World the Bear-Men quarrel over telescopes. Here, at last, people quarrel over pudding.',
      'I rule a whole world, and still the finest kingdom is a table where nobody rules.',
      'Fire-stones burn when they are wetted. Friendship too, with a little Canary.',
    ],
  },
  {
    id: 'jena', name: 'Jena', src: 'The Settler’s Cookbook', tone: '#2F6A4E',
    lines: [
      'I brought matoke from Kampala and a shepherd’s pie with garam masala. Every dish here has crossed an ocean.',
      'We left Uganda in 1972 with a suitcase of recipes. Food is how we carried home.',
      'Eat, eat! A dish remembers what people forget.',
    ],
  },
  {
    id: 'pooley', name: 'A Grey-Cloaked Merchant', reveal: 'Pooley', src: 'an informer, in a merchant’s cloak', tone: '#4E5158', spy: true,
    lines: [
      'Such free talk! And what does our host think of the King’s new taxes? Speak plainly, friend.',
      'Your names, good sirs? I ask only so I may… remember you fondly.',
      'Did someone say “treason”? No? A pity. I mean: how good.',
    ],
  },
  {
    id: 'hatimi', name: 'Hatimi', src: 'Khichuri', tone: '#2F5E72',
    lines: [
      'Tonight both halves of me agree for once: we are staying for supper!',
      'My elephant half wants the mutton, my whale half wants the fish. I brought khichuri, so everyone wins.',
      'Under the mangrove I learned that I need not choose. Neither do you.',
    ],
  },
];

const CONTROLS_A = [
  { keys: ['CLICK'], alt: ['←', '→'], label: 'Choose a guest' },
  { keys: ['SPACE'], label: 'Listen' },
  { keys: ['X'], label: 'Dismiss Spy' },
];
const CONTROLS_B = [
  { keys: ['1'], label: 'Serve Canary' },
  { keys: ['2'], label: 'Share cates' },
  { keys: ['3'], label: 'Read Virgil / Livy' },
];

export const meta = {
  id: 5,
  key: 'supper',
  numeral: 'Chapter V',
  realm: 'The Midnight Supper',
  realmBn: 'মধ্যরাতের নৈশভোজ',
  texts: ['Inviting a Friend to Supper', 'Song of Myself'],
  virtue: 'Connection',
  virtueBn: 'বন্ধুত্ব',
  ambience: 'supper',
  palette: { skyTop: '#CBCBE0', skyBottom: '#F6E6D6', ground: '#9C6B5E', accent: '#C94C58', star: '#D4A359' },
  completeLine: '“For every atom belonging to me as good belongs to you.”',
  briefing: {
    chapter: 'Chapter V',
    realm: 'The Midnight Supper',
    realmBn: 'মধ্যরাতের নৈশভোজ',
    sources: [
      { title: 'Inviting a Friend to Supper', author: 'Ben Jonson' },
      { title: 'Song of Myself', author: 'Walt Whitman' },
    ],
    hook: 'One candle, one long table, and a promise that nothing said tonight will be reported to anyone. Every traveller you have met is here. But two of the guests are not who they seem.',
    objective: 'Part A: listen to the guests and dismiss the two disguised informers, Pooley and Parrot. Dismiss two innocent friends and the feast is lost. Part B: in 25 seconds, fill the table’s Warmth with wine, food and reading, without letting the Moderation needle cross the red line.',
    controls: [
      { keys: ['CLICK'], alt: ['←', '→'], label: 'Part A: choose a guest (or keys 1–7)' },
      { keys: ['SPACE'], label: 'Part A: listen to their next line' },
      { keys: ['X'], label: 'Part A: Dismiss Spy' },
      { keys: ['1', '2', '3'], label: 'Part B: serve Canary · share cates · read Virgil' },
    ],
    virtue: 'Connection',
    accent: '#C94C58',
  },
};

class SupperLevel extends BaseLevel {
  enter() {
    const g = this.game;
    g.hud.setMode('level');
    g.hud.setTitle(`${meta.numeral} · ${meta.realm}`, meta.realmBn);
    audio.setAmbience('supper');

    this.phase = 'A';
    this.guests = GUESTS.map((G, i) => ({ ...G, i, line: -1, bubble: null, hurt: 0, wronged: false, gone: false, leave: 0, leaveDir: 1, reveal: 0, sel: 0, heard: 0 }));
    this.sel = -1;
    this.hover = -1;
    this.spiesOut = 0;
    this.wronged = 0;
    this.heard = 0;
    this.listensBeforeFirstCatch = 0;
    this.feast = null;
    this.finale = null;
    this.chill = 0;
    this.candleDip = 0;

    this.layout(g.w, g.h);
    g.strip.set({ controls: CONTROLS_A, goal: this._goalA(), progress: 0 });
    this._mountCard();
    this.after(0.5, () => this.showBanner('Tonight, grave sir, both my poor house, and I / Do equally desire your company', {
      sub: 'Ben Jonson, “Inviting a Friend to Supper”. But two guests at this table are informers in disguise.', dur: 6, accent: PALETTE.rose,
    }));
    this.after(2.4, () => { if (this.sel < 0 && this.phase === 'A') this._say(0, 0); });
  }

  /* ======================================================================
     Layout & painted backdrop
     ====================================================================== */
  layout(w, h) {
    this.narrow = w < 760 || w / h < 1.05;
    const n = GUESTS.length;
    const rows = this.narrow ? [[0, 1, 2, 3], [4, 5, 6]] : [[0, 1, 2, 3, 4, 5, 6]];
    const perRow = this.narrow ? 4 : n;
    const tableW = this.narrow ? w * 0.96 : Math.min(w * 0.9, 1500);
    const seatW = tableW / perRow;
    const s = Math.min(seatW / 74, h / 360);
    this.s = s;
    this.seatW = seatW;
    const rowT = this.narrow ? [h * 0.47, h * 0.645] : [h * 0.585];
    const rowS = this.narrow ? [0.88, 1] : [1];
    this.rows = rows.map((ids, r) => {
      const sr = s * rowS[r];
      const T = rowT[r];
      const span = ids.length * seatW * rowS[r];
      const x0 = w / 2 - span / 2;
      ids.forEach((id, k) => {
        this.guests[id].seat = { x: x0 + seatW * rowS[r] * (k + 0.5), T, s: sr, row: r };
      });
      const d = 18 * sr, apron = 24 * sr;
      return { ids, T, s: sr, d, apron, x0: x0 - 26 * sr, x1: x0 + span + 26 * sr, legY: T + d + apron + 30 * sr };
    });
    // table props between the seats
    for (const R of this.rows) {
      const xs = R.ids.map((id) => this.guests[id].seat.x);
      const gaps = xs.slice(1).map((x, k) => (x + xs[k]) / 2);
      const kinds = this.narrow
        ? (R === this.rows[0] ? ['candle', 'decanter', 'book'] : ['mutton', 'olives'])
        : ['candle', 'mutton', 'decanter', 'book', 'candle', 'olives'];
      R.props = gaps.map((x, k) => ({ x, kind: kinds[k % kinds.length] }));
      R.props.push({ x: R.x0 + 18 * R.s, kind: 'candle' }, { x: R.x1 - 18 * R.s, kind: 'candle' });
      if (!this.narrow) R.props.push({ x: (gaps[4] + xs[5]) / 2, kind: 'cheese' });
    }
    // where the five realms will shine in the finale
    const yTop = this.narrow ? h * 0.37 : h * 0.27;
    const amp = this.narrow ? h * 0.04 : h * 0.08;
    this.stars5 = [0, 1, 2, 3, 4].map((k) => {
      const u = k / 4;
      return { x: w * (0.12 + u * 0.76), y: yTop + amp * (1 - Math.sin(u * Math.PI)) + (this.narrow && k % 2 ? h * 0.05 : 0), lit: 0, arrived: false };
    });
    this.meterBox = this.narrow
      ? { x: 12, y: 76, w: w - 24, h: 96 }
      : { x: w / 2 - 320, y: 80, w: 640, h: 92 };
    this._paintBg(w, h);
    const rng = mulberry32(1616);
    this.twinkles = Array.from({ length: Math.round(60 * (w * h) / (1440 * 860)) + 24 }, () => ({
      x: rng() * w, y: rng() * h * (this.narrow ? 0.34 : 0.42), r: 0.8 + rng() * 2, ph: rng() * TAU,
    }));
  }

  _paintBg(w, h) {
    const dpr = Math.min(this.game.dpr, 1.5);
    const c = makeCanvas(Math.round(w * dpr), Math.round(h * dpr));
    const g = c.getContext('2d');
    g.scale(dpr, dpr);
    const R0 = this.rows[0];
    const wallTop = R0.T - 150 * R0.s;
    // cosmic sky melting into candle-warm air
    const sky = g.createLinearGradient(0, 0, 0, R0.T);
    sky.addColorStop(0, '#141938');
    sky.addColorStop(0.42, '#2B2D5C');
    sky.addColorStop(0.78, '#6A4A6E');
    sky.addColorStop(1, '#C98A5E');
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    // milky way washes
    const rng = mulberry32(1855);
    for (let i = 0; i < 9; i++) {
      const u = i / 8;
      drawWash(g, w * (0.05 + u * 0.9), h * (0.08 + 0.18 * Math.sin(u * 3 + 0.5)) + rng() * h * 0.05, Math.max(w, h) * (0.07 + rng() * 0.05),
        ['#8E7CC3', '#C9A2D6', '#E9D7A6', '#6F8FD0'][i % 4], { seed: 30 + i, alpha: 0.012, layers: 20, sx: 1.8, sy: 0.6, spread: 1.3 });
    }
    for (let i = 0; i < 260; i++) {
      const x = rng() * w, y = rng() * (R0.T - 40);
      g.fillStyle = `rgba(255,248,225,${0.25 + rng() * 0.6})`;
      g.beginPath();
      g.arc(x, y, rng() < 0.92 ? 0.6 + rng() * 0.6 : 1.4, 0, TAU);
      g.fill();
    }
    // oak wainscot rising out of the dark and dissolving into the stars
    const wall = makeCanvas(Math.round(w * dpr), Math.round(h * dpr));
    const wg = wall.getContext('2d');
    wg.scale(dpr, dpr);
    const oak = wg.createLinearGradient(0, wallTop, 0, h);
    oak.addColorStop(0, '#5A3A28');
    oak.addColorStop(1, '#3A2418');
    wg.fillStyle = oak;
    wg.fillRect(0, wallTop, w, h - wallTop);
    const pw = Math.max(70, 110 * R0.s * 0.5);
    for (let x = -pw * 0.3; x < w; x += pw) {
      wg.strokeStyle = 'rgba(20,10,5,0.45)';
      wg.lineWidth = 2;
      wg.strokeRect(x + 8, wallTop + 20, pw - 16, R0.T - wallTop - 34);
      wg.strokeStyle = 'rgba(230,170,110,0.18)';
      wg.lineWidth = 1;
      wg.strokeRect(x + 12, wallTop + 24, pw - 24, R0.T - wallTop - 42);
    }
    const fade = wg.createLinearGradient(0, wallTop, 0, wallTop + (R0.T - wallTop) * 0.75);
    fade.addColorStop(0, 'rgba(0,0,0,1)');
    fade.addColorStop(1, 'rgba(0,0,0,0)');
    wg.globalCompositeOperation = 'destination-out';
    wg.fillStyle = fade;
    wg.fillRect(0, wallTop, w, R0.T - wallTop);
    wg.globalCompositeOperation = 'source-over';
    g.drawImage(wall, 0, 0, w, h);
    // warm candle haze over the table
    for (const R of this.rows) {
      drawWash(g, w / 2, R.T, Math.max(w * 0.4, 260), '#F2B866', { seed: 7 + R.T, alpha: 0.014, layers: 22, sx: 2.2, sy: 0.6, spread: 1.2 });
    }
    // floorboards
    const floorY = R0.T + R0.d + R0.apron * 0.6;
    const fl = g.createLinearGradient(0, floorY, 0, h);
    fl.addColorStop(0, '#4A2E1F');
    fl.addColorStop(1, '#2A1A12');
    g.fillStyle = fl;
    g.fillRect(0, floorY, w, h - floorY);
    g.strokeStyle = 'rgba(0,0,0,0.25)';
    g.lineWidth = 1;
    for (let y = floorY + 14; y < h; y += 16 + (y - floorY) * 0.08) {
      g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke();
    }
    this.bg = { c, w, h };
  }

  /* ======================================================================
     DOM: guest card (Part A) and the feast dock (Part B)
     ====================================================================== */
  _mountCard() {
    const el = document.createElement('div');
    el.className = 'supper-card paper-card';
    el.setAttribute('role', 'region');
    el.setAttribute('aria-label', 'Guest');
    el.innerHTML = `
      <p class="supper-card__eyebrow">Choose a guest to hear them speak</p>
      <h3 class="supper-card__name">Seven guests, two informers</h3>
      <p class="supper-card__line" aria-live="polite">Spies ask about the King, and they take notes. Friends talk of food, poetry, stars.</p>
      <div class="supper-card__actions">
        <button type="button" class="btn btn--ghost supper-listen" disabled>${keycap('SPACE')} Listen</button>
        <button type="button" class="btn btn--rose supper-dismiss" disabled>${keycap('X')} Dismiss Spy</button>
      </div>`;
    el.querySelector('.supper-listen').addEventListener('click', () => this._listen());
    el.querySelector('.supper-dismiss').addEventListener('click', () => this._dismiss());
    this.card = this.mountDOM(el);
  }

  _syncCard() {
    const el = this.card;
    if (!el) return;
    const G = this.guests[this.sel];
    if (!G) return;
    el.querySelector('.supper-card__eyebrow').textContent = G.gone ? 'Escorted out' : G.wronged ? 'Wrongly accused' : `Seat ${G.i + 1} · ${G.src}`;
    el.querySelector('.supper-card__name').textContent = G.gone ? `${G.reveal}, the informer` : G.name;
    el.querySelector('.supper-card__line').textContent = G.line >= 0 ? `“${G.lines[G.line]}”` : 'They have not spoken to you yet.';
    el.querySelector('.supper-listen').disabled = G.gone;
    el.querySelector('.supper-dismiss').disabled = G.gone || G.wronged || this.phase !== 'A';
  }

  _mountDock() {
    this.card?.remove();
    this.domEls = (this.domEls || []).filter((e) => e !== this.card);
    this.card = null;
    const el = document.createElement('div');
    el.className = 'supper-dock';
    el.setAttribute('role', 'group');
    el.setAttribute('aria-label', 'Feast actions');
    const icon = {
      wine: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h10l-1 6a4 4 0 01-8 0z" fill="#E9B949" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M12 13v6M8 21h8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
      food: '<svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="15" rx="9" ry="4" fill="#E6DCC8" stroke="currentColor" stroke-width="1.5"/><circle cx="9" cy="12.5" r="2" fill="#6B8E78" stroke="currentColor"/><circle cx="14" cy="12" r="2.4" fill="#C85A32" stroke="currentColor"/></svg>',
      read: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6c-2.5-1.6-5.5-2-8.5-1.4v13c3-.6 6-.2 8.5 1.4 2.5-1.6 5.5-2 8.5-1.4v-13C17.5 4 14.5 4.4 12 6z" fill="#FBF3E2" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M12 6v13" stroke="currentColor" stroke-width="1.5"/></svg>',
    };
    const hint = { wine: 'Fast warmth · spikes the needle', food: 'Steady warmth · a little calm', read: 'Some warmth · calms the needle' };
    el.innerHTML = Object.entries(ACTIONS).map(([id, A]) => `
      <button type="button" class="feast-btn feast-btn--${id}" data-act="${id}" aria-label="${escapeHTML(A.label)} (key ${A.n})">
        ${keycap(String(A.n))}${icon[id]}
        <span class="feast-btn__label">${escapeHTML(A.label)}</span>
        <span class="feast-btn__hint">${hint[id]}</span>
        <span class="feast-btn__cd" aria-hidden="true"></span>
      </button>`).join('');
    el.querySelectorAll('.feast-btn').forEach((b) => {
      b.addEventListener('click', () => this._serve(b.dataset.act));
      b.addEventListener('pointerenter', () => audio.playTick(0.02));
    });
    this.dock = this.mountDOM(el);
  }

  _syncDock() {
    const f = this.feast;
    if (!this.dock || !f) return;
    for (const b of this.dock.querySelectorAll('.feast-btn')) {
      const id = b.dataset.act;
      const A = ACTIONS[id];
      const left = Math.max(f.cd[id], f.gcd);
      const frac = left > 0 ? left / Math.max(A.cd, GLOBAL_CD) : 0;
      const k = Math.round(frac * 40) / 40;
      if (b._cd !== k) {
        b._cd = k;
        b.style.setProperty('--cd', String(k));
        b.classList.toggle('is-cooling', k > 0);
      }
      const live = f.on && !this.failed;
      if (b.disabled === live) b.disabled = !live;
    }
  }

  /* ======================================================================
     Part A · listening and dismissing
     ====================================================================== */
  _select(i) {
    if (this.phase !== 'A' || i < 0 || i >= this.guests.length) return;
    if (this.sel !== i) audio.playTick(0.05);
    this.sel = i;
    this._syncCard();
  }

  _say(i, lineIdx) {
    const G = this.guests[i];
    G.line = lineIdx;
    G.bubble = { text: G.lines[lineIdx], t: 0, dur: 4.4 };
    for (const o of this.guests) if (o !== G && o.bubble) o.bubble.dur = Math.min(o.bubble.dur, o.bubble.t + 0.35);
  }

  _listen() {
    if (this.phase !== 'A' || this.failed) return;
    const G = this.guests[this.sel];
    if (!G || G.gone) return;
    const next = (G.line + 1) % G.lines.length;
    this._say(G.i, next);
    G.heard = Math.max(G.heard, next + 1);
    this.heard++;
    if (!this.spiesOut) this.listensBeforeFirstCatch++;
    audio.playPluck(G.spy ? 233 : 392 + G.i * 22, 0.07);
    if (G.spy) this.after(0.3, () => audio.playTick(0.04));
    this._syncCard();
  }

  _dismiss() {
    if (this.phase !== 'A' || this.failed) return;
    const G = this.guests[this.sel];
    if (!G || G.gone || G.wronged) return;
    const { x, T, s } = G.seat;
    if (G.spy) {
      G.gone = true;
      G.leave = 0.0001;
      G.leaveDir = x < this.game.w / 2 ? -1 : 1;
      G.bubble = { text: G.id === 'pooley' ? 'I was only leaving anyway! Most… loyal… supper.' : 'My notes! I need my notes!', t: 0, dur: 2.6 };
      this.spiesOut++;
      audio.playChime(4, { gain: 0.08, force: true });
      audio.playChime(7, { gain: 0.06, delay: 0.15, force: true });
      this.particles.burst(x, T - 50 * s, 24, { kind: 'spark', speed: 140, life: 1.3, size: 2.2, color: PALETTE.gold, drag: 1.6 });
      this.floatText(x, T - 96 * s, `Unmasked: ${G.reveal}!`, PALETTE.gold, { size: 20, dur: 2.2 });
      if (this.spiesOut >= 2) {
        this.phase = 'A-done';
        this.after(1.6, () => this.showBanner('And we will have no Pooley, or Parrot by', {
          sub: 'Both informers are escorted out. Now the table can talk freely. (Jonson, “Inviting a Friend to Supper”)', dur: 4.6, accent: PALETTE.gold,
        }));
        this.after(5.6, () => this._startFeast());
      } else {
        this.showBanner(`${G.reveal} is shown the door`, { sub: 'One informer gone. One still listens, somewhere at this table.', dur: 3.4, accent: PALETTE.gold });
      }
    } else {
      G.wronged = true;
      G.hurt = 1;
      this.wronged++;
      this.chill = 1;
      this.candleDip = 1;
      audio.playHurt();
      this.after(0.12, () => audio.playWarningTone());
      this.game.shake.add(0.3);
      G.bubble = { text: G.id === 'hatimi' ? 'Me? A spy? Both my halves are offended.' : G.id === 'prince' ? 'You suspected me? I thought we were friends…' : 'You suspect ME? At a feast of friends?', t: 0, dur: 3.2 };
      if (this.wronged >= MAX_WRONGED) {
        this.failChapter({
          line: 'The feast lost its warmth…',
          sub: 'Two friends were accused of spying, and one by one the candles guttered. Listen closely: informers ask about the King, and they take notes.',
          x, y: T - 60 * s,
        });
      } else {
        this.floatText(x, T - 96 * s, 'A friend, wrongly accused', PALETTE.rose, { size: 18, dur: 2.2 });
        this.showBanner('The table falls quiet', { sub: 'Another false accusation and the feast is lost. Listen before you judge.', dur: 3.8, accent: PALETTE.rose });
      }
    }
    this._syncCard();
  }

  _goalA() {
    return `Find the informers ${this.spiesOut}/2 · friends wrongly dismissed ${this.wronged}/${MAX_WRONGED}`;
  }

  /* ======================================================================
     Part B · "sup free, but moderately"
     ====================================================================== */
  _startFeast() {
    if (this.failed) return;
    this.phase = 'B';
    this.sel = -1;
    this.feast = { on: false, warmth: 12, mod: 0.18, target: 0.18, vel: 0, time: FEAST_SECONDS, gcd: 0, cd: { wine: 0, food: 0, read: 0 }, n: { wine: 0, food: 0, read: 0 }, peak: 0.18, pulse: 0 };
    this._mountDock();
    this.game.strip.set({ controls: CONTROLS_B, goal: 'Sup free, but moderately', progress: 0.5 });
    this.showBanner('Of this we will sup free, but moderately', {
      sub: 'Fill the Warmth to 100% in 25 seconds. Canary warms fastest but swings the needle; Virgil and Livy calm it. Never cross the red line.', dur: 5.2, accent: PALETTE.gold,
    });
    audio.playChime(2, { gain: 0.07, force: true });
    this.after(4.4, () => {
      if (this.failed || !this.feast) return;
      this.feast.on = true;
      audio.playChime(5, { gain: 0.08, force: true });
      this.floatText(this.game.w / 2, this.meterBox.y + this.meterBox.h + 30, 'The feast begins!', PALETTE.gold, { size: 22, dur: 1.6 });
    });
  }

  _serve(id) {
    const f = this.feast;
    if (!f || !f.on || this.failed || this.finale) return;
    const A = ACTIONS[id];
    if (f.cd[id] > 0 || f.gcd > 0) {
      audio.playTick(0.03);
      return;
    }
    f.cd[id] = A.cd;
    f.gcd = GLOBAL_CD;
    f.n[id]++;
    f.warmth = Math.min(100, f.warmth + A.warmth);
    f.target = clamp(f.target + A.mod, 0.06, 1.1);
    f.vel += A.kick;
    f.pulse = 1;
    const { w } = this.game;
    // a guest reacts
    const present = this.guests.filter((G) => !G.gone);
    const G = present[(f.n.wine + f.n.food * 2 + f.n.read * 3) % present.length];
    const lines = {
      wine: ['A pure cup of rich Canary!', 'To friendship!', 'Ah, that warms the heart.'],
      food: ['An olive, capers, some better salad…', 'More mutton, please!', 'Digestive cheese and fruit!'],
      read: ['Read us a piece of Virgil!', 'Livy, now: a better book.', 'Tacitus! Hush, everyone.'],
    }[id];
    G.bubble = { text: lines[f.n[id] % lines.length], t: 0, dur: 1.8 };
    if (id === 'wine') {
      audio.playPour();
      this._burstAt('decanter', '#F2C45A');
    } else if (id === 'food') {
      audio.playBubble();
      this.after(0.1, () => audio.playLadleTap());
      this._burstAt('mutton', '#E6DCC8');
    } else {
      audio.playPageTurn();
      this._burstAt('book', '#FFF3D0');
    }
    this.floatText(w / 2, this.meterBox.y + this.meterBox.h + 40, `+${A.warmth} warmth`, PALETTE.gold, { size: 17, dur: 1 });
  }

  _burstAt(kind, color) {
    for (const R of this.rows) {
      const p = R.props.find((q) => q.kind === kind);
      if (p) {
        this.particles.burst(p.x, R.T + R.d * 0.3, 14, { kind: 'spark', speed: 90, life: 0.9, size: 2, color, drag: 2, gravity: -40 });
        return;
      }
    }
  }

  _updateFeast(dt) {
    const f = this.feast;
    if (!f) return;
    f.pulse = Math.max(0, f.pulse - dt * 2);
    for (const k of Object.keys(f.cd)) f.cd[k] = Math.max(0, f.cd[k] - dt);
    f.gcd = Math.max(0, f.gcd - dt);
    // the needle: a damped spring toward its target, so Canary overshoots
    f.target = Math.max(0.06, f.target - MOD_DRIFT * dt * (f.on ? 1 : 0));
    const acc = 22 * (f.target - f.mod) - 5.2 * f.vel;
    f.vel += acc * dt;
    f.mod = clamp(f.mod + f.vel * dt, 0, 1.15);
    f.peak = Math.max(f.peak, f.mod);
    if (f.on && !this.failed && !this.finale) {
      f.time -= dt;
      // judge the table before the warmth ebbs this frame, so a serve that fills it wins
      const full = f.warmth >= 100;
      f.warmth = Math.max(0, f.warmth - WARMTH_DECAY * dt);
      if (f.mod >= RED_LINE) {
        this.failChapter({
          line: '“Nor shall our cups make any guilty men”… but ours did.',
          sub: 'The Canary flowed faster than the talk and the needle crossed the red line. Sup free, but moderately: read Virgil or Livy when the needle climbs.',
          x: this.game.w / 2, y: this.rows[0].T - 40,
        });
      } else if (full) {
        f.warmth = 100;
        this._startFinale();
      } else if (f.time <= 0) {
        this.failChapter({
          line: 'The candles guttered before the company grew warm…',
          sub: 'Moderation is not abstinence: a cup of Canary, shared between plates and pages, is part of the feast.',
          x: this.game.w / 2, y: this.rows[0].T - 40,
        });
      }
      // forgiven: wronged friends warm to you again as the feast catches
      if (f.warmth > 55) for (const G of this.guests) if (G.wronged && G.hurt > 0 && !G.forgiven) {
        G.forgiven = true;
        G.bubble = { text: 'Oh, very well. Pass the cheese, and all is forgiven.', t: 0, dur: 2.6 };
      }
      if (f.mod > GOLD_LINE && Math.random() < dt * 3) {
        audio.playTick(0.02 + (f.mod - GOLD_LINE) * 0.1);
      }
    }
    this._syncDock();
  }

  /* ======================================================================
     Finale
     ====================================================================== */
  _startFinale() {
    const f = this.feast;
    f.on = false;
    this.phase = 'finale';
    this.finale = { t: 0, spawn: 0, dust: [], said: false, done: false, links: 0 };
    this.dock?.classList.add('is-leaving');
    audio.playSwell();
    this.game.strip.setGoal('The feast is complete');
    this.game.strip.setProgress(0.95);
    this.after(0.6, () => this.showBanner(WHITMAN, { sub: 'Walt Whitman, “Song of Myself”', dur: 7.5, accent: PALETTE.gold }));
    const secs = Math.round(FEAST_SECONDS - f.time);
    this.saveStats({
      spies: this.spiesOut, wronged: this.wronged, heard: this.heard, wine: f.n.wine, food: f.n.food, read: f.n.read,
      peak: Math.round(Math.min(1, f.peak) * 100), secs,
    });
    this.setNote(
      `You heard ${this.heard} line${this.heard === 1 ? '' : 's'} of table-talk and unmasked Pooley and Parrot` +
      (this.wronged ? `, though ${this.guests.filter((G) => G.wronged).map((G) => G.name.replace('The ', 'the ')).join(' and ')} felt the sting of a false accusation before forgiving you. ` : ' without wronging a single friend. ') +
      `Then the table warmed to 100% in ${secs} seconds: ${f.n.wine} cup${f.n.wine === 1 ? '' : 's'} of Canary, ${f.n.food} plate${f.n.food === 1 ? '' : 's'} of cates and ${f.n.read} reading${f.n.read === 1 ? '' : 's'} from Virgil and Livy, the needle peaking at ${Math.round(Math.min(1, f.peak) * 100)}% and never crossing the red. ` +
      'Every atom belonging to the feast belonged to everyone at it.',
    );
  }

  _updateFinale(dt) {
    const F = this.finale;
    F.t += dt;
    const { w, h } = this.game;
    // stardust lifting off the dissolving table, each mote bound for a realm-star
    if (F.t > 0.4 && F.t < 4.2) {
      F.spawn += dt * 90;
      while (F.spawn > 1) {
        F.spawn--;
        const R = this.rows[(Math.random() * this.rows.length) | 0];
        const k = F.dust.length % 5;
        const sx = lerp(R.x0, R.x1, Math.random()), sy = R.T - Math.random() * 90 * R.s + R.d * Math.random();
        const S = this.stars5[k];
        F.dust.push({ x: sx, y: sy, sx, sy, tx: S.x, ty: S.y, k, u: 0, dur: 1.4 + Math.random() * 1.2, cx: lerp(sx, S.x, 0.5) + (Math.random() - 0.5) * w * 0.3, cy: Math.min(sy, S.y) - h * (0.05 + Math.random() * 0.15) });
      }
    }
    for (let i = F.dust.length - 1; i >= 0; i--) {
      const d = F.dust[i];
      d.u += dt / d.dur;
      const u = Ease.inOutSine(Math.min(1, d.u));
      const a = 1 - u;
      d.x = a * a * d.sx + 2 * a * u * d.cx + u * u * d.tx;
      d.y = a * a * d.sy + 2 * a * u * d.cy + u * u * d.ty;
      if (d.u >= 1) {
        const S = this.stars5[d.k];
        if (!S.arrived) {
          S.arrived = true;
          audio.playChime([0, 2, 4, 5, 7][d.k], { gain: 0.07, force: true, octave: 1 });
          this.particles.burst(S.x, S.y, 16, { kind: 'spark', speed: 90, life: 1.2, size: 2, color: PALETTE.goldLight, drag: 1.8 });
        }
        d.dead = true;
      }
    }
    F.dust = F.dust.filter((d) => !d.dead);
    for (const S of this.stars5) if (S.arrived) S.lit = Math.min(1, S.lit + dt * 1.2);
    F.links = Math.min(5, F.links + (this.stars5.every((S) => S.lit > 0.5) ? dt * 1.6 : 0));
    if (F.t > 7.2 && !F.done) {
      F.done = true;
      this._complete();
    }
  }

  _complete() {
    if (this.completed || this.failed) return;
    const g = this.game;
    this.completed = true;
    if (g._attempts) g._attempts.supper = 0;
    audio.playSuccessChord();
    g.strip.setProgress(1);
    g.strip.setGoal('Virtue collected: Connection · the Atlas is complete');
    g.completeLevel(meta.id);
    this.after(1.2, async () => {
      const choice = await openReflectionCard(g);
      if (g.scene !== this) return;
      g.goToHub();
      if (choice === 'codex') setTimeout(() => g.codex.open('asteroid'), 900);
    });
  }

  /* ======================================================================
     Input
     ====================================================================== */
  _guestAt(x, y) {
    for (const G of this.guests) {
      if (G.gone) continue;
      const { x: gx, T, s } = G.seat;
      const half = (this.seatW * (G.seat.row === 0 && this.narrow ? 0.88 : 1)) * 0.46;
      if (x > gx - half && x < gx + half && y > T - 96 * s && y < T + 22 * s) return G.i;
    }
    return -1;
  }

  onPointerMove(x, y) {
    const i = this.phase === 'A' ? this._guestAt(x, y) : -1;
    this.hover = i;
    this.game.setCursor(i >= 0 ? 'pointer' : 'default');
  }

  onPointerDown(x, y) {
    if (this.phase !== 'A') return;
    const i = this._guestAt(x, y);
    if (i < 0) return;
    if (i === this.sel) this._listen();
    else {
      this._select(i);
      this._listen();
    }
  }

  onKeyDown(e) {
    if (e.code === 'Escape') { this.game.goToHub(); return true; }
    if (this.completed || this.finale) return e.code === 'Space';
    if (e.repeat) return e.code === 'Space';
    if (this.phase === 'A') {
      const present = this.guests.filter((G) => !G.gone).map((G) => G.i);
      if (e.code === 'ArrowRight' || e.code === 'KeyD' || e.code === 'ArrowLeft' || e.code === 'KeyA') {
        const dir = e.code === 'ArrowRight' || e.code === 'KeyD' ? 1 : -1;
        let k = present.indexOf(this.sel);
        k = k < 0 ? (dir > 0 ? 0 : present.length - 1) : (k + dir + present.length) % present.length;
        this._select(present[k]);
        return true;
      }
      const m = /^(?:Digit|Numpad)([1-7])$/.exec(e.code);
      if (m) {
        const i = Number(m[1]) - 1;
        if (!this.guests[i].gone) this._select(i);
        return true;
      }
      if (e.code === 'Space' || e.code === 'Enter') {
        if (this.sel < 0) this._select(present[0]);
        this._listen();
        return true;
      }
      if (e.code === 'KeyX') { this._dismiss(); return true; }
    } else if (this.phase === 'B') {
      const m = /^(?:Digit|Numpad)([1-3])$/.exec(e.code);
      if (m) {
        this._serve(['wine', 'food', 'read'][Number(m[1]) - 1]);
        return true;
      }
    }
    return e.code === 'Space';
  }

  /* ======================================================================
     Update
     ====================================================================== */
  update(dt) {
    this.t += dt;
    const g = this.game;
    this.chill = Math.max(0, this.chill - dt * 0.35);
    this.candleDip = Math.max(0, this.candleDip - dt * 0.6);
    for (const G of this.guests) {
      G.sel = damp(G.sel, G.i === this.sel ? 1 : G.i === this.hover ? 0.5 : 0, 10, dt);
      if (G.bubble) { G.bubble.t += dt; if (G.bubble.t > G.bubble.dur) G.bubble = null; }
      if (G.hurt > 0 && G.forgiven) G.hurt = Math.max(0, G.hurt - dt * 0.6);
      if (G.leave > 0) G.leave = Math.min(1, G.leave + dt * 0.45);
      if (G.gone) G.reveal = Math.min(1, G.reveal + dt * 2);
    }
    if (this.phase === 'A') {
      g.strip.setGoal(this._goalA());
      g.strip.setProgress(this.spiesOut * 0.22);
    }
    if (this.feast) this._updateFeast(dt);
    if (this.feast && this.phase === 'B' && !this.failed) {
      const f = this.feast;
      g.strip.setGoal(f.on ? `Warmth ${Math.round(f.warmth)}% · keep the needle out of the red · ${Math.max(0, Math.ceil(f.time))}s left` : 'Sup free, but moderately');
      g.strip.setProgress(0.5 + (f.warmth / 100) * 0.45);
    }
    if (this.finale) this._updateFinale(dt);
    // embers from the candles
    if (Math.random() < dt * 8) {
      const R = this.rows[(Math.random() * this.rows.length) | 0];
      const cs = R.props.filter((p) => p.kind === 'candle');
      const p = cs[(Math.random() * cs.length) | 0];
      if (p) this.particles.emit({ kind: 'ember', x: p.x + (Math.random() - 0.5) * 4, y: R.T - 54 * R.s, vx: (Math.random() - 0.5) * 8, vy: -20 - Math.random() * 20, max: 1.4, size: 1.4, color: '#FFC870', drag: 0.4 });
    }
    this.updateInfra(dt);
  }

  /* ======================================================================
     Render
     ====================================================================== */
  render(ctx) {
    const { w, h } = this.game;
    const t = this.t;
    const F = this.finale;
    const dissolve = F ? Ease.inOutSine(clamp((F.t - 0.6) / 3)) : 0;
    ctx.drawImage(this.bg.c, 0, 0, w, h);
    // twinkling stars; brighter as the table dissolves
    for (const s of this.twinkles) {
      const a = (0.3 + 0.5 * (0.5 + 0.5 * Math.sin(t * 1.5 + s.ph))) * (1 + dissolve * 0.6);
      drawSparkle(ctx, s.x, s.y, s.r * 1.5, '#FFF1D6', Math.min(1, a), s.ph);
    }
    this._renderConstellation(ctx);

    ctx.save();
    ctx.globalAlpha = 1 - dissolve;
    if (1 - dissolve > 0.01) {
      for (const R of this.rows) {
        for (const id of R.ids) this._drawChair(ctx, this.guests[id]);
        for (const id of R.ids) this._drawGuest(ctx, this.guests[id], 'body');
        this._drawTable(ctx, R);
        for (const id of R.ids) this._drawGuest(ctx, this.guests[id], 'hands');
        this._drawProps(ctx, R);
      }
    }
    ctx.restore();
    // a chill falls over the table after a false accusation
    if (this.chill > 0.01) {
      ctx.fillStyle = rgba('#3B426B', this.chill * 0.22);
      ctx.fillRect(0, 0, w, h);
    }
    if (F) this._renderDust(ctx);
    this.particles.render(ctx);
    this._renderBubbles(ctx);
    this._renderStatus(ctx);
    this._renderMeters(ctx);
    this.renderFloaters(ctx);
    this.renderBanner(ctx);
  }

  _renderConstellation(ctx) {
    const S5 = this.stars5;
    if (!this.finale) return;
    const F = this.finale;
    const keys = ['asteroid', 'joradighi', 'labyrinth', 'kitchen', 'supper'];
    const names = ['Care', 'Courage', 'Insight', 'Transformation', 'Connection'];
    const r = this.narrow ? 19 : 28;
    ctx.save();
    ctx.lineCap = 'round';
    // the lines join one by one, then close the ring
    const order = [0, 1, 2, 3, 4, 0];
    for (let k = 0; k < 5; k++) {
      const p = clamp(F.links - k);
      if (p <= 0) continue;
      const A = S5[order[k]], B = S5[order[k + 1]];
      const x1 = lerp(A.x, B.x, p), y1 = lerp(A.y, B.y, p);
      ctx.strokeStyle = rgba(PALETTE.goldLight, 0.35);
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(x1, y1); ctx.stroke();
      ctx.strokeStyle = rgba('#FFF3D0', 0.9);
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(x1, y1); ctx.stroke();
    }
    S5.forEach((S, k) => {
      if (S.lit <= 0) return;
      const a = Ease.outCubic(S.lit);
      drawGlow(ctx, S.x, S.y, r * 3.2, PALETTE.gold, 0.55 * a);
      ctx.globalAlpha = a;
      ctx.fillStyle = PALETTE.cream;
      ctx.beginPath(); ctx.arc(S.x, S.y, r * (0.8 + 0.2 * a), 0, TAU); ctx.fill();
      drawEmblem(ctx, keys[k], S.x, S.y, r * 0.8, this.t);
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(S.x, S.y, r * (0.8 + 0.2 * a), 0, TAU); ctx.stroke();
      ctx.font = `700 ${this.narrow ? 11 : 14}px ${FONTS.display}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#FFF3D0';
      ctx.fillText(names[k], S.x, S.y + r + (this.narrow ? 14 : 20));
      ctx.globalAlpha = 1;
    });
    ctx.restore();
  }

  _renderDust(ctx) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const d of this.finale.dust) {
      drawGlow(ctx, d.x, d.y, 9, '#F7C96A', 0.5);
      ctx.fillStyle = '#FFF1C8';
      ctx.fillRect(d.x - 1, d.y - 1, 2, 2);
    }
    ctx.restore();
  }

  /* ---------- the table ---------- */
  _drawTable(ctx, R) {
    const { T, d, apron, x0, x1, s } = R;
    // turned Jacobean legs
    ctx.save();
    for (const lx of [x0 + 18 * s, x1 - 18 * s, (x0 + x1) / 2]) {
      const top = T + d + apron * 0.5, bot = R.legY;
      ctx.fillStyle = '#4A2C1C';
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 1;
      ctx.beginPath();
      const lw = 5 * s;
      ctx.moveTo(lx - lw, top);
      ctx.bezierCurveTo(lx - lw * 2.2, top + (bot - top) * 0.3, lx - lw * 2.2, top + (bot - top) * 0.55, lx - lw, top + (bot - top) * 0.7);
      ctx.lineTo(lx - lw * 0.8, bot);
      ctx.lineTo(lx + lw * 0.8, bot);
      ctx.lineTo(lx + lw, top + (bot - top) * 0.7);
      ctx.bezierCurveTo(lx + lw * 2.2, top + (bot - top) * 0.55, lx + lw * 2.2, top + (bot - top) * 0.3, lx + lw, top);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    // oak top and apron
    ctx.fillStyle = '#6B3F26';
    ctx.fillRect(x0, T, x1 - x0, d + apron);
    // linen cloth: top surface
    const cloth = ctx.createLinearGradient(0, T, 0, T + d);
    cloth.addColorStop(0, '#E9DFCB');
    cloth.addColorStop(1, '#FBF6EA');
    ctx.fillStyle = cloth;
    ctx.beginPath();
    ctx.moveTo(x0 + 6 * s, T);
    ctx.lineTo(x1 - 6 * s, T);
    ctx.lineTo(x1, T + d);
    ctx.lineTo(x0, T + d);
    ctx.closePath();
    ctx.fill();
    // the cloth's draped front with a scalloped hem
    const hemY = T + d + apron * 0.7;
    ctx.fillStyle = '#F4ECDC';
    ctx.beginPath();
    ctx.moveTo(x0, T + d);
    ctx.lineTo(x1, T + d);
    ctx.lineTo(x1, hemY);
    const n = Math.max(6, Math.round((x1 - x0) / (26 * s)));
    for (let k = n; k > 0; k--) {
      const xa = x0 + ((x1 - x0) * k) / n, xb = x0 + ((x1 - x0) * (k - 1)) / n;
      ctx.quadraticCurveTo((xa + xb) / 2, hemY + 6 * s, xb, hemY);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rgba(PALETTE.ink, 0.35);
    ctx.lineWidth = 1;
    ctx.stroke();
    // soft folds
    ctx.strokeStyle = 'rgba(160,140,110,0.25)';
    for (let k = 1; k < n; k++) {
      const xx = x0 + ((x1 - x0) * k) / n;
      ctx.beginPath(); ctx.moveTo(xx, T + d + 2); ctx.lineTo(xx, hemY + 4 * s); ctx.stroke();
    }
    // embroidered gold runner
    ctx.strokeStyle = rgba(PALETTE.gold, 0.7);
    ctx.lineWidth = Math.max(1, 1.4 * s);
    ctx.beginPath(); ctx.moveTo(x0 + 4, T + d + 4 * s); ctx.lineTo(x1 - 4, T + d + 4 * s); ctx.stroke();
    inkStroke(ctx, wobblyLine(x0, T + d, x1, T + d, 3 + R.T, 20, 0.8), { width: 1.4, color: PALETTE.ink, alpha: 0.55, taper: 0.2 });
    ctx.restore();
  }

  _drawChair(ctx, G) {
    const { x, T, s } = G.seat;
    ctx.save();
    ctx.translate(x, T);
    ctx.scale(s, s);
    const tall = G.id === 'hatimi' ? 1.05 : 1;
    ctx.fillStyle = '#5C3824';
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1.1;
    // carved cresting and back
    ctx.beginPath();
    ctx.moveTo(-24, 0);
    ctx.lineTo(-24, -74 * tall);
    ctx.quadraticCurveTo(0, -90 * tall, 24, -74 * tall);
    ctx.lineTo(24, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#7A4C30';
    ctx.beginPath();
    ctx.moveTo(-17, -6);
    ctx.lineTo(-17, -66 * tall);
    ctx.quadraticCurveTo(0, -78 * tall, 17, -66 * tall);
    ctx.lineTo(17, -6);
    ctx.closePath();
    ctx.fill();
    // finials
    ctx.fillStyle = '#8A5A36';
    for (const fx of [-24, 24]) {
      ctx.beginPath(); ctx.arc(fx, -78 * tall, 3.6, 0, TAU); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  _drawProps(ctx, R) {
    const { T, d, s } = R;
    const t = this.t;
    const dip = 1 - this.candleDip * 0.5;
    for (const p of R.props) {
      const y = T + d * 0.55;
      if (p.kind === 'candle') drawCandle(ctx, p.x, y, s, t + p.x * 0.01, dip, this.feast?.pulse || 0);
      else if (p.kind === 'decanter') drawDecanter(ctx, p.x, y, s, t, this.feast);
      else if (p.kind === 'book') drawBook(ctx, p.x, y, s, t);
      else drawPlatter(ctx, p.x, y, s, p.kind);
    }
  }

  /* ---------- guests ---------- */
  _drawGuest(ctx, G, pass) {
    if (G.leave >= 1) return;
    const { x, T, s } = G.seat;
    const t = this.t + G.i * 1.3;
    const talk = G.bubble && G.bubble.t < G.bubble.dur - 0.4 ? 1 : 0;
    const hurt = G.hurt;
    const lv = G.leave;
    // dismissed informers rise, then slink out sideways
    const ox = lv > 0 ? G.leaveDir * Ease.inQuad(clamp((lv - 0.2) / 0.8)) * this.game.w * 0.7 : 0;
    const oy = lv > 0 ? -Ease.outCubic(clamp(lv / 0.25)) * 14 * s : 0;
    ctx.save();
    ctx.translate(ox, oy);
    if (pass === 'body' && G.sel > 0.02 && !G.gone) {
      drawGlow(ctx, x, T - 46 * s, 60 * s, PALETTE.gold, 0.45 * G.sel);
    }
    const st = { t, talk, hurt, pass, shifty: !!G.spy && !G.gone, sel: G.sel, leaving: lv };
    if (hurt > 0.01 && pass === 'body') {
      // a wronged friend loses colour: paint once into a buffer, then grey it in one filtered blit
      // (a canvas filter on every stroke of the bust costs a whole frame on software canvases)
      this._drawGreyed(ctx, x, T, s, hurt, (c) => this._drawBust(c, G, x, T, s, st, pass, t));
    } else {
      this._drawBust(ctx, G, x, T, s, st, pass, t);
    }
    ctx.restore();
    this._drawGuestPlate(ctx, G, pass, x, T, s, lv, ox, oy);
  }

  _drawGreyed(ctx, x, T, s, hurt, paint) {
    const m = ctx.getTransform();
    const k = Math.hypot(m.a, m.b);
    const bx = x - 100 * s, by = T - 170 * s, bw = 200 * s, bh = 215 * s;
    const W = Math.ceil(bw * k), H = Math.ceil(bh * k);
    if (!this._grey) this._grey = document.createElement('canvas');
    const cv = this._grey;
    if (cv.width < W || cv.height < H) { cv.width = Math.max(cv.width, W); cv.height = Math.max(cv.height, H); }
    const c = cv.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, W, H);
    c.setTransform(k, 0, 0, k, -bx * k, -by * k);
    paint(c);
    ctx.save();
    ctx.filter = `grayscale(${Math.round(hurt * 70)}%)`;
    ctx.drawImage(cv, 0, 0, W, H, bx, by, bw, bh);
    ctx.restore();
  }

  _drawBust(ctx, G, x, T, s, st, pass, t) {
    switch (G.id) {
      case 'prince': drawPrinceAndFox(ctx, x, T, s, st); break;
      case 'khoka': drawKhokaBust(ctx, x, T, s, st); break;
      case 'empress': drawEmpressBust(ctx, x, T, s, st); break;
      case 'jena': drawJenaBust(ctx, x, T, s, st); break;
      case 'pooley': drawPooleyBust(ctx, x, T, s, st); break;
      case 'parrot': drawParrotBust(ctx, x, T, s, st); break;
      case 'hatimi':
        if (pass === 'body') {
          drawHatimi(ctx, x + 6 * s, T + 4 * s, s * 0.9, { t, pull: Math.sin(t * 0.7) * 0.15, settled: 1, walk: 0 });
        }
        break;
      default: break;
    }
  }

  _drawGuestPlate(ctx, G, pass, x, T, s, lv, ox, oy) {
    ctx.save();
    ctx.translate(ox, oy);
    // name plate revealing the informer as he leaves
    if (pass === 'hands' && G.gone && G.reveal > 0) {
      ctx.globalAlpha = G.reveal * (1 - clamp((lv - 0.7) / 0.3));
      ctx.font = `700 ${Math.round(clamp(11 * s, 11, 16))}px ${FONTS.ui}`;
      ctx.textAlign = 'center';
      const text = `${GUESTS[G.i].reveal.toUpperCase()} · INFORMER`;
      const tw = ctx.measureText(text).width + 16;
      ctx.fillStyle = 'rgba(122,42,51,0.92)';
      roundRect(ctx, x - tw / 2, T - 112 * s, tw, 22, 11);
      ctx.fill();
      ctx.fillStyle = '#FFF3E6';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, x, T - 112 * s + 11);
    }
    ctx.restore();
  }

  _renderBubbles(ctx) {
    if (this.finale) return;
    const size = this.narrow ? 13 : 15;
    const maxW = this.narrow ? 170 : 240;
    for (const G of this.guests) {
      const b = G.bubble;
      if (!b || G.leave >= 0.6) continue;
      const a = Math.min(1, b.t * 5) * (1 - clamp((b.t - b.dur + 0.35) / 0.35));
      const { x, T, s } = G.seat;
      const top = G.id === 'hatimi' ? 70 : G.id === 'prince' ? 66 : 78;
      this.drawBubble(ctx, x, T - top * s, b.text, { alpha: a, size, maxW, tone: G.wronged ? '#7A2A33' : G.tone });
    }
  }

  _renderStatus(ctx) {
    if (this.phase !== 'A' && this.phase !== 'A-done') return;
    const x = 16, y = this.narrow ? 76 : 78, W = 190, H = 58;
    ctx.save();
    ctx.fillStyle = 'rgba(255,253,247,0.88)';
    ctx.strokeStyle = this.chill > 0 ? rgba(PALETTE.rose, 0.4 + this.chill * 0.6) : rgba(PALETTE.ink, 0.15);
    ctx.lineWidth = this.chill > 0 ? 2 : 1;
    roundRect(ctx, x, y, W, H, 12);
    ctx.fill();
    ctx.stroke();
    ctx.textBaseline = 'middle';
    ctx.font = `700 10px ${FONTS.ui}`;
    ctx.fillStyle = rgba(PALETTE.ink, 0.6);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '1.5px';
    ctx.fillText('INFORMERS', x + 12, y + 18);
    ctx.fillText('WRONGED', x + 12, y + 41);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    for (let k = 0; k < 2; k++) {
      // a quill crossed out for each informer caught
      const cx = x + 112 + k * 28, cy = y + 18;
      const on = k < this.spiesOut;
      ctx.strokeStyle = on ? '#8A6420' : 'rgba(44,42,41,0.3)';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(cx - 7, cy + 6); ctx.quadraticCurveTo(cx, cy - 2, cx + 7, cy - 7); ctx.stroke();
      ctx.fillStyle = on ? PALETTE.gold : 'rgba(44,42,41,0.08)';
      ctx.beginPath(); ctx.ellipse(cx + 3, cy - 3, 6, 2.2, -0.7, 0, TAU); ctx.fill();
      if (on) {
        ctx.strokeStyle = PALETTE.rose;
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(cx - 8, cy - 8); ctx.lineTo(cx + 8, cy + 8); ctx.stroke();
      }
    }
    for (let k = 0; k < MAX_WRONGED; k++) {
      const cx = x + 112 + k * 28, cy = y + 41;
      const on = k < this.wronged;
      ctx.beginPath();
      ctx.arc(cx, cy, 7, 0, TAU);
      ctx.fillStyle = on ? PALETTE.rose : 'rgba(44,42,41,0.08)';
      ctx.fill();
      ctx.strokeStyle = on ? '#7A2A33' : 'rgba(44,42,41,0.3)';
      ctx.lineWidth = 1;
      ctx.stroke();
      if (!on && k === this.wronged && this.wronged > 0) {
        ctx.strokeStyle = rgba(PALETTE.rose, 0.5 + 0.5 * Math.sin(this.t * 8));
        ctx.beginPath(); ctx.arc(cx, cy, 9.5, 0, TAU); ctx.stroke();
      }
    }
    ctx.restore();
  }

  _renderMeters(ctx) {
    const f = this.feast;
    if (!f || this.finale) return;
    const a = f.on ? 1 : clamp((this.t - (this.feastShownAt ??= this.t)) / 0.6);
    const B = this.meterBox;
    const narrow = this.narrow;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(255,251,240,0.93)';
    ctx.strokeStyle = f.mod > GOLD_LINE ? rgba(PALETTE.rose, 0.35 + 0.4 * (0.5 + 0.5 * Math.sin(this.t * 10))) : rgba(PALETTE.gold, 0.55);
    ctx.lineWidth = 1.5;
    roundRect(ctx, B.x, B.y, B.w, B.h, 14);
    ctx.fill();
    ctx.stroke();
    const timerR = narrow ? 24 : 30;
    const tx = B.x + B.w - timerR - 14, ty = B.y + B.h / 2;
    const barX = B.x + 16, barW = tx - timerR - 18 - barX;
    ctx.textBaseline = 'middle';
    // Warmth / Mirth
    const y1 = B.y + (narrow ? 26 : 26);
    ctx.font = `700 10px ${FONTS.ui}`;
    ctx.fillStyle = rgba(PALETTE.ink, 0.62);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '1.4px';
    ctx.fillText('WARMTH · MIRTH', barX, y1 - 12);
    ctx.fillText('MODERATION', barX, y1 + 30);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    ctx.textAlign = 'right';
    ctx.font = `700 12px ${FONTS.ui}`;
    ctx.fillStyle = '#8A5A1E';
    ctx.fillText(`${Math.round(f.warmth)}%`, barX + barW, y1 - 12);
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(44,42,41,0.1)';
    roundRect(ctx, barX, y1, barW, 11, 6);
    ctx.fill();
    const wf = f.warmth / 100;
    const wg = ctx.createLinearGradient(barX, 0, barX + barW, 0);
    wg.addColorStop(0, '#E9B949');
    wg.addColorStop(1, '#E2733A');
    ctx.fillStyle = wg;
    roundRect(ctx, barX, y1, Math.max(11, barW * wf), 11, 6);
    ctx.fill();
    drawGlow(ctx, barX + barW * wf, y1 + 5, 16 + f.pulse * 12, '#FFB24A', 0.6);
    // Moderation needle on a zoned track
    const y2 = y1 + 42;
    const zones = [[0, GOLD_LINE, '#8FB59A'], [GOLD_LINE, RED_LINE, '#E7C27A'], [RED_LINE, 1, '#D9606A']];
    for (const [z0, z1, col] of zones) {
      ctx.fillStyle = col;
      ctx.fillRect(barX + barW * z0, y2, barW * (z1 - z0), 10);
    }
    ctx.strokeStyle = rgba(PALETTE.ink, 0.35);
    ctx.lineWidth = 1;
    ctx.strokeRect(barX, y2, barW, 10);
    // the red line
    const rx = barX + barW * RED_LINE;
    ctx.strokeStyle = '#8E1F2A';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(rx, y2 - 6); ctx.lineTo(rx, y2 + 16); ctx.stroke();
    ctx.font = `700 9px ${FONTS.ui}`;
    ctx.fillStyle = '#8E1F2A';
    ctx.textAlign = 'center';
    ctx.fillText(narrow ? 'EXCESS' : 'EXCESS · GUILTY', Math.min(rx + (barX + barW - rx) / 2, barX + barW - 30), y2 - 8);
    ctx.textAlign = 'left';
    const nx = barX + barW * clamp(f.mod, 0, 1.02);
    ctx.fillStyle = PALETTE.ink;
    ctx.beginPath();
    ctx.moveTo(nx, y2 + 13);
    ctx.lineTo(nx - 6, y2 + 22);
    ctx.lineTo(nx + 6, y2 + 22);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(nx, y2 - 4); ctx.lineTo(nx, y2 + 14); ctx.stroke();
    // the candle-clock
    const frac = clamp(f.time / FEAST_SECONDS);
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(44,42,41,0.1)';
    ctx.beginPath(); ctx.arc(tx, ty, timerR, 0, TAU); ctx.stroke();
    ctx.strokeStyle = frac < 0.25 ? PALETTE.rose : PALETTE.gold;
    ctx.beginPath(); ctx.arc(tx, ty, timerR, -Math.PI / 2, -Math.PI / 2 + TAU * frac); ctx.stroke();
    ctx.fillStyle = PALETTE.ink;
    ctx.textAlign = 'center';
    ctx.font = `700 ${narrow ? 14 : 17}px ${FONTS.display}`;
    ctx.fillText(`${Math.max(0, Math.ceil(f.time))}`, tx, ty - 3);
    ctx.font = `600 9px ${FONTS.ui}`;
    ctx.fillStyle = rgba(PALETTE.ink, 0.6);
    ctx.fillText('SEC', tx, ty + 11);
    ctx.restore();
  }
}

/* ==========================================================================
   Table props
   ========================================================================== */
function drawCandle(ctx, x, y, s, t, dip, pulse) {
  const h = 34 * s;
  // brass candlestick
  ctx.fillStyle = '#C9963F';
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(x, y, 8 * s, 2.6 * s, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillRect(x - 1.6 * s, y - 12 * s, 3.2 * s, 12 * s);
  ctx.beginPath();
  ctx.ellipse(x, y - 12 * s, 5 * s, 1.6 * s, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  // taper
  ctx.fillStyle = '#F6EEDC';
  ctx.fillRect(x - 2.4 * s, y - 12 * s - h * 0.62, 4.8 * s, h * 0.62);
  ctx.strokeRect(x - 2.4 * s, y - 12 * s - h * 0.62, 4.8 * s, h * 0.62);
  // flame
  const fy = y - 12 * s - h * 0.62;
  const flick = 1 + 0.12 * Math.sin(t * 13) + 0.08 * Math.sin(t * 7.3);
  const fh = 9 * s * flick * dip;
  drawGlow(ctx, x, fy - fh * 0.5, (30 + pulse * 10) * s * dip, '#FFB24A', 0.55 * dip);
  ctx.fillStyle = '#FFD27A';
  ctx.beginPath();
  ctx.moveTo(x, fy - fh);
  ctx.quadraticCurveTo(x + 3.2 * s, fy - fh * 0.3, x, fy);
  ctx.quadraticCurveTo(x - 3.2 * s, fy - fh * 0.3, x, fy - fh);
  ctx.fill();
  ctx.fillStyle = '#FFF6DE';
  ctx.beginPath();
  ctx.ellipse(x, fy - fh * 0.32, 1.1 * s, 2.2 * s * flick, 0, 0, TAU);
  ctx.fill();
}

function drawDecanter(ctx, x, y, s, t, feast) {
  // the glowing Canary wine decanter, with two goblets
  const glow = 0.5 + 0.15 * Math.sin(t * 2) + (feast?.pulse || 0) * 0.4;
  drawGlow(ctx, x, y - 16 * s, 30 * s, '#F2C45A', glow);
  ctx.save();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1;
  ctx.fillStyle = 'rgba(240,235,220,0.55)';
  ctx.beginPath();
  ctx.moveTo(x - 2.4 * s, y - 34 * s);
  ctx.lineTo(x - 2.4 * s, y - 24 * s);
  ctx.bezierCurveTo(x - 12 * s, y - 20 * s, x - 12 * s, y, x, y);
  ctx.bezierCurveTo(x + 12 * s, y, x + 12 * s, y - 20 * s, x + 2.4 * s, y - 24 * s);
  ctx.lineTo(x + 2.4 * s, y - 34 * s);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // the golden Canary inside
  ctx.save();
  ctx.clip();
  const lvl = feast ? clamp(0.75 - feast.n.wine * 0.07, 0.25, 0.75) : 0.75;
  const wg = ctx.createLinearGradient(0, y - 22 * s, 0, y);
  wg.addColorStop(0, '#F7D27A');
  wg.addColorStop(1, '#D9952E');
  ctx.fillStyle = wg;
  ctx.fillRect(x - 13 * s, y - 22 * s * lvl - 1, 26 * s, 24 * s);
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.beginPath();
  ctx.ellipse(x - 5 * s, y - 12 * s, 1.4 * s, 4 * s, 0.2, 0, TAU);
  ctx.fill();
  // stopper
  ctx.fillStyle = '#C9963F';
  ctx.beginPath();
  ctx.arc(x, y - 36 * s, 3 * s, 0, TAU);
  ctx.fill();
  ctx.stroke();
  // goblets
  for (const gx of [x - 18 * s, x + 18 * s]) {
    ctx.fillStyle = 'rgba(240,235,220,0.5)';
    ctx.beginPath();
    ctx.moveTo(gx - 5 * s, y - 16 * s);
    ctx.lineTo(gx + 5 * s, y - 16 * s);
    ctx.quadraticCurveTo(gx + 5 * s, y - 8 * s, gx, y - 7 * s);
    ctx.quadraticCurveTo(gx - 5 * s, y - 8 * s, gx - 5 * s, y - 16 * s);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#E9B949';
    ctx.beginPath();
    ctx.ellipse(gx, y - 13.5 * s, 4.2 * s, 1.4 * s, 0, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(gx, y - 7 * s);
    ctx.lineTo(gx, y - 1 * s);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(gx, y - 0.5 * s, 3.4 * s, 1.1 * s, 0, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBook(ctx, x, y, s) {
  // an open folio: Virgil, Tacitus, Livy
  ctx.save();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1;
  ctx.fillStyle = '#6E2A1E';
  ctx.beginPath();
  ctx.moveTo(x - 22 * s, y - 2 * s);
  ctx.lineTo(x + 22 * s, y - 2 * s);
  ctx.lineTo(x + 24 * s, y + 3 * s);
  ctx.lineTo(x - 24 * s, y + 3 * s);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#FBF3E2';
    ctx.beginPath();
    ctx.moveTo(x, y - 4 * s);
    ctx.quadraticCurveTo(x + side * 10 * s, y - 9 * s, x + side * 21 * s, y - 6 * s);
    ctx.lineTo(x + side * 21 * s, y + 0.5 * s);
    ctx.quadraticCurveTo(x + side * 10 * s, y - 2.5 * s, x, y + 1 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = rgba(PALETTE.ink, 0.75);
  ctx.font = `700 ${Math.max(5, 3.0 * s)}px ${FONTS.display}`;
  ctx.textAlign = 'center';
  ctx.fillText('VIRGIL', x - 10 * s, y - 3.2 * s);
  ctx.fillText('LIVY', x + 10 * s, y - 3.2 * s);
  ctx.font = `italic 600 ${Math.max(5, 2.8 * s)}px ${FONTS.serif}`;
  ctx.fillText('& Tacitus', x + 10 * s, y - 0.4 * s);
  ctx.restore();
}

function drawPlatter(ctx, x, y, s, kind) {
  ctx.save();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1;
  ctx.fillStyle = '#B9B4AA';
  ctx.beginPath();
  ctx.ellipse(x, y, 17 * s, 5 * s, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#DAD5CA';
  ctx.beginPath();
  ctx.ellipse(x, y - 0.8 * s, 12 * s, 3.4 * s, 0, 0, TAU);
  ctx.fill();
  if (kind === 'mutton') {
    ctx.fillStyle = '#9A4A2C';
    ctx.beginPath();
    ctx.ellipse(x - 2 * s, y - 4 * s, 9 * s, 4.6 * s, -0.1, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#C86A42';
    ctx.beginPath();
    ctx.ellipse(x - 3 * s, y - 5.4 * s, 5 * s, 2 * s, -0.1, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#F4ECDC';
    ctx.fillRect(x + 6 * s, y - 6 * s, 6 * s, 1.8 * s);
    ctx.fillStyle = '#6B8E78';
    for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.arc(x - 10 * s + k * 3 * s, y - 1 * s, 1.4 * s, 0, TAU); ctx.fill(); }
  } else if (kind === 'olives') {
    for (let k = 0; k < 7; k++) {
      ctx.fillStyle = k % 3 ? '#5E6B34' : '#3A2E3A';
      ctx.beginPath();
      ctx.ellipse(x - 8 * s + (k % 4) * 4 * s, y - 2.4 * s - Math.floor(k / 4) * 2.4 * s, 2 * s, 1.5 * s, 0.4, 0, TAU);
      ctx.fill();
    }
    // fruit
    ctx.fillStyle = '#C94C58';
    ctx.beginPath(); ctx.arc(x + 8 * s, y - 4 * s, 3.4 * s, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#E9B949';
    ctx.beginPath(); ctx.arc(x + 3 * s, y - 5.4 * s, 3 * s, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#7C5BA0';
    for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.arc(x + 10 * s + (k % 2) * 2 * s, y - 7 * s - k * 1.4 * s, 1.3 * s, 0, TAU); ctx.fill(); }
  } else {
    // digestive cheese
    ctx.fillStyle = '#F0C75E';
    ctx.beginPath();
    ctx.moveTo(x - 9 * s, y - 2 * s);
    ctx.lineTo(x + 7 * s, y - 2 * s);
    ctx.lineTo(x + 7 * s, y - 8 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#D9A441';
    ctx.beginPath(); ctx.arc(x + 2 * s, y - 4 * s, 1 * s, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

/* ==========================================================================
   Guests - bespoke busts seated behind the table
   (0,0) = the table's back edge under the guest; y up is negative.
   pass 'body' draws everything above the cloth; pass 'hands' the hands on it.
   ========================================================================== */
function face(ctx, hx, hy, st, opts = {}) {
  const { t, talk, hurt, shifty } = st;
  const skin = opts.skin || '#E2B992';
  const look = shifty ? Math.sin(t * 1.7) * 1.6 + Math.sin(t * 4.1) * 0.6 : (opts.look || 0);
  const blink = (Math.sin(t * 0.9 + hx) > 0.985) ? 0.15 : 1;
  ctx.fillStyle = skin;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(hx, hy, opts.rx || 10, opts.ry || 11.5, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  // cheeks
  ctx.fillStyle = rgba(PALETTE.rose, hurt ? 0.1 : 0.28);
  for (const sx of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(hx + sx * 5.6, hy + 3, 2.3, 1.4, 0, 0, TAU);
    ctx.fill();
  }
  // eyes
  ctx.fillStyle = PALETTE.ink;
  for (const sx of [-1, 1]) {
    if (opts.closed) {
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(hx + sx * 3.8 + look, hy - 0.6, 1.6, 0.2, Math.PI - 0.2);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.ellipse(hx + sx * 3.8 + look, hy - 0.8, 1.1, 1.45 * blink, 0, 0, TAU);
      ctx.fill();
    }
  }
  // brows
  ctx.strokeStyle = opts.brow || PALETTE.ink;
  ctx.lineWidth = 1.1;
  for (const sx of [-1, 1]) {
    const tilt = hurt ? sx * -1.6 : shifty ? sx * 1.2 : 0;
    ctx.beginPath();
    ctx.moveTo(hx + sx * 2.2, hy - 4.6 + tilt * 0.4);
    ctx.lineTo(hx + sx * 5.6, hy - 4.6 - tilt * 0.6);
    ctx.stroke();
  }
  // mouth
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1;
  const my = hy + 5;
  if (talk) {
    const open = 0.8 + Math.abs(Math.sin(t * 13)) * 1.6;
    ctx.fillStyle = '#7A2A33';
    ctx.beginPath();
    ctx.ellipse(hx, my, 2.2, open, 0, 0, TAU);
    ctx.fill();
  } else if (hurt) {
    ctx.beginPath();
    ctx.arc(hx, my + 2.2, 2.6, Math.PI * 1.2, Math.PI * 1.8);
    ctx.stroke();
  } else if (shifty) {
    ctx.beginPath();
    ctx.moveTo(hx - 2.4, my);
    ctx.quadraticCurveTo(hx + 0.5, my + 1, hx + 3, my - 1.2);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(hx, my - 1.2, 2.8, Math.PI * 0.18, Math.PI * 0.82);
    ctx.stroke();
  }
}

function torso(ctx, col, opts = {}) {
  const w0 = opts.w0 ?? 23, ws = opts.ws ?? 19, top = opts.top ?? -36;
  ctx.fillStyle = col;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-w0, 2);
  ctx.bezierCurveTo(-w0, top + 14, -ws - 2, top + 3, -ws + 6, top);
  ctx.lineTo(ws - 6, top);
  ctx.bezierCurveTo(ws + 2, top + 3, w0, top + 14, w0, 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function hands(ctx, skin, sleeve, opts = {}) {
  const sp = opts.spread ?? 12;
  for (const sx of [-1, 1]) {
    ctx.fillStyle = sleeve;
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(sx * (sp + 5), -1);
    ctx.lineTo(sx * (sp - 4), -1);
    ctx.lineTo(sx * (sp - 3), 6);
    ctx.lineTo(sx * (sp + 4), 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.ellipse(sx * (sp - 0.5), 8, 4, 2.8, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
  }
}

function bust(ctx, x, y, s, fn) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  fn();
  ctx.restore();
}

/** The Little Prince standing on his chair, and the Fox sitting on the cloth. */
function drawPrinceAndFox(ctx, x, T, s, st) {
  if (st.pass === 'body') {
    drawLittlePrince(ctx, x - 4 * s, T + 14 * s, s * 1.05, { t: st.t, walk: 0, facing: 1, wind: 0.5, lookUp: st.talk ? 0.15 : 0.05, armRaise: st.sel > 0.5 ? 0.25 : 0 });
  } else {
    drawFox(ctx, x + 16 * s, T + 11 * s, s * 0.62, { t: st.t, walk: 0, facing: -1 });
  }
}

/** খোকা: saffron kurta, plumed red turban, toy sword at his side. */
function drawKhokaBust(ctx, x, T, s, st) {
  const skin = '#C98B5E';
  bust(ctx, x, T, s * 0.92, () => {
    const by = Math.sin(st.t * 2) * 0.6;
    if (st.pass === 'hands') { hands(ctx, skin, '#E8A03C', { spread: 11 }); return; }
    ctx.translate(0, by);
    // sword hilt peeking up
    ctx.strokeStyle = '#7A5A2A';
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(18, -6); ctx.lineTo(24, -26); ctx.stroke();
    ctx.fillStyle = '#C9A04A';
    ctx.beginPath(); ctx.arc(24.5, -27.5, 2.4, 0, TAU); ctx.fill();
    torso(ctx, '#E8A03C', { w0: 20, ws: 16, top: -32 });
    // kurta placket and red sash
    ctx.strokeStyle = '#B5731F';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, -32); ctx.lineTo(0, -10); ctx.stroke();
    ctx.fillStyle = '#C8402A';
    ctx.beginPath(); ctx.moveTo(-19, -12); ctx.lineTo(19, -20); ctx.lineTo(19, -15); ctx.lineTo(-19, -7); ctx.closePath(); ctx.fill();
    ctx.fillStyle = skin;
    ctx.fillRect(-3, -38, 6, 7);
    face(ctx, 0, -48, st, { skin, rx: 9.4, ry: 10.6 });
    // pagri (turban) with jewel and plume
    ctx.fillStyle = '#D8492E';
    ctx.strokeStyle = PALETTE.ink;
    ctx.beginPath();
    ctx.ellipse(0, -57.5, 11.5, 6.5, 0, Math.PI, TAU);
    ctx.lineTo(11, -55);
    ctx.quadraticCurveTo(0, -52, -11, -55);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#A8321F';
    for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(0, -52 + k * 0.2, 9 - k * 1.5, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); }
    ctx.fillStyle = '#E9B949';
    ctx.beginPath(); ctx.arc(0, -59, 2.2, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#F6F1E6';
    ctx.lineWidth = 2;
    const sway = Math.sin(st.t * 1.8) * 2;
    ctx.beginPath(); ctx.moveTo(1, -61); ctx.quadraticCurveTo(6 + sway, -72, 12 + sway, -73); ctx.stroke();
  });
}

/** The Empress of the Blazing World: cap of pearls, half-moon of diamonds, starry gown. */
function drawEmpressBust(ctx, x, T, s, st) {
  const skin = '#F1D3B8';
  bust(ctx, x, T, s, () => {
    if (st.pass === 'hands') {
      hands(ctx, skin, '#2F3A6E', { spread: 12 });
      // slim gold sceptre resting on the cloth
      ctx.strokeStyle = '#C9963F';
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(14, 8); ctx.lineTo(30, 2); ctx.stroke();
      drawSparkle(ctx, 31, 1.5, 3.2, '#FFE08A', 1, st.t);
      return;
    }
    // standing lace collar fanned behind the head
    ctx.fillStyle = 'rgba(250,246,238,0.95)';
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-16, -34);
    for (let k = 0; k <= 8; k++) {
      const a = Math.PI + (k / 8) * Math.PI;
      ctx.lineTo(Math.cos(a) * 21, -44 + Math.sin(a) * 18);
    }
    ctx.lineTo(16, -34);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(44,42,41,0.25)';
    for (let k = 1; k < 8; k++) {
      const a = Math.PI + (k / 8) * Math.PI;
      ctx.beginPath(); ctx.moveTo(0, -38); ctx.lineTo(Math.cos(a) * 20, -44 + Math.sin(a) * 17); ctx.stroke();
    }
    torso(ctx, '#2F3A6E', { w0: 24, ws: 19 });
    // gown stars
    const rng = mulberry32(51);
    for (let k = 0; k < 9; k++) drawSparkle(ctx, -17 + rng() * 34, -28 + rng() * 26, 1.6, '#F2D497', 0.9, k);
    // bodice stomacher with pearls
    ctx.fillStyle = '#C9963F';
    ctx.beginPath(); ctx.moveTo(-7, -36); ctx.lineTo(7, -36); ctx.lineTo(0, -4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#FFFDF7';
    for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.arc(0, -32 + k * 6, 1.3, 0, TAU); ctx.fill(); }
    ctx.fillStyle = skin;
    ctx.fillRect(-3, -40, 6, 6);
    // auburn hair framing the face
    ctx.fillStyle = '#7A3A22';
    ctx.beginPath(); ctx.ellipse(0, -52, 12.5, 13, 0, 0, TAU); ctx.fill();
    face(ctx, 0, -50, st, { skin, look: 0.5 });
    // cap of pearls
    ctx.fillStyle = '#F6F1E6';
    ctx.strokeStyle = 'rgba(44,42,41,0.5)';
    for (let k = 0; k < 9; k++) {
      const a = Math.PI * 1.08 + (k / 8) * Math.PI * 0.84;
      ctx.beginPath(); ctx.arc(Math.cos(a) * 11.5, -54 + Math.sin(a) * 9.5, 1.9, 0, TAU); ctx.fill(); ctx.stroke();
    }
    // the half-moon of diamonds
    ctx.fillStyle = '#E8F0FA';
    ctx.strokeStyle = '#6F8FD0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, -66, 6, Math.PI * 0.1, Math.PI * 0.9, true);
    ctx.arc(0, -68.5, 5, Math.PI * 0.85, Math.PI * 0.15, false);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    drawSparkle(ctx, -4, -70, 2.4, '#FFFFFF', 0.6 + 0.4 * Math.sin(st.t * 3), st.t);
    drawSparkle(ctx, 4.5, -69, 2, '#FFFFFF', 0.6 + 0.4 * Math.sin(st.t * 3 + 2), -st.t);
  });
}

/** Jena: green sari with a turmeric-gold border, jasmine in her bun. */
function drawJenaBust(ctx, x, T, s, st) {
  const skin = '#B7825A';
  bust(ctx, x, T, s, () => {
    if (st.pass === 'hands') {
      hands(ctx, skin, '#2F7A5A', { spread: 12 });
      // gold bangles
      ctx.strokeStyle = '#E1A93A';
      ctx.lineWidth = 1.4;
      for (const sx of [-1, 1]) { ctx.beginPath(); ctx.ellipse(sx * 11.5, 5.5, 3.6, 1.3, 0, 0, TAU); ctx.stroke(); }
      return;
    }
    torso(ctx, '#C85A32', { w0: 22, ws: 18 });
    // sari pallu across the shoulder
    ctx.fillStyle = '#2F7A5A';
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-12, -36);
    ctx.lineTo(4, -36);
    ctx.bezierCurveTo(14, -24, 22, -12, 23, 2);
    ctx.lineTo(4, 2);
    ctx.bezierCurveTo(-2, -14, -8, -26, -12, -36);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#E1A93A';
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(-10, -35); ctx.bezierCurveTo(-5, -24, 0, -12, 6, 1); ctx.stroke();
    ctx.fillStyle = skin;
    ctx.fillRect(-3, -40, 6, 6);
    // hair and bun with jasmine
    ctx.fillStyle = '#211A17';
    ctx.beginPath(); ctx.ellipse(0, -55, 11.5, 10, 0, Math.PI, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(-10, -58, 5.5, 0, TAU); ctx.fill();
    ctx.fillStyle = '#FFFDF7';
    for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.arc(-14 + k * 2, -62 + Math.sin(k) * 1.5, 1.3, 0, TAU); ctx.fill(); }
    face(ctx, 0, -51, st, { skin, look: -0.4 });
    ctx.fillStyle = '#B5242A';
    ctx.beginPath(); ctx.arc(0, -55.5, 1.1, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#E1A93A';
    ctx.lineWidth = 1.2;
    for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(sx * 10.3, -47, 1.8, 0, TAU); ctx.stroke(); }
  });
}

/** Pooley, disguised as a merchant: tall capotain hat, grey cloak, a quill behind the ear. */
function drawPooleyBust(ctx, x, T, s, st) {
  const skin = '#E2B992';
  bust(ctx, x, T, s, () => {
    if (st.pass === 'hands') {
      hands(ctx, skin, '#4E5158', { spread: 12 });
      // a folded scrap he keeps scribbling on
      if (!st.leaving) {
        const wr = Math.sin(st.t * 1.1) > 0.3;
        ctx.fillStyle = '#F4ECDC';
        ctx.strokeStyle = PALETTE.ink;
        ctx.lineWidth = 0.8;
        ctx.fillRect(-6, 4, 9, 6);
        ctx.strokeRect(-6, 4, 9, 6);
        if (wr) {
          ctx.strokeStyle = rgba(PALETTE.ink, 0.6);
          ctx.beginPath(); ctx.moveTo(-5, 6 + Math.sin(st.t * 20) * 0.6); ctx.lineTo(1, 6.5); ctx.stroke();
        }
      }
      return;
    }
    // cloak over doublet
    torso(ctx, '#34363C', { w0: 25, ws: 20 });
    ctx.fillStyle = '#6E7178';
    ctx.beginPath(); ctx.moveTo(-9, -36); ctx.lineTo(9, -36); ctx.lineTo(7, 2); ctx.lineTo(-7, 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#C9C2B3';
    for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.arc(0, -31 + k * 6, 1, 0, TAU); ctx.fill(); }
    // small starched ruff
    ctx.fillStyle = '#F6F1E6';
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.ellipse(0, -38, 11, 3.6, 0, 0, TAU); ctx.fill(); ctx.stroke();
    face(ctx, 0, -50, st, { skin, brow: '#3A2E26' });
    // pointed beard and thin moustache
    ctx.fillStyle = '#4A3A2C';
    ctx.beginPath(); ctx.moveTo(-4, -43); ctx.quadraticCurveTo(0, -35, 4, -43); ctx.quadraticCurveTo(0, -41, -4, -43); ctx.fill();
    ctx.strokeStyle = '#4A3A2C';
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(-4.5, -46.8); ctx.quadraticCurveTo(0, -48, 4.5, -46.8); ctx.stroke();
    // quill tucked behind the ear: the tell
    ctx.strokeStyle = '#F6F1E6';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(9, -48); ctx.quadraticCurveTo(15, -58, 19, -66); ctx.stroke();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 0.6;
    ctx.beginPath(); ctx.moveTo(9, -48); ctx.quadraticCurveTo(15, -58, 19, -66); ctx.stroke();
    // tall black capotain with a pewter buckle
    ctx.fillStyle = '#1F1E22';
    ctx.beginPath(); ctx.ellipse(0, -59, 15, 3.4, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-9, -60); ctx.lineTo(-7, -80); ctx.quadraticCurveTo(0, -83, 7, -80); ctx.lineTo(9, -60); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#A8A49A';
    ctx.fillRect(-3, -66, 6, 5);
    ctx.fillStyle = '#1F1E22';
    ctx.fillRect(-1.6, -64.8, 3.2, 2.6);
  });
}

/** Parrot, disguised as a parson: black skull-cap, white preaching bands, spectacles, a notebook. */
function drawParrotBust(ctx, x, T, s, st) {
  const skin = '#EAC9A7';
  bust(ctx, x, T, s, () => {
    if (st.pass === 'hands') {
      // small notebook in the left hand, quill scribbling in the right
      ctx.fillStyle = '#3A2E26';
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 0.9;
      if (!st.leaving) {
        ctx.save();
        ctx.translate(-8, 4);
        ctx.rotate(-0.12);
        ctx.fillRect(-7, -2, 14, 9);
        ctx.fillStyle = '#F6F1E6';
        ctx.fillRect(-6, -1, 12, 7);
        ctx.strokeStyle = rgba(PALETTE.ink, 0.5);
        ctx.lineWidth = 0.5;
        for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(-5, 1 + k * 2); ctx.lineTo(4 - k, 1 + k * 2); ctx.stroke(); }
        ctx.restore();
      }
      hands(ctx, skin, '#2E2B33', { spread: 11 });
      if (!st.leaving) {
        const wig = Math.sin(st.t * 18) * 0.8;
        ctx.strokeStyle = '#F6F1E6';
        ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(9 + wig, 7); ctx.lineTo(4 + wig, -6); ctx.stroke();
      }
      return;
    }
    torso(ctx, '#2E2B33', { w0: 22, ws: 18 });
    // white preaching bands
    ctx.fillStyle = '#FFFDF7';
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.moveTo(-3.5, -36); ctx.lineTo(-0.5, -36); ctx.lineTo(-1, -26); ctx.lineTo(-4.5, -26); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0.5, -36); ctx.lineTo(3.5, -36); ctx.lineTo(4.5, -26); ctx.lineTo(1, -26); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = skin;
    ctx.fillRect(-3, -40, 6, 5);
    // thin grey hair
    ctx.fillStyle = '#8E8A84';
    ctx.beginPath(); ctx.ellipse(0, -51, 11, 11.5, 0, 0, TAU); ctx.fill();
    face(ctx, 0, -50, st, { skin, brow: '#6E6A66' });
    // round spectacles
    ctx.strokeStyle = '#3A2E26';
    ctx.lineWidth = 0.9;
    const look = st.shifty ? Math.sin(st.t * 1.7) * 1.6 : 0;
    for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(sx * 3.9 + look * 0.5, -50.8, 2.9, 0, TAU); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(-1 + look * 0.5, -51); ctx.lineTo(1 + look * 0.5, -51); ctx.stroke();
    // black skull-cap
    ctx.fillStyle = '#1F1E22';
    ctx.beginPath(); ctx.ellipse(0, -58, 10, 5.8, 0, Math.PI, TAU); ctx.closePath(); ctx.fill();
  });
}

/* ==========================================================================
   Personal Reflection Card - built from saved progress
   ========================================================================== */
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function buildReflection(game) {
  const st = game.state.stats || {};
  const levels = game.levels;
  const done = (id) => !!game.state.completed[id];
  const rowText = {
    asteroid: (s) => `Uprooted ${plural(s.uprooted, 'baobab')} and watered the rose ${plural(s.waters, 'time')}` +
      (s.petalsLost ? ` (she lost ${plural(s.petalsLost, 'petal')})` : ', not a petal lost') +
      `. The fox was startled ${plural(s.startles, 'time')} before it trusted you: ${s.startles ? 'taming took the time it takes.' : 'patience from the very first step.'}`,
    joradighi: (s) => (s.snake === 'spared'
      ? 'You spared Baburam’s harmless snake and refused the +500 bonus: a true hero.'
      : 'You struck the harmless snake for +500 (Baburam’s bravado), then guarded the last wave flawlessly.') +
      ` ${plural(s.repelled, 'dacoit')} driven off; Mother reached ${s.motherHits} of 3 times; ${s.score} points.`,
    labyrinth: (s) => `Flipped the Bear-Men’s telescope ${plural(s.toggles, 'time')}, lowering it first after ${s.lensOffAfter}s; read both runes through it; ` +
      `${s.bites ? `${plural(s.bites, 'magnified bite')}, ${s.hearts}/3 hearts of focus kept` : 'not one magnified bite'}. Fire-stone in ${plural(s.pours, 'pour')}, prism in ${plural(s.prismTurns, 'turn')}.`,
    kitchen: (s) => `Tapped the chickpea home ${plural(s.taps, 'time')} (boil-over ${s.boil}/3). Cooked ${(s.dishes || []).join(', ').replace(/, ([^,]*)$/, ' and $1')}` +
      `${s.wrong ? `, after ${plural(s.wrong, 'wrong pan')}${s.burnt ? ` and ${plural(s.burnt, 'burnt dish', 'burnt dishes')}` : ''}.` : ' without one wrong ingredient.'}`,
    supper: (s) => `Unmasked Pooley and Parrot after ${plural(s.heard, 'line')} of table-talk${s.wronged ? `, wrongly accusing ${plural(s.wronged, 'friend')}` : ', wronging no friend'}. ` +
      `Warmed the feast in ${s.secs}s: ${plural(s.wine, 'cup')} of Canary, ${plural(s.food, 'plate')} of cates, ${plural(s.read, 'reading')} of Virgil; the needle peaked at ${s.peak}%.`,
  };
  const rows = levels.map((m) => {
    const s = st[m.key];
    let text;
    if (s && rowText[m.key]) {
      try { text = rowText[m.key](s); } catch { text = null; }
    }
    if (!text) text = game.state.notes?.[m.key] || (done(m.id) ? 'Travelled in Demo Mode: no choices were recorded here.' : 'Not yet travelled.');
    return { numeral: ['I', 'II', 'III', 'IV', 'V'][m.id - 1], realm: m.realm, virtue: m.virtueLabel || m.virtue, text };
  });
  const fails = Object.values(game.state.fails || {}).reduce((a, b) => a + b, 0);
  return {
    virtues: levels.map((m) => ({ key: m.key, name: m.virtue, bn: m.virtueBn, done: done(m.id) })),
    rows,
    quote: WHITMAN,
    cite: 'Walt Whitman, “Song of Myself”',
    footnote: fails ? `Chapters failed and retried along the way: ${fails}. Every one was a page rewritten.` : 'Not a single chapter failed along the way.',
  };
}

export function openReflectionCard(game) {
  const data = buildReflection(game);
  return game.ui.showReflectionCard({
    ...data,
    drawEmblem: (c, key, x, y, r) => {
      c.fillStyle = PALETTE.cream;
      c.beginPath();
      c.arc(x, y, r * 1.3, 0, TAU);
      c.fill();
      drawEmblem(c, key, x, y, r, 0);
    },
  });
}

export function createLevel(game) {
  return new SupperLevel(game, meta);
}
