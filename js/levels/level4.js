/* ==========================================================================
   Level 4 - Kitchen of Memories (Chickpea to Cook & The Settler's Cookbook)
   Virtue: Transformation
   Stage 1: Rumi's mystical kitchen. A stubborn chickpea leaps for the rim of a
            copper cauldron; tap it gently home with the ladle, in rhythm,
            through three rounds: Rebellion, Realization, Surrender.
   Stage 2: Yasmin Alibhai-Brown's Kampala kitchen relics, carried to London in
            1972. Cook three dishes of migration from cultural ingredients; each
            one opens an illustrated memory postcard.
   ========================================================================== */
import { BaseLevel, FONTS, roundRect } from './base.js';
import { audio } from '../audio.js';
import { escapeHTML, keycap } from '../ui.js';
import {
  PALETTE, TAU, clamp, lerp, damp, Ease, mulberry32, rgba, mixHex, makeCanvas,
  drawWash, drawGlow, drawSparkle, getCloudSprite,
} from '../art.js';

const ROUNDS = [
  { name: 'Rebellion', T: 1.2, H: 1.35, rest: [0.7, 1.1], taps: 3 },
  { name: 'Realization', T: 1.6, H: 1.15, rest: [1.0, 1.4], taps: 3 },
  { name: 'Surrender', T: 2.1, H: 0.78, rest: [1.1, 1.5], taps: 3 },
];
const TOTAL_TAPS = ROUNDS.reduce((a, r) => a + r.taps, 0);
const MAX_BOIL = 3;      // mistakes before the pot boils over
const PATIENCE = 3;      // wrong dishes before the pan burns and the dish starts again

const INGREDIENTS = {
  matoke: { name: 'Matoke plantains', origin: 'african' },
  groundnuts: { name: 'Groundnuts', origin: 'african' },
  dhania: { name: 'Dhania-jeera & chilli', origin: 'indian' },
  mutton: { name: 'Mutton mince & mash', origin: 'british' },
  garam: { name: 'Garam masala', origin: 'indian' },
  herbs: { name: 'Coriander & mint', origin: 'indian' },
  basmati: { name: 'Basmati rice', origin: 'indian' },
  moong: { name: 'Moong dhal', origin: 'indian' },
  butter: { name: 'Butter', origin: 'british' },
  tamarind: { name: 'Tamarind', origin: 'african' },
  cassava: { name: 'Cassava', origin: 'african' },
  tea: { name: 'Milky English tea', origin: 'british' },
};
const ORIGIN_LABEL = { african: 'African', indian: 'Indian', british: 'British' };

const QUOTE_WAYFARERS = 'There is no place on earth we can historically and unequivocally claim to be ours, and so we have become adept wayfarers who settle but cautiously, ready to move on if the winds change.';
const QUOTE_DISHES = 'Here are the dishes that carry our collective memories and imagine our uncertain future.';

const DISHES = [
  {
    id: 'matoke',
    name: 'Matoke with Peanut Curry',
    place: 'Kampala · 1960s',
    city: 'Kampala',
    correct: ['matoke', 'groundnuts', 'dhania'],
    decoys: ['mutton', 'basmati', 'tea'],
    hint: 'Green bananas from the Kampala market, the earth’s own nuts, and the spice-box that crossed the Indian Ocean.',
    memory: 'Green matoke from the market, steamed soft and folded into a sauce of pounded groundnuts, then woken up with dhania-jeera and chilli. An African staple and an Indian spice-box in one pot: the taste of a community that belonged to two places at once.',
    quote: QUOTE_WAYFARERS,
  },
  {
    id: 'pie',
    name: 'Jena’s Indian Shepherd’s Pie',
    place: 'London · 1970s',
    city: 'London',
    correct: ['mutton', 'garam', 'herbs'],
    decoys: ['cassava', 'tamarind', 'moong'],
    hint: 'A very English pie in a cold new city, but Mum never let it reach the table unspiced or unscented.',
    memory: 'In a grey London winter, an English shepherd’s pie gets garam masala in the mince and fresh coriander and mint on top. Jena did not abandon home to fit in, and she did not refuse the new country either. She cooked the two together.',
    quote: null,
  },
  {
    id: 'khichri',
    name: 'Khichri of Survival',
    place: 'Wherever we land',
    city: 'Anywhere',
    correct: ['basmati', 'moong', 'butter'],
    decoys: ['tamarind', 'groundnuts', 'tea'],
    hint: 'The humble pot for lean weeks and new beginnings: grain and lentil softened together, and a knob of comfort.',
    memory: 'When money and certainty ran short, there was always khichri: rice and moong dhal cooked soft together and finished with a knob of butter. Humble and forgiving, carried from kitchen to kitchen. The dish that says: we are still here.',
    quote: QUOTE_DISHES,
  },
];

const CONTROLS_POT = [
  { keys: ['SPACE'], alt: ['CLICK'], label: 'Ladle-tap the chickpea while it is inside the golden ring' },
];
const CONTROLS_COOK = [
  { keys: ['1–6'], alt: ['CLICK'], label: 'Choose 3 ingredients' },
  { keys: ['ENTER'], label: 'Cook & Remember' },
];

export const meta = {
  id: 4,
  key: 'kitchen',
  numeral: 'Chapter IV',
  realm: 'Kitchen of Memories',
  realmBn: 'স্মৃতির রান্নাঘর',
  texts: ['Chickpea to Cook', 'The Settler’s Cookbook'],
  virtue: 'Transformation',
  virtueBn: 'রূপান্তর',
  ambience: 'kitchen',
  palette: { skyTop: '#F2DCC4', skyBottom: '#FAF0E0', ground: '#C08A5E', accent: '#D4A359', star: '#C85A32' },
  completeLine: 'Nothing returns to what it was, and the dish is better for it.',
  briefing: {
    chapter: 'Chapter IV',
    realm: 'Kitchen of Memories',
    realmBn: 'স্মৃতির রান্নাঘর',
    sources: [
      { title: 'Chickpea to Cook', author: 'Rumi' },
      { title: 'The Settler’s Cookbook', author: 'Yasmin Alibhai-Brown' },
    ],
    hook: 'Steam curls from a copper pot in Rumi’s kitchen, where a stubborn chickpea keeps leaping for the rim. Beyond it waits a Kampala kitchen whose patlo, sev maker and spice tins crossed to London in 1972.',
    objective: 'First, ladle the leaping chickpea back into the pot until its hard shell softens to gold. Let it leap free, or tap far too early, 3 times and the pot boils over. Then cook three dishes of migration from African, Indian and British ingredients; 3 wrong pans burn a dish and it must be cooked again.',
    controls: [
      { keys: ['SPACE'], alt: ['CLICK'], label: 'Stage 1: tap when the chickpea is inside the golden ring' },
      { keys: ['1–6'], alt: ['CLICK'], label: 'Stage 2: pick 3 ingredients for the dish' },
      { keys: ['ENTER'], label: 'Stage 2: Cook & Remember' },
    ],
    virtue: 'Transformation',
    accent: '#D4A359',
  },
};

class KitchenLevel extends BaseLevel {
  enter() {
    const g = this.game;
    g.hud.setMode('level');
    g.hud.setTitle(`${meta.numeral} · ${meta.realm}`, meta.realmBn);
    audio.setAmbience('kitchen');

    this.stage = 1;
    this.round = 0;
    this.roundTaps = 0;
    this.roundPause = true;
    this.taps = 0;
    this.whiffs = 0;
    this.escapes = 0;
    this.boil = 0;
    this.boilFx = 0;
    this.patience = PATIENCE;
    this.dishRetries = 0;
    this.shell = 1;
    this.gold = 0;
    this.cp = { state: 'rest', timer: 2.2, u: 0, y: 0, x: 0, pt: 0, fromY: 0 };
    this.ladle = { s: -1, tx: 0, ty: 0 };
    this.vision = null;
    this.cpBubble = null;
    this.cookBubble = null;
    this.focus = 0;
    this.cam = 0;

    this.dishIdx = -1;
    this.dishesDone = 0;
    this.sel = [];
    this.inPan = [];
    this.cooking = null;
    this.servedDish = null;
    this.wrongTotal = 0;
    this.tray = null;
    this.postcard = null;
    this.panBubble = null;

    this.layout(g.w, g.h);
    this.cp.y = this.y0;
    g.strip.set({ controls: CONTROLS_POT, goal: 'Watch the pot…', progress: 0 });
    this.mountTouch([{ code: 'Space', label: 'Ladle', aria: 'Ladle tap' }]);
    this.after(0.4, () => this.showBanner('A chickpea leaps almost over the rim of the pot where it’s being boiled.', {
      sub: 'Rumi, “Chickpea to Cook” (tr. Coleman Barks)', dur: 5, accent: PALETTE.terracotta,
    }));
    this.after(2.0, () => { this.roundPause = false; });
  }

  exit() {
    super.exit();
    this.tray = null;
    this.postcard = null;
  }

  /* ======================================================================
     Layout
     ====================================================================== */
  layout(w, h) {
    this.wide = w >= 760 && w / h > 1.05;
    this.W = this.wide ? w : w * 2;
    const k = this.wide ? clamp(Math.min(w / 1440, h / 860), 0.62, 1.3) : clamp(Math.min(w / 420, h / 860), 0.7, 1.15);
    this.k = k;
    // Rumi's kitchen
    if (this.wide) {
      this.RX = w * 0.25;
      this.rP = 118 * k;
      this.potY = h * 0.52;
    } else {
      this.RX = w * 0.42;
      this.rP = clamp(w * 0.26, 78, 120);
      this.potY = h * 0.5;
    }
    const rP = this.rP;
    this.floorY = this.potY + rP * 1.38;
    this.cookX = this.RX + rP * 1.55;
    this.y0 = this.potY + rP * 0.04;
    this.ringY = this.potY - rP * 0.55;
    this.ringR = rP * 0.24;
    this.cr = rP * 0.12;
    this.cloudY = this.wide ? this.potY - rP * 1.75 : Math.max(this.potY - rP * 1.75, 262 + rP * 0.45);
    // the Kampala kitchen
    this.KX = this.wide ? w * 0.75 : w * 1.5;
    if (this.wide) {
      this.rK = 110 * k;
      this.counterY = h * 0.6;
      this.shelfY = h * 0.25;
      this.panX = this.KX - w * 0.07;
    } else {
      this.rK = clamp(w * 0.21, 66, 100);
      this.counterY = h * 0.44;
      this.shelfY = h * 0.215;
      this.panX = this.KX - w * 0.12;
    }
    this.panY = this.counterY - this.rK * 0.75;
    this.bg = this._paintBg(w, h);
    this.cam = this._camTarget();
    this._layoutTray();
  }

  _camTarget() {
    return !this.wide && this.stage !== 1 ? this.game.w : 0;
  }

  _paintBg(w, h) {
    const d = Math.min(this.game.dpr, 1.5);
    const W = this.W;
    const cv = makeCanvas(W * d, h * d);
    const g = cv.getContext('2d');
    g.setTransform(d, 0, 0, d, 0, 0);
    const wall = g.createLinearGradient(0, 0, 0, h);
    wall.addColorStop(0, '#F3DFC6');
    wall.addColorStop(1, '#E8CDAA');
    g.fillStyle = wall;
    g.fillRect(0, 0, W, h);
    const rumiR = this.wide ? w / 2 : w;
    this._paintRumi(g, w, h, rumiR);
    this._paintKampala(g, w, h, rumiR);
    if (this.wide) {
      // carved doorway between the two kitchens
      const x = w / 2;
      const gr = g.createLinearGradient(x - 26, 0, x + 26, 0);
      gr.addColorStop(0, 'rgba(110,70,40,0)');
      gr.addColorStop(0.35, '#8A5A34');
      gr.addColorStop(0.65, '#A8784A');
      gr.addColorStop(1, 'rgba(110,70,40,0)');
      g.fillStyle = gr;
      g.fillRect(x - 26, 0, 52, h);
      g.strokeStyle = rgba(PALETTE.ink, 0.35);
      g.lineWidth = 1;
      for (let y = 30; y < h; y += 46) {
        g.beginPath();
        g.moveTo(x - 9, y);
        g.lineTo(x, y + 10);
        g.lineTo(x + 9, y);
        g.stroke();
      }
    }
    return { c: cv, W, h };
  }

  _paintRumi(g, w, h, right) {
    const rP = this.rP, RX = this.RX, potY = this.potY, fy = this.floorY;
    drawWash(g, RX, potY - rP, Math.max(w, h) * 0.12, PALETTE.gold, { seed: 41, alpha: 0.012, layers: 20, sx: 1.4, sy: 0.9, spread: 1.25 });
    // terracotta floor tiles
    g.fillStyle = '#C9875A';
    g.fillRect(0, fy, right, h - fy);
    g.strokeStyle = rgba('#7A4A2E', 0.35);
    g.lineWidth = 1;
    for (let r = 0; r < 6; r++) {
      const y = fy + (h - fy) * ((r / 6) ** 1.6);
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(right, y);
      g.stroke();
    }
    for (let x = -right; x < right * 2; x += rP * 0.7) {
      g.beginPath();
      g.moveTo(RX + (x - RX) * 0.55, fy);
      g.lineTo(x, h);
      g.stroke();
    }
    g.fillStyle = 'rgba(60,30,15,0.18)';
    g.fillRect(0, fy, right, 4);
    // arched window with a jali lattice
    const wx = RX - rP * 0.85, wy = potY - rP * 2.55, ww = rP * 0.95, wh = rP * 1.25;
    this.win = { x: wx, y: wy, w: ww, h: wh };
    g.save();
    g.beginPath();
    g.moveTo(wx - ww / 2, wy + wh);
    g.lineTo(wx - ww / 2, wy + ww / 2);
    g.arc(wx, wy + ww / 2, ww / 2, Math.PI, 0);
    g.lineTo(wx + ww / 2, wy + wh);
    g.closePath();
    const sky = g.createLinearGradient(0, wy, 0, wy + wh);
    sky.addColorStop(0, '#FFF2C9');
    sky.addColorStop(1, '#F5D58F');
    g.fillStyle = sky;
    g.fill();
    g.clip();
    g.strokeStyle = '#8A5A34';
    g.lineWidth = Math.max(1.5, rP * 0.03);
    const cell = ww / 4;
    for (let a = -2; a < 8; a++) {
      for (let b = -1; b < 10; b++) {
        const cx = wx - ww / 2 + a * cell + (b % 2) * cell / 2, cy = wy + b * cell * 0.85;
        g.beginPath();
        for (let k = 0; k < 8; k++) {
          const ang = (k / 8) * TAU;
          const r = k % 2 ? cell * 0.22 : cell * 0.48;
          g.lineTo(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r);
        }
        g.closePath();
        g.stroke();
      }
    }
    g.restore();
    g.strokeStyle = '#7A4A2E';
    g.lineWidth = Math.max(3, rP * 0.07);
    g.beginPath();
    g.moveTo(wx - ww / 2, wy + wh);
    g.lineTo(wx - ww / 2, wy + ww / 2);
    g.arc(wx, wy + ww / 2, ww / 2, Math.PI, 0);
    g.lineTo(wx + ww / 2, wy + wh);
    g.closePath();
    g.stroke();
    g.fillStyle = '#B98A5C';
    g.fillRect(wx - ww * 0.62, wy + wh, ww * 1.24, rP * 0.08);
    // hanging copper utensils
    const ux = RX + rP * 0.35, uy = potY - rP * 2.35;
    g.strokeStyle = '#6E4A2A';
    g.lineWidth = Math.max(2, rP * 0.04);
    g.beginPath();
    g.moveTo(ux - rP * 0.1, uy);
    g.lineTo(ux + rP * 1.4, uy);
    g.stroke();
    for (let i = 0; i < 4; i++) {
      const x = ux + rP * (0.1 + i * 0.38);
      const len = rP * (0.35 + (i % 2) * 0.18);
      g.strokeStyle = '#6E4A2A';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(x, uy);
      g.lineTo(x, uy + len * 0.4);
      g.stroke();
      const cop = g.createLinearGradient(x - rP * 0.12, 0, x + rP * 0.12, 0);
      cop.addColorStop(0, '#8C4524');
      cop.addColorStop(0.4, '#E3A06A');
      cop.addColorStop(1, '#9C5430');
      g.fillStyle = cop;
      g.strokeStyle = rgba(PALETTE.ink, 0.7);
      g.lineWidth = 1;
      g.beginPath();
      if (i % 2) {
        g.ellipse(x, uy + len * 0.4 + rP * 0.13, rP * 0.13, rP * 0.13, 0, 0, TAU);
      } else {
        g.moveTo(x - rP * 0.04, uy + len * 0.4);
        g.lineTo(x + rP * 0.04, uy + len * 0.4);
        g.lineTo(x + rP * 0.03, uy + len);
        g.ellipse(x, uy + len + rP * 0.06, rP * 0.1, rP * 0.07, 0, -Math.PI / 2, Math.PI * 1.5);
      }
      g.fill();
      g.stroke();
    }
    // low shelf of clay jars
    const sx = RX - rP * 1.9, sy = potY - rP * 0.6;
    if (sx > -rP) {
      g.fillStyle = '#9C6B3E';
      g.fillRect(sx, sy, rP * 0.9, rP * 0.06);
      for (let i = 0; i < 3; i++) {
        const jx = sx + rP * (0.15 + i * 0.3), jr = rP * (0.1 + (i % 2) * 0.03);
        g.fillStyle = ['#B5653C', '#C98A4E', '#8E5030'][i];
        g.strokeStyle = rgba(PALETTE.ink, 0.6);
        g.beginPath();
        g.ellipse(jx, sy - jr * 1.1, jr, jr * 1.1, 0, 0, TAU);
        g.fill();
        g.stroke();
        g.fillRect(jx - jr * 0.4, sy - jr * 2.4, jr * 0.8, jr * 0.4);
      }
    }
  }

  _paintKampala(g, w, h, x0) {
    const KX = this.KX, k = this.wide ? this.k : this.k * 0.85;
    const W = this.W;
    // two-tone wall: the lower half painted a 1970s turquoise
    g.fillStyle = '#F4E6CF';
    g.fillRect(x0, 0, W - x0, h);
    g.fillStyle = '#9CC9C1';
    g.fillRect(x0, this.counterY - 4, W - x0, h);
    drawWash(g, KX, h * 0.3, Math.max(w, h) * 0.12, PALETTE.gold, { seed: 51, alpha: 0.01, layers: 20, sx: 1.4, sy: 0.8, spread: 1.25 });
    // window onto drizzly London rooftops
    const winX = this.wide ? KX + w * 0.12 : KX + w * 0.29;
    const winW = this.wide ? w * 0.13 : w * 0.3;
    const winY = this.shelfY + (this.counterY - this.shelfY) * 0.22;
    const winH = (this.counterY - this.shelfY) * 0.58;
    const sky = g.createLinearGradient(0, winY, 0, winY + winH);
    sky.addColorStop(0, '#B9C3CC');
    sky.addColorStop(1, '#DDE2E3');
    g.fillStyle = sky;
    g.fillRect(winX - winW / 2, winY, winW, winH);
    g.fillStyle = '#7D8794';
    const rng = mulberry32(5);
    for (let x = winX - winW / 2; x < winX + winW / 2; x += winW / 5) {
      const rh = winH * (0.25 + rng() * 0.2);
      g.fillRect(x, winY + winH - rh, winW / 5 - 1, rh);
      g.fillRect(x + winW * 0.04, winY + winH - rh - winH * 0.08, winW * 0.03, winH * 0.08);
    }
    g.strokeStyle = 'rgba(255,255,255,0.55)';
    g.lineWidth = 1;
    for (let i = 0; i < 26; i++) {
      const rx = winX - winW / 2 + rng() * winW, ry = winY + rng() * winH * 0.8;
      g.beginPath();
      g.moveTo(rx, ry);
      g.lineTo(rx - 2, ry + 7);
      g.stroke();
    }
    g.strokeStyle = '#F7F1E6';
    g.lineWidth = Math.max(3, 5 * k);
    g.strokeRect(winX - winW / 2, winY, winW, winH);
    g.beginPath();
    g.moveTo(winX, winY);
    g.lineTo(winX, winY + winH);
    g.moveTo(winX - winW / 2, winY + winH * 0.45);
    g.lineTo(winX + winW / 2, winY + winH * 0.45);
    g.stroke();
    // a sunny Kampala postcard tucked into the frame
    g.save();
    g.translate(winX - winW / 2 - 6 * k, winY + winH * 0.55);
    g.rotate(-0.12);
    g.fillStyle = '#FFFDF7';
    g.fillRect(-34 * k, -22 * k, 46 * k, 32 * k);
    g.fillStyle = '#F2C14E';
    g.fillRect(-31 * k, -19 * k, 40 * k, 16 * k);
    g.fillStyle = '#5E9A5E';
    g.fillRect(-31 * k, -4 * k, 40 * k, 11 * k);
    g.fillStyle = '#E2703A';
    g.beginPath();
    g.arc(-4 * k, -11 * k, 5 * k, 0, TAU);
    g.fill();
    g.fillStyle = PALETTE.ink;
    g.font = `700 ${Math.max(6, 6 * k)}px ${FONTS.ui}`;
    g.fillText('KAMPALA', -30 * k, 6 * k);
    g.restore();
    // calendar
    if (this.wide) {
      const cx = KX - w * 0.2, cy = this.shelfY + (this.counterY - this.shelfY) * 0.3;
      g.fillStyle = '#FFFDF7';
      g.fillRect(cx - 30 * k, cy, 60 * k, 70 * k);
      g.strokeStyle = rgba(PALETTE.ink, 0.4);
      g.strokeRect(cx - 30 * k, cy, 60 * k, 70 * k);
      g.fillStyle = PALETTE.terracotta;
      g.fillRect(cx - 30 * k, cy, 60 * k, 16 * k);
      g.fillStyle = '#FFFDF7';
      g.font = `700 ${9 * k}px ${FONTS.ui}`;
      g.textAlign = 'center';
      g.fillText('AUGUST', cx, cy + 11 * k);
      g.fillStyle = PALETTE.ink;
      g.font = `600 ${22 * k}px ${FONTS.serif}`;
      g.fillText('1972', cx, cy + 46 * k);
      g.textAlign = 'left';
    }
    // shelf with spice tins and the brass sev maker
    const sL = this.wide ? KX - w * 0.22 : x0 + w * 0.05;
    const sR = this.wide ? KX + w * 0.22 : W - w * 0.05;
    g.fillStyle = '#A8784A';
    g.fillRect(sL, this.shelfY, sR - sL, 8 * k);
    g.fillStyle = 'rgba(60,30,15,0.2)';
    g.fillRect(sL, this.shelfY + 8 * k, sR - sL, 5 * k);
    const tins = [['GARAM MASALA', '#C94C58'], ['TAMARIND', '#557562'], ['TURMERIC', '#E9B949'], ['PEANUT', '#3B426B']];
    const span = (sR - sL) * 0.72;
    tins.forEach(([label, col], i) => {
      const tx = sL + span * (0.1 + i * 0.25), tw = Math.min(42 * k, span * 0.2), th = tw * 1.25;
      drawTin(g, tx, this.shelfY, tw, th, col, label);
    });
    drawSevMaker(g, sR - (sR - sL) * 0.1, this.shelfY, 40 * k);
    // the Formica counter and cabinets
    const cTop = this.counterY;
    g.fillStyle = '#E9E2C8';
    g.fillRect(x0, cTop, W - x0, 10 * k);
    g.fillStyle = 'rgba(120,170,160,0.35)';
    for (let x = x0 + 8; x < W; x += 28 * k) {
      g.beginPath();
      g.ellipse(x, cTop + 5 * k, 6 * k, 1.6 * k, 0.4, 0, TAU);
      g.fill();
    }
    g.fillStyle = '#7FB0A7';
    g.fillRect(x0, cTop + 10 * k, W - x0, h - cTop);
    g.strokeStyle = rgba(PALETTE.ink, 0.25);
    g.lineWidth = 1;
    for (let x = x0 + 30 * k; x < W; x += 110 * k) {
      g.strokeRect(x, cTop + 22 * k, 92 * k, h * 0.2);
      g.fillStyle = '#C9A15E';
      g.fillRect(x + 40 * k, cTop + 34 * k, 12 * k, 4 * k);
    }
    // a two-ring gas stove under the karai
    const px = this.panX, rK = this.rK;
    g.fillStyle = '#F3F0E8';
    g.strokeStyle = rgba(PALETTE.ink, 0.6);
    roundRect(g, px - rK * 1.25, cTop - rK * 0.22, rK * 2.5, rK * 0.22, 4);
    g.fill();
    g.stroke();
    g.fillStyle = '#4A4A4A';
    for (const dx of [-0.75, 0.75]) {
      g.beginPath();
      g.arc(px + dx * rK * 1.25, cTop - rK * 0.11, rK * 0.05, 0, TAU);
      g.fill();
    }
    // relics on the counter: the Formica patlo "FP", rolling pin, coconut grater
    const patX = this.wide ? KX + w * 0.1 : KX + w * 0.3;
    drawPatlo(g, patX, cTop, (this.wide ? 62 : 52) * k);
    if (this.wide) drawGrater(g, KX + w * 0.2, cTop, 54 * k);
    // the suitcase that made the journey
    if (this.wide) drawSuitcase(g, KX - w * 0.16, cTop + h * 0.24, 70 * k);
  }

  /* ======================================================================
     Stage 1 - the leaping chickpea
     ====================================================================== */
  _leap() {
    const cp = this.cp;
    cp.state = 'leap';
    cp.u = 0;
    audio.playBubble();
    const lines = [
      ['Why are you doing this to me?!'],
      ['What is this warmth…?', 'I remember the rain in the garden…'],
      ['Mmm…', 'I’m softening…'],
    ][this.round];
    if (this.round === 0 || Math.random() < 0.5) {
      this.cpBubble = { text: lines[(Math.random() * lines.length) | 0], t: 0, dur: 1.3 };
    }
  }

  _tap() {
    if (this.stage !== 1 || this.completed || this.failed) return;
    if (this.ladle.s >= 0 && this.ladle.s < 0.55) return;
    if (this.roundPause || this.vision) return; // between rounds the ladle rests
    const cp = this.cp;
    const inRing = cp.state === 'leap' && Math.abs(cp.y - this.ringY) < this.ringR * 1.05;
    this.ladle.s = 0;
    if (inRing) {
      this.ladle.tx = cp.x;
      this.ladle.ty = cp.y;
      this._success();
    } else {
      this.ladle.tx = this.RX;
      this.ladle.ty = this.ringY;
      this.whiffs++;
      audio.playWhoosh();
      const early = cp.state !== 'leap';
      const msg = early ? 'Way too early: the shell cracks!' : cp.y < this.ringY ? 'Too late, catch it on the way down' : 'Too soon!';
      this.floatText(this.RX - this.cam, this.ringY - this.ringR - 14, msg, early ? PALETTE.rose : PALETTE.indigo, { size: 15, dur: 1.2 });
      if (early) this._boilMistake('early');
    }
  }

  /** A leap that got away, or a ladle smashed down far too early: the pot froths toward boiling over. */
  _boilMistake(kind) {
    if (this.failed) return;
    this.boil++;
    this.boilFx = 1;
    audio.playHurt();
    this.after(0.08, () => audio.playSteam());
    this.game.shake.add(0.25);
    const x = this.RX - this.cam, y = this.potY - this.rP * 0.1;
    this.particles.burst(x, y, 18, { kind: 'mote', speed: 110, life: 1.3, size: 6, color: '#FFFFFF', gravity: -40, drag: 1.2 });
    if (this.boil >= MAX_BOIL) {
      this.cp.state = 'rest';
      this.cp.timer = 99;
      audio.playSizzle(1.2);
      this.particles.burst(x, y, 50, { kind: 'mote', speed: 200, life: 1.8, size: 8, color: '#F6E7C4', gravity: 140, drag: 0.9 });
      this.failChapter({
        line: 'The pot boiled over…',
        sub: kind === 'escape'
          ? 'Three times the chickpea leapt clean out, and the broth hissed over the coals. Watch it rise; tap the moment it enters the golden ring.'
          : 'A cook who strikes before the leap only cracks the shell. Wait for the chickpea to rise into the golden ring, then tap.',
        x, y,
      });
      return;
    }
    const left = MAX_BOIL - this.boil;
    this.cookBubble = { text: left === 1 ? 'Careful! One more and the pot boils over.' : 'Gently. Patience is part of the recipe.', t: 0, dur: 2.6 };
  }

  _success() {
    const cp = this.cp;
    this.taps++;
    this.roundTaps++;
    audio.playLadleTap();
    this.after(0.08, () => audio.playSteam());
    audio.playChime(this.taps % 7, { gain: 0.05, force: true });
    cp.state = 'pushed';
    cp.pt = 0;
    cp.fromY = cp.y;
    this.particles.burst(cp.x - this.cam, cp.y, 16, { kind: 'mote', speed: 70, life: 1.1, size: 4, color: '#FFFFFF', gravity: -90, drag: 1.4 });
    this.particles.burst(cp.x - this.cam, cp.y, 8, { kind: 'spark', speed: 90, life: 0.7, size: 1.8, color: PALETTE.goldLight, drag: 2 });
    if (this.round === 0 && this.roundTaps === 1) {
      this.cookBubble = { text: 'You think I’m torturing you. I’m giving you flavor.', t: 0, dur: 4 };
    }
    if (this.roundTaps >= ROUNDS[this.round].taps) this._roundDone();
  }

  _roundDone() {
    this.roundPause = true;
    if (this.round === 0) {
      this.after(1.3, () => {
        this.round = 1;
        this.roundTaps = 0;
        this.shellTarget = 0.65;
        this.vision = { t: 0 };
        audio.playChime(3, { gain: 0.07, force: true });
        audio.playChime(5, { gain: 0.05, delay: 0.2, force: true });
        this.showBanner('Round 2 · Realization', {
          sub: 'A vision rises in the steam: an elephant dreaming of the gardens of Hindustan. The chickpea slows down.',
          dur: 5, accent: PALETTE.sage,
        });
        this.after(4.6, () => { this.vision = null; this.roundPause = false; });
      });
    } else if (this.round === 1) {
      this.after(1.2, () => {
        this.round = 2;
        this.roundTaps = 0;
        this.shellTarget = 0;
        this.goldTarget = 1;
        audio.playSuccessChord();
        this.showBanner('Round 3 · Surrender', {
          sub: 'The hard ego-shell softens into warm gold. Now the chickpea leaps gently, almost willingly.',
          dur: 4.6, accent: PALETTE.gold,
        });
        this.after(2.2, () => { this.roundPause = false; });
      });
    } else {
      this.cp.state = 'rest';
      this.cp.timer = 99;
      this.after(0.7, () => {
        this.cpBubble = { text: 'Boil me some more... I love your cooking.', t: 0, dur: 4.2 };
        audio.playSuccessChord();
        this.particles.burst(this.RX - this.cam, this.y0 - this.cr, 40, { kind: 'spark', speed: 180, life: 1.6, size: 2.4, color: PALETTE.gold, drag: 1.6 });
      });
      this.after(4.8, () => this._toKampala());
    }
  }

  _toKampala() {
    this.stage = 'pan';
    this.unmountTouch();
    audio.playPageTurn();
    this.showBanner('From Rumi’s pot to a Kampala kitchen', {
      sub: 'The same fire travels. In 1972 Uganda expelled its Asians, and their recipes crossed to London with them.',
      dur: 5, accent: PALETTE.terracotta,
    });
    this.after(2.2, () => {
      this.stage = 2;
      this.game.strip.set({ controls: CONTROLS_COOK, goal: '', progress: 0.45 });
      this._startDish(0);
    });
  }

  /* ======================================================================
     Stage 2 - fusion recipes of migration
     ====================================================================== */
  _startDish(i, retry = false) {
    this.dishIdx = i;
    this.patience = PATIENCE;
    this.sel = [];
    this.inPan = [];
    this.cooking = null;
    this.servedDish = null;
    const dish = DISHES[i];
    const ids = [...dish.correct, ...dish.decoys];
    const rng = mulberry32(i * 7 + 3 + this.dishRetries * 101);
    for (let a = ids.length - 1; a > 0; a--) {
      const b = Math.floor(rng() * (a + 1));
      [ids[a], ids[b]] = [ids[b], ids[a]];
    }
    this.cardIds = ids;
    this.tray?.remove();
    const tray = document.createElement('div');
    tray.className = 'kitchen-tray';
    tray.setAttribute('role', 'group');
    tray.setAttribute('aria-label', `Ingredients for ${dish.name}`);
    tray.innerHTML = `
      <div class="kitchen-tray__head">
        <span class="kitchen-tray__num">Dish ${i + 1} of 3 · ${escapeHTML(dish.place)}${retry ? ' · second try' : ''}</span>
        <span class="kitchen-tray__patience" aria-label="Patience: ${PATIENCE} of ${PATIENCE}">Patience ${'<i class="pip is-on"></i>'.repeat(PATIENCE)}</span>
        <h3 class="kitchen-tray__title">${escapeHTML(dish.name)}</h3>
        <p class="kitchen-tray__hint">${escapeHTML(dish.hint)}</p>
      </div>
      <div class="kitchen-tray__cards"></div>
      <div class="kitchen-tray__foot">
        <span class="kitchen-tray__count">Choose 3 ingredients</span>
        <button type="button" class="btn btn--gold kitchen-cook" disabled>Cook &amp; Remember</button>
      </div>`;
    const cards = tray.querySelector('.kitchen-tray__cards');
    ids.forEach((id, n) => {
      const ing = INGREDIENTS[id];
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ing-card';
      b.dataset.id = id;
      b.setAttribute('aria-pressed', 'false');
      b.setAttribute('aria-label', `${n + 1}: ${ing.name} (${ORIGIN_LABEL[ing.origin]})`);
      b.innerHTML = `${keycap(String(n + 1))}<span class="ing-card__name">${escapeHTML(ing.name)}</span><span class="ing-tag ing-tag--${ing.origin}">${ORIGIN_LABEL[ing.origin]}</span>`;
      const icon = makeCanvas(112, 112);
      const ig = icon.getContext('2d');
      ig.scale(1.12, 1.12);
      paintIngredient(ig, id);
      b.insertBefore(icon, b.querySelector('.ing-card__name'));
      b.addEventListener('click', () => this._toggle(id));
      b.addEventListener('pointerenter', () => audio.playTick(0.02));
      cards.appendChild(b);
    });
    tray.querySelector('.kitchen-cook').addEventListener('click', () => this._cook());
    this.tray = this.mountDOM(tray);
    this._layoutTray();
    this._syncTray();
    if (retry) this.panBubble = { text: 'Again, slowly. Which three remember this dish?', t: 0, dur: 3.4 };
    else this.panBubble = { text: i === 0 ? 'Here are the dishes that carry our collective memories…' : i === 1 ? 'London. Cold, grey, and a new kitchen.' : 'And when there is almost nothing…', t: 0, dur: 3.6 };
  }

  _layoutTray() {
    const t = this.tray;
    if (!t) return;
    const w = this.game.w;
    t.classList.toggle('is-left', this.wide);
    const width = this.wide ? w / 2 - 32 : Math.min(760, w - 20);
    t.classList.toggle('is-grid', width < 600);
  }

  _syncTray() {
    const t = this.tray;
    if (!t) return;
    t.querySelectorAll('.ing-card').forEach((b) => b.setAttribute('aria-pressed', String(this.sel.includes(b.dataset.id))));
    const n = this.sel.length;
    t.querySelector('.kitchen-tray__count').textContent = n === 3 ? 'Ready: press Cook & Remember' : `${n} / 3 chosen`;
    t.querySelector('.kitchen-cook').disabled = n !== 3 || !!this.cooking;
  }

  _syncPatience() {
    const el = this.tray?.querySelector('.kitchen-tray__patience');
    if (!el) return;
    el.setAttribute('aria-label', `Patience: ${this.patience} of ${PATIENCE}`);
    el.querySelectorAll('.pip').forEach((p, k) => p.classList.toggle('is-on', k < this.patience));
    el.classList.remove('is-hit');
    void el.offsetWidth;
    el.classList.add('is-hit');
  }

  _card(id) {
    return this.tray?.querySelector(`.ing-card[data-id="${id}"]`);
  }

  _toggle(id) {
    if (this.stage !== 2 || this.cooking || this.postcard) return;
    const i = this.sel.indexOf(id);
    if (i >= 0) {
      this.sel.splice(i, 1);
      this.inPan = this.inPan.filter((p) => p.id !== id);
      audio.playTick(0.06);
    } else if (this.sel.length >= 3) {
      const c = this._card(id);
      if (c) {
        c.classList.remove('is-shake');
        void c.offsetWidth;
        c.classList.add('is-shake');
      }
      audio.playWarningTone();
      this.floatText(this.panX - this.cam, this.panY - this.rK * 0.9, 'Only three ingredients', PALETTE.terracotta, { size: 15 });
      return;
    } else {
      this.sel.push(id);
      this.inPan.push({ id, t: 0, slot: this._freeSlot() });
      audio.playBubble();
      this.after(0.38, () => audio.playLadleTap());
    }
    this._syncTray();
  }

  _freeSlot() {
    for (let s = 0; s < 3; s++) if (!this.inPan.some((p) => p.slot === s)) return s;
    return 0;
  }

  _cook() {
    if (this.stage !== 2 || this.sel.length !== 3 || this.cooking || this.postcard) return;
    const dish = DISHES[this.dishIdx];
    const right = this.sel.filter((id) => dish.correct.includes(id));
    const ok = right.length === 3;
    this.cooking = { t: 0, ok };
    this.tray.classList.add('is-busy');
    this._syncTray();
    if (ok) {
      audio.playSizzle(1.8);
      [0, 2, 4].forEach((n, i) => audio.playChime(n, { delay: 0.4 + i * 0.15, gain: 0.05, force: true }));
      this.after(2.1, () => {
        this.servedDish = dish.id;
        this._openPostcard();
      });
    } else {
      this.wrongTotal++;
      this.patience--;
      this._syncPatience();
      audio.playSizzle(0.5);
      this.after(0.3, () => audio.playWarningTone());
      if (this.patience <= 0) {
        // the pan burns: this dish starts over, freshly shuffled
        this.dishRetries++;
        this.game.shake.add(0.3);
        audio.playHurt();
        this.panBubble = { text: 'The pan smokes black. The memory slips away…', t: 0, dur: 2.6 };
        this.particles.burst(this.panX - this.cam, this.panY - this.rK * 0.2, 40, { kind: 'mote', speed: 90, life: 1.8, size: 7, color: '#5E5A56', gravity: -50, drag: 1 });
        this.showBanner('Burnt! Start the dish again', {
          sub: `Three wrong pans spent your patience. ${dish.hint}`, dur: 4.2, accent: PALETTE.rose,
        });
        this.after(1.6, () => {
          if (this.stage !== 2) return;
          this.inPan = [];
          this._startDish(this.dishIdx, true);
        });
        return;
      }
      this.panBubble = { text: `The memory won’t come… only ${right.length} of 3 belong in ${dish.name}. Patience ${this.patience}/${PATIENCE}.`, t: 0, dur: 3.2 };
      this.after(1.0, () => {
        const wrong = this.sel.filter((id) => !dish.correct.includes(id));
        for (const id of wrong) {
          const c = this._card(id);
          if (c) {
            c.classList.remove('is-reject');
            void c.offsetWidth;
            c.classList.add('is-reject');
            this.after(0.7, () => c.classList.remove('is-reject'));
          }
          const p = this.inPan.find((q) => q.id === id);
          if (p) this.particles.burst(this._slotX(p.slot) - this.cam, this.panY, 10, { kind: 'mote', speed: 80, life: 1, size: 4, color: '#8A8580', gravity: -60, drag: 1.2 });
        }
        this.sel = this.sel.filter((id) => dish.correct.includes(id));
        this.inPan = this.inPan.filter((p) => dish.correct.includes(p.id));
        this.cooking = null;
        this.tray?.classList.remove('is-busy');
        this._syncTray();
      });
    }
  }

  _openPostcard() {
    const dish = DISHES[this.dishIdx];
    const wrap = document.createElement('div');
    wrap.className = 'postcard-wrap';
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-label', `Memory postcard: ${dish.name}`);
    wrap.innerHTML = `
      <div class="postcard">
        <div class="postcard__face postcard__front" title="Turn the postcard over">
          <span class="postcard__turn">Turn over ↻</span>
        </div>
        <div class="postcard__face postcard__back">
          <div class="postcard__msg">
            <span class="postcard__label">A memory, retold · ${escapeHTML(dish.place)}</span>
            <h3 class="postcard__title">${escapeHTML(dish.name)}</h3>
            <p class="postcard__text">${escapeHTML(dish.memory)}</p>
            ${dish.quote ? `<blockquote class="postcard__quote">“${escapeHTML(dish.quote)}”<cite>Yasmin Alibhai-Brown, The Settler’s Cookbook</cite></blockquote>` : ''}
          </div>
          <div class="postcard__side">
            <div class="postcard__stamp"></div>
            <div class="postcard__addr"><span>To: the Reflective Codex</span><span>The Unseen Atlas</span><span>${escapeHTML(dish.city)}</span></div>
          </div>
          <div class="postcard__foot"><button type="button" class="btn btn--gold postcard__keep">${this.dishIdx < 2 ? 'Keep this memory →' : 'Keep the last memory ✦'}</button></div>
        </div>
      </div>`;
    const front = wrap.querySelector('.postcard__front');
    const art = makeCanvas(1280, 800);
    const ag = art.getContext('2d');
    ag.scale(2, 2);
    paintPostcardFront(ag, dish, 640, 400);
    front.insertBefore(art, front.firstChild);
    const stamp = makeCanvas(156, 188);
    const sg = stamp.getContext('2d');
    sg.scale(2, 2);
    paintStamp(sg, 0, 0, 78, 94, dish.id);
    wrap.querySelector('.postcard__stamp').appendChild(stamp);
    const card = wrap.querySelector('.postcard');
    const flip = () => {
      if (card.classList.contains('is-flipped')) return;
      card.classList.add('is-flipped');
      audio.playPageTurn();
      this.after(1.1, () => {
        card.classList.add('is-open');
        wrap.querySelector('.postcard__keep')?.focus({ preventScroll: true });
      });
    };
    front.addEventListener('click', flip);
    wrap.querySelector('.postcard__keep').addEventListener('click', () => this._closePostcard());
    this.postcard = this.mountDOM(wrap);
    this.after(1.6, flip);
    audio.playPageTurn();
  }

  _closePostcard() {
    if (!this.postcard) return;
    this.postcard.remove();
    this.domEls = this.domEls.filter((e) => e !== this.postcard);
    this.postcard = null;
    this.dishesDone++;
    audio.playChime(this.dishesDone + 1, { gain: 0.07, force: true });
    if (this.dishIdx < DISHES.length - 1) this._startDish(this.dishIdx + 1);
    else this._finish();
  }

  _finish() {
    this.stage = 'done';
    this.tray?.remove();
    this.domEls = this.domEls.filter((e) => e !== this.tray);
    this.tray = null;
    this.showBanner('Nothing returns to what it was', {
      sub: 'The chickpea becomes flavour; the exile becomes a cook of two worlds. Transformation is not loss.',
      dur: 5, accent: PALETTE.gold,
    });
    const taps = this.taps;
    this.setNote(
      `You tapped the chickpea home ${taps} times` +
      (this.escapes ? `; it leapt free ${this.escapes} time${this.escapes === 1 ? '' : 's'}` : '') +
      (this.whiffs ? ` and your ladle stirred only steam ${this.whiffs} time${this.whiffs === 1 ? '' : 's'}` : '') +
      ', until its hard shell turned to gold. ' +
      'In the Kampala kitchen you cooked Matoke with Peanut Curry, Jena’s Indian Shepherd’s Pie and Khichri of Survival' +
      (this.wrongTotal ? `; the pan smoked ${this.wrongTotal} time${this.wrongTotal === 1 ? '' : 's'}${this.dishRetries ? ` and burnt ${this.dishRetries} dish${this.dishRetries === 1 ? '' : 'es'} outright` : ''} before the memories came right.` : ', and not a single wrong ingredient went into the pan.'),
    );
    this.saveStats({ taps, escapes: this.escapes, boil: this.boil, whiffs: this.whiffs, dishes: DISHES.map((d) => d.name), wrong: this.wrongTotal, burnt: this.dishRetries });
    this.after(1.6, () => this.completeChapter({ x: this.panX - this.cam, y: this.panY - this.rK * 0.3, delay: 1.6 }));
  }

  /* ======================================================================
     Input
     ====================================================================== */
  onKeyDown(e) {
    if (e.code === 'Escape') { this.game.goToHub(); return true; }
    if (this.completed) return e.code === 'Space';
    if (e.repeat) return e.code === 'Space';
    if (this.stage === 1 && e.code === 'Space') { this._tap(); return true; }
    if (this.stage === 2 && !this.postcard) {
      const m = /^(?:Digit|Numpad)([1-6])$/.exec(e.code);
      if (m) {
        const id = this.cardIds?.[Number(m[1]) - 1];
        if (id) this._toggle(id);
        return true;
      }
      if (e.code === 'Enter' || e.code === 'NumpadEnter') { this._cook(); return true; }
    }
    return e.code === 'Space';
  }

  onPointerDown() {
    if (this.stage === 1) this._tap();
  }

  onPointerMove() {
    this.game.setCursor(this.stage === 1 ? 'pointer' : 'default');
  }

  resize(w, h) {
    this.layout(w, h);
    if (this.stage === 1 && this.cp.state === 'rest') this.cp.y = this.y0;
  }

  /* ======================================================================
     Update
     ====================================================================== */
  update(dt) {
    this.t += dt;
    const g = this.game;
    this.cam = damp(this.cam, this._camTarget(), 2.6, dt);
    this.focus = damp(this.focus, this.stage === 1 ? 0 : 1, 2.5, dt);
    this.shell = damp(this.shell, this.shellTarget ?? 1, 1.6, dt);
    this.gold = damp(this.gold, this.goldTarget ?? 0, 1.4, dt);

    // ---- chickpea ----
    const cp = this.cp;
    const R = ROUNDS[this.round];
    const rP = this.rP;
    cp.x = this.RX + Math.sin(this.t * 1.3) * rP * 0.08;
    if (this.stage === 1) {
      if (cp.state === 'rest') {
        cp.y = this.y0 + Math.sin(this.t * 3) * rP * 0.012;
        if (!this.roundPause && !this.vision) {
          cp.timer -= dt;
          if (cp.timer <= 0) this._leap();
        }
      } else if (cp.state === 'leap') {
        cp.u += dt / R.T;
        const u = Math.min(1, cp.u);
        cp.y = this.y0 - R.H * rP * 4 * u * (1 - u);
        if (cp.u >= 1) {
          this.escapes++;
          this._boilMistake('escape');
          cp.state = 'rest';
          cp.timer = lerp(R.rest[0], R.rest[1], Math.random());
          audio.playWaterDrop();
          this.particles.burst(cp.x - this.cam, this.y0, 10, { kind: 'dust', speed: 90, life: 0.6, size: 2.4, color: '#F2C66A', gravity: 300, drag: 1 });
          this.floatText(cp.x - this.cam, this.ringY - this.ringR - 12, 'It leapt free!', PALETTE.terracotta, { size: 15, dur: 1.1 });
        }
      } else if (cp.state === 'pushed') {
        cp.pt += dt;
        const p = clamp(cp.pt / 0.22);
        cp.y = lerp(cp.fromY, this.y0 + rP * 0.03, Ease.inQuad(p));
        if (p >= 1) {
          cp.state = 'rest';
          cp.timer = lerp(R.rest[0], R.rest[1], Math.random());
          audio.playWaterDrop();
          this.particles.burst(cp.x - this.cam, this.y0, 14, { kind: 'dust', speed: 110, life: 0.6, size: 2.6, color: '#F2C66A', gravity: 320, drag: 1 });
        }
      }
    }
    if (this.ladle.s >= 0) {
      this.ladle.s += dt / 0.36;
      if (this.ladle.s >= 1) this.ladle.s = -1;
    }
    if (this.vision) this.vision.t += dt;
    this.boilFx = Math.max(0, this.boilFx - dt * 1.2);
    for (const b of ['cpBubble', 'cookBubble', 'panBubble']) {
      if (this[b]) {
        this[b].t += dt;
        if (this[b].t > this[b].dur) this[b] = null;
      }
    }

    // ---- steam & sizzle ----
    if (Math.random() < dt * 9) {
      this.particles.emit({
        kind: 'mote', x: this.RX - this.cam + (Math.random() - 0.5) * rP * 1.4, y: this.potY,
        vx: (Math.random() - 0.5) * 8, vy: -24 - Math.random() * 20, max: 2.4 + Math.random(), size: 5 + Math.random() * 5,
        color: '#FFFFFF', drag: 0.2, flutter: 8, alpha: 0.5,
      });
    }
    if (Math.random() < dt * (this.cooking?.ok ? 26 : 3)) {
      this.particles.emit({
        kind: 'mote', x: this.panX - this.cam + (Math.random() - 0.5) * this.rK * 1.2, y: this.panY,
        vx: (Math.random() - 0.5) * 10, vy: -30 - Math.random() * 30, max: 1.8 + Math.random(), size: 4 + Math.random() * 4,
        color: this.cooking && !this.cooking.ok ? '#8A8580' : '#FFFFFF', drag: 0.2, flutter: 10, alpha: 0.5,
      });
    }
    if (this.cooking) {
      this.cooking.t += dt;
      if (this.cooking.ok && this.cooking.t < 1.8 && Math.random() < dt * 30) {
        this.particles.emit({
          kind: 'spark', x: this.panX - this.cam + (Math.random() - 0.5) * this.rK * 1.3, y: this.panY - Math.random() * 10,
          vx: (Math.random() - 0.5) * 80, vy: -60 - Math.random() * 90, gravity: 120, max: 0.9, size: 1.8 + Math.random(),
          color: ['#E9B949', '#C85A32', '#6B8E78', '#D4A359'][(Math.random() * 4) | 0], drag: 1,
        });
      }
    }
    for (const p of this.inPan) p.t += dt;

    this._updateStrip();
    this.updateInfra(dt);
  }

  _updateStrip() {
    const g = this.game;
    if (this.completed) return;
    if (this.stage === 1) {
      const R = ROUNDS[this.round];
      g.strip.setGoal(this.roundPause && this.round === 0 && this.taps === 0
        ? 'Watch the pot…'
        : `Round ${this.round + 1} of 3 · ${R.name}: tap the chickpea back (${Math.min(this.roundTaps, R.taps)}/${R.taps})`);
      g.strip.setProgress((this.taps / TOTAL_TAPS) * 0.42);
    } else if (this.stage === 'pan') {
      g.strip.setGoal('Carrying the fire to Kampala…');
      g.strip.setProgress(0.44);
    } else if (this.stage === 2) {
      const d = DISHES[this.dishIdx];
      g.strip.setGoal(this.postcard ? 'A memory postcard: turn it over and keep it' : `Dish ${this.dishIdx + 1} of 3 · ${d.name}: ${this.sel.length}/3 chosen`);
      g.strip.setProgress(0.45 + this.dishesDone * 0.18);
    }
  }

  /* ======================================================================
     Render
     ====================================================================== */
  render(ctx) {
    const { w, h } = this.game;
    const cam = this.cam;
    ctx.drawImage(this.bg.c, -cam, 0, this.bg.W, h);
    ctx.save();
    ctx.translate(-cam, 0);
    this._renderSunbeams(ctx);
    this._renderPot(ctx);
    this._renderPan(ctx);
    ctx.restore();
    // dim whichever kitchen is resting
    if (this.wide) {
      const a1 = 0.32 * this.focus, a2 = 0.3 * (1 - this.focus);
      if (a1 > 0.01) { ctx.fillStyle = rgba(PALETTE.parchment, a1); ctx.fillRect(0, 0, w / 2, h); }
      if (a2 > 0.01) { ctx.fillStyle = rgba(PALETTE.parchment, a2); ctx.fillRect(w / 2, 0, w / 2, h); }
    }
    this.particles.render(ctx);
    this._renderBoilMeter(ctx);
    this._renderUI(ctx);
    this.renderFloaters(ctx);
    this.renderBanner(ctx);
  }

  _renderSunbeams(ctx) {
    const win = this.win;
    if (!win) return;
    const t = this.t;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (let k = 0; k < 3; k++) {
      const a = 0.07 + 0.03 * Math.sin(t * 0.6 + k * 2);
      const x0 = win.x - win.w * 0.35 + k * win.w * 0.32;
      const gr = ctx.createLinearGradient(0, win.y, 0, this.floorY);
      gr.addColorStop(0, rgba('#FFE7A8', a * 2));
      gr.addColorStop(1, rgba('#FFE7A8', 0));
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.moveTo(x0, win.y + win.h * 0.4);
      ctx.lineTo(x0 + win.w * 0.22, win.y + win.h * 0.4);
      ctx.lineTo(x0 + win.w * 0.22 + this.rP * 1.1, this.floorY);
      ctx.lineTo(x0 + this.rP * 0.6, this.floorY);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  _ladleHead() {
    const rP = this.rP;
    const idle = [this.RX - rP * 0.12 + Math.sin(this.t * 1.1) * rP * 0.28, this.y0 + rP * 0.02];
    const L = this.ladle;
    if (L.s < 0) return idle;
    const tgt = [L.tx, L.ty];
    if (L.s < 0.45) {
      const p = Ease.outCubic(L.s / 0.45);
      return [lerp(idle[0], tgt[0], p), lerp(idle[1], tgt[1], p)];
    }
    const p = Ease.inOutQuad((L.s - 0.45) / 0.55);
    return [lerp(tgt[0], idle[0], p * 0.5), lerp(tgt[1], this.y0 + rP * 0.03, p)];
  }

  _renderPot(ctx) {
    const rP = this.rP, x = this.RX, y = this.potY, t = this.t;
    // brazier and coals
    drawBrazier(ctx, x, y + rP * 1.02, rP, t);
    drawCauldronBack(ctx, x, y, rP, t);
    // the chickpea
    const cp = this.cp;
    if (this.stage === 1 || this.gold > 0.5) {
      const mood = this.round === 2 || this.gold > 0.5 ? 'happy' : cp.state === 'leap' ? 'scared' : this.round === 1 ? 'calm' : 'grumpy';
      const squash = cp.state === 'pushed' ? 0.25 : cp.state === 'rest' && cp.timer < 0.25 && !this.roundPause ? 0.18 : 0;
      drawChickpea(ctx, cp.x, cp.y - this.cr * 0.55, this.cr, { t, shell: this.shell, gold: this.gold, mood, squash, leaping: cp.state === 'leap' });
      if (cp.y > this.y0 - this.cr * 0.6) {
        ctx.fillStyle = '#D9A441';
        ctx.beginPath();
        ctx.ellipse(cp.x, this.y0 + this.cr * 0.32, this.cr * 1.6, this.cr * 0.5, 0, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,240,190,0.6)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(cp.x, this.y0 + this.cr * 0.12, this.cr * 1.3, this.cr * 0.3, 0, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
      }
    }
    drawCauldronFront(ctx, x, y, rP);
    this._renderFroth(ctx);
    // golden target ring
    if (this.stage === 1 && !this.vision) {
      const inside = cp.state === 'leap' && Math.abs(cp.y - this.ringY) < this.ringR * 1.05;
      const pulse = 1 + 0.06 * Math.sin(t * 6);
      drawGlow(ctx, x, this.ringY, this.ringR * (inside ? 2.6 : 1.9), PALETTE.gold, inside ? 0.6 : 0.28);
      ctx.save();
      ctx.strokeStyle = inside ? '#FFE08A' : rgba(PALETTE.gold, 0.85);
      ctx.lineWidth = inside ? 4 : 2.5;
      ctx.setLineDash(inside ? [] : [8, 6]);
      ctx.lineDashOffset = -t * 20;
      ctx.beginPath();
      ctx.arc(x, this.ringY, this.ringR * pulse, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
    // cook and ladle
    const [lx, ly] = this._ladleHead();
    const hand = [this.cookX - rP * 0.45, this.potY - rP * 0.02 + Math.sin(t * 1.1) * rP * 0.02];
    drawRumiCook(ctx, this.cookX, this.floorY, rP / 58, { t, hand, swing: this.ladle.s >= 0 ? 1 : 0 });
    drawLadle(ctx, hand[0], hand[1], lx, ly, rP);
    ctx.fillStyle = '#E2B992';
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(hand[0], hand[1], rP * 0.06, 0, TAU);
    ctx.fill();
    ctx.stroke();
    // the vision in the steam
    if (this.vision) this._renderVision(ctx);
  }

  /** Foam creeping up over the rim as the boil-over meter fills. */
  _renderFroth(ctx) {
    const lvl = this.failed ? 1.2 : this.boil / MAX_BOIL;
    if (lvl <= 0 && this.boilFx <= 0) return;
    const rP = this.rP, x = this.RX, y = this.potY, t = this.t;
    const n = 9 + Math.round(lvl * 10);
    ctx.save();
    for (let k = 0; k < n; k++) {
      const u = (k + 0.5) / n;
      const bx = x + (u - 0.5) * rP * 1.9;
      const wob = Math.sin(t * 5 + k * 1.7) * rP * 0.012;
      const r = rP * (0.045 + 0.05 * lvl + 0.03 * this.boilFx) * (0.7 + 0.3 * Math.sin(k * 2.3 + t * 3));
      ctx.fillStyle = rgba('#FFF8E6', 0.55 + 0.35 * lvl);
      ctx.strokeStyle = rgba('#C9A061', 0.5);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(bx, y - rP * 0.02 - lvl * rP * 0.05 + wob, r, 0, TAU);
      ctx.fill();
      ctx.stroke();
    }
    if (lvl >= 0.6) {
      // drips spilling down the copper belly
      for (let k = 0; k < 4; k++) {
        const dx = x + (k - 1.5) * rP * 0.45;
        const len = rP * (0.1 + 0.18 * lvl) * (0.6 + 0.4 * Math.sin(t * 2 + k));
        ctx.fillStyle = rgba('#FFF4D8', 0.8);
        ctx.beginPath();
        ctx.ellipse(dx, y + len * 0.5, rP * 0.03, len * 0.55, 0, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  /** Stage 1 status: the Boil-Over meter. */
  _renderBoilMeter(ctx) {
    if (this.stage !== 1) return;
    const x = 16, y = 78, W = 182, H = 40;
    const flash = this.boilFx;
    ctx.save();
    ctx.translate(flash > 0 ? Math.sin(this.t * 70) * 3 * flash : 0, 0);
    ctx.fillStyle = 'rgba(255,253,247,0.88)';
    ctx.strokeStyle = flash > 0 ? rgba(PALETTE.rose, 0.4 + 0.6 * flash) : rgba(PALETTE.ink, 0.15);
    ctx.lineWidth = flash > 0 ? 2 : 1;
    roundRect(ctx, x, y, W, H, 12);
    ctx.fill();
    ctx.stroke();
    ctx.textBaseline = 'middle';
    ctx.font = `700 10px ${FONTS.ui}`;
    ctx.fillStyle = rgba(PALETTE.ink, 0.6);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '1.5px';
    ctx.fillText('BOIL-OVER', x + 12, y + H / 2);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    for (let i = 0; i < MAX_BOIL; i++) {
      const on = i < this.boil;
      const bx = x + 102 + i * 26, by = y + H / 2;
      const danger = this.boil === MAX_BOIL - 1;
      // a little steam-puff pip: empty when calm, filled when the pot frothed
      ctx.beginPath();
      ctx.arc(bx - 4, by + 2, 5.5, 0, TAU);
      ctx.arc(bx + 4, by + 2, 5.5, 0, TAU);
      ctx.arc(bx, by - 3, 6.5, 0, TAU);
      ctx.fillStyle = on ? (danger ? mixHex(PALETTE.rose, '#FFFFFF', 0.25 * (0.5 + 0.5 * Math.sin(this.t * 10))) : PALETTE.terracotta) : 'rgba(44,42,41,0.08)';
      ctx.fill();
      ctx.strokeStyle = on ? '#6E2A16' : 'rgba(44,42,41,0.28)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.restore();
  }

  _renderVision(ctx) {
    const v = this.vision;
    const a = Math.min(1, v.t * 1.8) * (1 - clamp((v.t - 3.9) / 0.7));
    if (a <= 0) return;
    const rP = this.rP, x = this.RX, y = this.cloudY;
    ctx.save();
    ctx.globalAlpha = a;
    const sp = getCloudSprite(Math.round(rP * 2.8), 9);
    ctx.drawImage(sp.canvas, x - sp.w / 2, y - sp.h / 2);
    drawGlow(ctx, x, y, rP * 1.2, '#FFFDF7', 0.6);
    // gardens of Hindustan: a Mughal arch, palms, lotus
    ctx.globalAlpha = a * 0.75;
    ctx.fillStyle = PALETTE.sage;
    ctx.strokeStyle = PALETTE.sageDeep;
    const s = rP / 100;
    ctx.beginPath();
    ctx.moveTo(x + 40 * s, y + 22 * s);
    ctx.lineTo(x + 40 * s, y - 4 * s);
    ctx.quadraticCurveTo(x + 52 * s, y - 26 * s, x + 64 * s, y - 4 * s);
    ctx.lineTo(x + 64 * s, y + 22 * s);
    ctx.closePath();
    ctx.globalAlpha = a * 0.35;
    ctx.fill();
    ctx.globalAlpha = a * 0.75;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    for (const px of [-70, 78]) {
      ctx.beginPath();
      ctx.moveTo(x + px * s, y + 22 * s);
      ctx.quadraticCurveTo(x + (px + 4) * s, y, x + px * s, y - 14 * s);
      ctx.stroke();
      for (let k = 0; k < 5; k++) {
        const ang = -Math.PI / 2 + (k - 2) * 0.55;
        ctx.beginPath();
        ctx.moveTo(x + px * s, y - 14 * s);
        ctx.quadraticCurveTo(x + px * s + Math.cos(ang) * 8 * s, y - 14 * s + Math.sin(ang) * 10 * s, x + px * s + Math.cos(ang) * 16 * s, y - 10 * s + Math.sin(ang) * 6 * s);
        ctx.stroke();
      }
    }
    ctx.fillStyle = PALETTE.rose;
    for (const lx of [-42, 20, 92]) {
      ctx.beginPath();
      ctx.ellipse(x + lx * s, y + 20 * s, 5 * s, 3 * s, 0, 0, TAU);
      ctx.fill();
    }
    // the dreaming elephant, slowly walking
    const ex = x - 20 * s + Math.sin(v.t * 0.8) * 8 * s, ey = y + 18 * s;
    const step = Math.sin(v.t * 3) * 2 * s;
    ctx.globalAlpha = a * 0.85;
    ctx.fillStyle = PALETTE.indigo;
    ctx.beginPath();
    ctx.ellipse(ex, ey - 16 * s, 22 * s, 13 * s, 0, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ex - 22 * s, ey - 22 * s, 10 * s, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = PALETTE.indigo;
    ctx.lineWidth = 5 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ex - 30 * s, ey - 20 * s);
    ctx.quadraticCurveTo(ex - 40 * s, ey - 10 * s, ex - 36 * s, ey - 30 * s + Math.sin(v.t * 2) * 3 * s);
    ctx.stroke();
    ctx.lineWidth = 6 * s;
    for (const [lx, ph] of [[-14, 1], [-6, -1], [8, 1], [16, -1]]) {
      ctx.beginPath();
      ctx.moveTo(ex + lx * s, ey - 8 * s);
      ctx.lineTo(ex + lx * s + step * ph, ey + 2 * s);
      ctx.stroke();
    }
    ctx.fillStyle = mixHex(PALETTE.indigo, '#FFFFFF', 0.25);
    ctx.beginPath();
    ctx.ellipse(ex - 14 * s, ey - 22 * s, 6 * s, 8 * s, 0.2, 0, TAU);
    ctx.fill();
    // dream "z"s
    ctx.fillStyle = PALETTE.indigo;
    ctx.font = `italic 600 ${12 * s + 6}px ${FONTS.serif}`;
    for (let k = 0; k < 3; k++) {
      const zt = (v.t * 0.6 + k / 3) % 1;
      ctx.globalAlpha = a * (1 - zt);
      ctx.fillText('z', ex - 26 * s + zt * 20 * s, ey - 38 * s - zt * 22 * s);
    }
    ctx.restore();
  }

  _slotX(slot) {
    return this.panX + [-0.42, 0, 0.42][slot] * this.rK;
  }

  _renderPan(ctx) {
    const x = this.panX, y = this.panY, rK = this.rK, t = this.t;
    const hot = this.stage === 2 || this.stage === 'done' ? 1 : 0.35;
    drawGasFlame(ctx, x, y + rK * 0.52, rK, t, hot + (this.cooking?.ok ? 0.5 : 0));
    drawKaraiBack(ctx, x, y, rK);
    // contents
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(x, y + rK * 0.03, rK * 0.86, rK * 0.25, 0, 0, TAU);
    ctx.clip();
    ctx.fillStyle = 'rgba(214,170,80,0.35)';
    ctx.fillRect(x - rK, y - rK * 0.3, rK * 2, rK * 0.6);
    const ck = this.cooking;
    const blend = ck?.ok ? clamp(ck.t / 1.4) : this.servedDish ? 1 : 0;
    if (blend > 0) drawDish(ctx, DISHES[this.dishIdx].id, x, y + rK * 0.03, rK * 0.86, rK * 0.25, t, blend);
    ctx.restore();
    for (const p of this.inPan) {
      const drop = clamp(p.t / 0.45);
      const bounce = drop < 1 ? (1 - Ease.outCubic(drop)) * rK * 2.2 : Math.sin(clamp((p.t - 0.45) / 0.3) * Math.PI) * rK * 0.06;
      const shake = ck && !ck.ok ? Math.sin(t * 50) * 2 : 0;
      const ix = this._slotX(p.slot) + shake, iy = y - rK * 0.12 - bounce + Math.sin(t * 3 + p.slot) * rK * 0.015;
      const sz = rK * 0.62 * (1 - blend * 0.8);
      ctx.globalAlpha = 1 - blend;
      if (ctx.globalAlpha > 0.01) ctx.drawImage(getIngredientIcon(p.id), ix - sz / 2, iy - sz / 2, sz, sz);
      ctx.globalAlpha = 1;
    }
    drawKaraiFront(ctx, x, y, rK);
  }

  _renderUI(ctx) {
    const rP = this.rP;
    const cam = this.cam;
    if (this.stage === 1 && this.taps === 0 && !this.roundPause) {
      const touch = BaseLevel.isCoarse();
      this.drawKeyHint(ctx, this.RX - cam + this.ringR + (touch ? 60 : 80), this.ringY, touch ? 'Tap' : 'Space', touch ? 'in the ring' : 'Tap in the ring', 0.8 + 0.2 * Math.sin(this.t * 4));
    }
    const b = this.cpBubble;
    if (b) {
      const a = Math.min(1, b.t * 6) * (1 - clamp((b.t - b.dur + 0.3) / 0.3));
      this.drawBubble(ctx, this.cp.x - cam - rP * 0.25, Math.min(this.cp.y, this.y0) - this.cr * 2.2, b.text, { alpha: a, size: 15, tone: '#8A5A1E', maxW: 200 });
    }
    const c = this.cookBubble;
    if (c) {
      const a = Math.min(1, c.t * 5) * (1 - clamp((c.t - c.dur + 0.4) / 0.4));
      this.drawBubble(ctx, this.cookX - cam, this.floorY - rP * 2.25, c.text, { alpha: a, size: 15, tone: PALETTE.indigo, maxW: 220 });
    }
    const p = this.panBubble;
    if (p && this.stage === 2) {
      const a = Math.min(1, p.t * 5) * (1 - clamp((p.t - p.dur + 0.4) / 0.4));
      this.drawBubble(ctx, this.panX - cam, this.panY - this.rK * 0.75, p.text, { alpha: a, size: 15, tone: '#7A3A26', maxW: 240 });
    }
  }
}

/* ==========================================================================
   Painters
   ========================================================================== */
function drawCauldronBack(ctx, x, y, r, t) {
  ctx.save();
  ctx.lineJoin = 'round';
  // tripod legs
  ctx.strokeStyle = '#4A3424';
  ctx.lineWidth = Math.max(3, r * 0.06);
  ctx.beginPath();
  ctx.moveTo(x - r * 0.7, y + r * 0.7);
  ctx.lineTo(x - r * 0.95, y + r * 1.3);
  ctx.moveTo(x + r * 0.7, y + r * 0.7);
  ctx.lineTo(x + r * 0.95, y + r * 1.3);
  ctx.stroke();
  // belly
  const gr = ctx.createLinearGradient(x - r, 0, x + r, 0);
  gr.addColorStop(0, '#6A3018');
  gr.addColorStop(0.28, '#C8713E');
  gr.addColorStop(0.4, '#F0B07A');
  gr.addColorStop(0.62, '#B8612F');
  gr.addColorStop(1, '#5E2A14');
  ctx.fillStyle = gr;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x - r, y);
  ctx.bezierCurveTo(x - r * 1.1, y + r * 0.6, x - r * 0.62, y + r * 1.0, x, y + r * 1.0);
  ctx.bezierCurveTo(x + r * 0.62, y + r * 1.0, x + r * 1.1, y + r * 0.6, x + r, y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // hammered dimples
  const rng = mulberry32(12);
  for (let i = 0; i < 26; i++) {
    const a = rng(), b = rng();
    const px = x + (a - 0.5) * r * 1.6, py = y + r * (0.15 + b * 0.7);
    if (Math.abs(px - x) > r * (1 - (py - y) / r * 0.5)) continue;
    ctx.fillStyle = rgba('#FFE2C0', 0.14);
    ctx.beginPath();
    ctx.ellipse(px, py, r * 0.05, r * 0.035, 0, 0, TAU);
    ctx.fill();
  }
  // riveted band
  ctx.strokeStyle = rgba('#5E2A14', 0.8);
  ctx.lineWidth = Math.max(2, r * 0.03);
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.2, r * 1.02, r * 0.2, 0, 0.1, Math.PI - 0.1);
  ctx.stroke();
  ctx.fillStyle = '#F0B07A';
  for (let k = 0; k < 9; k++) {
    const a = 0.25 + (k / 8) * (Math.PI - 0.5);
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * r * 1.0, y + r * 0.2 + Math.sin(a) * r * 0.2, Math.max(1.4, r * 0.018), 0, TAU);
    ctx.fill();
  }
  // ring handles
  ctx.strokeStyle = '#8C4524';
  ctx.lineWidth = Math.max(3, r * 0.05);
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(x + s * r * 1.04, y + r * 0.14, r * 0.1, r * 0.14, 0, 0, TAU);
    ctx.stroke();
  }
  // back rim and broth
  ctx.fillStyle = '#5E2A14';
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.26, 0, 0, TAU);
  ctx.fill();
  const br = ctx.createRadialGradient(x - r * 0.2, y, r * 0.05, x, y + r * 0.04, r * 0.9);
  br.addColorStop(0, '#F2C66A');
  br.addColorStop(1, '#C98A30');
  ctx.fillStyle = br;
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.04, r * 0.9, r * 0.21, 0, 0, TAU);
  ctx.fill();
  // simmering bubbles
  for (let k = 0; k < 7; k++) {
    const ph = (t * 0.9 + k * 0.37) % 1;
    const bx = x + Math.sin(k * 2.3) * r * 0.65, by = y + r * 0.04 + Math.cos(k * 1.7) * r * 0.12;
    ctx.strokeStyle = rgba('#FFF2C9', 0.7 * (1 - ph));
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(bx, by, r * 0.03 * (0.5 + ph), r * 0.018 * (0.5 + ph), 0, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCauldronFront(ctx, x, y, r) {
  ctx.save();
  ctx.strokeStyle = '#E9A46A';
  ctx.lineWidth = Math.max(4, r * 0.075);
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.26, 0, 0, Math.PI);
  ctx.stroke();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(x, y, r * 1.035, r * 0.29, 0, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

function drawBrazier(ctx, x, y, r, t) {
  ctx.save();
  drawGlow(ctx, x, y - r * 0.1, r * 1.3, '#FF8A3C', 0.4 + 0.08 * Math.sin(t * 5));
  ctx.fillStyle = '#3E2A1E';
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(x, y, r * 0.75, r * 0.16, 0, 0, Math.PI);
  ctx.lineTo(x - r * 0.75, y);
  ctx.fill();
  ctx.stroke();
  const rng = mulberry32(3);
  for (let i = 0; i < 12; i++) {
    const cx = x + (rng() - 0.5) * r * 1.3, cy = y - r * 0.02 + (rng() - 0.5) * r * 0.08;
    const heat = 0.6 + 0.4 * Math.sin(t * (3 + rng() * 3) + i);
    ctx.fillStyle = mixHex('#5A1E10', '#FF8A3C', heat);
    ctx.beginPath();
    ctx.ellipse(cx, cy, r * 0.08, r * 0.05, rng(), 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/** The chickpea: worried eyes, a beaked bean, and an ego-shell that softens to gold. */
function drawChickpea(ctx, x, y, r, st) {
  const { t, shell = 1, gold = 0, mood = 'grumpy', squash = 0, leaping = false } = st;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1 + squash * 0.5, 1 - squash);
  if (gold > 0.05) drawGlow(ctx, 0, 0, r * 3, PALETTE.gold, 0.5 * gold);
  const base = mixHex('#E8C88E', '#F2B443', gold);
  ctx.fillStyle = base;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = Math.max(1, r * 0.08);
  ctx.beginPath();
  ctx.moveTo(r * 0.2, -r * 0.98);
  ctx.quadraticCurveTo(r * 0.45, -r * 1.35, r * 0.62, -r * 0.8);
  ctx.bezierCurveTo(r * 1.15, -r * 0.35, r * 1.05, r * 0.8, 0, r);
  ctx.bezierCurveTo(-r * 1.1, r, -r * 1.15, -r * 0.6, r * 0.2, -r * 0.98);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // the ego-shell: hard, cracked plates
  if (shell > 0.02) {
    ctx.save();
    ctx.globalAlpha = shell;
    ctx.fillStyle = 'rgba(150,104,52,0.55)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.05, r * 0.05, r * 1.02, r * 0.95, 0, 0, TAU);
    ctx.ellipse(-r * 0.05, r * 0.05, r * 0.82, r * 0.76, 0, 0, TAU, true);
    ctx.fill('evenodd');
    ctx.strokeStyle = '#6E4A22';
    ctx.lineWidth = Math.max(0.8, r * 0.06);
    for (let k = 0; k < 5; k++) {
      const a = k * 1.3 + 0.4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.78);
      ctx.lineTo(Math.cos(a + 0.12) * r * 1.0, Math.sin(a + 0.12) * r * 0.95);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.4, -r * 0.4, r * 0.25, r * 0.15, -0.6, 0, TAU);
  ctx.fill();
  // face
  const ey = -r * 0.1;
  ctx.fillStyle = PALETTE.ink;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = Math.max(1, r * 0.08);
  if (mood === 'happy') {
    for (const ex of [-0.32, 0.28]) {
      ctx.beginPath();
      ctx.arc(ex * r, ey, r * 0.13, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, r * 0.22, r * 0.22, 0.2, Math.PI - 0.2);
    ctx.stroke();
    ctx.fillStyle = rgba(PALETTE.rose, 0.4);
    ctx.beginPath();
    ctx.arc(-r * 0.55, r * 0.15, r * 0.13, 0, TAU);
    ctx.arc(r * 0.5, r * 0.15, r * 0.13, 0, TAU);
    ctx.fill();
  } else {
    for (const ex of [-0.32, 0.28]) {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(ex * r, ey, r * 0.17, r * 0.21, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = PALETTE.ink;
      ctx.beginPath();
      ctx.arc(ex * r + r * 0.03, ey + (leaping ? -r * 0.06 : r * 0.04), r * 0.08, 0, TAU);
      ctx.fill();
    }
    // worried brows
    ctx.beginPath();
    ctx.moveTo(-r * 0.5, ey - r * 0.3);
    ctx.lineTo(-r * 0.2, ey - (mood === 'calm' ? r * 0.36 : r * 0.42));
    ctx.moveTo(r * 0.44, ey - r * 0.3);
    ctx.lineTo(r * 0.14, ey - (mood === 'calm' ? r * 0.36 : r * 0.42));
    ctx.stroke();
    ctx.beginPath();
    if (leaping) ctx.ellipse(0, r * 0.38, r * 0.14, r * 0.18, 0, 0, TAU);
    else if (mood === 'calm') ctx.arc(0, r * 0.32, r * 0.12, 0.3, Math.PI - 0.3);
    else ctx.arc(0, r * 0.5, r * 0.14, Math.PI + 0.4, -0.4);
    if (leaping) ctx.fill();
    else ctx.stroke();
    // flailing arms while leaping
    if (leaping) {
      const f = Math.sin(t * 22) * 0.4;
      ctx.beginPath();
      ctx.moveTo(-r * 0.9, 0);
      ctx.lineTo(-r * 1.4, -r * (0.5 + f));
      ctx.moveTo(r * 0.9, 0);
      ctx.lineTo(r * 1.4, -r * (0.5 - f));
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Rumi's cook: a dervish in a tall felt sikke and long robe. Feet at (x, y). */
function drawRumiCook(ctx, x, y, s, st) {
  const { t = 0, hand } = st;
  const bob = Math.sin(t * 1.1) * 0.6;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.lineJoin = 'round';
  ctx.fillStyle = 'rgba(44,42,41,0.2)';
  ctx.beginPath();
  ctx.ellipse(0, 1, 24, 4, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.3;
  // robe (tennure)
  ctx.fillStyle = '#F4EBDA';
  ctx.beginPath();
  ctx.moveTo(-10, -70 + bob);
  ctx.quadraticCurveTo(-24, -30, -22, 0);
  ctx.lineTo(22, 0);
  ctx.quadraticCurveTo(24, -30, 10, -70 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = rgba(PALETTE.ink, 0.25);
  for (const fx of [-10, -2, 8]) {
    ctx.beginPath();
    ctx.moveTo(fx * 0.4, -50);
    ctx.quadraticCurveTo(fx, -20, fx * 1.4, 0);
    ctx.stroke();
  }
  // open cloak (hırka)
  ctx.fillStyle = '#6B4A3A';
  ctx.strokeStyle = PALETTE.ink;
  ctx.beginPath();
  ctx.moveTo(-12, -72 + bob);
  ctx.quadraticCurveTo(-30, -36, -26, -2);
  ctx.lineTo(-14, -2);
  ctx.quadraticCurveTo(-12, -40, -4, -68 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(12, -72 + bob);
  ctx.quadraticCurveTo(30, -36, 26, -2);
  ctx.lineTo(15, -2);
  ctx.quadraticCurveTo(13, -40, 5, -68 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // sash
  ctx.fillStyle = PALETTE.sage;
  ctx.fillRect(-12, -46 + bob, 24, 5);
  ctx.strokeRect(-12, -46 + bob, 24, 5);
  // head, beard, closed serene eyes
  const hy = -80 + bob;
  ctx.fillStyle = '#E2B992';
  ctx.beginPath();
  ctx.ellipse(0, hy, 8.5, 9.5, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#8A7A6A';
  ctx.beginPath();
  ctx.moveTo(-7.5, hy + 2);
  ctx.quadraticCurveTo(-6, hy + 17, 0, hy + 19);
  ctx.quadraticCurveTo(6, hy + 17, 7.5, hy + 2);
  ctx.quadraticCurveTo(0, hy + 7, -7.5, hy + 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(-3.4, hy - 1.5, 1.8, 0.2, Math.PI - 0.2);
  ctx.moveTo(5.2, hy - 1.5);
  ctx.arc(3.4, hy - 1.5, 1.8, 0.2, Math.PI - 0.2);
  ctx.stroke();
  // tall felt sikke
  ctx.fillStyle = '#B98A5A';
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(-8, hy - 6);
  ctx.lineTo(-7, hy - 32);
  ctx.quadraticCurveTo(0, hy - 37, 7, hy - 32);
  ctx.lineTo(8, hy - 6);
  ctx.quadraticCurveTo(0, hy - 3, -8, hy - 6);
  ctx.fill();
  ctx.stroke();
  // far arm resting
  ctx.strokeStyle = '#6B4A3A';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(10, -64 + bob);
  ctx.quadraticCurveTo(16, -50, 10, -42);
  ctx.stroke();
  ctx.restore();
  // ladle arm, in world space so it reaches the hand
  if (hand) {
    const sx = x - 8 * s, sy = y + (-64 + bob) * s;
    ctx.save();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineCap = 'round';
    ctx.lineWidth = 8.5 * s;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo((sx + hand[0]) / 2, sy + 12 * s, hand[0], hand[1]);
    ctx.stroke();
    ctx.strokeStyle = '#6B4A3A';
    ctx.lineWidth = 6.5 * s;
    ctx.stroke();
    ctx.restore();
  }
}

function drawLadle(ctx, hx, hy, lx, ly, r) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = Math.max(4, r * 0.07);
  ctx.beginPath();
  ctx.moveTo(hx + (hx - lx) * 0.1, hy + (hy - ly) * 0.1);
  ctx.lineTo(lx, ly - r * 0.05);
  ctx.stroke();
  ctx.strokeStyle = '#A8784A';
  ctx.lineWidth = Math.max(2.5, r * 0.05);
  ctx.stroke();
  ctx.fillStyle = '#9C6B3E';
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(lx, ly, r * 0.16, r * 0.1, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#6E4A2A';
  ctx.beginPath();
  ctx.ellipse(lx, ly - r * 0.02, r * 0.11, r * 0.05, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawGasFlame(ctx, x, y, r, t, hot) {
  drawGlow(ctx, x, y, r * 0.7, '#6FA8DC', 0.3 * hot);
  for (let k = 0; k < 12; k++) {
    const px = x + (k / 11 - 0.5) * r * 1.1;
    const h = r * (0.07 + 0.05 * hot + 0.03 * Math.sin(t * 17 + k * 2.1));
    ctx.fillStyle = rgba('#3E7BD6', 0.75);
    ctx.beginPath();
    ctx.moveTo(px - r * 0.035, y);
    ctx.quadraticCurveTo(px, y - h * 1.4, px + r * 0.035, y);
    ctx.fill();
    ctx.fillStyle = rgba('#BFE3FF', 0.8);
    ctx.beginPath();
    ctx.moveTo(px - r * 0.015, y);
    ctx.quadraticCurveTo(px, y - h * 0.6, px + r * 0.015, y);
    ctx.fill();
  }
}

function drawKaraiBack(ctx, x, y, r) {
  ctx.save();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = Math.max(3, r * 0.06);
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(x + s * r * 1.06, y - r * 0.02, r * 0.12, r * 0.08, 0, 0, TAU);
    ctx.stroke();
  }
  const gr = ctx.createLinearGradient(x - r, 0, x + r, 0);
  gr.addColorStop(0, '#2A2624');
  gr.addColorStop(0.35, '#5A524C');
  gr.addColorStop(1, '#221F1D');
  ctx.fillStyle = gr;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x - r, y);
  ctx.quadraticCurveTo(x - r * 0.8, y + r * 0.5, x, y + r * 0.5);
  ctx.quadraticCurveTo(x + r * 0.8, y + r * 0.5, x + r, y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#34302D';
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.3, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawKaraiFront(ctx, x, y, r) {
  ctx.save();
  ctx.strokeStyle = '#6A625B';
  ctx.lineWidth = Math.max(3, r * 0.05);
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.3, 0, 0, Math.PI);
  ctx.stroke();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.ellipse(x, y, r * 1.02, r * 0.32, 0, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

/** A finished dish, painted inside an ellipse (rx, ry). */
function drawDish(ctx, id, x, y, rx, ry, t, alpha = 1) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  const rng = mulberry32(id.length * 31 + 7);
  const dot = (col, n, size, sx = 1) => {
    ctx.fillStyle = col;
    for (let i = 0; i < n; i++) {
      const a = rng() * TAU, d = Math.sqrt(rng());
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(a) * rx * d * 0.92, y + Math.sin(a) * ry * d * 0.9, size * sx, size, rng() * 3, 0, TAU);
      ctx.fill();
    }
  };
  const S = rx / 60;
  if (id === 'matoke') {
    ctx.fillStyle = '#C9772E';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
    ctx.fill();
    dot('#D9C96A', 14, 6 * S, 1.6);
    dot('#B8B356', 8, 5 * S, 1.5);
    dot('#E8A04E', 20, 1.8 * S);
    dot('#5E9A5E', 16, 1.4 * S, 1.6);
    dot('#C8331E', 6, 1.5 * S, 2.2);
  } else if (id === 'pie') {
    ctx.fillStyle = '#7A4A2E';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#EED08A';
    ctx.beginPath();
    ctx.ellipse(x, y - ry * 0.05, rx * 0.9, ry * 0.82, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(190,130,60,0.7)';
    ctx.lineWidth = 1.2 * S;
    for (let k = -3; k <= 3; k++) {
      ctx.beginPath();
      for (let s = -1; s <= 1.01; s += 0.1) {
        const px = x + s * rx * 0.8, py = y + k * ry * 0.22 + Math.sin(s * 14) * ry * 0.05;
        if (s === -1) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    dot('#C88A3E', 10, 3 * S, 1.6);
    dot('#4E8752', 12, 1.5 * S, 1.5);
  } else {
    ctx.fillStyle = '#E3BE52';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
    ctx.fill();
    dot('#F6E7B0', 60, 1.1 * S, 2.6);
    dot('#D9A92E', 40, 1.2 * S);
    ctx.fillStyle = 'rgba(255,246,200,0.95)';
    ctx.beginPath();
    ctx.ellipse(x + rx * 0.1, y - ry * 0.1, rx * 0.2 + Math.sin(t * 2) * 1, ry * 0.32, 0.2, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath();
    ctx.ellipse(x + rx * 0.05, y - ry * 0.2, rx * 0.06, ry * 0.08, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawTin(g, x, base, w, h, col, label) {
  g.fillStyle = col;
  g.strokeStyle = rgba(PALETTE.ink, 0.7);
  g.lineWidth = 1;
  g.fillRect(x - w / 2, base - h, w, h);
  g.strokeRect(x - w / 2, base - h, w, h);
  g.fillStyle = mixHex(col, '#000000', 0.25);
  g.fillRect(x - w / 2 - 1, base - h - w * 0.12, w + 2, w * 0.14);
  g.fillStyle = '#FFFDF7';
  g.fillRect(x - w * 0.42, base - h * 0.68, w * 0.84, h * 0.36);
  g.fillStyle = PALETTE.ink;
  g.textAlign = 'center';
  const parts = label.split(' ');
  const fs = Math.max(5, w * (parts.length > 1 ? 0.15 : 0.17));
  g.font = `700 ${fs}px ${FONTS.ui}`;
  parts.forEach((p, i) => g.fillText(p, x, base - h * 0.68 + fs * (1.15 + i * 1.05) + (parts.length > 1 ? 0 : fs * 0.5)));
  g.textAlign = 'left';
  g.fillStyle = 'rgba(255,255,255,0.3)';
  g.fillRect(x - w * 0.38, base - h, w * 0.1, h);
}

function drawSevMaker(g, x, base, s) {
  const gr = g.createLinearGradient(x - s * 0.3, 0, x + s * 0.3, 0);
  gr.addColorStop(0, '#9C7428');
  gr.addColorStop(0.4, '#F2D58A');
  gr.addColorStop(1, '#8A6420');
  g.fillStyle = gr;
  g.strokeStyle = rgba(PALETTE.ink, 0.7);
  g.lineWidth = 1;
  g.fillRect(x - s * 0.26, base - s * 1.1, s * 0.52, s * 1.0);
  g.strokeRect(x - s * 0.26, base - s * 1.1, s * 0.52, s * 1.0);
  g.fillRect(x - s * 0.32, base - s * 0.12, s * 0.64, s * 0.12);
  g.strokeRect(x - s * 0.32, base - s * 0.12, s * 0.64, s * 0.12);
  // screw handle
  g.strokeStyle = '#8A6420';
  g.lineWidth = Math.max(2, s * 0.08);
  g.beginPath();
  g.moveTo(x, base - s * 1.1);
  g.lineTo(x, base - s * 1.45);
  g.moveTo(x - s * 0.4, base - s * 1.45);
  g.lineTo(x + s * 0.4, base - s * 1.45);
  g.stroke();
  g.fillStyle = '#F2D58A';
  for (const dx of [-0.4, 0.4]) {
    g.beginPath();
    g.arc(x + dx * s, base - s * 1.45, s * 0.07, 0, TAU);
    g.fill();
  }
  g.strokeStyle = rgba('#5A3E10', 0.5);
  g.lineWidth = 1;
  for (let k = 1; k < 4; k++) {
    g.beginPath();
    g.moveTo(x - s * 0.26, base - s * 1.1 + k * s * 0.25);
    g.lineTo(x + s * 0.26, base - s * 1.1 + k * s * 0.25);
    g.stroke();
  }
}

/** Mum's Formica chapatti board, painted "FP", with the velan beside it. */
function drawPatlo(g, x, base, s) {
  g.fillStyle = '#6E4A2A';
  for (const dx of [-0.6, 0.6]) g.fillRect(x + dx * s - s * 0.05, base - s * 0.14, s * 0.1, s * 0.14);
  g.fillStyle = '#F1E4B8';
  g.strokeStyle = rgba(PALETTE.ink, 0.7);
  g.lineWidth = 1;
  g.beginPath();
  g.ellipse(x, base - s * 0.18, s * 0.85, s * 0.22, 0, 0, TAU);
  g.fill();
  g.stroke();
  g.fillStyle = 'rgba(160,190,180,0.35)';
  for (let k = 0; k < 6; k++) {
    g.beginPath();
    g.ellipse(x - s * 0.5 + k * s * 0.2, base - s * 0.18 + Math.sin(k) * s * 0.06, s * 0.08, s * 0.02, 0.5, 0, TAU);
    g.fill();
  }
  g.fillStyle = PALETTE.rose;
  g.font = `italic 700 ${Math.max(8, s * 0.24)}px ${FONTS.serif}`;
  g.textAlign = 'center';
  g.fillText('FP', x, base - s * 0.1);
  g.textAlign = 'left';
  // rolling pin
  g.fillStyle = '#C9965E';
  g.strokeStyle = rgba(PALETTE.ink, 0.7);
  roundRect(g, x - s * 0.5, base - s * 0.5, s * 1.0, s * 0.12, s * 0.06);
  g.fill();
  g.stroke();
}

/** Wooden coconut grater stool with its serrated blade. */
function drawGrater(g, x, base, s) {
  g.fillStyle = '#8A5A34';
  g.strokeStyle = rgba(PALETTE.ink, 0.7);
  g.lineWidth = 1;
  g.fillRect(x - s * 0.6, base - s * 0.3, s * 1.0, s * 0.1);
  g.strokeRect(x - s * 0.6, base - s * 0.3, s * 1.0, s * 0.1);
  for (const dx of [-0.5, 0.3]) {
    g.fillRect(x + dx * s, base - s * 0.2, s * 0.08, s * 0.2);
  }
  g.strokeStyle = '#6A6A70';
  g.lineWidth = Math.max(2, s * 0.06);
  g.beginPath();
  g.moveTo(x + s * 0.38, base - s * 0.28);
  g.quadraticCurveTo(x + s * 0.6, base - s * 0.5, x + s * 0.62, base - s * 0.6);
  g.stroke();
  g.fillStyle = '#9A9AA2';
  g.beginPath();
  g.arc(x + s * 0.62, base - s * 0.62, s * 0.1, 0, TAU);
  g.fill();
  g.strokeStyle = PALETTE.ink;
  g.lineWidth = 0.8;
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    g.beginPath();
    g.moveTo(x + s * 0.62 + Math.cos(a) * s * 0.1, base - s * 0.62 + Math.sin(a) * s * 0.1);
    g.lineTo(x + s * 0.62 + Math.cos(a) * s * 0.14, base - s * 0.62 + Math.sin(a) * s * 0.14);
    g.stroke();
  }
  // half a coconut beside it
  g.fillStyle = '#6E4A2A';
  g.beginPath();
  g.arc(x - s * 0.15, base - s * 0.3, s * 0.18, Math.PI, 0);
  g.fill();
  g.fillStyle = '#FFFDF7';
  g.beginPath();
  g.ellipse(x - s * 0.15, base - s * 0.3, s * 0.15, s * 0.04, 0, 0, TAU);
  g.fill();
}

function drawSuitcase(g, x, base, s) {
  g.fillStyle = '#8A5A34';
  g.strokeStyle = rgba(PALETTE.ink, 0.75);
  g.lineWidth = 1.2;
  roundRect(g, x - s * 0.7, base - s * 0.8, s * 1.4, s * 0.8, s * 0.08);
  g.fill();
  g.stroke();
  g.strokeStyle = '#5A3A20';
  g.lineWidth = Math.max(2, s * 0.05);
  g.beginPath();
  g.moveTo(x - s * 0.15, base - s * 0.8);
  g.quadraticCurveTo(x, base - s * 1.0, x + s * 0.15, base - s * 0.8);
  g.stroke();
  const st = [['KAMPALA', '#E9B949', -0.38, -0.5, -0.1], ['ENTEBBE', '#6B8E78', 0.2, -0.38, 0.12], ['LONDON', '#C94C58', -0.1, -0.2, -0.05]];
  for (const [txt, col, dx, dy, rot] of st) {
    g.save();
    g.translate(x + dx * s, base + dy * s);
    g.rotate(rot);
    g.fillStyle = col;
    roundRect(g, -s * 0.24, -s * 0.09, s * 0.48, s * 0.18, s * 0.04);
    g.fill();
    g.fillStyle = '#FFFDF7';
    g.font = `700 ${Math.max(5, s * 0.075)}px ${FONTS.ui}`;
    g.textAlign = 'center';
    g.fillText(txt, 0, s * 0.03);
    g.restore();
  }
}

/* ---------- ingredient icons (painted in a 100×100 box) ---------- */
const _iconCache = new Map();
function getIngredientIcon(id) {
  let c = _iconCache.get(id);
  if (!c) {
    c = makeCanvas(160, 160);
    const g = c.getContext('2d');
    g.scale(1.6, 1.6);
    paintIngredient(g, id);
    _iconCache.set(id, c);
  }
  return c;
}

function paintIngredient(g, id) {
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.strokeStyle = PALETTE.ink;
  g.lineWidth = 1.6;
  const bowl = (fill, inner) => {
    g.fillStyle = fill;
    g.beginPath();
    g.moveTo(14, 54);
    g.quadraticCurveTo(18, 86, 50, 86);
    g.quadraticCurveTo(82, 86, 86, 54);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = inner;
    g.beginPath();
    g.ellipse(50, 54, 36, 11, 0, 0, TAU);
    g.fill();
    g.stroke();
  };
  const grains = (col, n, w, h, seed) => {
    const rng = mulberry32(seed);
    g.fillStyle = col;
    for (let i = 0; i < n; i++) {
      g.beginPath();
      g.ellipse(22 + rng() * 56, 46 + rng() * 14, w, h, rng() * 3, 0, TAU);
      g.fill();
    }
  };
  switch (id) {
    case 'matoke': {
      g.strokeStyle = '#4E6B2E';
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(50, 14);
      g.lineTo(50, 30);
      g.stroke();
      for (let k = 0; k < 4; k++) {
        const a = -0.9 + k * 0.6;
        g.save();
        g.translate(50, 30);
        g.rotate(a);
        g.fillStyle = k % 2 ? '#8FB04A' : '#A6C25A';
        g.strokeStyle = PALETTE.ink;
        g.lineWidth = 1.4;
        g.beginPath();
        g.moveTo(-5, 0);
        g.quadraticCurveTo(-14, 30, 2, 56);
        g.quadraticCurveTo(10, 30, 5, 0);
        g.closePath();
        g.fill();
        g.stroke();
        g.restore();
      }
      break;
    }
    case 'groundnuts': {
      for (const [x, y, r] of [[34, 40, -0.5], [62, 48, 0.4], [44, 68, 0.1]]) {
        g.save();
        g.translate(x, y);
        g.rotate(r);
        g.fillStyle = '#D9B47A';
        g.beginPath();
        g.ellipse(-8, 0, 10, 9, 0, 0, TAU);
        g.ellipse(9, 0, 10, 8.5, 0, 0, TAU);
        g.fill();
        g.stroke();
        g.strokeStyle = rgba('#8A6A3A', 0.7);
        g.lineWidth = 0.8;
        for (let k = -14; k <= 14; k += 5) {
          g.beginPath();
          g.moveTo(k, -6);
          g.lineTo(k + 2, 6);
          g.stroke();
        }
        g.restore();
      }
      g.fillStyle = '#B5553C';
      for (const [x, y] of [[72, 72], [80, 64]]) {
        g.beginPath();
        g.ellipse(x, y, 6, 4.5, 0.4, 0, TAU);
        g.fill();
        g.stroke();
      }
      break;
    }
    case 'dhania': {
      bowl('#C9963F', '#B89A5E');
      grains('#8A7A3A', 40, 2.2, 1.4, 4);
      grains('#D4C08A', 30, 1.8, 1.8, 5);
      g.save();
      g.translate(50, 34);
      g.rotate(-0.35);
      g.fillStyle = '#C8331E';
      g.beginPath();
      g.moveTo(-26, 0);
      g.quadraticCurveTo(0, -9, 22, -3);
      g.quadraticCurveTo(26, 2, 22, 4);
      g.quadraticCurveTo(0, 7, -26, 0);
      g.fill();
      g.stroke();
      g.fillStyle = '#4E8752';
      g.fillRect(22, -3, 8, 4);
      g.restore();
      break;
    }
    case 'mutton': {
      g.fillStyle = '#FFFDF7';
      g.beginPath();
      g.ellipse(50, 66, 40, 16, 0, 0, TAU);
      g.fill();
      g.stroke();
      g.fillStyle = '#8A5034';
      g.beginPath();
      g.ellipse(36, 58, 18, 9, 0, 0, TAU);
      g.fill();
      g.stroke();
      grains('#5E3420', 18, 2, 1.6, 9);
      g.fillStyle = '#F4E3B0';
      g.beginPath();
      g.moveTo(52, 62);
      g.quadraticCurveTo(56, 34, 66, 36);
      g.quadraticCurveTo(80, 40, 80, 62);
      g.closePath();
      g.fill();
      g.stroke();
      g.strokeStyle = rgba('#B8964E', 0.8);
      g.beginPath();
      g.moveTo(60, 50);
      g.quadraticCurveTo(66, 44, 74, 52);
      g.stroke();
      break;
    }
    case 'garam': {
      g.fillStyle = '#B98A3C';
      g.fillRect(24, 44, 52, 40);
      g.strokeRect(24, 44, 52, 40);
      g.fillStyle = '#7A4A2E';
      g.beginPath();
      g.ellipse(50, 44, 26, 8, 0, 0, TAU);
      g.fill();
      g.stroke();
      g.fillStyle = '#FFFDF7';
      g.fillRect(30, 58, 40, 14);
      g.fillStyle = PALETTE.ink;
      g.font = `700 7px ${FONTS.ui}`;
      g.textAlign = 'center';
      g.fillText('MASALA', 50, 68);
      g.textAlign = 'left';
      g.save();
      g.translate(68, 30);
      g.rotate(0.5);
      g.fillStyle = '#9C5A30';
      g.fillRect(-18, -3, 36, 6);
      g.strokeRect(-18, -3, 36, 6);
      g.restore();
      g.fillStyle = '#5A3420';
      g.beginPath();
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * TAU;
        const r = k % 2 ? 3.5 : 10;
        g.lineTo(32 + Math.cos(a) * r, 28 + Math.sin(a) * r);
      }
      g.closePath();
      g.fill();
      break;
    }
    case 'herbs': {
      for (const [x, ang, mint] of [[36, -0.3, false], [52, 0.05, true], [66, 0.35, false]]) {
        g.save();
        g.translate(x, 86);
        g.rotate(ang);
        g.strokeStyle = '#4E7A3A';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(0, -62);
        g.stroke();
        for (let k = 0; k < 4; k++) {
          for (const s of [-1, 1]) {
            g.save();
            g.translate(0, -18 - k * 13);
            g.rotate(s * 0.9);
            g.fillStyle = mint ? '#5E9A5E' : '#7DBE6A';
            g.strokeStyle = PALETTE.ink;
            g.lineWidth = 1;
            g.beginPath();
            if (mint) g.ellipse(0, -8, 4.5, 8, 0, 0, TAU);
            else {
              g.moveTo(0, 0);
              g.lineTo(-5, -6);
              g.lineTo(-3, -11);
              g.lineTo(0, -9);
              g.lineTo(3, -11);
              g.lineTo(5, -6);
              g.closePath();
            }
            g.fill();
            g.stroke();
            g.restore();
          }
        }
        g.restore();
      }
      break;
    }
    case 'basmati': {
      bowl('#3B426B', '#F6F1E2');
      grains('#FFFFFF', 40, 4, 1.1, 11);
      grains('#E6DCC4', 24, 4, 1, 12);
      break;
    }
    case 'moong': {
      bowl('#A8784A', '#E9C43A');
      grains('#F2D45A', 46, 2.6, 2, 13);
      grains('#D9A92E', 26, 2.2, 1.6, 14);
      break;
    }
    case 'butter': {
      g.fillStyle = '#FFFDF7';
      g.beginPath();
      g.moveTo(12, 70);
      g.lineTo(54, 84);
      g.lineTo(90, 66);
      g.lineTo(48, 54);
      g.closePath();
      g.fill();
      g.stroke();
      g.fillStyle = '#F7E08A';
      g.beginPath();
      g.moveTo(26, 50);
      g.lineTo(54, 58);
      g.lineTo(54, 74);
      g.lineTo(26, 66);
      g.closePath();
      g.fill();
      g.stroke();
      g.fillStyle = '#FBEAA6';
      g.beginPath();
      g.moveTo(26, 50);
      g.lineTo(52, 40);
      g.lineTo(78, 48);
      g.lineTo(54, 58);
      g.closePath();
      g.fill();
      g.stroke();
      g.fillStyle = '#EED57A';
      g.beginPath();
      g.moveTo(54, 58);
      g.lineTo(78, 48);
      g.lineTo(78, 64);
      g.lineTo(54, 74);
      g.closePath();
      g.fill();
      g.stroke();
      break;
    }
    case 'tamarind': {
      for (const [x, y, r] of [[40, 50, -0.6], [60, 56, 0.3]]) {
        g.save();
        g.translate(x, y);
        g.rotate(r);
        g.fillStyle = '#8A5A34';
        g.beginPath();
        g.moveTo(-28, 0);
        for (let k = 0; k <= 4; k++) g.quadraticCurveTo(-28 + k * 14 - 7, -12, -28 + k * 14, -2);
        g.quadraticCurveTo(30, 6, 28, 8);
        for (let k = 4; k >= 0; k--) g.quadraticCurveTo(-28 + k * 14 + 7, 14, -28 + k * 14, 6);
        g.closePath();
        g.fill();
        g.stroke();
        g.restore();
      }
      g.fillStyle = '#6A3A20';
      g.beginPath();
      g.ellipse(68, 74, 9, 6, 0.4, 0, TAU);
      g.fill();
      g.stroke();
      break;
    }
    case 'cassava': {
      g.save();
      g.translate(50, 54);
      g.rotate(-0.4);
      g.fillStyle = '#7A4A2E';
      g.beginPath();
      g.moveTo(-34, -6);
      g.quadraticCurveTo(0, -16, 34, -9);
      g.lineTo(34, 9);
      g.quadraticCurveTo(0, 16, -34, 4);
      g.closePath();
      g.fill();
      g.stroke();
      g.strokeStyle = rgba('#3E2414', 0.6);
      for (let k = -24; k < 30; k += 9) {
        g.beginPath();
        g.moveTo(k, -9);
        g.lineTo(k + 3, 9);
        g.stroke();
      }
      g.fillStyle = '#FBF3DE';
      g.strokeStyle = PALETTE.ink;
      g.beginPath();
      g.ellipse(34, 0, 5, 9, 0, 0, TAU);
      g.fill();
      g.stroke();
      g.restore();
      break;
    }
    case 'tea': {
      g.fillStyle = '#FFFDF7';
      g.beginPath();
      g.ellipse(48, 78, 38, 9, 0, 0, TAU);
      g.fill();
      g.stroke();
      g.beginPath();
      g.moveTo(22, 46);
      g.quadraticCurveTo(24, 76, 46, 76);
      g.quadraticCurveTo(68, 76, 70, 46);
      g.closePath();
      g.fill();
      g.stroke();
      g.fillStyle = '#C99A6A';
      g.beginPath();
      g.ellipse(46, 46, 24, 6, 0, 0, TAU);
      g.fill();
      g.stroke();
      g.beginPath();
      g.ellipse(76, 56, 8, 9, 0, -1.4, 1.4);
      g.stroke();
      g.strokeStyle = rgba('#8A8580', 0.6);
      for (const sx of [38, 50]) {
        g.beginPath();
        g.moveTo(sx, 36);
        g.quadraticCurveTo(sx - 6, 26, sx, 18);
        g.quadraticCurveTo(sx + 6, 10, sx, 4);
        g.stroke();
      }
      g.fillStyle = PALETTE.indigo;
      g.fillRect(36, 58, 20, 3);
      break;
    }
    default:
      break;
  }
}

/* ---------- memory postcards ---------- */
function paintPostcardFront(g, dish, W, H) {
  const tones = {
    matoke: ['#F7DFA0', '#E8B85A', '#8FB04A'],
    pie: ['#D9DEE2', '#AEB8C2', '#C94C58'],
    khichri: ['#F6E7C6', '#E3BE52', '#D4A359'],
  }[dish.id];
  const bg = g.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, tones[0]);
  bg.addColorStop(1, mixHex(tones[0], tones[1], 0.6));
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  drawWash(g, W * 0.3, H * 0.4, 160, tones[1], { seed: 3, alpha: 0.03, layers: 18, sx: 1.4, sy: 0.9 });
  drawWash(g, W * 0.82, H * 0.75, 120, tones[2], { seed: 4, alpha: 0.025, layers: 18 });
  // scenery band
  if (dish.id === 'matoke') {
    g.fillStyle = rgba('#5E9A5E', 0.5);
    for (let k = 0; k < 7; k++) {
      g.beginPath();
      g.arc(40 + k * 95, H * 0.96, 70 + (k % 3) * 20, Math.PI, 0);
      g.fill();
    }
    g.fillStyle = rgba('#FFFFFF', 0.7);
    g.beginPath();
    g.arc(W * 0.86, H * 0.18, 34, 0, TAU);
    g.fill();
  } else if (dish.id === 'pie') {
    g.fillStyle = rgba('#7D8794', 0.45);
    for (let x = 0; x < W; x += 54) {
      const bh = 50 + ((x * 7) % 60);
      g.fillRect(x, H - bh, 48, bh);
      g.fillRect(x + 8, H - bh - 16, 8, 16);
    }
    g.strokeStyle = rgba('#FFFFFF', 0.5);
    g.lineWidth = 1;
    const rng = mulberry32(8);
    for (let i = 0; i < 60; i++) {
      const x = rng() * W, y = rng() * H;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x - 3, y + 10);
      g.stroke();
    }
  } else {
    g.strokeStyle = rgba('#B98A3C', 0.5);
    g.lineWidth = 2;
    for (let k = 0; k < 5; k++) {
      g.beginPath();
      g.moveTo(0, H * 0.82 + k * 14);
      for (let x = 0; x <= W; x += 20) g.lineTo(x, H * 0.82 + k * 14 + Math.sin(x * 0.03 + k) * 5);
      g.stroke();
    }
  }
  // the plate
  const px = W * 0.38, py = H * 0.55;
  g.fillStyle = 'rgba(44,42,41,0.18)';
  g.beginPath();
  g.ellipse(px + 6, py + 12, 150, 62, 0, 0, TAU);
  g.fill();
  g.fillStyle = '#FFFDF7';
  g.strokeStyle = PALETTE.ink;
  g.lineWidth = 2;
  g.beginPath();
  g.ellipse(px, py, 150, 62, 0, 0, TAU);
  g.fill();
  g.stroke();
  g.strokeStyle = rgba(PALETTE.indigo, 0.5);
  g.lineWidth = 3;
  g.beginPath();
  g.ellipse(px, py, 136, 54, 0, 0, TAU);
  g.stroke();
  drawDish(g, dish.id, px, py, 112, 42, 0, 1);
  // ingredients scattered around
  dish.correct.forEach((id, i) => {
    const ix = [W * 0.7, W * 0.82, W * 0.66][i], iy = [H * 0.3, H * 0.56, H * 0.74][i];
    g.save();
    g.translate(ix, iy);
    g.rotate((i - 1) * 0.25);
    g.drawImage(getIngredientIcon(id), -40, -40, 80, 80);
    g.restore();
  });
  // handwriting
  g.fillStyle = PALETTE.ink;
  g.font = `italic 600 30px ${FONTS.serif}`;
  g.fillText(`Greetings from ${dish.city}`, 26, 48);
  g.font = `italic 500 19px ${FONTS.serif}`;
  g.fillStyle = rgba(PALETTE.ink, 0.75);
  g.fillText(dish.place, 28, 74);
  // postmark
  g.save();
  g.translate(W - 120, 66);
  g.rotate(-0.2);
  g.strokeStyle = rgba(PALETTE.indigo, 0.55);
  g.lineWidth = 2;
  g.beginPath();
  g.arc(0, 0, 34, 0, TAU);
  g.arc(0, 0, 26, 0, TAU);
  g.stroke();
  g.fillStyle = rgba(PALETTE.indigo, 0.6);
  g.font = `700 11px ${FONTS.ui}`;
  g.textAlign = 'center';
  g.fillText(dish.id === 'pie' ? '1972' : dish.id === 'matoke' ? '1965' : '19··', 0, 4);
  g.textAlign = 'left';
  for (let k = 0; k < 4; k++) {
    g.beginPath();
    g.moveTo(40, -12 + k * 8);
    for (let x = 40; x < 110; x += 10) g.lineTo(x, -12 + k * 8 + Math.sin(x * 0.2) * 3);
    g.stroke();
  }
  g.restore();
  g.strokeStyle = rgba(PALETTE.ink, 0.35);
  g.lineWidth = 6;
  g.strokeRect(3, 3, W - 6, H - 6);
}

function paintStamp(g, x, y, w, h, id) {
  g.fillStyle = '#FFFDF7';
  g.fillRect(x, y, w, h);
  // perforations
  g.fillStyle = 'rgba(255,253,247,1)';
  g.globalCompositeOperation = 'destination-out';
  for (let k = 0; k <= 10; k++) {
    for (const [px, py] of [[x + (k / 10) * w, y], [x + (k / 10) * w, y + h], [x, y + (k / 10) * h], [x + w, y + (k / 10) * h]]) {
      g.beginPath();
      g.arc(px, py, 2.6, 0, TAU);
      g.fill();
    }
  }
  g.globalCompositeOperation = 'source-over';
  const ix = x + 6, iy = y + 6, iw = w - 12, ih = h - 22;
  const col = { matoke: '#E9B949', pie: '#9FB4D4', khichri: '#E8C78A' }[id];
  g.fillStyle = col;
  g.fillRect(ix, iy, iw, ih);
  g.strokeStyle = PALETTE.ink;
  g.lineWidth = 1;
  if (id === 'matoke') {
    // a crested crane
    g.fillStyle = '#7D8794';
    g.beginPath();
    g.ellipse(ix + iw * 0.5, iy + ih * 0.62, 14, 9, -0.2, 0, TAU);
    g.fill();
    g.strokeStyle = PALETTE.ink;
    g.beginPath();
    g.moveTo(ix + iw * 0.6, iy + ih * 0.55);
    g.quadraticCurveTo(ix + iw * 0.72, iy + ih * 0.35, ix + iw * 0.66, iy + ih * 0.24);
    g.stroke();
    g.fillStyle = '#E2703A';
    for (let k = 0; k < 6; k++) {
      g.beginPath();
      g.moveTo(ix + iw * 0.66, iy + ih * 0.22);
      g.lineTo(ix + iw * 0.56 + k * 3, iy + ih * 0.08);
      g.lineWidth = 1.5;
      g.strokeStyle = '#D4A359';
      g.stroke();
    }
    g.strokeStyle = PALETTE.ink;
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(ix + iw * 0.45, iy + ih * 0.7);
    g.lineTo(ix + iw * 0.42, iy + ih * 0.95);
    g.moveTo(ix + iw * 0.52, iy + ih * 0.7);
    g.lineTo(ix + iw * 0.54, iy + ih * 0.95);
    g.stroke();
  } else if (id === 'pie') {
    // a clock tower
    g.fillStyle = '#5A6070';
    g.fillRect(ix + iw * 0.42, iy + ih * 0.22, iw * 0.16, ih * 0.75);
    g.beginPath();
    g.moveTo(ix + iw * 0.4, iy + ih * 0.22);
    g.lineTo(ix + iw * 0.5, iy + ih * 0.05);
    g.lineTo(ix + iw * 0.6, iy + ih * 0.22);
    g.fill();
    g.fillStyle = '#FFFDF7';
    g.beginPath();
    g.arc(ix + iw * 0.5, iy + ih * 0.34, 4, 0, TAU);
    g.fill();
  } else {
    // a steaming pot
    g.fillStyle = '#8C4524';
    g.beginPath();
    g.moveTo(ix + iw * 0.22, iy + ih * 0.55);
    g.quadraticCurveTo(ix + iw * 0.25, iy + ih * 0.9, ix + iw * 0.5, iy + ih * 0.9);
    g.quadraticCurveTo(ix + iw * 0.75, iy + ih * 0.9, ix + iw * 0.78, iy + ih * 0.55);
    g.closePath();
    g.fill();
    g.strokeStyle = rgba('#FFFFFF', 0.8);
    for (const sx of [0.4, 0.55]) {
      g.beginPath();
      g.moveTo(ix + iw * sx, iy + ih * 0.5);
      g.quadraticCurveTo(ix + iw * (sx - 0.08), iy + ih * 0.35, ix + iw * sx, iy + ih * 0.2);
      g.stroke();
    }
  }
  g.fillStyle = PALETTE.ink;
  g.font = `700 9px ${FONTS.ui}`;
  g.textAlign = 'center';
  g.fillText({ matoke: 'UGANDA 50c', pie: 'LONDON 3p', khichri: 'HOME ♥' }[id], x + w / 2, y + h - 7);
  g.textAlign = 'left';
}

export function createLevel(game) {
  return new KitchenLevel(game, meta);
}
