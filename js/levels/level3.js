/* ==========================================================================
   Level 3 - Paradise Labyrinth (The Blazing World & Khichuri)   Virtue: Insight
   Margaret Cavendish's Imperial City of Paradise: golden arches, floors of
   green diamonds, rainbow light and two floating chapels. The Bear-Men lend
   you their telescope, which shows fake walls and turns fleas into monsters.
   Lowering it (Sense & Reason) reveals the true path. Then kindle the
   Fire-stone with water, aim the prism at the Star-stone, and help Hatimi
   (Sukumar Ray's elephant-whale) find a home that is land AND water.
   ========================================================================== */
import { BaseLevel, FONTS, roundRect } from './base.js';
import { audio } from '../audio.js';
import {
  PALETTE, TAU, clamp, lerp, damp, Ease, mulberry32, rgba, mixHex, makeCanvas,
  drawWash, drawGlow, drawSparkle, inkStroke,
} from '../art.js';

/* ---------------------------------------------------------------------------
   The labyrinth (11 × 9)
   #  golden arcade wall        .  green-diamond floor     ~  moat
   F  telescope-only fake wall  L/R  bridges (Fire / Star)  i  Hatimi's island
   f  Fire-stone pedestal       s  Star-stone pedestal      p  prism pedestal
   J  Jungle Gate   O  Ocean Gate   E  Imperial entrance
--------------------------------------------------------------------------- */
const MAP = [
  '###########',
  '#f......#s#',
  '#.#.#.#.#.#',
  '#.#~~~~~#.#',
  'J..LiiiR..O',
  '#.#~~~~~#F#',
  '#F#.#.#...#',
  '#.......#p#',
  '#####E#####',
];
const COLS = 11;
const ROWS = 9;
const WALLISH = '#JOE';
const DIRS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]]; // clockwise
const SPEED = 3.1;         // cells / second
const PR = 0.26;           // player radius (cells)
const FIRE = { i: 1, j: 1 };
const STAR = { i: 9, j: 1 };
const PRISM = { i: 9, j: 7 };
const PRISM_START = 3;     // pointing south-west into the wall
const POUR_BAND = [0.5, 0.78];
const HEARTS = 3;
const INVULN = 1.6;         // seconds of blinking safety after a monster's bite
const READ_TIME = 1.0;      // seconds of lens-up study to decipher a rune
// Rune clues hidden in two nooks, each on a monster's patrol. Only the lens shows them.
const RUNES = {
  fire: { i: 3, j: 6, col: '#FF9A4A', title: 'The Fire-rune', clue: '“Wet me and I burn.” Fill the cup to the golden band and no further. The Fire-stone pedestal unseals.' },
  // east, by the sea-bridge: reached only through the false wall at (9,5), with the lens lowered
  star: { i: 8, j: 4, col: '#BFD6F2', title: 'The Star-rune', clue: '“Starlight climbs due north from the prism, past walls that were never there.” The prism unseals.' },
};

const CONTROLS = [
  { keys: ['WASD'], alt: ['←↑↓→', 'CLICK'], label: 'Walk' },
  { keys: ['T'], label: 'Telescope on / off' },
  { keys: ['SPACE'], alt: ['CLICK'], label: 'Use pedestals · guide Hatimi' },
];

const BEAR_ARGUE = [
  ['I see 3 stars!', 'No, 1 star!'],
  ['The telescope never lies!', 'Then why does it disagree with itself?'],
  ['That flea is a monster!', 'A magnificent monster!'],
  ['That wall is real!', 'Realer than real!'],
];
const BEAR_SULK = [
  ['Spare our glasses, we love arguing!'],
  ['Without the glass we might… agree?', 'Perish the thought!'],
  ['I still see 3 stars.', 'You are holding it backwards.'],
];

export const meta = {
  id: 3,
  key: 'labyrinth',
  numeral: 'Chapter III',
  realm: 'Paradise Labyrinth',
  realmBn: 'স্বর্গের গোলকধাঁধা',
  texts: ['The Blazing World', 'Khichuri'],
  virtue: 'Insight',
  virtueBn: 'অন্তর্দৃষ্টি',
  ambience: 'labyrinth',
  palette: { skyTop: '#D7E3DA', skyBottom: '#F5ECD9', ground: '#6B8E78', accent: '#3B426B', star: '#C85A32' },
  completeLine: 'Elephant and whale, land and water: insight is seeing the whole, not choosing a half.',
  briefing: {
    chapter: 'Chapter III',
    realm: 'Paradise Labyrinth',
    realmBn: 'স্বর্গের গোলকধাঁধা',
    sources: [
      { title: 'The Blazing World', author: 'Margaret Cavendish' },
      { title: 'Khichuri', author: 'Sukumar Ray' },
    ],
    hook: 'In the golden city of Paradise, the Bear-Men press their beloved telescope into your hands. Through it, walls appear from nowhere and fleas swell into monsters. In the central courtyard, Hatimi (half elephant, half whale) is being torn between the jungle and the sea.',
    objective: 'Through the telescope, read two shimmering runes that unseal the Fire-stone and Star-stone. Without it, see the true corridors past the illusory walls. You have 3 hearts of focus: through the lens, the magnified fleas bite. Then help Hatimi find a home that is both land and water.',
    controls: [
      { keys: ['WASD'], alt: ['←↑↓→'], label: 'Walk the labyrinth (or click / tap a tile)' },
      { keys: ['T'], label: 'Toggle the Bear-Men’s telescope on / off' },
      { keys: ['SPACE'], alt: ['CLICK'], label: 'Pour on the Fire-stone, turn the prism, guide Hatimi' },
    ],
    virtue: 'Insight',
    accent: '#3B426B',
  },
};

class LabyrinthLevel extends BaseLevel {
  enter() {
    const g = this.game;
    g.hud.setMode('level');
    g.hud.setTitle(`${meta.numeral} · ${meta.realm}`, meta.realmBn);
    audio.setAmbience('labyrinth');

    this.player = { x: 5.5, y: 7.5, facing: 1, walk: 0, phase: 0, stun: 0, kx: 0, ky: 0, inv: 0 };
    this.path = null;
    this.pathAction = null;
    this.tel = true;
    this.telAmt = 1;
    this.everOff = false;
    this.offTime = 0;
    this.toggles = 0;
    this.scares = 0;
    this.hearts = HEARTS;
    this.heartFlash = 0;
    this.runes = { fire: { read: false, prog: 0, glow: 0 }, star: { read: false, prog: 0, glow: 0 } };
    this.sealedTries = 0;
    this.fakeBumps = 0;
    this.hintT = 0;
    this.crackT = -1;
    this.flash = 0;

    this.fireLit = false;
    this.fireFlare = 0;
    this.fireT = 0;
    this.pour = null;
    this.pourResult = null;
    this.pours = 0;
    this.bridgeL = 0;
    this.bridgeR = 0;

    this.prismDir = PRISM_START;
    this.prismAng = (PRISM_START * Math.PI) / 4;
    this.prismTurns = 0;
    this.starLit = false;
    this.starT = 0;
    this.beam = null;
    this.alignPending = false;

    this.archStarted = false;
    this.archG = 0;
    this.hatimi = { x: 5.5, pull: 0, state: 'tug', settle: 0, walk: 0, phase: 0 };
    this.hatimiTries = 0;
    this.hatimiBubble = null;
    this.hatimiBubbleN = 0;
    this.bearBubble = null;
    this.bearLine = 0;
    this.bearPart = 0;
    this.cheer = 0;

    this.monsters = [
      { kind: 'flea', a: [1.5, 7.5], b: [3.5, 7.5], u: 0.2, dir: 1, sp: 0.55 },
      { kind: 'louse', a: [7.5, 6.5], b: [9.5, 6.5], u: 0.7, dir: -1, sp: 0.5 },
      { kind: 'flea', a: [2.5, 1.5], b: [7.5, 1.5], u: 0.5, dir: 1, sp: 0.3 },
      { kind: 'louse', a: [9.5, 2.5], b: [9.5, 4.5], u: 0.1, dir: 1, sp: 0.45 },
      { kind: 'flea', a: [1.5, 2.5], b: [1.5, 5.5], u: 0.6, dir: -1, sp: 0.4 },
    ];
    for (const m of this.monsters) { m.x = m.a[0]; m.y = m.a[1]; m.face = 1; m.ph = Math.random() * TAU; }

    this.layout(g.w, g.h);
    this.startT = 0;
    this.goldPath = [];
    this.pathTimer = 0;

    g.strip.set({ controls: CONTROLS, goal: 'Find the true path through Paradise', progress: 0 });
    this.mountTouch([
      { code: 'ArrowUp', label: '▲', hold: true, side: 'move', area: 'up', aria: 'Walk up' },
      { code: 'ArrowLeft', label: '◀', hold: true, side: 'move', area: 'left', aria: 'Walk left' },
      { code: 'ArrowDown', label: '▼', hold: true, side: 'move', area: 'down', aria: 'Walk down' },
      { code: 'ArrowRight', label: '▶', hold: true, side: 'move', area: 'right', aria: 'Walk right' },
      { code: 'KeyT', label: 'Lens off', aria: 'Toggle telescope' },
      { code: 'Space', label: 'Act', aria: 'Use / guide' },
    ], { dpad: true });

    audio.playDistortion(true);
    this.after(0.5, () => this.showBanner('Welcome to Paradise, the Imperial City of the Blazing World.', {
      sub: 'The Bear-Men have lent you their telescope. They swear it never lies.', dur: 5.5, accent: PALETTE.gold,
    }));
    this.after(1.4, () => this._bearSay(0));
  }

  /* ======================================================================
     Layout & pre-rendered layers
     ====================================================================== */
  layout(w, h) {
    const coarse = BaseLevel.isCoarse();
    const narrow = w < 700;
    const top = narrow ? 136 : 92;
    const bot = coarse ? 214 : narrow ? 118 : 100;
    const side = w >= 900 ? w * 0.11 : 10;
    const availW = w - side * 2;
    const availH = h - top - bot;
    const HEAD = 0.9;
    const c = Math.max(16, Math.floor(Math.min(availW / COLS, availH / (ROWS + HEAD))));
    this.c = c;
    this.wh = c * 0.5;
    this.ox = Math.round((w - c * COLS) / 2);
    this.sideChapels = this.ox > c * 2.6;
    this.oy = this.sideChapels
      ? Math.round(top + (availH - c * (ROWS + HEAD)) / 2 + HEAD * c)
      : Math.round(h - bot - ROWS * c - c * 0.15);
    this.fs = c / 44;
    this.dprL = Math.min(this.game.dpr, 2);

    // cameos: Hansjaru and Bakachhap live outside the maze
    if (this.sideChapels) {
      this.cameos = [
        { kind: 'hansjaru', x: this.ox * 0.52, y: this.oy + c * 7.2, face: 1 },
        { kind: 'bakachhap', x: w - this.ox * 0.52, y: this.oy + c * 5.6, face: -1 },
      ];
    } else {
      // on the parapet of the top wall, between the floating chapels
      const y = this.oy + c * 0.5 - this.wh + c * 0.1;
      this.cameos = [
        { kind: 'hansjaru', x: this.ox + c * 4.5, y, face: 1 },
        { kind: 'bakachhap', x: this.ox + c * 6.6, y, face: -1 },
      ];
    }
    this.bg = this._paintBg(w, h);
    this.strips = [];
    for (let j = 0; j < ROWS; j++) this.strips.push(this._paintStrip(j));
    this.wallSprite = this._paintWallBlock();
    this.vignette = this._paintVignette(w, h);
    this.rainbow = this._paintRainbow();
    const d = this.game.dpr;
    if (!this.buf || this.buf.width !== Math.ceil(w * d) || this.buf.height !== Math.ceil(h * d)) {
      this.buf = makeCanvas(w * d, h * d);
      this.bufCtx = this.buf.getContext('2d');
    }
    const rng = mulberry32(19);
    this.cracks = Array.from({ length: 9 }, (_, i) => {
      const a = (i / 9) * TAU + rng() * 0.4;
      const pts = [];
      let r = 1;
      for (let k = 0; k < 5; k++) {
        pts.push([Math.cos(a + (rng() - 0.5) * 0.25 * k) * r, Math.sin(a + (rng() - 0.5) * 0.25 * k) * r]);
        r -= 0.08 + rng() * 0.07;
      }
      return pts;
    });
    this.goldPath = [];
  }

  px(i) { return this.ox + i * this.c; }
  py(j) { return this.oy + j * this.c; }

  _layer(w, h) {
    const d = this.dprL;
    const cv = makeCanvas(w * d, h * d);
    const g = cv.getContext('2d');
    g.setTransform(d, 0, 0, d, 0, 0);
    return { c: cv, g, w, h };
  }

  _paintBg(w, h) {
    const d = Math.min(this.game.dpr, 1.5);
    const cv = makeCanvas(w * d, h * d);
    const g = cv.getContext('2d');
    g.setTransform(d, 0, 0, d, 0, 0);
    const c = this.c, ox = this.ox, oy = this.oy;
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#F4E7C2');
    sky.addColorStop(0.45, '#E4EDDD');
    sky.addColorStop(1, '#EDE6D0');
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    drawWash(g, w * 0.15, h * 0.2, Math.max(w, h) * 0.12, PALETTE.gold, { seed: 31, alpha: 0.012, layers: 22, sx: 1.6, sy: 0.7, spread: 1.25 });
    drawWash(g, w * 0.85, h * 0.62, Math.max(w, h) * 0.12, PALETTE.sage, { seed: 32, alpha: 0.012, layers: 22, sx: 1.4, sy: 0.8, spread: 1.25 });

    // the golden skyline of Paradise behind the labyrinth
    const rng = mulberry32(77);
    const base = oy - c * 0.2;
    g.save();
    for (let x = -20; x < w + 40; ) {
      const bw = c * (0.9 + rng() * 1.6);
      const bh = c * (0.8 + rng() * 1.6);
      g.fillStyle = rgba(mixHex('#E2C27A', '#F3E2B8', rng()), 0.55);
      g.fillRect(x, base - bh, bw, bh + c * 0.3);
      // arched windows
      g.fillStyle = rgba('#B98A3C', 0.3);
      const nwin = Math.max(1, Math.floor(bw / (c * 0.45)));
      for (let k = 0; k < nwin; k++) {
        const wx = x + (k + 0.5) * (bw / nwin), wy = base - bh * 0.55;
        g.beginPath();
        g.moveTo(wx - c * 0.09, wy + c * 0.25);
        g.lineTo(wx - c * 0.09, wy);
        g.arc(wx, wy, c * 0.09, Math.PI, 0);
        g.lineTo(wx + c * 0.09, wy + c * 0.25);
        g.fill();
      }
      if (rng() < 0.45) {
        g.fillStyle = rgba('#E9C46A', 0.6);
        g.beginPath();
        g.ellipse(x + bw / 2, base - bh, bw * 0.38, bw * 0.42, 0, Math.PI, TAU);
        g.fill();
        g.strokeStyle = rgba('#8A6424', 0.35);
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(x + bw / 2, base - bh - bw * 0.42);
        g.lineTo(x + bw / 2, base - bh - bw * 0.62);
        g.stroke();
      }
      x += bw + c * (0.1 + rng() * 0.4);
    }
    g.restore();
    // gardens around the maze
    g.fillStyle = rgba('#9DB88F', 0.35);
    g.fillRect(0, base, w, h - base);
    drawWash(g, w * 0.5, oy + ROWS * c * 0.5, Math.max(w, h) * 0.22, '#7FA07A', { seed: 33, alpha: 0.01, layers: 22, sx: 1.6, sy: 0.9, spread: 1.2 });

    // maze plinth shadow
    g.fillStyle = 'rgba(44,42,41,0.18)';
    roundRect(g, ox - c * 0.08, oy + c * 0.1, COLS * c + c * 0.16, ROWS * c + c * 0.12, c * 0.2);
    g.fill();

    // floor: green diamonds with gold grout
    for (let j = 0; j < ROWS; j++) {
      for (let i = 0; i < COLS; i++) {
        const ch = MAP[j][i];
        const x = ox + i * c, y = oy + j * c;
        if (ch === '~' || ch === 'L' || ch === 'R') this._paintWater(g, x, y, c, i, j);
        else this._paintDiamondTile(g, x, y, c, (i * 7 + j * 13) % 17, ch === 'i');
      }
    }
    // cast shadows from walls onto the floor
    for (let j = 0; j < ROWS; j++) {
      for (let i = 0; i < COLS; i++) {
        if (this._wallish(i, j)) continue;
        const x = ox + i * c, y = oy + j * c;
        if (this._wallish(i, j - 1)) {
          const gr = g.createLinearGradient(0, y, 0, y + c * 0.32);
          gr.addColorStop(0, 'rgba(30,40,30,0.32)');
          gr.addColorStop(1, 'rgba(30,40,30,0)');
          g.fillStyle = gr;
          g.fillRect(x, y, c, c * 0.32);
        }
        if (this._wallish(i - 1, j)) {
          const gr = g.createLinearGradient(x, 0, x + c * 0.22, 0);
          gr.addColorStop(0, 'rgba(30,40,30,0.22)');
          gr.addColorStop(1, 'rgba(30,40,30,0)');
          g.fillStyle = gr;
          g.fillRect(x, y, c * 0.22, c);
        }
      }
    }
    return { c: cv, w, h };
  }

  _paintDiamondTile(g, x, y, c, v, island) {
    const n = c > 52 ? 2 : 1;
    const s = c / n;
    const base = mixHex('#2F6B55', '#3A7A60', (v % 5) / 5);
    g.fillStyle = base;
    g.fillRect(x, y, c, c);
    for (let a = 0; a < n; a++) {
      for (let b = 0; b < n; b++) {
        const cx = x + (a + 0.5) * s, cy = y + (b + 0.5) * s;
        const r = s * 0.47;
        g.fillStyle = mixHex('#4F9A74', '#5FAE84', ((v + a * 3 + b) % 7) / 7);
        g.beginPath();
        g.moveTo(cx, cy - r);
        g.lineTo(cx + r, cy);
        g.lineTo(cx, cy + r);
        g.lineTo(cx - r, cy);
        g.closePath();
        g.fill();
        g.strokeStyle = rgba(PALETTE.gold, 0.55);
        g.lineWidth = Math.max(0.6, c * 0.018);
        g.stroke();
        // facet highlight
        g.fillStyle = 'rgba(255,255,255,0.13)';
        g.beginPath();
        g.moveTo(cx, cy - r);
        g.lineTo(cx + r * 0.5, cy - r * 0.5);
        g.lineTo(cx, cy);
        g.lineTo(cx - r * 0.5, cy - r * 0.5);
        g.closePath();
        g.fill();
      }
    }
    g.strokeStyle = rgba('#1F3F33', 0.25);
    g.lineWidth = 1;
    g.strokeRect(x + 0.5, y + 0.5, c - 1, c - 1);
    if (island) {
      g.strokeStyle = rgba(PALETTE.gold, 0.9);
      g.lineWidth = Math.max(1.5, c * 0.06);
      g.beginPath();
      g.moveTo(x, y + 1);
      g.lineTo(x + c, y + 1);
      g.moveTo(x, y + c - 1);
      g.lineTo(x + c, y + c - 1);
      g.stroke();
    }
  }

  _paintWater(g, x, y, c, i, j) {
    const gr = g.createLinearGradient(x, y, x, y + c);
    gr.addColorStop(0, '#4E8E95');
    gr.addColorStop(1, '#6AA9A6');
    g.fillStyle = gr;
    g.fillRect(x, y, c, c);
    // stone banks where the water meets floor
    g.strokeStyle = rgba('#E8D7A8', 0.9);
    g.lineWidth = Math.max(1.2, c * 0.05);
    const bank = (ii, jj) => {
      const ch = MAP[jj]?.[ii];
      return ch && ch !== '~' && ch !== 'L' && ch !== 'R';
    };
    g.beginPath();
    if (bank(i, j - 1)) { g.moveTo(x, y + 1); g.lineTo(x + c, y + 1); }
    if (bank(i, j + 1)) { g.moveTo(x, y + c - 1); g.lineTo(x + c, y + c - 1); }
    if (bank(i - 1, j) && MAP[j][i - 1] !== 'i') { g.moveTo(x + 1, y); g.lineTo(x + 1, y + c); }
    if (bank(i + 1, j) && MAP[j][i + 1] !== 'i') { g.moveTo(x + c - 1, y); g.lineTo(x + c - 1, y + c); }
    g.stroke();
    drawWash(g, x + c / 2, y + c / 2, 24, '#BFE3DC', { seed: i * 9 + j, alpha: 0.05, layers: 6, scale: c / 60 });
  }

  _wallish(i, j) {
    if (i < 0 || j < 0 || i >= COLS || j >= ROWS) return false;
    return WALLISH.includes(MAP[j][i]);
  }

  /** One row of golden arcade walls: top faces + arched front faces. */
  _paintStrip(j) {
    const c = this.c, wh = this.wh;
    const L = this._layer(COLS * c, c + wh);
    const g = L.g;
    for (let i = 0; i < COLS; i++) {
      if (!this._wallish(i, j)) continue;
      const ch = MAP[j][i];
      const x = i * c;
      const front = !this._wallish(i, j + 1);
      if (front) this._paintFront(g, x, c, c, wh, ch === 'E');
      this._paintTop(g, x, 0, c, i, j);
    }
    return L;
  }

  _paintTop(g, x, y, c, i, j) {
    const gr = g.createLinearGradient(0, y, 0, y + c);
    gr.addColorStop(0, '#F2DC9C');
    gr.addColorStop(1, '#E3C27A');
    g.fillStyle = gr;
    g.fillRect(x, y, c, c);
    // inset coping with a green-diamond inlay
    g.strokeStyle = rgba('#B88A3A', 0.55);
    g.lineWidth = 1;
    g.strokeRect(x + c * 0.12, y + c * 0.12, c * 0.76, c * 0.76);
    g.fillStyle = rgba('#4F9A74', 0.75);
    const cx = x + c / 2, cy = y + c / 2, r = c * 0.14;
    g.beginPath();
    g.moveTo(cx, cy - r);
    g.lineTo(cx + r, cy);
    g.lineTo(cx, cy + r);
    g.lineTo(cx - r, cy);
    g.closePath();
    g.fill();
    // outer edges in ink where the wall meets open space
    g.strokeStyle = rgba(PALETTE.ink, 0.6);
    g.lineWidth = Math.max(1, c * 0.025);
    g.beginPath();
    if (!this._wallish(i - 1, j)) { g.moveTo(x + 0.5, y); g.lineTo(x + 0.5, y + c); }
    if (!this._wallish(i + 1, j)) { g.moveTo(x + c - 0.5, y); g.lineTo(x + c - 0.5, y + c); }
    if (!this._wallish(i, j - 1)) { g.moveTo(x, y + 0.5); g.lineTo(x + c, y + 0.5); }
    if (!this._wallish(i, j + 1)) { g.moveTo(x, y + c - 0.5); g.lineTo(x + c, y + c - 0.5); }
    g.stroke();
  }

  _paintFront(g, x, y, c, wh, gate) {
    const gr = g.createLinearGradient(0, y, 0, y + wh);
    gr.addColorStop(0, '#D2A453');
    gr.addColorStop(1, '#B4843A');
    g.fillStyle = gr;
    g.fillRect(x, y, c, wh);
    // Roman arch opening
    const aw = gate ? c * 0.72 : c * 0.5;
    const ar = aw / 2;
    const ax = x + c / 2;
    const bottom = y + wh;
    const legTop = bottom - (gate ? wh * 0.52 : wh * 0.36);
    g.fillStyle = gate ? '#5A3E1E' : '#3E5E4A';
    g.beginPath();
    g.moveTo(ax - ar, bottom);
    g.lineTo(ax - ar, legTop);
    g.arc(ax, legTop, ar, Math.PI, 0);
    g.lineTo(ax + ar, bottom);
    g.closePath();
    g.fill();
    if (gate) {
      // studded doors, ajar
      g.fillStyle = '#8A5A2B';
      g.fillRect(ax - ar * 0.9, legTop, ar * 0.8, bottom - legTop);
      g.fillRect(ax + ar * 0.1, legTop, ar * 0.8, bottom - legTop);
      g.fillStyle = PALETTE.gold;
      for (let k = 0; k < 3; k++) {
        g.beginPath();
        g.arc(ax - ar * 0.5, legTop + (k + 0.5) * (bottom - legTop) / 3, Math.max(1, c * 0.02), 0, TAU);
        g.arc(ax + ar * 0.5, legTop + (k + 0.5) * (bottom - legTop) / 3, Math.max(1, c * 0.02), 0, TAU);
        g.fill();
      }
    } else {
      // a glimpse of light through the arch
      const lg = g.createLinearGradient(0, legTop - ar, 0, bottom);
      lg.addColorStop(0, 'rgba(239,203,134,0.0)');
      lg.addColorStop(1, 'rgba(239,203,134,0.35)');
      g.fillStyle = lg;
      g.fill();
    }
    // keystone and voussoir line
    g.strokeStyle = rgba('#7A5320', 0.7);
    g.lineWidth = Math.max(1, c * 0.025);
    g.beginPath();
    g.arc(ax, legTop, ar + c * 0.035, Math.PI, 0);
    g.stroke();
    g.fillStyle = '#F2DC9C';
    g.fillRect(ax - c * 0.035, legTop - ar - c * 0.07, c * 0.07, c * 0.09);
    // pilasters
    g.strokeStyle = rgba('#7A5320', 0.35);
    g.beginPath();
    g.moveTo(x + c * 0.06, y);
    g.lineTo(x + c * 0.06, bottom);
    g.moveTo(x + c * 0.94, y);
    g.lineTo(x + c * 0.94, bottom);
    g.stroke();
    g.strokeStyle = rgba(PALETTE.ink, 0.55);
    g.strokeRect(x + 0.5, y, c - 1, wh - 0.5);
  }

  /** A loose wall block, used for the telescope's illusory walls. */
  _paintWallBlock() {
    const c = this.c, wh = this.wh;
    const L = this._layer(c, c + wh);
    this._paintFront(L.g, 0, c, c, wh, false);
    const g = L.g;
    const gr = g.createLinearGradient(0, 0, 0, c);
    gr.addColorStop(0, '#F2DC9C');
    gr.addColorStop(1, '#E3C27A');
    g.fillStyle = gr;
    g.fillRect(0, 0, c, c);
    g.strokeStyle = rgba('#B88A3A', 0.55);
    g.strokeRect(c * 0.12, c * 0.12, c * 0.76, c * 0.76);
    g.strokeStyle = rgba(PALETTE.ink, 0.6);
    g.strokeRect(0.5, 0.5, c - 1, c - 1);
    return L;
  }

  _paintVignette(w, h) {
    const d = Math.min(this.game.dpr, 1);
    const cv = makeCanvas(w * d, h * d);
    const g = cv.getContext('2d');
    g.setTransform(d, 0, 0, d, 0, 0);
    const rx = (w / 2) * 1.12, ry = (h / 2) * 1.12;
    g.translate(w / 2, h / 2);
    g.scale(rx / ry, 1);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, ry);
    gr.addColorStop(0, 'rgba(0,0,0,0)');
    gr.addColorStop(0.7, 'rgba(0,0,0,0)');
    gr.addColorStop(0.78, 'rgba(90,60,20,0.22)');
    gr.addColorStop(0.83, 'rgba(184,137,58,0.88)');
    gr.addColorStop(0.845, 'rgba(246,214,140,0.95)');
    gr.addColorStop(0.865, 'rgba(150,104,40,0.95)');
    gr.addColorStop(0.9, 'rgba(70,48,20,0.92)');
    gr.addColorStop(1, 'rgba(36,26,12,0.95)');
    g.fillStyle = gr;
    g.fillRect(-w / 2 / (rx / ry) - 2, -h / 2 - 2, w / (rx / ry) + 4, h + 4);
    return { c: cv, w, h, rx, ry };
  }

  _paintRainbow() {
    const cv = makeCanvas(64, 512);
    const g = cv.getContext('2d');
    const cols = ['#E0606A', '#E99A4C', '#EBD35A', '#7CC48A', '#6FA8DC', '#8E7CC3'];
    const gr = g.createLinearGradient(0, 0, 64, 0);
    cols.forEach((col, i) => gr.addColorStop(i / (cols.length - 1), col));
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 512);
    g.globalCompositeOperation = 'destination-in';
    const m = g.createLinearGradient(0, 0, 0, 512);
    m.addColorStop(0, 'rgba(0,0,0,0)');
    m.addColorStop(0.3, 'rgba(0,0,0,1)');
    m.addColorStop(0.7, 'rgba(0,0,0,0.8)');
    m.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = m;
    g.fillRect(0, 0, 64, 512);
    const m2 = g.createLinearGradient(0, 0, 64, 0);
    m2.addColorStop(0, 'rgba(0,0,0,0)');
    m2.addColorStop(0.2, 'rgba(0,0,0,1)');
    m2.addColorStop(0.8, 'rgba(0,0,0,1)');
    m2.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = m2;
    g.fillRect(0, 0, 64, 512);
    return cv;
  }

  /* ======================================================================
     Grid logic
     ====================================================================== */
  _solid(i, j) {
    if (i < 0 || j < 0 || i >= COLS || j >= ROWS) return true;
    switch (MAP[j][i]) {
      case '.': case 'i': return false;
      case 'F': return this.tel;
      case 'L': return !this.fireLit;
      case 'R': return !this.starLit;
      default: return true;
    }
  }

  _blockedAt(x, y) {
    const r = PR;
    const pts = [[x - r, y - r], [x + r, y - r], [x - r, y + r], [x + r, y + r]];
    for (const [a, b] of pts) {
      const i = Math.floor(a), j = Math.floor(b);
      if (this._solid(i, j)) {
        if (MAP[j]?.[i] === 'F') this._hitFake = true;
        return true;
      }
    }
    return false;
  }

  _move(dx, dy) {
    const p = this.player;
    if (dx) {
      if (!this._blockedAt(p.x + dx, p.y)) p.x += dx;
      else if (!dy) this._assist(p, 'y', Math.abs(dx), dx);
    }
    if (dy) {
      if (!this._blockedAt(p.x, p.y + dy)) p.y += dy;
      else if (!dx) this._assist(p, 'x', Math.abs(dy), dy);
    }
  }

  /** Corner assist: slide toward the corridor centre when nudging into a wall edge. */
  _assist(p, axis, step, along) {
    const v = p[axis];
    const centre = Math.floor(v) + 0.5;
    const off = centre - v;
    if (Math.abs(off) < 0.02 || Math.abs(off) > 0.45) return;
    const nx = axis === 'x' ? p.x + Math.sign(off) * Math.min(step, Math.abs(off)) : p.x;
    const ny = axis === 'y' ? p.y + Math.sign(off) * Math.min(step, Math.abs(off)) : p.y;
    const probeX = axis === 'x' ? nx : p.x + Math.sign(along) * 0.3;
    const probeY = axis === 'y' ? ny : p.y + Math.sign(along) * 0.3;
    if (!this._blockedAt(nx, ny) && !this._solid(Math.floor(axis === 'x' ? centre : probeX), Math.floor(axis === 'y' ? centre : probeY))) {
      p.x = nx;
      p.y = ny;
    }
  }

  /** BFS over walkable cells. Returns path of cell centres to the first cell where pred(i,j). */
  _bfs(fromI, fromJ, pred) {
    const key = (i, j) => j * COLS + i;
    const prev = new Map([[key(fromI, fromJ), -1]]);
    const q = [[fromI, fromJ]];
    while (q.length) {
      const [i, j] = q.shift();
      if (pred(i, j)) {
        const out = [];
        let k = key(i, j);
        while (k !== -1) {
          out.push([(k % COLS) + 0.5, Math.floor(k / COLS) + 0.5]);
          k = prev.get(k);
        }
        return out.reverse();
      }
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ni = i + di, nj = j + dj;
        if (this._solid(ni, nj) || prev.has(key(ni, nj))) continue;
        prev.set(key(ni, nj), key(i, j));
        q.push([ni, nj]);
      }
    }
    return null;
  }

  _walkTo(pred, action) {
    const p = this.player;
    const path = this._bfs(Math.floor(p.x), Math.floor(p.y), pred);
    if (!path) {
      this.floatText(this.px(p.x), this.py(p.y) - this.c, 'No way through…', PALETTE.ink, { size: 15 });
      return;
    }
    path.shift();
    this.path = path;
    this.pathAction = action;
    if (!path.length) this._arrive();
  }

  _arrive() {
    const fn = this.pathAction;
    this.path = null;
    this.pathAction = null;
    fn?.();
  }

  /* ======================================================================
     Interactables
     ====================================================================== */
  _dist(i, j) {
    return Math.hypot(this.player.x - (i + 0.5), this.player.y - (j + 0.5));
  }
  _hatimiDist(x = this.player.x, y = this.player.y) {
    const dx = Math.max(0, Math.abs(x - this.hatimi.x) - 1.1);
    return Math.hypot(dx, y - 4.5);
  }

  /** The thing SPACE would use right now, or null. */
  _focus() {
    if (this.pour) return 'pour';
    if (!this.fireLit && this._dist(FIRE.i, FIRE.j) < 1.3) return 'fire';
    if (!this.starLit && this._dist(PRISM.i, PRISM.j) < 1.3) return 'prism';
    if (this.hatimi.state === 'tug' && this._hatimiDist() < 0.95) return 'hatimi';
    return null;
  }

  _act() {
    if (this.completed) return;
    const f = this._focus();
    if (f === 'pour') this._stopPour();
    else if (f === 'fire') this._startPour();
    else if (f === 'prism') this._turnPrism();
    else if (f === 'hatimi') this._guideHatimi();
    else if (this._dist(STAR.i, STAR.j) < 1.3 && !this.starLit) {
      this.floatText(this.px(STAR.i + 0.5), this.py(STAR.j) - this.c * 0.4, 'Starlight must come from the prism', PALETTE.indigo, { size: 14, dur: 2 });
    }
  }

  /* ---------- the telescope ---------- */
  _toggleTelescope() {
    if (this.completed) return;
    this.tel = !this.tel;
    this.toggles++;
    const p = this.player;
    if (!this.tel) {
      audio.playShatter();
      audio.playDistortion(false);
      this.crackT = 0;
      this.flash = 0.5;
      const { w, h } = this.game;
      const V = this.vignette;
      for (let k = 0; k < 40; k++) {
        const a = Math.random() * TAU;
        const x = w / 2 + Math.cos(a) * V.rx * 0.86, y = h / 2 + Math.sin(a) * V.ry * 0.86;
        this.particles.emit({
          kind: 'petal', x, y, vx: Math.cos(a) * (60 + Math.random() * 160), vy: Math.sin(a) * (60 + Math.random() * 160) - 40,
          max: 1 + Math.random() * 0.8, size: 3 + Math.random() * 5, color: Math.random() < 0.6 ? '#E6F0F2' : PALETTE.goldLight,
          gravity: 260, drag: 0.6, vr: (Math.random() - 0.5) * 14,
        });
      }
      [0, 2, 4].forEach((n, i) => audio.playChime(n, { delay: 0.15 + i * 0.09, gain: 0.06, force: true }));
      if (!this.everOff) {
        this.everOff = true;
        this.offTime = this.t;
        this.showBanner('Sense & Reason', {
          sub: 'The Empress told the Bear-Men their glasses bred only quarrels. Without the lens, the monsters are fleas and the walls were never there.',
          dur: 6, accent: PALETTE.sage,
        });
      }
      this._bearSay(-1, BEAR_SULK[Math.min(BEAR_SULK.length - 1, this.toggles > 2 ? 1 + (this.toggles % 2) : 0)]);
      this.pathTimer = 0;
    } else {
      audio.playDistortion(true);
      audio.playWhoosh();
      this.crackT = -1;
      this._bearSay(-1, ['Ah! Glorious, glorious confusion!']);
      // never trap the Duchess inside an illusion
      if (this._blockedAt(p.x, p.y)) {
        const path = this._bfs(Math.floor(p.x), Math.floor(p.y), (i, j) => !this._solid(i, j));
        const tgt = path?.[path.length - 1];
        if (tgt) { p.x = tgt[0]; p.y = tgt[1]; }
      }
      if (this.path) this.path = null;
    }
    this.setTouchLabel('KeyT', this.tel ? 'Lens off' : 'Lens on');
  }

  /* ---------- Fire-stone ---------- */
  /** Pedestals stay sealed until their rune has been read through the lens. */
  _sealed(kind) {
    if (this.runes[kind].read) return false;
    this.sealedTries++;
    audio.playWarningTone();
    const o = kind === 'fire' ? FIRE : PRISM;
    this.floatText(this.px(o.i + 0.5), this.py(o.j) - this.c * 0.6,
      this.tel ? 'Sealed. Its rune shimmers somewhere in the labyrinth' : 'Sealed. Its rune can only be seen through the lens (T)',
      PALETTE.indigo, { size: 14, dur: 2.4 });
    return true;
  }

  _readRune(kind) {
    const r = this.runes[kind];
    const R = RUNES[kind];
    r.read = true;
    r.glow = 1;
    audio.playChime(kind === 'fire' ? 1 : 6, { gain: 0.08, force: true });
    audio.playChime(kind === 'fire' ? 3 : 8, { gain: 0.06, delay: 0.14, force: true });
    audio.playPluck(kind === 'fire' ? 330 : 660, 0.1);
    const x = this.px(R.i + 0.5), y = this.py(R.j + 0.5);
    this.particles.burst(x, y, 30, { kind: 'spark', speed: 120, life: 1.4, size: 2.2, color: R.col, drag: 1.6 });
    this.showBanner(`${R.title} is deciphered`, { sub: R.clue, dur: 6, accent: kind === 'fire' ? PALETTE.terracotta : PALETTE.indigo });
    this.pathTimer = 0;
  }

  _startPour() {
    if (this._sealed('fire')) return;
    this.pour = { level: 0, t: 0, drip: 0 };
    this.pours++;
    this.pourResult = null;
    audio.playWaterDrop();
  }

  _stopPour() {
    const L = this.pour.level;
    this.pour = null;
    const x = this.px(FIRE.i + 0.5), y = this.py(FIRE.j + 0.5) - this.c * 0.55;
    if (L < POUR_BAND[0]) {
      audio.playSteam();
      this.pourResult = { text: 'Too little: the Fire-stone only hisses.', t: 0, tone: PALETTE.indigo };
      this.particles.burst(x, y, 12, { kind: 'mote', speed: 40, life: 1.2, size: 3, color: '#FFFFFF', gravity: -60, drag: 1 });
    } else if (L <= POUR_BAND[1]) {
      this._kindle();
    } else {
      this._flare();
    }
  }

  _kindle() {
    this.fireLit = true;
    this.fireT = 0;
    this.pourResult = { text: 'Controlled flames: awe, not terror.', t: 0, tone: PALETTE.terracotta };
    audio.playFlame(false);
    audio.playChime(1, { gain: 0.08, force: true });
    const x = this.px(FIRE.i + 0.5), y = this.py(FIRE.j + 0.5) - this.c * 0.55;
    this.particles.burst(x, y, 30, { kind: 'ember', speed: 90, life: 1.6, size: 3, color: '#FF9A4A', gravity: -80, drag: 1.2 });
    this.showBanner('The Fire-stone kindles', {
      sub: 'In the Blazing World, fire-stones burn when they are wetted with water. The Fire Chapel lowers the western bridge.',
      dur: 5, accent: PALETTE.terracotta,
    });
    this.after(0.4, () => audio.playPluck(392, 0.12));
    this._checkBoth();
  }

  _flare() {
    this.fireFlare = 1;
    this.flash = 0.8;
    this.game.shake.add(0.4);
    audio.playFlame(true);
    audio.playWarningTone();
    this.pourResult = { text: 'Too much! The flames roar to the vaults…', t: 0, tone: PALETTE.rose };
    const x = this.px(FIRE.i + 0.5), y = this.py(FIRE.j + 0.5) - this.c * 0.55;
    this.particles.burst(x, y, 50, { kind: 'ember', speed: 220, life: 1.4, size: 4, color: '#FF7A2E', gravity: -120, drag: 1 });
    this._bearSay(-1, ['Ooh! Terrifying!', 'Splendidly terrifying!']);
  }

  /* ---------- the prism and the Star-stone ---------- */
  _turnPrism() {
    if (this._sealed('star')) return;
    this.prismDir = (this.prismDir + 1) % 8;
    this.prismTurns++;
    audio.playPluck(523 + this.prismDir * 40, 0.1);
    const b = this._castBeam();
    if (b.hit) {
      if (!this.alignPending) {
        this.alignPending = true;
        this.after(0.6, () => this._lightStar());
      }
    } else if (this.prismDir === 6 && b.blockedByFake) {
      this.floatText(this.px(PRISM.i + 0.5), this.py(PRISM.j) - this.c * 0.6, 'The beam breaks on a wall… is it real?', PALETTE.indigo, { size: 14, dur: 2.4 });
    }
  }

  /** March the prism beam cell by cell. */
  _castBeam() {
    const [dx, dy] = DIRS[this.prismDir];
    let i = PRISM.i, j = PRISM.j;
    for (let n = 0; n < 14; n++) {
      i += dx;
      j += dy;
      const ch = MAP[j]?.[i];
      if (ch === undefined) return { end: [i - dx * 0.5, j - dy * 0.5], hit: false };
      if (ch === 's') return { end: [i, j], hit: true };
      if (ch === 'F' && this.tel) return { end: [i - dx * 0.5, j - dy * 0.5], hit: false, blockedByFake: true };
      if (WALLISH.includes(ch) || ch === 'f' || ch === 'p') return { end: [i - dx * 0.5, j - dy * 0.5], hit: false };
    }
    return { end: [i, j], hit: false };
  }

  _lightStar() {
    this.alignPending = false;
    if (this.starLit) return;
    if (!this._castBeam().hit) return; // the telescope went back up
    this.starLit = true;
    this.starT = 0;
    audio.playChime(4, { gain: 0.08, force: true });
    audio.playChime(6, { gain: 0.06, delay: 0.12, force: true });
    const cp = this._chapelPos('star');
    const x = cp.x, y = cp.y - 30 * cp.s;
    this.particles.burst(x, y, 36, { kind: 'spark', speed: 140, life: 1.6, size: 2.4, color: '#BFD6F2', drag: 1.5 });
    this.showBanner('The Star-stone shines', {
      sub: 'A calm, comfortable light, the chapel of hope. Starlight lays the eastern bridge across the moat.',
      dur: 5, accent: PALETTE.indigo,
    });
    this._checkBoth();
  }

  _checkBoth() {
    if (!(this.fireLit && this.starLit) || this.archStarted) return;
    this.archStarted = true;
    this.after(1.6, () => {
      this.archGrow = true;
      audio.playSuccessChord();
      this.showBanner('A Coastal Mangrove Archway rises', {
        sub: 'Roots in the water, crown in the air: land AND water together. Hatimi need not give up either half.',
        dur: 6, accent: PALETTE.sage,
      });
      [0, 2, 3, 5].forEach((n, i) => audio.playChime(n, { delay: i * 0.18, gain: 0.06, force: true }));
    });
  }

  /* ---------- Hatimi ---------- */
  _guideHatimi() {
    const hm = this.hatimi;
    if (this.archG < 1) {
      this.hatimiTries++;
      audio.playWarningTone();
      this.hatimiBubble = { text: 'Which half of me should I give up?', lang: 'en', t: 0, dur: 3 };
      this.floatText(this.px(hm.x), this.py(4.5) - this.c * 1.7, 'Light both chapels first', PALETTE.terracotta, { size: 15, dur: 2.2 });
      return;
    }
    hm.state = 'walk';
    this.hatimiBubble = { text: 'Both of me? Here?', lang: 'en', t: 0, dur: 2.2 };
    audio.playChime(2, { gain: 0.07, force: true });
  }

  _settle() {
    const hm = this.hatimi;
    hm.state = 'settled';
    this.cheer = 1;
    audio.playSuccessChord();
    this.particles.burst(this.px(5.5), this.py(4.5) - this.c * 0.8, 30, { kind: 'petal', speed: 120, life: 2.2, size: 4, color: PALETTE.sage, gravity: 40, drag: 1.3, flutter: 30 });
    this.particles.burst(this.px(5.5), this.py(4.5) - this.c * 0.8, 24, { kind: 'spark', speed: 160, life: 1.5, size: 2.2, color: '#BFE3DC', drag: 1.5 });
    this.hatimiBubble = { text: 'তিমি আর হাতি, দুজনেই বাড়ি!', lang: 'bn', t: 0, dur: 3.4 };
    this.after(1.2, () => this.showBanner('হাঁস ছিল, সজারু, (ব্যাকরণ মানি না), হয়ে গেল ‘হাঁসজারু’ কেমনে তা জানি না।', {
      lang: 'bn',
      sub: 'There was a duck and a porcupine (grammar, I ignore it); how they became a duck-o-pine I do not know. (Sukumar Ray, “Khichuri”)',
      dur: 6.5, accent: PALETTE.sage,
    }));
    const secs = Math.max(1, Math.round(this.offTime));
    this.setNote(
      `You lowered the Bear-Men’s telescope after ${secs} second${secs === 1 ? '' : 's'}` +
      (this.toggles > 1 ? `, and flipped it ${this.toggles} times in all` : '') + '. ' +
      'Through the lens you read both hidden runes' +
      (this.scares ? `, though magnified fleas bit ${this.scares} time${this.scares === 1 ? '' : 's'} and left you ${this.hearts} heart${this.hearts === 1 ? '' : 's'} of focus. ` : ', and no magnified flea ever caught you. ') +
      `The Fire-stone took ${this.pours} pour${this.pours === 1 ? '' : 's'} to burn with control; the prism took ${this.prismTurns} turn${this.prismTurns === 1 ? '' : 's'} to find the Star-stone. ` +
      'Hatimi settled under the mangrove whole: elephant and whale at once, nobody choosing.',
    );
    this.saveStats({ toggles: this.toggles, lensOffAfter: secs, bites: this.scares, hearts: this.hearts, pours: this.pours, prismTurns: this.prismTurns });
    this.after(4.4, () => this.completeChapter({ x: this.px(5.5), y: this.py(4.5) - this.c, delay: 1.4 }));
  }

  /* ---------- Bear-Men chatter ---------- */
  _bearSay(idx, lines) {
    const pair = lines || BEAR_ARGUE[idx % BEAR_ARGUE.length];
    this.bearBubble = { who: 0, text: pair[0], t: 0, dur: 2.4 };
    if (pair[1]) this.after(1.6, () => { if (!this.completed) this.bearBubble = { who: 1, text: pair[1], t: 0, dur: 2.4 }; });
  }

  /* ======================================================================
     Input
     ====================================================================== */
  onKeyDown(e) {
    if (e.code === 'Escape') { this.game.goToHub(); return true; }
    if (this.completed) return e.code === 'Space';
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      this.path = null;
      this.pathAction = null;
      return true;
    }
    if (e.repeat) return e.code === 'Space';
    if (e.code === 'KeyT') { this._toggleTelescope(); return true; }
    if (e.code === 'Space' || e.code === 'Enter') { this._act(); return true; }
    return false;
  }

  _hitObject(x, y) {
    const c = this.c;
    const inRect = (cx, cy, hw, top, bottom) => x > cx - hw && x < cx + hw && y > cy - top && y < cy + bottom;
    for (const [o, name] of [[FIRE, 'fire'], [STAR, 'star'], [PRISM, 'prism']]) {
      const cx = this.px(o.i + 0.5), cy = this.py(o.j + 0.5);
      if (inRect(cx, cy, c * 0.6, c * 2.3, c * 0.5)) return name;
    }
    for (const kind of ['fire', 'star']) {
      const cp = this._chapelPos(kind);
      if (inRect(cp.x, cp.y, 30 * cp.s, 85 * cp.s, 30 * cp.s)) return kind;
    }
    const hm = this.hatimi;
    if (inRect(this.px(hm.x), this.py(4.85), c * 1.3, c * 1.4, c * 0.25)) return 'hatimi';
    for (let b = 0; b < 2; b++) {
      const bx = this.px(b ? 7.5 : 3.5), by = this.py(8.5) - this.wh;
      if (inRect(bx, by, c * 0.55, c * 1.3, c * 0.2)) return 'bear';
    }
    return null;
  }

  onPointerDown(x, y) {
    if (this.completed) return;
    if (this.pour) { this._stopPour(); return; }
    const hit = this._hitObject(x, y);
    if (hit === 'fire' && !this.fireLit) {
      if (this._sealed('fire')) return;
      if (this._dist(FIRE.i, FIRE.j) < 1.3) this._startPour();
      else this._walkTo((i, j) => Math.hypot(i + 0.5 - (FIRE.i + 0.5), j + 0.5 - (FIRE.j + 0.5)) < 1.3, () => this._startPour());
      return;
    }
    if (hit === 'prism' && !this.starLit) {
      if (this._sealed('star')) return;
      if (this._dist(PRISM.i, PRISM.j) < 1.3) this._turnPrism();
      else this._walkTo((i, j) => Math.hypot(i + 0.5 - (PRISM.i + 0.5), j + 0.5 - (PRISM.j + 0.5)) < 1.3, () => this._turnPrism());
      return;
    }
    if (hit === 'star' && !this.starLit) {
      this.floatText(x, y - 20, 'Turn the prism to send it starlight', PALETTE.indigo, { size: 14, dur: 2 });
      return;
    }
    if (hit === 'hatimi' && this.hatimi.state === 'tug') {
      if (this._hatimiDist() < 0.95) this._guideHatimi();
      else this._walkTo((i, j) => this._hatimiDist(i + 0.5, j + 0.5) < 0.95, () => this._guideHatimi());
      return;
    }
    if (hit === 'bear') {
      this.bearLine++;
      this._bearSay(this.bearLine, this.tel ? null : BEAR_SULK[this.bearLine % BEAR_SULK.length]);
      return;
    }
    const i = Math.floor((x - this.ox) / this.c), j = Math.floor((y - this.oy) / this.c);
    if (!this._solid(i, j)) this._walkTo((a, b) => a === i && b === j, null);
    else if (MAP[j]?.[i] === 'F') {
      this._hitFake = true;
      this.fakeBumps++;
      this.floatText(x, y, 'A wall?', PALETTE.ink, { size: 14 });
    }
  }

  onPointerMove(x, y) {
    if (this.completed) return;
    const hit = this._hitObject(x, y);
    const i = Math.floor((x - this.ox) / this.c), j = Math.floor((y - this.oy) / this.c);
    this.game.setCursor(hit || (!this._solid(i, j) && i >= 0 && i < COLS) ? 'pointer' : 'default');
  }

  /* ======================================================================
     Update
     ====================================================================== */
  update(dt) {
    this.t += dt;
    const g = this.game;
    const p = this.player;
    this.telAmt = damp(this.telAmt, this.tel ? 1 : 0, this.tel ? 5 : 3.2, dt);
    if (this.crackT >= 0) this.crackT += dt;
    this.flash = Math.max(0, this.flash - dt * 1.6);
    this.fireFlare = Math.max(0, this.fireFlare - dt * 0.7);
    if (this.fireLit) { this.fireT += dt; this.bridgeL = Math.min(1, this.bridgeL + dt * 0.9); }
    if (this.starLit) { this.starT += dt; this.bridgeR = Math.min(1, this.bridgeR + dt * 0.9); }
    if (this.archGrow) this.archG = Math.min(1, this.archG + dt / 2.6);
    this.cheer = Math.max(0, this.cheer - dt * 0.25);

    // ---- player ----
    this._hitFake = false;
    let mx = 0, my = 0;
    const busy = this.completed || this.pour || this.hatimi.state === 'settled';
    if (!busy && p.stun <= 0) {
      if (g.isDown('KeyA') || g.isDown('ArrowLeft')) mx -= 1;
      if (g.isDown('KeyD') || g.isDown('ArrowRight')) mx += 1;
      if (g.isDown('KeyW') || g.isDown('ArrowUp')) my -= 1;
      if (g.isDown('KeyS') || g.isDown('ArrowDown')) my += 1;
      if (mx || my) { this.path = null; this.pathAction = null; }
      if (!mx && !my && this.path) {
        const [tx, ty] = this.path[0];
        const dx = tx - p.x, dy = ty - p.y;
        const d = Math.hypot(dx, dy);
        if (d < 0.08) {
          p.x = tx;
          p.y = ty;
          this.path.shift();
          if (!this.path.length) this._arrive();
        } else {
          mx = dx / d;
          my = dy / d;
        }
      }
    }
    let moving = 0;
    if (mx || my) {
      const len = Math.hypot(mx, my);
      mx /= len;
      my /= len;
      const sp = SPEED * (1 - this.telAmt * 0.15) * dt;
      // the lens makes every step warble
      const wob = Math.sin(this.t * 7.5) * 0.45 * this.telAmt;
      const vx = (mx - my * wob) * sp, vy = (my + mx * wob) * sp;
      const bx = p.x, by = p.y;
      this._move(vx, vy);
      if (this.path && Math.hypot(p.x - bx, p.y - by) < sp * 0.2) {
        // path invalidated (illusion reappeared?)
        this.path = null;
        this.pathAction = null;
      }
      moving = Math.min(1, Math.hypot(p.x - bx, p.y - by) / (SPEED * dt + 1e-6));
      if (Math.abs(mx) > 0.2) p.facing = Math.sign(mx);
    }
    p.inv = Math.max(0, p.inv - dt);
    this.heartFlash = Math.max(0, this.heartFlash - dt * 1.5);
    // ---- runes: readable only while the lens is up ----
    for (const kind of ['fire', 'star']) {
      const r = this.runes[kind];
      r.glow = Math.max(0, r.glow - dt * 0.6);
      if (r.read) continue;
      const R = RUNES[kind];
      const near = Math.hypot(p.x - (R.i + 0.5), p.y - (R.j + 0.5)) < 0.75;
      if (near && this.tel && this.telAmt > 0.7 && !this.failed) {
        if (r.prog === 0) audio.playPluck(kind === 'fire' ? 262 : 523, 0.05);
        r.prog = Math.min(1, r.prog + dt / READ_TIME);
        if (r.prog >= 1) this._readRune(kind);
      } else r.prog = Math.max(0, r.prog - dt * 1.5);
    }
    if (p.stun > 0) {
      p.stun -= dt;
      this._move(p.kx * dt, 0);
      this._move(0, p.ky * dt);
      p.kx *= Math.exp(-6 * dt);
      p.ky *= Math.exp(-6 * dt);
    }
    if (this._hitFake && this.tel) {
      this.fakeBumpT = (this.fakeBumpT || 0) + dt;
      if (this.fakeBumpT > 0.5) { this.fakeBumps++; this.fakeBumpT = -1.5; }
    }
    p.walk = damp(p.walk, moving > 0.1 ? 1 : 0, 10, dt);
    p.phase += dt * 9 * p.walk;

    // ---- monsters ----
    for (const m of this.monsters) {
      const len = Math.hypot(m.b[0] - m.a[0], m.b[1] - m.a[1]) || 1;
      const sp = m.sp * (this.tel ? 1.25 : 0.6);
      m.u += (m.dir * sp * dt) / len;
      if (m.u > 1) { m.u = 1; m.dir = -1; }
      if (m.u < 0) { m.u = 0; m.dir = 1; }
      const e = Ease.inOutSine(m.u);
      m.x = lerp(m.a[0], m.b[0], e);
      m.y = lerp(m.a[1], m.b[1], e);
      if (m.b[0] !== m.a[0]) m.face = m.dir;
      if (this.tel && this.telAmt > 0.7 && p.inv <= 0 && !busy && !this.failed) {
        const d = Math.hypot(p.x - m.x, p.y - m.y);
        if (d < 0.62) this._scare(m, d);
      }
    }

    // ---- pouring ----
    if (this.pour) {
      this.pour.level += dt * 0.42;
      this.pour.t += dt;
      this.pour.drip -= dt;
      if (this.pour.drip <= 0) {
        this.pour.drip = 0.16;
        audio.playWaterDrop();
      }
      const x = this.px(FIRE.i + 0.5), y = this.py(FIRE.j + 0.5) - this.c * 1.1;
      this.particles.emit({ kind: 'dust', x: x + (Math.random() - 0.5) * 4, y, vx: 0, vy: 60, gravity: 400, max: 0.35, size: 1.8, color: '#9FD0E6', drag: 0 });
      if (this.pour.level >= 1) this._stopPour();
    }
    if (this.pourResult) {
      this.pourResult.t += dt;
      if (this.pourResult.t > 2.6) this.pourResult = null;
    }
    if (this.fireLit && Math.random() < dt * 10) {
      const x = this.px(FIRE.i + 0.5), y = this.py(FIRE.j + 0.5) - this.c * 0.6;
      this.particles.emit({ kind: 'ember', x: x + (Math.random() - 0.5) * this.c * 0.3, y, vx: (Math.random() - 0.5) * 10, vy: -30 - Math.random() * 30, max: 1 + Math.random(), size: 1.6 + Math.random() * 1.4, color: '#FFA24C', drag: 0.4 });
    }

    // ---- prism ----
    let target = (this.prismDir * Math.PI) / 4;
    while (target - this.prismAng > Math.PI) target -= TAU;
    while (target - this.prismAng < -Math.PI) target += TAU;
    this.prismAng = damp(this.prismAng, target, 10, dt);
    this.beam = this._castBeam();

    // ---- Hatimi ----
    const hm = this.hatimi;
    hm.phase += dt;
    if (hm.state === 'tug') {
      const raw = Math.sin(this.t * 0.85) * 0.75 + Math.sin(this.t * 2.3) * 0.25;
      hm.pull = damp(hm.pull, clamp(raw, -1, 1) * (this.archG >= 1 ? 0.35 : 1), 4, dt);
      hm.x = 5.5 + hm.pull * 0.32;
      if (Math.random() < dt * 1.5) {
        const side = hm.pull < 0 ? -1 : 1;
        const gx = this.px(side < 0 ? 0.5 : 10.5), gy = this.py(4.5) - this.c * 0.6;
        this.particles.emit({ kind: side < 0 ? 'petal' : 'mote', x: gx, y: gy, vx: -side * 30, vy: -10, max: 1.4, size: side < 0 ? 4 : 3, color: side < 0 ? '#5E9A5E' : '#BFE3DC', drag: 0.5, flutter: 20 });
      }
    } else if (hm.state === 'walk') {
      hm.pull = damp(hm.pull, 0, 4, dt);
      const dx = 5.5 - hm.x;
      hm.x += Math.sign(dx) * Math.min(Math.abs(dx), dt * 0.8);
      hm.walk = 1;
      hm.settle = Math.min(1, hm.settle + dt * 0.5);
      if (Math.abs(dx) < 0.01 && hm.settle >= 1) this._settle();
    } else {
      hm.walk = damp(hm.walk, 0, 4, dt);
      hm.settle = 1;
    }
    if (hm.state !== 'settled') {
      this.hatimiTimer = (this.hatimiTimer || 0) + dt;
      if (this.hatimiTimer > 6.5 && !this.hatimiBubble) {
        this.hatimiTimer = 0;
        this.hatimiBubbleN++;
        this.hatimiBubble = this.hatimiBubbleN % 2
          ? { text: 'তিমি ভাবে জলে যাই, হাতি বলে জঙ্গলে চল ভাই', lang: 'bn', t: 0, dur: 3.6 }
          : { text: 'The whale says “to the water!”, the elephant “to the jungle, brother!”', lang: 'en', t: 0, dur: 3.4 };
      }
    }
    if (this.hatimiBubble) {
      this.hatimiBubble.t += dt;
      if (this.hatimiBubble.t > this.hatimiBubble.dur) this.hatimiBubble = null;
    }

    // ---- Bear-Men ----
    if (this.bearBubble) {
      this.bearBubble.t += dt;
      if (this.bearBubble.t > this.bearBubble.dur) this.bearBubble = null;
    }
    this.bearTimer = (this.bearTimer || 0) + dt;
    if (this.bearTimer > (this.tel ? 5.2 : 9) && !this.bearBubble && !this.completed) {
      this.bearTimer = 0;
      this.bearLine++;
      this._bearSay(this.bearLine, this.tel ? null : BEAR_SULK[this.bearLine % BEAR_SULK.length]);
    }

    // ---- golden path (only visible to Sense & Reason) ----
    this.pathTimer -= dt;
    if (this.pathTimer <= 0) {
      this.pathTimer = 0.25;
      this.goldPath = this.tel ? [] : (this._objectivePath() || []);
    }

    // ---- hint ----
    if (this.tel && !this.everOff) {
      this.hintT += dt;
    }

    // ---- ambient motes in the rainbow light ----
    if (Math.random() < dt * 6) {
      this.particles.emit({
        kind: 'mote', x: Math.random() * g.w, y: this.oy + Math.random() * ROWS * this.c,
        vx: 6, vy: -4, max: 3 + Math.random() * 2, size: 1.2 + Math.random(), color: Math.random() < 0.5 ? PALETTE.goldLight : '#BFE3DC', drag: 0.1, flutter: 4,
      });
    }

    this._updateStrip();
    this._syncTouchLabel();
    this.updateInfra(dt);
  }

  _scare(m, d) {
    const p = this.player;
    const dx = (p.x - m.x) / (d || 1), dy = (p.y - m.y) / (d || 1);
    p.stun = 0.55;
    p.kx = dx * 5;
    p.ky = dy * 5;
    this.path = null;
    this.pathAction = null;
    this.scares++;
    this.hearts--;
    p.inv = INVULN;
    this.heartFlash = 1;
    this.pour = null;
    audio.playHurt();
    this.after(0.1, () => audio.playWarningTone());
    this.game.shake.add(0.45);
    this.flash = Math.max(this.flash, 0.35);
    const x = this.px(p.x), y = this.py(p.y) - this.c * 1.2;
    if (this.hearts <= 0) {
      this.failChapter({
        line: 'Through the Bear-Men’s glass, a flea became a monster, and the monster won…',
        sub: 'The lens shows the runes, but it also swells every flea. Raise it only to read; lower it (T) to cross the corridors safely.',
        x, y,
      });
      return;
    }
    this.floatText(x, y, this.hearts === 1 ? 'Bitten! One heart of focus left' : 'Bitten! −1 heart', PALETTE.rose, { size: 16, dur: 1.8 });
    if (this.hearts === 1) this._bearSay(-1, ['Splendid! Look how big it is!', 'Put the glass down, you fool!']);
  }

  _objectivePath() {
    const p = this.player;
    const near = (o) => (i, j) => Math.hypot(i + 0.5 - (o.i + 0.5), j + 0.5 - (o.j + 0.5)) < 1.3;
    const opts = [];
    const at = (R) => (i, j) => i === R.i && j === R.j;
    if (!this.fireLit) opts.push(this.runes.fire.read ? near(FIRE) : at(RUNES.fire));
    if (!this.starLit) opts.push(this.runes.star.read ? near(PRISM) : at(RUNES.star));
    if (this.fireLit && this.starLit && this.hatimi.state === 'tug') opts.push((i, j) => this._hatimiDist(i + 0.5, j + 0.5) < 0.95);
    let best = null;
    for (const pred of opts) {
      const path = this._bfs(Math.floor(p.x), Math.floor(p.y), pred);
      if (path && (!best || path.length < best.length)) best = path;
    }
    return best;
  }

  _updateStrip() {
    const g = this.game;
    if (this.completed) return;
    let goal;
    if (this.hatimi.state === 'settled') goal = 'Hatimi is home, whole.';
    else if (this.pour) goal = 'Pouring… press SPACE again inside the gold band';
    else if (this.tel && this.runes.fire.prog > 0 && !this.runes.fire.read) goal = 'Reading the Fire-rune… hold still under the lens';
    else if (this.tel && this.runes.star.prog > 0 && !this.runes.star.read) goal = 'Reading the Star-rune… hold still under the lens';
    else if (!this.runes.fire.read && !this.fireLit) {
      goal = this.tel ? 'Find the shimmering Fire-rune and stand on it (mind the magnified fleas)' : 'Follow the golden path to the Fire-rune, then raise the lens (T) to read it';
    } else if (!this.runes.star.read && !this.starLit) {
      goal = this.tel
        ? (this.everOff ? 'Find the shimmering Star-rune. Walls in your way? Lower the lens (T)' : 'Those walls are an illusion: lower the telescope (T) to find the true corridor')
        : 'Follow the golden path to the Star-rune, then raise the lens (T) to read it';
    } else if (this.tel && !(this.fireLit && this.starLit)) goal = 'Runes read. Lower the lens (T): the true corridors and the prism beam need Sense & Reason';
    else if (this.tel) goal = 'The telescope is up again: press T for Sense & Reason';
    else if (!(this.fireLit && this.starLit)) goal = `Light the chapels: Fire-stone ${this.fireLit ? '✓' : '○'} · Star-stone ${this.starLit ? '✓' : '○'}`;
    else if (this.archG < 1) goal = 'The Mangrove Archway is growing…';
    else goal = 'Guide Hatimi under the Mangrove Archway';
    g.strip.setGoal(goal);
    const prog = (this.runes.fire.read ? 0.075 : 0) + (this.runes.star.read ? 0.075 : 0) + (this.fireLit ? 0.25 : 0) + (this.starLit ? 0.25 : 0) + this.archG * 0.1 + (this.hatimi.state === 'settled' ? 0.25 : this.hatimi.state === 'walk' ? 0.12 : 0);
    g.strip.setProgress(prog);
  }

  _syncTouchLabel() {
    if (!this.touch) return;
    const f = this._focus();
    this.setTouchLabel('Space', f === 'pour' ? 'Stop' : f === 'fire' ? 'Pour' : f === 'prism' ? 'Turn' : f === 'hatimi' ? 'Guide' : 'Act');
  }

  /* ======================================================================
     Render
     ====================================================================== */
  render(ctx) {
    const { w, h, dpr } = this.game;
    const ta = this.telAmt;
    if (ta > 0.02) {
      const b = this.bufCtx;
      b.setTransform(dpr, 0, 0, dpr, 0, 0);
      this._renderWorld(b);
      // wavy lens distortion: re-draw the world in thin bands with sine offsets
      const amp = 5.5 * ta;
      const band = 6;
      ctx.drawImage(this.buf, 0, 0, w, h);
      for (let y = 0; y < h; y += band) {
        const off = Math.sin(y * 0.03 + this.t * 2.4) * amp + Math.sin(y * 0.011 - this.t * 1.3) * amp * 0.5;
        ctx.drawImage(this.buf, 0, y * dpr, w * dpr, band * dpr, off, y, w, band);
      }
    } else {
      this._renderWorld(ctx);
    }
    this._renderLens(ctx);
    if (this.flash > 0) {
      ctx.fillStyle = this.fireFlare > 0.3 ? rgba('#FF9A4A', this.flash * 0.35) : rgba('#FFFDF7', this.flash * 0.5);
      ctx.fillRect(0, 0, w, h);
    }
    this._renderUI(ctx);
    this.renderFloaters(ctx);
    this.renderBanner(ctx);
  }

  _renderWorld(ctx) {
    const { w, h } = this.game;
    const c = this.c, t = this.t;
    ctx.drawImage(this.bg.c, 0, 0, w, h);
    this._renderWater(ctx);
    this._renderBridges(ctx);
    this._renderGoldPath(ctx);
    this._renderRunes(ctx);
    this._renderBeam(ctx, false);

    // row-by-row: walls first, then whatever stands in that row
    const ents = [];
    const p = this.player;
    ents.push({ y: p.y, draw: () => this._drawPlayer(ctx) });
    for (const m of this.monsters) ents.push({ y: m.y + 0.01, draw: () => this._drawMonster(ctx, m) });
    ents.push({ y: FIRE.j + 0.6, draw: () => this._drawPedestal(ctx, 'fire') });
    ents.push({ y: STAR.j + 0.6, draw: () => this._drawPedestal(ctx, 'star') });
    ents.push({ y: PRISM.j + 0.6, draw: () => this._drawPedestal(ctx, 'prism') });
    ents.push({ y: 4.86, draw: () => this._drawHatimiAndArch(ctx) });
    ents.push({ y: 4.95, draw: () => { this._drawPortal(ctx, 'jungle'); this._drawPortal(ctx, 'ocean'); } });
    ents.push({ y: 8.9, draw: () => this._drawBears(ctx) });
    ents.sort((a, b) => a.y - b.y);
    let e = 0;
    for (let j = 0; j < ROWS; j++) {
      const S = this.strips[j];
      ctx.drawImage(S.c, this.ox, this.oy + j * c - this.wh, S.w, S.h);
      this._renderFakeWalls(ctx, j);
      while (e < ents.length && ents[e].y < j + 1) ents[e++].draw();
    }
    while (e < ents.length) ents[e++].draw();

    this._renderBeam(ctx, true);
    this._drawChapel(ctx, 'fire');
    this._drawChapel(ctx, 'star');
    for (const cm of this.cameos) this._drawCameo(ctx, cm);

    // rainbow prism light drifting across the city
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (let k = 0; k < 3; k++) {
      const bx = ((k * 0.37 + t * 0.012) % 1.2 - 0.1) * w;
      ctx.save();
      ctx.translate(bx, -h * 0.05);
      ctx.rotate(-0.55);
      ctx.globalAlpha = 0.13 + 0.05 * Math.sin(t * 0.7 + k);
      ctx.drawImage(this.rainbow, -c * 0.6, 0, c * (1 + k * 0.3), Math.hypot(w, h) * 1.1);
      ctx.restore();
    }
    ctx.restore();
    this.particles.render(ctx);
  }

  _renderWater(ctx) {
    const c = this.c, t = this.t;
    ctx.save();
    ctx.strokeStyle = 'rgba(235,250,248,0.55)';
    ctx.lineWidth = Math.max(1, c * 0.03);
    ctx.lineCap = 'round';
    for (let j = 3; j <= 5; j++) {
      for (let i = 3; i <= 7; i++) {
        const ch = MAP[j][i];
        if (ch === 'i') continue;
        const x = this.px(i), y = this.py(j);
        for (let k = 0; k < 2; k++) {
          const yy = y + c * (0.32 + k * 0.38) + Math.sin(t * 1.6 + i + k * 2) * c * 0.03;
          const xx = x + c * 0.15 + ((t * 0.12 * c + k * c * 0.4 + i * 13) % (c * 0.4));
          ctx.beginPath();
          ctx.moveTo(xx, yy);
          ctx.quadraticCurveTo(xx + c * 0.12, yy - c * 0.05, xx + c * 0.24, yy);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  }

  _renderBridges(ctx) {
    const c = this.c;
    for (const [i, amt, col, glow] of [[3, this.bridgeL, '#B8652E', '#FFB05A'], [7, this.bridgeR, '#8FA3C4', '#CFE0F7']]) {
      const x = this.px(i), y = this.py(4);
      if (amt <= 0) {
        // a ghostly outline of the bridge that could be
        ctx.save();
        ctx.setLineDash([3, 4]);
        ctx.strokeStyle = rgba(PALETTE.cream, 0.45);
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 2, y + c * 0.22, c - 4, c * 0.56);
        ctx.restore();
        continue;
      }
      drawGlow(ctx, x + c / 2, y + c / 2, c * 0.9, glow, 0.35 * amt);
      const planks = 6;
      const shown = Math.ceil(planks * Ease.outCubic(amt));
      for (let k = 0; k < shown; k++) {
        const px = x + (k / planks) * c;
        ctx.fillStyle = mixHex(col, '#FFFFFF', (k % 2) * 0.12);
        ctx.fillRect(px + 0.5, y + c * 0.2, c / planks - 1, c * 0.6);
      }
      ctx.strokeStyle = rgba(PALETTE.ink, 0.6);
      ctx.lineWidth = Math.max(1, c * 0.03);
      ctx.beginPath();
      ctx.moveTo(x, y + c * 0.2);
      ctx.quadraticCurveTo(x + c / 2, y + c * 0.12, x + c * amt, y + c * 0.2);
      ctx.moveTo(x, y + c * 0.8);
      ctx.quadraticCurveTo(x + c / 2, y + c * 0.72, x + c * amt, y + c * 0.8);
      ctx.stroke();
    }
  }

  _renderGoldPath(ctx) {
    const P = this.goldPath;
    if (!P.length || this.telAmt > 0.6) return;
    const a = 1 - this.telAmt / 0.6;
    const c = this.c;
    ctx.save();
    for (let k = 1; k < P.length; k++) {
      const [x, y] = P[k];
      const pulse = 0.5 + 0.5 * Math.sin(this.t * 5 - k * 0.7);
      drawGlow(ctx, this.px(x), this.py(y), c * 0.28, PALETTE.gold, a * (0.25 + pulse * 0.3));
      ctx.fillStyle = rgba(PALETTE.goldLight, a * (0.6 + pulse * 0.4));
      ctx.beginPath();
      ctx.arc(this.px(x), this.py(y), Math.max(1.6, c * 0.05) * (0.8 + pulse * 0.4), 0, TAU);
      ctx.fill();
    }
    const [ex, ey] = P[P.length - 1];
    drawSparkle(ctx, this.px(ex), this.py(ey) - c * 0.1, c * 0.16, PALETTE.gold, a, this.t);
    ctx.restore();
  }

  _renderFakeWalls(ctx, j) {
    const ta = this.telAmt;
    if (ta < 0.02) return;
    const c = this.c;
    for (let i = 0; i < COLS; i++) {
      if (MAP[j][i] !== 'F') continue;
      const shimmer = 0.85 + 0.15 * Math.sin(this.t * 3 + i);
      const wob = Math.sin(this.t * 2.2 + i * 1.7) * c * 0.03 * ta;
      ctx.save();
      ctx.globalAlpha = ta * shimmer;
      // dissolving upward as the illusion breaks
      const rise = (1 - ta) * c * 0.4;
      ctx.drawImage(this.wallSprite.c, this.px(i) + wob, this.py(j) - this.wh - rise, c, c + this.wh);
      ctx.restore();
    }
  }

  _renderBeam(ctx, glowPass) {
    const b = this.beam;
    if (!b) return;
    const c = this.c;
    const x0 = this.px(PRISM.i + 0.5), y0 = this.py(PRISM.j + 0.5) - c * 0.62;
    const x1 = this.px(b.end[0] + 0.5), y1 = this.py(b.end[1] + 0.5) - c * (b.hit ? 0.62 : 0.4);
    const cols = ['#E0606A', '#E99A4C', '#EBD35A', '#7CC48A', '#6FA8DC', '#8E7CC3'];
    const len = Math.hypot(x1 - x0, y1 - y0) || 1;
    const nx = -(y1 - y0) / len, ny = (x1 - x0) / len;
    const wide = c * (b.hit ? 0.06 : 0.045);
    ctx.save();
    if (!glowPass) {
      ctx.globalAlpha = 0.55;
      cols.forEach((col, k) => {
        const o = (k - 2.5) * wide;
        ctx.strokeStyle = col;
        ctx.lineWidth = wide;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1 + nx * o * 1.6, y1 + ny * o * 1.6);
        ctx.stroke();
      });
    } else {
      ctx.globalCompositeOperation = 'screen';
      ctx.strokeStyle = 'rgba(255,253,240,0.55)';
      ctx.lineWidth = Math.max(1, c * 0.03);
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
      drawGlow(ctx, x1, y1, c * (b.hit ? 0.7 : 0.35), b.hit ? '#CFE0F7' : '#FFF3D0', 0.7);
    }
    ctx.restore();
  }

  _renderLens(ctx) {
    const ta = this.telAmt;
    const { w, h } = this.game;
    if (ta < 0.01 && this.crackT < 0) return;
    const V = this.vignette;
    ctx.save();
    // warm brass tint inside the lens
    ctx.fillStyle = rgba('#C9963F', 0.08 * ta);
    ctx.fillRect(0, 0, w, h);
    // the lens ring: grows outward and fades as it shatters
    const grow = this.tel ? 1 + (1 - ta) * 0.25 : 1 + (1 - ta) * 0.35;
    ctx.globalAlpha = ta;
    ctx.translate(w / 2, h / 2);
    ctx.scale(grow, grow);
    ctx.drawImage(V.c, -w / 2, -h / 2, w, h);
    ctx.restore();
    // cracks spreading over the glass
    if (this.crackT >= 0 && this.crackT < 0.7) {
      const a = 1 - this.crackT / 0.7;
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.strokeStyle = rgba('#FFFFFF', 0.85 * a);
      ctx.lineWidth = 1.6;
      const R = Math.min(V.rx, V.ry) * 0.92;
      const sx = V.rx / Math.min(V.rx, V.ry), sy = V.ry / Math.min(V.rx, V.ry);
      for (const cr of this.cracks) {
        ctx.beginPath();
        cr.forEach(([x, y], k) => {
          const X = x * R * sx, Y = y * R * sy;
          if (k === 0) ctx.moveTo(X, Y);
          else ctx.lineTo(X, Y);
        });
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  /** Rune sigils inlaid in the floor: seen only through the lens until deciphered. */
  _renderRunes(ctx) {
    const c = this.c, t = this.t, ta = this.telAmt;
    for (const kind of ['fire', 'star']) {
      const r = this.runes[kind], R = RUNES[kind];
      const a = r.read ? 0.38 + r.glow * 0.62 : ta * (0.72 + 0.28 * Math.sin(t * 3 + R.i));
      if (a < 0.02) continue;
      const x = this.px(R.i + 0.5), y = this.py(R.j + 0.5) + c * 0.06;
      const ink = kind === 'fire' ? '#9A3A1E' : '#2F3F7A';
      ctx.save();
      ctx.globalAlpha = a;
      drawGlow(ctx, x, y, c * (0.8 + r.prog * 0.3), R.col, r.read ? 0.4 : 0.6 + r.prog * 0.4);
      ctx.translate(x, y);
      ctx.scale(1, 0.58);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(1.2, c * 0.035);
      ctx.beginPath(); ctx.arc(0, 0, c * 0.36, 0, TAU); ctx.stroke();
      ctx.save();
      ctx.rotate(t * (r.read ? 0.15 : 0.7) * (kind === 'fire' ? 1 : -1));
      ctx.setLineDash([c * 0.05, c * 0.07]);
      ctx.strokeStyle = rgba(R.col, 0.95);
      ctx.beginPath(); ctx.arc(0, 0, c * 0.29, 0, TAU); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = rgba(R.col, 0.55);
      ctx.beginPath();
      if (kind === 'fire') {
        // flame over a water drop: fire-stones kindle when wetted
        ctx.moveTo(0, -c * 0.22);
        ctx.bezierCurveTo(c * 0.14, -c * 0.06, c * 0.1, c * 0.06, 0, c * 0.08);
        ctx.bezierCurveTo(-c * 0.1, c * 0.06, -c * 0.14, -c * 0.06, 0, -c * 0.22);
        ctx.fill(); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, c * 0.11);
        ctx.quadraticCurveTo(c * 0.07, c * 0.2, 0, c * 0.23);
        ctx.quadraticCurveTo(-c * 0.07, c * 0.2, 0, c * 0.11);
        ctx.stroke();
      } else {
        // eight-rayed star with an arrow pointing north
        for (let k = 0; k < 8; k++) {
          const ang = (k / 8) * TAU, rr = k % 2 ? c * 0.09 : c * 0.17;
          ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
          ctx.lineTo(Math.cos(ang + TAU / 16) * c * 0.05, Math.sin(ang + TAU / 16) * c * 0.05);
        }
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, -c * 0.19); ctx.lineTo(0, -c * 0.31);
        ctx.moveTo(-c * 0.05, -c * 0.26); ctx.lineTo(0, -c * 0.31); ctx.lineTo(c * 0.05, -c * 0.26);
        ctx.stroke();
      }
      ctx.restore();
      if (!r.read) {
        for (let k = 0; k < 3; k++) {
          const ang = t * 1.4 + (k * TAU) / 3;
          drawSparkle(ctx, x + Math.cos(ang) * c * 0.38, y - c * 0.28 + Math.sin(ang) * c * 0.12, c * 0.07, '#FFF6DA', a, t * 2 + k);
        }
      }
    }
  }

  /** Focus hearts and rune tally, top-left under the HUD. */
  _renderFocus(ctx) {
    const x = 16, y = 78, W = 168, H = 58;
    const shake = this.heartFlash > 0 ? Math.sin(this.t * 70) * 3 * this.heartFlash : 0;
    ctx.save();
    ctx.translate(shake, 0);
    ctx.fillStyle = 'rgba(255,253,247,0.86)';
    ctx.strokeStyle = this.heartFlash > 0 ? rgba(PALETTE.rose, 0.4 + this.heartFlash * 0.6) : rgba(PALETTE.ink, 0.15);
    ctx.lineWidth = this.heartFlash > 0 ? 2 : 1;
    roundRect(ctx, x, y, W, H, 12);
    ctx.fill();
    ctx.stroke();
    ctx.textBaseline = 'middle';
    ctx.font = `700 10px ${FONTS.ui}`;
    ctx.fillStyle = rgba(PALETTE.ink, 0.6);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '1.5px';
    ctx.fillText('FOCUS', x + 12, y + 18);
    ctx.fillText('RUNES', x + 12, y + 41);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    for (let i = 0; i < HEARTS; i++) {
      const on = i < this.hearts;
      const hx = x + 80 + i * 26, hy = y + 18;
      const beat = on && this.hearts === 1 ? 1 + 0.12 * Math.max(0, Math.sin(this.t * 6)) : 1;
      ctx.save();
      ctx.translate(hx, hy);
      ctx.scale(beat, beat);
      ctx.beginPath();
      ctx.moveTo(0, 7);
      ctx.bezierCurveTo(-11, -1, -7, -10, 0, -4);
      ctx.bezierCurveTo(7, -10, 11, -1, 0, 7);
      ctx.fillStyle = on ? PALETTE.rose : 'rgba(44,42,41,0.1)';
      ctx.fill();
      ctx.strokeStyle = on ? '#7A2A33' : 'rgba(44,42,41,0.3)';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      if (on) {
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.beginPath(); ctx.ellipse(-3.5, -3, 2, 1.3, -0.6, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }
    ['fire', 'star'].forEach((kind, i) => {
      const read = this.runes[kind].read;
      const rx = x + 80 + i * 26, ry = y + 41;
      ctx.beginPath();
      ctx.arc(rx, ry, 8, 0, TAU);
      ctx.fillStyle = read ? RUNES[kind].col : 'rgba(44,42,41,0.08)';
      ctx.fill();
      ctx.strokeStyle = read ? PALETTE.ink : 'rgba(44,42,41,0.3)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.font = `700 9px ${FONTS.ui}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = read ? PALETTE.ink : 'rgba(44,42,41,0.4)';
      ctx.fillText(kind === 'fire' ? 'F' : 'S', rx, ry + 0.5);
      ctx.textAlign = 'left';
    });
    ctx.restore();
  }

  _renderUI(ctx) {
    const c = this.c;
    const p = this.player;
    const ppx = this.px(p.x), ppy = this.py(p.y);
    this._renderFocus(ctx);
    for (const kind of ['fire', 'star']) {
      const r = this.runes[kind];
      if (r.read || r.prog <= 0) continue;
      const rx = ppx, ry = ppy - c * 1.45;
      ctx.save();
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(255,253,247,0.85)';
      ctx.beginPath(); ctx.arc(rx, ry, 13, 0, TAU); ctx.stroke();
      ctx.strokeStyle = RUNES[kind].col === '#BFD6F2' ? PALETTE.indigo : PALETTE.terracotta;
      ctx.beginPath(); ctx.arc(rx, ry, 13, -Math.PI / 2, -Math.PI / 2 + TAU * r.prog); ctx.stroke();
      ctx.restore();
    }
    // keyboard hints in the world
    const f = this._focus();
    if (!this.completed && !this.pour) {
      if (f === 'fire') this.drawKeyHint(ctx, this.px(FIRE.i + 0.5), this.py(FIRE.j + 0.5) + c * 0.85, 'Space', 'Pour water', 1);
      if (f === 'prism') this.drawKeyHint(ctx, this.px(PRISM.i + 0.5) - c * 0.4, this.py(PRISM.j) - c * 1.05, 'Space', 'Turn prism', 1);
      if (f === 'hatimi') this.drawKeyHint(ctx, this.px(this.hatimi.x), this.py(4.5) + c * 0.85, 'Space', this.archG >= 1 ? 'Guide Hatimi' : 'Help Hatimi', 1);
    }
    if (!this.completed && !this.pour) {
      const a = 0.75 + 0.25 * Math.sin(this.t * 4);
      const nearUnread = ['fire', 'star'].some((k) => !this.runes[k].read && Math.hypot(p.x - (RUNES[k].i + 0.5), p.y - (RUNES[k].j + 0.5)) < 0.75);
      if (!this.tel && nearUnread) this.drawKeyHint(ctx, ppx, ppy - c * 1.75, 'T', 'Raise the lens to read', a);
      else if (this.tel && !this.everOff && this.runes.fire.read && (this.hintT > 7 || this.fakeBumps > 0)) this.drawKeyHint(ctx, ppx, ppy - c * 1.75, 'T', 'Lower the telescope?', a);
    }
    // pour gauge
    if (this.pour) {
      const gx = this.px(FIRE.i + 1) + c * 0.35, gy = this.py(FIRE.j) - c * 0.2;
      const gh = c * 2.2, gw = Math.max(10, c * 0.22);
      ctx.save();
      ctx.fillStyle = 'rgba(255,253,247,0.92)';
      roundRect(ctx, gx - 4, gy - 4, gw + 8, gh + 8, 6);
      ctx.fill();
      ctx.strokeStyle = rgba(PALETTE.ink, 0.4);
      ctx.stroke();
      const band = (v) => gy + gh * (1 - v);
      ctx.fillStyle = rgba(PALETTE.gold, 0.45);
      ctx.fillRect(gx, band(POUR_BAND[1]), gw, band(POUR_BAND[0]) - band(POUR_BAND[1]));
      ctx.fillStyle = rgba('#6FA8DC', 0.85);
      ctx.fillRect(gx, band(this.pour.level), gw, gh * this.pour.level);
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(gx - 3, band(this.pour.level));
      ctx.lineTo(gx + gw + 3, band(this.pour.level));
      ctx.stroke();
      ctx.restore();
      this.drawKeyHint(ctx, gx + gw / 2 + c * 0.4, gy + gh + c * 0.45, 'Space', 'Stop in the gold', 1);
    }
    if (this.pourResult) {
      const a = Math.min(1, this.pourResult.t * 5) * (1 - clamp((this.pourResult.t - 2.1) / 0.5));
      this.drawBubble(ctx, this.px(FIRE.i + 0.9), this.py(FIRE.j) - c * 1.9, this.pourResult.text, { alpha: a, size: 14, tone: this.pourResult.tone, maxW: 200 });
    }
    // Bear-Men bubbles
    const bb = this.bearBubble;
    if (bb) {
      const a = Math.min(1, bb.t * 6) * (1 - clamp((bb.t - bb.dur + 0.35) / 0.35));
      const bx = this.px(bb.who ? 7.5 : 3.5), by = this.py(8.5) - this.wh - c * 1.25;
      this.drawBubble(ctx, bx, by, bb.text, { alpha: a, size: clamp(c * 0.3, 12, 16), tone: '#6B4226', maxW: 190 });
    }
    // Hatimi's bubble
    const hb = this.hatimiBubble;
    if (hb) {
      const a = Math.min(1, hb.t * 5) * (1 - clamp((hb.t - hb.dur + 0.4) / 0.4));
      this.drawBubble(ctx, this.px(this.hatimi.x) - c * 0.6, this.py(4.5) - c * (this.archG > 0.5 ? 2.2 : 1.35), hb.text, { alpha: a, lang: hb.lang, size: clamp(c * 0.3, 12, 16), tone: PALETTE.indigo, maxW: 240 });
    }
  }

  /* ---------- characters & props ---------- */
  _drawPlayer(ctx) {
    const p = this.player;
    if (p.inv > 0 && Math.floor(p.inv * 12) % 2 === 0) return;
    const scared = p.stun > 0 ? 1 : 0;
    const jitter = scared ? Math.sin(this.t * 60) * 1.2 : 0;
    drawDuchess(ctx, this.px(p.x) + jitter, this.py(p.y) + this.c * 0.22, this.fs, {
      t: this.t, walk: p.walk, phase: p.phase, facing: p.facing, scared, insight: 1 - this.telAmt,
    });
  }

  _drawMonster(ctx, m) {
    const c = this.c;
    const ta = this.telAmt;
    const size = c * lerp(0.13, 1.45, Ease.inOutCubic(ta));
    const hop = ta < 0.3 ? Math.abs(Math.sin(this.t * 8 + m.ph)) * c * 0.12 : 0;
    drawVermin(ctx, this.px(m.x), this.py(m.y) + c * 0.2 - hop, size, { t: this.t + m.ph, kind: m.kind, facing: m.face, menace: ta });
  }

  _drawPedestal(ctx, kind) {
    const c = this.c, t = this.t;
    const o = kind === 'fire' ? FIRE : kind === 'star' ? STAR : PRISM;
    const x = this.px(o.i + 0.5), y = this.py(o.j + 0.5) + c * 0.25;
    // column
    ctx.save();
    ctx.fillStyle = 'rgba(44,42,41,0.2)';
    ctx.beginPath();
    ctx.ellipse(x, y + c * 0.02, c * 0.32, c * 0.09, 0, 0, TAU);
    ctx.fill();
    const colW = c * 0.34, colH = c * 0.62;
    const gr = ctx.createLinearGradient(x - colW / 2, 0, x + colW / 2, 0);
    gr.addColorStop(0, '#C9963F');
    gr.addColorStop(0.5, '#F2DC9C');
    gr.addColorStop(1, '#B4843A');
    ctx.fillStyle = gr;
    ctx.fillRect(x - colW / 2, y - colH, colW, colH);
    ctx.fillRect(x - colW * 0.7, y - c * 0.08, colW * 1.4, c * 0.08);
    ctx.fillRect(x - colW * 0.7, y - colH - c * 0.06, colW * 1.4, c * 0.07);
    ctx.strokeStyle = rgba(PALETTE.ink, 0.6);
    ctx.lineWidth = 1;
    ctx.strokeRect(x - colW / 2, y - colH, colW, colH);
    const topY = y - colH - c * 0.06;
    if (kind === 'fire') {
      // basin and the Fire-stone
      ctx.fillStyle = '#6E4A2A';
      ctx.beginPath();
      ctx.ellipse(x, topY, c * 0.3, c * 0.1, 0, 0, Math.PI);
      ctx.fill();
      const lit = this.fireLit ? 1 : 0;
      ctx.fillStyle = mixHex('#4A2A22', '#E2703A', lit * (0.75 + 0.25 * Math.sin(t * 9)));
      ctx.beginPath();
      ctx.ellipse(x, topY - c * 0.06, c * 0.17, c * 0.11, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = rgba(PALETTE.ink, 0.6);
      ctx.stroke();
      const flame = this.fireLit ? 1 : 0;
      const flare = this.fireFlare;
      if (flame || flare > 0.02) {
        drawGlow(ctx, x, topY - c * 0.3, c * (0.9 + flare * 2.2), '#FF9A4A', 0.55 + flare * 0.4);
        drawFlame(ctx, x, topY - c * 0.08, c * (0.42 + flare * 1.6), t, 1);
        drawFlame(ctx, x - c * 0.1, topY - c * 0.06, c * (0.26 + flare * 1.1), t + 1.3, 2);
        drawFlame(ctx, x + c * 0.11, topY - c * 0.06, c * (0.3 + flare * 1.2), t + 2.1, 3);
      }
      if (this.pour) {
        // a little ewer tips water onto the stone
        const ex = x - c * 0.05, ey = topY - c * 0.95;
        ctx.save();
        ctx.translate(ex, ey);
        ctx.rotate(0.7);
        ctx.fillStyle = '#C9963F';
        ctx.beginPath();
        ctx.ellipse(0, 0, c * 0.14, c * 0.18, 0, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = rgba(PALETTE.ink, 0.7);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(c * 0.1, -c * 0.08);
        ctx.lineTo(c * 0.26, -c * 0.16);
        ctx.lineWidth = Math.max(2, c * 0.05);
        ctx.strokeStyle = '#B4843A';
        ctx.stroke();
        ctx.restore();
        ctx.strokeStyle = rgba('#9FD0E6', 0.9);
        ctx.lineWidth = Math.max(1.5, c * 0.04);
        ctx.beginPath();
        ctx.moveTo(ex + c * 0.06, ey + c * 0.12);
        ctx.quadraticCurveTo(ex + c * 0.05, ey + c * 0.5, x, topY - c * 0.12);
        ctx.stroke();
      }
    } else if (kind === 'star') {
      const lit = this.starLit ? 1 : 0;
      drawGlow(ctx, x, topY - c * 0.2, c * (0.5 + lit * 0.7), '#BFD6F2', 0.35 + lit * 0.5);
      ctx.fillStyle = mixHex('#56607E', '#DCEBFA', lit);
      ctx.beginPath();
      ctx.moveTo(x, topY - c * 0.42);
      ctx.lineTo(x + c * 0.13, topY - c * 0.14);
      ctx.lineTo(x, topY);
      ctx.lineTo(x - c * 0.13, topY - c * 0.14);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = rgba(PALETTE.ink, 0.6);
      ctx.stroke();
      if (lit) drawSparkle(ctx, x, topY - c * 0.2, c * 0.22, '#FFFFFF', 0.8, t);
    } else {
      // the prism, turning on its column
      ctx.save();
      ctx.translate(x, topY - c * 0.18);
      ctx.rotate(this.prismAng + Math.PI / 2);
      const r = c * 0.22;
      ctx.fillStyle = 'rgba(225,240,248,0.75)';
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r * 0.9, r * 0.6);
      ctx.lineTo(-r * 0.9, r * 0.6);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = rgba(PALETTE.ink, 0.7);
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(224,96,106,0.7)';
      ctx.beginPath();
      ctx.moveTo(-r * 0.3, -r * 0.3);
      ctx.lineTo(r * 0.3, r * 0.5);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  _drawChapel(ctx, kind) {
    const c = this.c;
    const o = kind === 'fire' ? FIRE : STAR;
    const lit = kind === 'fire' ? this.fireLit : this.starLit;
    const litT = kind === 'fire' ? this.fireT : this.starT;
    const { x, y, s } = this._chapelPos(kind);
    // tether of light from pedestal to chapel once lit
    if (lit) {
      ctx.save();
      ctx.strokeStyle = rgba(kind === 'fire' ? '#FFB05A' : '#CFE0F7', 0.6 * clamp(litT));
      ctx.lineWidth = Math.max(1.2, c * 0.045);
      ctx.setLineDash([c * 0.08, c * 0.08]);
      ctx.lineDashOffset = -this.t * c * 0.4;
      ctx.beginPath();
      ctx.moveTo(x, y + 26 * s);
      ctx.lineTo(this.px(o.i + 0.5), this.py(o.j + 0.5) - c * 0.55);
      ctx.stroke();
      ctx.restore();
    }
    drawChapel(ctx, x, y, s, kind, lit ? Math.min(1, litT * 1.5) : 0, this.t, kind === 'fire' ? this.fireFlare : 0);
  }

  /** Where a floating chapel hovers: in the side margins when there is room, else above its pedestal. */
  _chapelPos(kind) {
    const c = this.c;
    const o = kind === 'fire' ? FIRE : STAR;
    const bob = Math.sin(this.t * 1.2 + (kind === 'fire' ? 0 : 2)) * c * 0.06;
    if (this.sideChapels) {
      const s = Math.min(c / 40, (this.ox * 0.7) / 60);
      const x = kind === 'fire' ? this.ox * 0.5 : this.game.w - this.ox * 0.5;
      return { x, y: this.py(o.j + 1.6) + bob, s };
    }
    return { x: this.px(o.i + 0.5), y: this.py(o.j + 0.5) - c * 1.45 + bob, s: c / 52 };
  }

  _drawPortal(ctx, kind) {
    const c = this.c;
    const i = kind === 'jungle' ? 0 : 10;
    const x = this.px(i + 0.5), base = this.py(4.5) - this.wh + c * 0.3;
    const pull = this.hatimi.state === 'tug' ? this.hatimi.pull : 0;
    const strength = kind === 'jungle' ? clamp(-pull) : clamp(pull);
    drawGlow(ctx, x, base - c * 0.6, c * (0.8 + strength * 0.6), kind === 'jungle' ? '#7DBE6A' : '#7FC6E0', 0.25 + strength * 0.5);
    const aw = c * 0.44, ah = c * 1.15;
    ctx.save();
    // opening
    ctx.beginPath();
    ctx.moveTo(x - aw, base);
    ctx.lineTo(x - aw, base - ah + aw);
    ctx.arc(x, base - ah + aw, aw, Math.PI, 0);
    ctx.lineTo(x + aw, base);
    ctx.closePath();
    ctx.save();
    ctx.clip();
    if (kind === 'jungle') {
      ctx.fillStyle = '#2E5A36';
      ctx.fillRect(x - aw, base - ah, aw * 2, ah);
      for (let k = 0; k < 7; k++) {
        const lx = x + Math.sin(k * 2.1) * aw * 0.7;
        const ly = base - ah * (0.15 + (k / 7) * 0.8);
        const sway = Math.sin(this.t * 1.5 + k) * 0.2 * (0.4 + strength);
        ctx.fillStyle = k % 2 ? '#5E9A5E' : '#7DBE6A';
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(-0.6 + k * 0.4 + sway);
        ctx.beginPath();
        ctx.ellipse(0, 0, aw * 0.55, aw * 0.18, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
    } else {
      const gr = ctx.createLinearGradient(0, base - ah, 0, base);
      gr.addColorStop(0, '#BFE3EE');
      gr.addColorStop(0.45, '#6FA8C9');
      gr.addColorStop(1, '#2F5F86');
      ctx.fillStyle = gr;
      ctx.fillRect(x - aw, base - ah, aw * 2, ah);
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = Math.max(1, c * 0.03);
      for (let k = 0; k < 3; k++) {
        const wy = base - ah * (0.2 + k * 0.17);
        ctx.beginPath();
        for (let s = -1; s <= 1.01; s += 0.25) {
          const wx = x + s * aw;
          const yy = wy + Math.sin(s * 6 + this.t * (2 + strength * 3) + k) * c * 0.04;
          if (s === -1) ctx.moveTo(wx, yy);
          else ctx.lineTo(wx, yy);
        }
        ctx.stroke();
      }
    }
    ctx.restore();
    // golden frame
    ctx.strokeStyle = '#D4A359';
    ctx.lineWidth = Math.max(2, c * 0.1);
    ctx.stroke();
    ctx.strokeStyle = rgba(PALETTE.ink, 0.65);
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = PALETTE.cream;
    ctx.font = `600 ${Math.max(8, c * 0.17)}px ${FONTS.ui}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = rgba(PALETTE.ink, 0.7);
    ctx.fillText(kind === 'jungle' ? 'JUNGLE' : 'OCEAN', x, base - ah - c * 0.08);
    ctx.restore();
  }

  _drawHatimiAndArch(ctx) {
    const c = this.c;
    const hm = this.hatimi;
    const gx = this.px(5.5), gy = this.py(4.5) + c * 0.36;
    if (this.archG > 0) drawMangrove(ctx, gx, gy, c, this.archG, this.t, false);
    drawHatimi(ctx, this.px(hm.x), gy, c / 46, {
      t: this.t, pull: hm.state === 'tug' ? hm.pull : 0, settled: hm.state === 'settled' ? 1 : hm.settle * 0.5, walk: hm.walk,
    });
    if (this.archG > 0) drawMangrove(ctx, gx, gy, c, this.archG, this.t, true);
  }

  _drawBears(ctx) {
    const c = this.c;
    const by = this.py(8.5) - this.wh + c * 0.12;
    for (let b = 0; b < 2; b++) {
      const talking = this.bearBubble && this.bearBubble.who === b ? 1 : 0;
      drawBearMan(ctx, this.px(b ? 7.5 : 3.5), by, c / 46, {
        t: this.t + b * 1.7, talk: talking, flip: b ? -1 : 1, sulk: this.tel ? 0 : 1, hue: b ? '#7A4E33' : '#94643F',
      });
    }
  }

  _drawCameo(ctx, cm) {
    const s = this.c / 46;
    const hop = this.cheer > 0 ? Math.abs(Math.sin(this.t * 9)) * this.c * 0.3 * this.cheer : 0;
    if (cm.kind === 'hansjaru') drawHansjaru(ctx, cm.x, cm.y - hop, s, this.t, cm.face);
    else drawBakachhap(ctx, cm.x, cm.y - hop, s, this.t, cm.face);
  }
}

/* ==========================================================================
   Bespoke characters
   ========================================================================== */

/** The Duchess: 17th-century silhouette, pearl-accented cap, radiant quill. Feet at (x, y). */
function drawDuchess(ctx, x, y, s, st) {
  const { t = 0, walk = 0, phase = 0, facing = 1, scared = 0, insight = 0 } = st;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s * facing, s);
  ctx.fillStyle = 'rgba(44,42,41,0.2)';
  ctx.beginPath();
  ctx.ellipse(0, 0.5, 15, 3.6, 0, 0, TAU);
  ctx.fill();
  const bob = Math.abs(Math.sin(phase)) * 1.3 * walk;
  const sway = Math.sin(phase) * 2.2 * walk;
  ctx.lineJoin = 'round';
  // feet peeking under the hem
  if (walk > 0.05) {
    ctx.fillStyle = '#3B2A22';
    ctx.beginPath();
    ctx.ellipse(-4 + Math.sin(phase) * 3, -0.5, 3, 1.6, 0, 0, TAU);
    ctx.ellipse(5 - Math.sin(phase) * 3, -0.5, 3, 1.6, 0, 0, TAU);
    ctx.fill();
  }
  ctx.translate(0, -bob);
  // skirt
  ctx.fillStyle = '#4B3F72';
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-6, -24);
  ctx.quadraticCurveTo(-13, -14, -16 + sway, -1.5);
  ctx.quadraticCurveTo(0 + sway, 1.5, 16 + sway, -1.5);
  ctx.quadraticCurveTo(13, -14, 6, -24);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // petticoat panel
  ctx.fillStyle = '#F4E9D4';
  ctx.beginPath();
  ctx.moveTo(1, -24);
  ctx.quadraticCurveTo(-2, -12, -4 + sway, -1);
  ctx.lineTo(10 + sway, -1.2);
  ctx.quadraticCurveTo(6, -12, 3, -24);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 1;
  for (let k = 1; k < 4; k++) {
    ctx.beginPath();
    ctx.moveTo(-1.5 + k * 0.2 + sway * (k / 4), -24 + k * 5.5);
    ctx.lineTo(4 + k * 1.6 + sway * (k / 4), -24 + k * 5.5);
    ctx.stroke();
  }
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-15.5 + sway, -2.5);
  ctx.quadraticCurveTo(0 + sway, 0.4, 15.5 + sway, -2.5);
  ctx.stroke();
  // back arm
  const armUp = scared ? 1 : 0;
  ctx.fillStyle = '#F4E9D4';
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(-7, -33, 3.6, 4.2, 0.3, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#E8C4A6';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-8, -30);
  ctx.lineTo(-10 - armUp * 2, -24 - armUp * 14);
  ctx.stroke();
  // bodice with gold stomacher
  ctx.fillStyle = '#5B4A86';
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-5.5, -23);
  ctx.lineTo(-6.8, -36);
  ctx.quadraticCurveTo(0, -38, 6.8, -36);
  ctx.lineTo(5.5, -23);
  ctx.lineTo(0, -20.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.moveTo(-2.6, -35);
  ctx.lineTo(2.6, -35);
  ctx.lineTo(0, -22);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rgba('#7A5320', 0.8);
  ctx.lineWidth = 0.6;
  for (let k = 0; k < 4; k++) {
    ctx.beginPath();
    ctx.moveTo(-2 + k * 0.45, -33 + k * 3);
    ctx.lineTo(2 - k * 0.45, -33 + k * 3);
    ctx.stroke();
  }
  // lace collar
  ctx.fillStyle = '#FFFDF7';
  ctx.strokeStyle = rgba(PALETTE.ink, 0.7);
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(-7, -36.5);
  for (let k = 0; k <= 6; k++) ctx.quadraticCurveTo(-7 + k * 2.33 - 1.1, -32.4, -7 + k * 2.33, -34.2);
  ctx.quadraticCurveTo(0, -38.5, -7, -36.5);
  ctx.fill();
  ctx.stroke();
  // head
  const hy = -42.5;
  ctx.fillStyle = '#4A2E22';
  for (const [cx, cy, r] of [[-5.6, hy + 2.5, 2.6], [-6.2, hy + 5.4, 2.3], [-5.2, hy + 8, 2], [5.6, hy + 3, 2.4], [6, hy + 5.8, 2.1]]) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = '#F2D6BC';
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(1, hy, 6, 6.6, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#4A2E22';
  ctx.beginPath();
  ctx.moveTo(-5.4, hy - 1);
  ctx.quadraticCurveTo(-4, hy - 7.8, 2, hy - 6.8);
  ctx.quadraticCurveTo(6.6, hy - 6, 6.8, hy - 2);
  ctx.quadraticCurveTo(2, hy - 4.6, -5.4, hy - 1);
  ctx.fill();
  // pearl-accented cap
  ctx.fillStyle = '#EAD9B8';
  ctx.strokeStyle = rgba(PALETTE.ink, 0.8);
  ctx.beginPath();
  ctx.ellipse(-2, hy - 5.4, 5.6, 3.4, -0.35, Math.PI * 0.95, TAU * 1.02);
  ctx.fill();
  ctx.stroke();
  for (let k = 0; k < 5; k++) {
    const a = Math.PI * 1.05 + k * 0.42;
    const px = -2 + Math.cos(a) * 5.4, py = hy - 5.4 + Math.sin(a) * 3.2;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(px, py, 0.95, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba(PALETTE.ink, 0.35);
    ctx.lineWidth = 0.4;
    ctx.stroke();
  }
  // face
  ctx.fillStyle = PALETTE.ink;
  ctx.beginPath();
  ctx.ellipse(3.6, hy - 0.5, 0.8, scared ? 1.5 : 1.1, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = rgba(PALETTE.rose, 0.35);
  ctx.beginPath();
  ctx.arc(3.4, hy + 2.4, 1.5, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba(PALETTE.ink, 0.7);
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  if (scared) ctx.arc(4.6, hy + 3.6, 1, 0, TAU);
  else ctx.arc(4, hy + 2.6, 1.4, 0.2, Math.PI * 0.8);
  ctx.stroke();
  // front arm with the radiant quill
  ctx.fillStyle = '#F4E9D4';
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(6.6, -33, 3.6, 4.2, -0.3, 0, TAU);
  ctx.fill();
  ctx.stroke();
  const hx = 11, hyy = -27 - armUp * 12;
  ctx.strokeStyle = '#E8C4A6';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(8, -30);
  ctx.lineTo(hx, hyy);
  ctx.stroke();
  const qa = -1.05 + Math.sin(t * 2) * 0.06;
  ctx.save();
  ctx.translate(hx, hyy);
  ctx.rotate(qa);
  drawGlow(ctx, 15, 0, 6 + insight * 8, PALETTE.goldLight, 0.55 + insight * 0.4);
  ctx.fillStyle = '#FFFDF7';
  ctx.strokeStyle = rgba(PALETTE.ink, 0.7);
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(7, -4.5, 16, -1.5);
  ctx.quadraticCurveTo(8, 2.5, 0, 0);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(-1, 0.3);
  ctx.lineTo(15, -1.4);
  ctx.stroke();
  ctx.restore();
  drawSparkle(ctx, hx + Math.cos(qa) * 15, hyy + Math.sin(qa) * 15, 2.4 + insight * 2, '#FFF8E6', 0.7 + insight * 0.3, t * 2);
  ctx.restore();
}

/** Bear-Man experimental philosopher with spectacles and a brass telescope. Feet at (x, y). */
function drawBearMan(ctx, x, y, s, st) {
  const { t = 0, talk = 0, flip = 1, sulk = 0, hue = '#8A5A3B' } = st;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s * flip, s);
  ctx.fillStyle = 'rgba(44,42,41,0.2)';
  ctx.beginPath();
  ctx.ellipse(0, 0.5, 12, 3, 0, 0, TAU);
  ctx.fill();
  const bob = Math.sin(t * 2.6) * 0.7 + talk * Math.sin(t * 15) * 0.7;
  const dark = mixHex(hue, '#000000', 0.25);
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.1;
  // legs
  ctx.fillStyle = dark;
  for (const lx of [-5, 5]) {
    ctx.beginPath();
    ctx.ellipse(lx, -3, 4, 4.5, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
  }
  // body
  ctx.fillStyle = hue;
  ctx.beginPath();
  ctx.moveTo(-10, -6);
  ctx.quadraticCurveTo(-13, -22 + bob, -6, -31 + bob);
  ctx.quadraticCurveTo(0, -34 + bob, 6, -31 + bob);
  ctx.quadraticCurveTo(13, -22 + bob, 10, -6);
  ctx.quadraticCurveTo(0, -2, -10, -6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#D9B48A';
  ctx.beginPath();
  ctx.ellipse(0.5, -16 + bob, 6, 8.5, 0, 0, TAU);
  ctx.fill();
  // scholar's collar and tiny bow tie
  ctx.fillStyle = '#FFFDF7';
  ctx.beginPath();
  ctx.ellipse(0, -30 + bob, 6.5, 2.2, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = PALETTE.indigo;
  ctx.beginPath();
  ctx.moveTo(0, -29.5 + bob);
  ctx.lineTo(-3, -31.5 + bob);
  ctx.lineTo(-3, -27.5 + bob);
  ctx.closePath();
  ctx.moveTo(0, -29.5 + bob);
  ctx.lineTo(3, -31.5 + bob);
  ctx.lineTo(3, -27.5 + bob);
  ctx.closePath();
  ctx.fill();
  // head
  const hy = -38 + bob;
  ctx.fillStyle = hue;
  for (const ex of [-6, 6]) {
    ctx.beginPath();
    ctx.arc(ex, hy - 6.5, 3.3, 0, TAU);
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = '#D9B48A';
  for (const ex of [-6, 6]) {
    ctx.beginPath();
    ctx.arc(ex, hy - 6.5, 1.6, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = hue;
  ctx.beginPath();
  ctx.arc(0, hy, 8.4, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#D9B48A';
  ctx.beginPath();
  ctx.ellipse(3.5, hy + 2.6, 4.4, 3.4, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = PALETTE.ink;
  ctx.beginPath();
  ctx.ellipse(6.2, hy + 1.4, 1.6, 1.2, 0, 0, TAU);
  ctx.fill();
  // spectacles
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(-0.8, hy - 1.6, 2.5, 0, TAU);
  ctx.moveTo(6.2, hy - 1.6);
  ctx.arc(3.7, hy - 1.6, 2.5, 0, TAU);
  ctx.moveTo(1.7, hy - 1.8);
  ctx.lineTo(1.2, hy - 1.8);
  ctx.stroke();
  ctx.fillStyle = PALETTE.ink;
  ctx.beginPath();
  ctx.arc(-0.4, hy - 1.4, 0.8, 0, TAU);
  ctx.arc(4, hy - 1.4, 0.8, 0, TAU);
  ctx.fill();
  if (sulk) {
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(-3, hy - 5.2);
    ctx.lineTo(1, hy - 4.2);
    ctx.moveTo(6, hy - 5);
    ctx.lineTo(2.6, hy - 4.2);
    ctx.stroke();
  }
  // mouth (talking)
  ctx.fillStyle = '#5A2E22';
  ctx.beginPath();
  ctx.ellipse(4.6, hy + 4.6, 1.4, 0.4 + talk * Math.abs(Math.sin(t * 14)) * 1.4, 0, 0, TAU);
  ctx.fill();
  // brass telescope
  const ang = -0.75 + (sulk ? 0.5 : 0) + Math.sin(t * 1.3) * 0.08 + talk * Math.sin(t * 9) * 0.12;
  ctx.save();
  ctx.translate(5, -26 + bob);
  ctx.rotate(ang);
  const seg = [[0, 3.4, '#B98A3C'], [8, 2.9, '#D4A359'], [15, 2.4, '#E7C27A']];
  for (const [sx, r, col] of seg) {
    ctx.fillStyle = col;
    ctx.fillRect(sx, -r, 8, r * 2);
    ctx.strokeStyle = rgba(PALETTE.ink, 0.7);
    ctx.lineWidth = 0.7;
    ctx.strokeRect(sx, -r, 8, r * 2);
  }
  ctx.fillStyle = '#BFE3EE';
  ctx.beginPath();
  ctx.ellipse(23, 0, 1, 2.3, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
  // paw holding it
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.arc(8, -24 + bob, 3, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** Flea or louse. Under the lens a horror; without it, a speck. (x,y) = ground. */
function drawVermin(ctx, x, y, size, st) {
  const { t = 0, kind = 'flea', facing = 1, menace = 1 } = st;
  const body = kind === 'flea' ? '#6B3426' : '#B79C76';
  if (size < 7) {
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(x, y - size * 0.4, size * 0.5, size * 0.35, 0, 0, TAU);
    ctx.fill();
    return;
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.scale((facing || 1) * size / 40, size / 40);
  ctx.fillStyle = `rgba(30,20,15,${0.12 + menace * 0.18})`;
  ctx.beginPath();
  ctx.ellipse(0, 0, 22, 4.5, 0, 0, TAU);
  ctx.fill();
  const scuttle = t * 10;
  // legs: three jointed pairs with bristles
  ctx.strokeStyle = mixHex(body, '#000000', 0.35);
  ctx.lineCap = 'round';
  for (let k = 0; k < 3; k++) {
    for (const side of [0, 1]) {
      const ph = scuttle + k * 2 + side * Math.PI;
      const hx = -6 + k * 7, hy = -10;
      const kx = hx - 6 + Math.sin(ph) * 2, ky = -20 - side * 2 + Math.cos(ph) * 1.5;
      const fx = hx - 9 + k * 2 + Math.sin(ph) * 3, fy = 0;
      ctx.lineWidth = side ? 1.6 : 2.2;
      ctx.globalAlpha = side ? 0.6 : 1;
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(kx, ky);
      ctx.lineTo(fx, fy);
      ctx.stroke();
      ctx.lineWidth = 0.8;
      for (let b = 0; b < 3; b++) {
        const bx = lerp(kx, fx, 0.2 + b * 0.25), by = lerp(ky, fy, 0.2 + b * 0.25);
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx - 2.5, by - 1.5);
        ctx.stroke();
      }
    }
  }
  ctx.globalAlpha = 1;
  // abdomen
  const gr = ctx.createRadialGradient(-6, -20, 2, -3, -14, 18);
  gr.addColorStop(0, mixHex(body, '#FFFFFF', 0.35));
  gr.addColorStop(1, body);
  ctx.fillStyle = gr;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  if (kind === 'flea') ctx.ellipse(-3, -14, 15, 11.5, -0.15, 0, TAU);
  else ctx.ellipse(-4, -10, 16, 8, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = rgba(PALETTE.ink, 0.5);
  ctx.lineWidth = 0.8;
  for (let k = 0; k < 4; k++) {
    ctx.beginPath();
    if (kind === 'flea') ctx.arc(-14 + k * 6, -14, 10, -0.9, 0.9);
    else ctx.arc(-16 + k * 6, -10, 7, -1, 1);
    ctx.stroke();
  }
  // bristles along the back
  ctx.strokeStyle = PALETTE.ink;
  for (let k = 0; k < 7; k++) {
    const a = Math.PI + 0.3 + k * 0.33;
    const bx = -3 + Math.cos(a) * 15, by = (kind === 'flea' ? -14 : -10) + Math.sin(a) * (kind === 'flea' ? 11.5 : 8);
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + Math.cos(a) * 3.5, by + Math.sin(a) * 3.5);
    ctx.stroke();
  }
  // glossy highlight
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.ellipse(-8, -20, 5, 2.4, -0.4, 0, TAU);
  ctx.fill();
  // head, antenna, mouthparts, a terrible eye
  const hy = kind === 'flea' ? -15 : -10;
  ctx.fillStyle = mixHex(body, '#000000', 0.15);
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.ellipse(14, hy, 6, 5, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(18, hy + 2);
  ctx.lineTo(25, hy + 6 + Math.sin(t * 6) * 1);
  ctx.moveTo(16, hy - 4);
  ctx.quadraticCurveTo(20, hy - 12, 26, hy - 10 + Math.sin(t * 4) * 2);
  ctx.stroke();
  ctx.fillStyle = menace > 0.5 ? '#C94C58' : PALETTE.ink;
  ctx.beginPath();
  ctx.arc(15.5, hy - 1, 2.4, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(16.3, hy - 1.8, 0.8, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** Hatimi (হাতিমি): elephant in front, whale behind. (x,y) = centre on the ground. */
export function drawHatimi(ctx, x, y, s, st) {
  const { t = 0, pull = 0, settled = 0, walk = 0 } = st;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = 'rgba(30,50,60,0.22)';
  ctx.beginPath();
  ctx.ellipse(2, 1, 50, 6, 0, 0, TAU);
  ctx.fill();
  const strain = (1 - settled) * Math.abs(pull);
  const lean = -Math.max(0, -pull) * 4 + Math.max(0, pull) * 3;
  const breathe = Math.sin(t * 2) * 0.6;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.3;

  // ---- whale half (behind) ----
  const flap = Math.sin(t * (2.5 + Math.max(0, pull) * 6)) * (0.18 + Math.max(0, pull) * 0.55) * (1 - settled * 0.7);
  ctx.save();
  ctx.translate(Math.max(0, pull) * 3, 0);
  ctx.fillStyle = '#4F6E8F';
  ctx.beginPath();
  ctx.moveTo(-4, -38 + breathe);
  ctx.quadraticCurveTo(24, -40 + breathe, 42, -24);
  ctx.quadraticCurveTo(50, -18, 54, -15);
  ctx.lineTo(54, -11);
  ctx.quadraticCurveTo(36, -3, 14, -3);
  ctx.lineTo(-4, -4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // pleated belly
  ctx.fillStyle = '#E8DCC4';
  ctx.beginPath();
  ctx.moveTo(-2, -12);
  ctx.quadraticCurveTo(22, -12, 46, -14);
  ctx.quadraticCurveTo(34, -4, 12, -3.5);
  ctx.lineTo(-2, -4.5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rgba(PALETTE.ink, 0.35);
  ctx.lineWidth = 0.7;
  for (let k = 0; k < 4; k++) {
    ctx.beginPath();
    ctx.moveTo(0, -10 + k * 1.6);
    ctx.quadraticCurveTo(22, -9.5 + k * 1.3, 42, -12.5 + k * 1.6);
    ctx.stroke();
  }
  // barnacle freckles
  ctx.fillStyle = rgba('#FFFFFF', 0.5);
  for (const [bx, by] of [[18, -30], [26, -28], [32, -25], [22, -25]]) {
    ctx.beginPath();
    ctx.arc(bx, by + breathe, 0.9, 0, TAU);
    ctx.fill();
  }
  // fluke
  ctx.save();
  ctx.translate(54, -13);
  ctx.rotate(flap);
  ctx.fillStyle = '#4F6E8F';
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(6, -12, 16, -15);
  ctx.quadraticCurveTo(12, -6, 8, 0);
  ctx.quadraticCurveTo(12, 6, 16, 13);
  ctx.quadraticCurveTo(6, 10, 0, 0);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  // blowhole spout
  const spout = settled > 0.9 ? 1 : (Math.sin(t * 0.9) > 0.85 ? 1 : 0);
  if (spout) {
    ctx.strokeStyle = 'rgba(191,227,238,0.9)';
    ctx.lineWidth = 1.4;
    for (const dx of [-5, 0, 5]) {
      ctx.beginPath();
      ctx.moveTo(20, -38);
      ctx.quadraticCurveTo(20 + dx * 0.6, -50, 20 + dx * 1.6, -44 + Math.sin(t * 6 + dx) * 1.5);
      ctx.stroke();
    }
  }
  ctx.restore();

  // ---- elephant half (front) ----
  ctx.save();
  ctx.translate(lean, 0);
  const step = Math.sin(t * 6) * walk * 3;
  // front legs
  ctx.fillStyle = '#857F8E';
  for (const [lx, ph] of [[-28, 0], [-13, Math.PI]]) {
    const sw = walk ? Math.sin(t * 6 + ph) * 2 : -Math.max(0, -pull) * 2;
    ctx.beginPath();
    ctx.moveTo(lx - 4.5, -14);
    ctx.lineTo(lx - 5 + sw, 0);
    ctx.lineTo(lx + 5 + sw, 0);
    ctx.lineTo(lx + 4.5, -14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#EFE6D6';
    for (let n = 0; n < 3; n++) {
      ctx.beginPath();
      ctx.arc(lx - 3 + n * 3 + sw, -0.8, 1.1, Math.PI, 0);
      ctx.fill();
    }
    ctx.fillStyle = '#857F8E';
  }
  // body front
  ctx.fillStyle = '#8E8A96';
  ctx.beginPath();
  ctx.moveTo(2, -39 + breathe);
  ctx.quadraticCurveTo(-18, -44 + breathe, -30, -38);
  ctx.quadraticCurveTo(-38, -26, -34, -12);
  ctx.quadraticCurveTo(-18, -6, 2, -5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // watercolor seam where grey meets blue
  const seam = ctx.createLinearGradient(-6, 0, 8, 0);
  seam.addColorStop(0, 'rgba(142,138,150,0)');
  seam.addColorStop(0.5, 'rgba(110,130,160,0.55)');
  seam.addColorStop(1, 'rgba(79,110,143,0)');
  ctx.fillStyle = seam;
  ctx.fillRect(-6, -40, 14, 35);
  // ear (behind head)
  const earFlap = Math.sin(t * (settled ? 1.5 : 4)) * 0.12 + strain * 0.1;
  ctx.save();
  ctx.translate(-26, -34);
  ctx.rotate(earFlap);
  ctx.fillStyle = '#9C97A3';
  ctx.beginPath();
  ctx.moveTo(0, -6);
  ctx.quadraticCurveTo(14, -14, 14, 2);
  ctx.quadraticCurveTo(12, 14, 0, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = rgba('#D9A3A3', 0.55);
  ctx.beginPath();
  ctx.ellipse(6, 1, 4.5, 6.5, 0.1, 0, TAU);
  ctx.fill();
  ctx.restore();
  // head
  ctx.fillStyle = '#8E8A96';
  ctx.beginPath();
  ctx.arc(-36, -33, 12, 0, TAU);
  ctx.fill();
  ctx.stroke();
  // trunk reaching for the jungle
  const reach = Math.max(0, -pull) * (1 - settled);
  const tipX = -56 - reach * 8 - step * 0.3, tipY = -14 - reach * 14 + Math.sin(t * 3) * 2;
  ctx.strokeStyle = PALETTE.ink;
  ctx.fillStyle = '#8E8A96';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-44, -28);
  ctx.quadraticCurveTo(-54 - reach * 2, -22 + reach * 4, tipX, tipY);
  ctx.strokeStyle = PALETTE.ink;
  ctx.stroke();
  ctx.lineWidth = 6.6;
  ctx.strokeStyle = '#8E8A96';
  ctx.stroke();
  ctx.lineCap = 'butt';
  ctx.lineWidth = 0.6;
  ctx.strokeStyle = rgba(PALETTE.ink, 0.4);
  for (let k = 1; k < 5; k++) {
    const u = k / 5;
    const qx = (1 - u) * (1 - u) * -44 + 2 * u * (1 - u) * (-54 - reach * 2) + u * u * tipX;
    const qy = (1 - u) * (1 - u) * -28 + 2 * u * (1 - u) * (-22 + reach * 4) + u * u * tipY;
    ctx.beginPath();
    ctx.moveTo(qx - 2.4, qy - 1);
    ctx.lineTo(qx + 2.4, qy + 1);
    ctx.stroke();
  }
  // tusk
  ctx.fillStyle = '#F6EEDD';
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(-41, -25);
  ctx.quadraticCurveTo(-49, -22, -52, -27);
  ctx.quadraticCurveTo(-47, -24.5, -41, -28);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // eye
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1;
  if (settled > 0.9) {
    ctx.beginPath();
    ctx.arc(-40, -36, 2, 0.2, Math.PI - 0.2);
    ctx.stroke();
    ctx.fillStyle = rgba(PALETTE.rose, 0.4);
    ctx.beginPath();
    ctx.arc(-38, -31, 2.2, 0, TAU);
    ctx.fill();
  } else {
    ctx.fillStyle = PALETTE.ink;
    ctx.beginPath();
    ctx.arc(-40, -36, 1.5, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-44, -40 - strain);
    ctx.lineTo(-37.5, -41 + strain * 1.5);
    ctx.stroke();
  }
  ctx.restore();
  // strain marks at the seam
  if (strain > 0.35) {
    ctx.strokeStyle = rgba(PALETTE.ink, 0.6 * strain);
    ctx.lineWidth = 1;
    for (let k = 0; k < 3; k++) {
      const a = -1.2 + k * 0.5;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 44, -42 + Math.sin(a) * 8 - k * 2);
      ctx.lineTo(Math.cos(a) * 50, -46 + Math.sin(a) * 8 - k * 3);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Coastal mangrove archway; drawn in two passes (behind and in front of Hatimi). */
function drawMangrove(ctx, cx, gy, c, g, t, front) {
  const e = Ease.outCubic(clamp(g));
  const span = c * 1.32;
  const H = c * 1.85 * e;
  ctx.save();
  ctx.lineCap = 'round';
  if (!front) {
    // prop roots arching into the moat, above and below the island
    for (const side of [-1, 1]) {
      const bx = cx + side * span;
      for (let k = 0; k < 4; k++) {
        const rx = bx + side * c * (0.1 + k * 0.14);
        const ry = gy + (k % 2 ? c * 0.12 : -c * 0.62) * e;
        ctx.strokeStyle = '#6B4A2E';
        ctx.lineWidth = Math.max(1.5, c * 0.05);
        ctx.beginPath();
        ctx.moveTo(bx, gy - H * 0.25);
        ctx.quadraticCurveTo(bx + side * c * 0.25 * (k + 1) * 0.5, gy - H * 0.35, rx, ry);
        ctx.stroke();
      }
    }
    // canopy behind
    for (let k = 0; k < 7; k++) {
      const a = Math.PI + (k / 6) * Math.PI;
      drawWash(ctx, cx + Math.cos(a) * span * 0.9, gy - H + Math.sin(a) * c * 0.45, 28, k % 2 ? '#3F7A47' : '#5E9A4E', { seed: 60 + k, alpha: 0.11, layers: 12, scale: (c / 46) * e });
    }
  } else {
    // twin trunks meeting overhead
    for (const side of [-1, 1]) {
      const pts = [];
      for (let k = 0; k <= 10; k++) {
        const u = k / 10;
        const xx = cx + side * span * Math.cos(u * Math.PI * 0.5) * (1 - u * 0.05);
        const yy = gy - H * Math.sin(u * Math.PI * 0.5) + Math.sin(u * 9 + side) * c * 0.03;
        pts.push([xx, yy]);
      }
      inkStroke(ctx, pts, { width: Math.max(3, c * 0.16), color: '#7A5634', alpha: 1, taper: 0.35, seed: side + 5 });
      inkStroke(ctx, pts, { width: Math.max(1, c * 0.05), color: '#A57B4E', alpha: 0.8, taper: 0.4, seed: side + 7 });
    }
    // leaves
    const rng = mulberry32(91);
    for (let k = 0; k < 44; k++) {
      const a = Math.PI + rng() * Math.PI;
      const r = span * (0.35 + rng() * 0.75);
      const lx = cx + Math.cos(a) * r, ly = gy - H + Math.sin(a) * c * 0.4 + c * 0.1;
      const sway = Math.sin(t * 1.4 + k) * 0.15;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(rng() * TAU + sway);
      ctx.fillStyle = ['#5E9A5E', '#7DAE6A', '#4E8752', '#93BF7A'][k % 4];
      ctx.globalAlpha = e;
      ctx.beginPath();
      ctx.ellipse(0, 0, c * 0.14, c * 0.055, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    // hanging aerial roots and propagules
    ctx.globalAlpha = e;
    ctx.strokeStyle = rgba('#6B4A2E', 0.7);
    ctx.lineWidth = 1;
    for (let k = 0; k < 5; k++) {
      const hx = cx + (k - 2) * span * 0.32;
      ctx.beginPath();
      ctx.moveTo(hx, gy - H + c * 0.2);
      ctx.lineTo(hx + Math.sin(t + k) * 2, gy - H + c * (0.55 + (k % 2) * 0.2));
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Floating chapel: Fire-stone (ember) or Star-stone (silver-blue). (x,y) = base centre. */
function drawChapel(ctx, x, y, s, kind, lit, t, flare = 0) {
  const fire = kind === 'fire';
  const stone = fire ? mixHex('#7A3A26', '#B85A34', lit) : mixHex('#56607E', '#9FB4D4', lit);
  const glowCol = fire ? '#FF9A4A' : '#CFE0F7';
  const flick = fire ? 0.8 + 0.2 * Math.sin(t * 11) * Math.sin(t * 7.3) : 0.9 + 0.1 * Math.sin(t * 2);
  ctx.save();
  if (lit > 0) drawGlow(ctx, x, y - 30 * s, (70 + flare * 80) * s, glowCol, (0.45 + flare * 0.4) * lit * flick);
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.2;
  ctx.lineJoin = 'round';
  // floating rock
  ctx.fillStyle = fire ? '#8C6A52' : '#7D8496';
  ctx.beginPath();
  ctx.moveTo(-28, 0);
  ctx.quadraticCurveTo(-18, 10, -8, 22);
  ctx.lineTo(0, 30);
  ctx.lineTo(9, 20);
  ctx.quadraticCurveTo(20, 9, 28, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = rgba('#FFFFFF', 0.12);
  ctx.beginPath();
  ctx.moveTo(-20, 2);
  ctx.lineTo(-4, 18);
  ctx.lineTo(4, 4);
  ctx.closePath();
  ctx.fill();
  // plinth
  ctx.fillStyle = '#E8CF94';
  ctx.fillRect(-27, -6, 54, 6);
  ctx.strokeRect(-27, -6, 54, 6);
  // walls
  ctx.fillStyle = stone;
  ctx.fillRect(-22, -38, 44, 32);
  ctx.strokeRect(-22, -38, 44, 32);
  // stone courses
  ctx.strokeStyle = rgba(PALETTE.ink, 0.22);
  ctx.lineWidth = 0.7;
  for (let k = 1; k < 4; k++) {
    ctx.beginPath();
    ctx.moveTo(-22, -6 - k * 8);
    ctx.lineTo(22, -6 - k * 8);
    ctx.stroke();
  }
  // arched windows, glowing when lit
  const winFill = lit > 0 ? mixHex(fire ? '#5A2A1E' : '#2E3A58', fire ? '#FFCF7A' : '#EAF4FF', lit * flick) : (fire ? '#3E1E16' : '#2E3A58');
  for (const wx of [-13, 0, 13]) {
    ctx.fillStyle = winFill;
    ctx.beginPath();
    ctx.moveTo(wx - 4, -10);
    ctx.lineTo(wx - 4, -24);
    ctx.arc(wx, -24, 4, Math.PI, 0);
    ctx.lineTo(wx + 4, -10);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 0.9;
    ctx.stroke();
  }
  // columns
  ctx.fillStyle = '#F2DC9C';
  for (const cx of [-24, 20]) {
    ctx.fillRect(cx, -40, 4, 34);
    ctx.strokeRect(cx, -40, 4, 34);
  }
  ctx.fillRect(-26, -42, 52, 4);
  ctx.strokeRect(-26, -42, 52, 4);
  // dome
  ctx.fillStyle = fire ? mixHex('#A8482C', '#E2703A', lit) : mixHex('#6F7FA3', '#DCEBFA', lit);
  ctx.beginPath();
  ctx.moveTo(-20, -42);
  ctx.quadraticCurveTo(-20, -64, 0, -66);
  ctx.quadraticCurveTo(20, -64, 20, -42);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.strokeStyle = rgba(PALETTE.ink, 0.3);
  ctx.lineWidth = 0.7;
  for (const k of [-10, 0, 10]) {
    ctx.beginPath();
    ctx.moveTo(k * 1.6, -42);
    ctx.quadraticCurveTo(k * 1.1, -58, 0, -66);
    ctx.stroke();
  }
  // lantern & finial
  ctx.fillStyle = '#F2DC9C';
  ctx.fillRect(-3.5, -73, 7, 7);
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1;
  ctx.strokeRect(-3.5, -73, 7, 7);
  ctx.beginPath();
  ctx.moveTo(0, -73);
  ctx.lineTo(0, -80);
  ctx.stroke();
  if (fire) {
    if (lit > 0) drawFlame(ctx, 0, -80, 12 * (1 + flare * 1.5), t, 4);
  } else {
    drawSparkle(ctx, 0, -83, 5 + lit * 3, lit > 0 ? '#FFFFFF' : '#C9D3E6', 0.6 + lit * 0.4, t * 0.5);
    if (lit > 0) {
      // calm rotating rays
      ctx.save();
      ctx.translate(0, -30);
      ctx.rotate(t * 0.15);
      ctx.globalAlpha = 0.25 * lit;
      ctx.fillStyle = '#EAF4FF';
      for (let k = 0; k < 8; k++) {
        ctx.rotate(TAU / 8);
        ctx.beginPath();
        ctx.moveTo(-3, -36);
        ctx.lineTo(0, -70);
        ctx.lineTo(3, -36);
        ctx.fill();
      }
      ctx.restore();
    }
  }
  ctx.restore();
}

function drawFlame(ctx, x, y, h, t, seed) {
  const f = 0.85 + 0.15 * Math.sin(t * 13 + seed * 2) * Math.sin(t * 7 + seed);
  const lean = Math.sin(t * 5 + seed) * h * 0.08;
  const H = h * f;
  for (const [scale, col] of [[1, '#E2541E'], [0.72, '#FF9A3C'], [0.42, '#FFE08A']]) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(x - H * 0.28 * scale, y);
    ctx.quadraticCurveTo(x - H * 0.34 * scale, y - H * 0.5 * scale, x + lean, y - H * scale);
    ctx.quadraticCurveTo(x + H * 0.34 * scale, y - H * 0.5 * scale, x + H * 0.28 * scale, y);
    ctx.quadraticCurveTo(x, y + H * 0.08, x - H * 0.28 * scale, y);
    ctx.fill();
  }
}

/** হাঁসজারু - a duck with a porcupine's quills. (x,y) = feet. */
function drawHansjaru(ctx, x, y, s, t, face = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s * face, s);
  const bob = Math.sin(t * 3) * 0.8;
  ctx.fillStyle = 'rgba(44,42,41,0.18)';
  ctx.beginPath();
  ctx.ellipse(0, 0.5, 12, 2.6, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1;
  // feet
  ctx.fillStyle = '#E99A4C';
  for (const fx of [-3, 3]) {
    ctx.beginPath();
    ctx.moveTo(fx, -4);
    ctx.lineTo(fx - 3, 0);
    ctx.lineTo(fx + 3, 0);
    ctx.closePath();
    ctx.fill();
  }
  // quills (behind body)
  ctx.strokeStyle = '#5A3A2A';
  ctx.lineWidth = 1.3;
  for (let k = 0; k < 11; k++) {
    const a = Math.PI * 1.05 + k * 0.085 + Math.sin(t * 2 + k) * 0.02;
    const bx = -2 + Math.cos(a) * 9, by = -12 + bob + Math.sin(a) * 7;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + Math.cos(a) * 9, by + Math.sin(a) * 9);
    ctx.stroke();
    ctx.strokeStyle = '#F3E6CC';
    ctx.beginPath();
    ctx.moveTo(bx + Math.cos(a) * 7, by + Math.sin(a) * 7);
    ctx.lineTo(bx + Math.cos(a) * 9, by + Math.sin(a) * 9);
    ctx.stroke();
    ctx.strokeStyle = '#5A3A2A';
  }
  // duck body
  ctx.fillStyle = '#FBF7EE';
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(-1, -10 + bob, 11, 7, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  // neck & head
  ctx.beginPath();
  ctx.ellipse(8, -20 + bob, 5, 5.4, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#E99A4C';
  ctx.beginPath();
  ctx.moveTo(12, -21 + bob);
  ctx.quadraticCurveTo(18, -21 + bob, 17, -18.5 + bob);
  ctx.lineTo(12, -18.5 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.ink;
  ctx.beginPath();
  ctx.arc(9.5, -21.5 + bob, 0.9, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** বকচ্ছপ - a heron's neck and beak on a turtle. (x,y) = feet. */
function drawBakachhap(ctx, x, y, s, t, face = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s * face, s);
  ctx.fillStyle = 'rgba(44,42,41,0.18)';
  ctx.beginPath();
  ctx.ellipse(0, 0.5, 15, 3, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1;
  // turtle legs
  ctx.fillStyle = '#7E9A6A';
  for (const lx of [-9, 8]) {
    ctx.beginPath();
    ctx.ellipse(lx + Math.sin(t * 2 + lx) * 0.6, -2.5, 3.6, 2.8, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
  }
  // shell
  ctx.fillStyle = '#6E7E4A';
  ctx.beginPath();
  ctx.moveTo(-15, -4);
  ctx.quadraticCurveTo(-14, -19, 0, -19);
  ctx.quadraticCurveTo(14, -19, 15, -4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = rgba('#3E4A28', 0.8);
  ctx.lineWidth = 0.8;
  for (const [hx, hy] of [[-7, -10], [0, -13], [7, -10]]) {
    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU;
      const px = hx + Math.cos(a) * 3.6, py = hy + Math.sin(a) * 3;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
  }
  // heron neck: long white S-curve, pecking now and then
  const peck = Math.max(0, Math.sin(t * 1.3)) ** 8;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 4.4;
  ctx.lineCap = 'round';
  const hx = 19 + peck * 4, hy = -34 + peck * 22;
  ctx.beginPath();
  ctx.moveTo(12, -10);
  ctx.bezierCurveTo(22, -14, 10, -26, hx, hy);
  ctx.stroke();
  ctx.strokeStyle = '#FBF7EE';
  ctx.lineWidth = 3;
  ctx.stroke();
  // head and dagger beak
  ctx.fillStyle = '#FBF7EE';
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(hx + 1, hy - 1, 3.6, 3, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#E9B949';
  ctx.beginPath();
  ctx.moveTo(hx + 4, hy - 2);
  ctx.lineTo(hx + 14, hy + 0.5);
  ctx.lineTo(hx + 4, hy + 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = PALETTE.ink;
  ctx.beginPath();
  ctx.moveTo(hx - 2, hy - 3);
  ctx.quadraticCurveTo(hx - 7, hy - 6, hx - 9, hy - 3);
  ctx.stroke();
  ctx.fillStyle = PALETTE.ink;
  ctx.beginPath();
  ctx.arc(hx + 2, hy - 1.6, 0.8, 0, TAU);
  ctx.fill();
  ctx.restore();
}

export function createLevel(game) {
  return new LabyrinthLevel(game, meta);
}
