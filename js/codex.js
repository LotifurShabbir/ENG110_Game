/* ==========================================================================
   codex.js - The Reflective Codex
   An illustrated, open-book journal. One entry unlocks after the prologue and
   after each realm; every entry is readable in Demo Mode.
   ========================================================================== */
import { audio } from './audio.js';
import { drawEmblem, drawWash, inkCircle, PALETTE } from './art.js';
import { escapeHTML } from './ui.js';

export const THEMES = {
  colonialism: { label: 'Colonialism', color: '#C85A32' },
  feminism: { label: 'Feminism', color: '#C94C58' },
  imagination: { label: 'Imagination vs. Rigidity', color: '#D4A359' },
  identity: { label: 'Identity', color: '#3B426B' },
};

export const CODEX_ENTRIES = [
  {
    id: 'prologue',
    numeral: 'Prologue',
    title: 'Breaking the Ledger',
    titleBn: 'স্বপনদোলা',
    virtue: null,
    emblem: 'prologue',
    texts: [
      { title: 'Abol Tabol', author: 'Sukumar Ray', year: '1923' },
      { title: 'The Little Prince', author: 'Antoine de Saint-Exupéry', year: '1943' },
    ],
    quotes: [
      { text: 'নিয়মহারা হিসাব-হীন… আয়রে তবে ভুলের ভবে, অসম্ভবের ছন্দেতে', lang: 'bn', cite: 'Sukumar Ray, “Abol Tabol”', gloss: 'Rule-less, reckoning-less… come, then, into the world of mistakes, to the rhythm of the impossible.' },
      { text: 'Grown-ups never understand anything by themselves, and it is tiresome for children to be always and forever explaining things to them.', lang: 'en', cite: 'The Little Prince, ch. 1' },
    ],
    theme: 'Both books open by refusing the grown-up world of sums, rules and “matters of consequence.” Sukumar Ray’s nonsense verse and Saint-Exupéry’s drawing of a boa constrictor digesting an elephant are invitations to see past the literal, and to treat imagination as a serious way of knowing.',
    gameplay: 'The game begins inside a grey ledger of equations and grammar rules, ticked off by a metronome clock. The only way forward is to tear it apart. That one act of rule-breaking opens the Atlas, so the player has to leave rigid categories behind before the stories can be read.',
    connections: [
      { tag: 'imagination', text: 'Rigid ledger against the living map. The tension returns in every realm: Baburam’s “safe” snake, the Empress’s hybrid creatures, the recipe that never stays the same twice.' },
      { tag: 'identity', text: 'Ray wrote in Bengali under the British Raj, and Saint-Exupéry wrote in exile during the Second World War. Both turn to childlike nonsense as a free space when history is pressing in.' },
    ],
  },
  {
    id: 'asteroid',
    level: 1,
    numeral: 'Chapter I',
    title: 'Asteroid B 612',
    titleBn: 'গ্রহাণু বি-৬১২',
    virtue: 'Care',
    emblem: 'asteroid',
    texts: [{ title: 'The Little Prince', author: 'Antoine de Saint-Exupéry', year: '1943' }],
    quotes: [
      { text: 'It is the time you have wasted for your rose that makes your rose so important.', lang: 'en', cite: 'The Little Prince, ch. 21' },
      { text: 'You become responsible, forever, for what you have tamed.', lang: 'en', cite: 'The Little Prince, ch. 21' },
      { text: 'It is only with the heart that one can see rightly; what is essential is invisible to the eye.', lang: 'en', cite: 'The Little Prince, ch. 21' },
    ],
    theme: 'Love as daily, unglamorous attention. The prince’s planet is tiny, but it needs constant work: volcanoes swept, baobab sprouts pulled before they take root, a vain and fragile rose watered and screened from the wind. The fox teaches that a thing becomes unique to us through the time we give it.',
    gameplay: 'Nothing here is defeated, only tended. Baobab shoots begin as innocent as rosebuds, but left alone they grip the planet with roots and crack it, so care has to be daily discipline. The rose is vain and fragile, coughing when she is thirsty and sheltering under her glass globe at night, and she is watered because she needs it, not for points. Then the fox teaches the hardest lesson: rushing at it only scares it away. You tiptoe into a golden ring and stand still while a heartbeat fills the meter, three patient times. Taming is time given, not distance closed.',
    connections: [
      { tag: 'imagination', text: 'The businessman counting “his” stars is the ledger of the prologue in another form: ownership without care.' },
      { tag: 'identity', text: 'Taming as relationship. The prince learns who he is through what he is responsible for, which looks ahead to the shared table of the final realm.' },
    ],
  },
  {
    id: 'joradighi',
    level: 2,
    numeral: 'Chapter II',
    title: 'Joradighi Field',
    titleBn: 'জোড়াদিঘির মাঠ',
    virtue: 'True Courage',
    emblem: 'joradighi',
    texts: [
      { title: 'Birpurush (The Hero)', author: 'Rabindranath Tagore', year: '1903' },
      { title: 'Baburam Shapure', author: 'Sukumar Ray', year: '1923' },
    ],
    quotes: [
      { text: 'মনে করো, যেন বিদেশ ঘুরে / মাকে নিয়ে যাচ্ছি অনেক দূরে।', lang: 'bn', cite: 'Tagore, “Birpurush”', gloss: 'Imagine I am travelling far through foreign lands, taking Mother with me.' },
      { text: 'সন্ধে হল, সূর্য নামে পাটে, / এলেম যেন জোড়াদিঘির মাঠে।', lang: 'bn', cite: 'Tagore, “Birpurush”', gloss: 'Evening falls, the sun goes down, and it is as if we have come to the field of Joradighi.' },
      { text: 'বাবুরাম সাপুড়ে, / কোথা যাস্ বাপু রে?', lang: 'bn', cite: 'Sukumar Ray, “Baburam Shapure”', gloss: 'Baburam the snake-charmer, where are you off to, friend?' },
    ],
    theme: 'Two kinds of bravery set side by side. Tagore’s child imagines riding a red horse beside his mother’s palanquin and driving off a band of robbers single-handed, which is heroism born of love and make-believe. Sukumar Ray’s speaker wants a snake with no eyes, no horns and no bite, just so he can beat it with a stick. That is bravado that only picks fights it cannot lose.',
    gameplay: 'You ride the red pony beside Mother’s palanquin as dusk falls over the twin ponds and the dried riverbed, and turn back waves of dacoits with hibiscus behind their ears who charge shouting “হাঁরে রে রে রে!”. Courage here means placing yourself between danger and someone you love. Halfway, the game sets Sukumar Ray’s trap: an eyeless, fangless snake beside its bowl of milk and rice, under a flashing “+500 BONUS” badge. Striking it drains the colour from the world, costs points, and demands a flawless final wave. Sparing it earns the golden aura of a true hero. The scoring system itself is the bully’s temptation the poem satirises.',
    connections: [
      { tag: 'colonialism', text: 'Colonial discourse stereotyped Bengali men as “effeminate” and un-martial. Read in that light, Tagore’s boy-hero and Ray’s mock-hero both question what “manly courage” is supposed to look like.' },
      { tag: 'imagination', text: 'The battle in “Birpurush” never happens. It is a child’s dream told to his mother, so courage here is an act of imagination, as on the asteroid.' },
    ],
  },
  {
    id: 'labyrinth',
    level: 3,
    numeral: 'Chapter III',
    title: 'Paradise Labyrinth',
    titleBn: 'স্বর্গের গোলকধাঁধা',
    virtue: 'Insight',
    emblem: 'labyrinth',
    texts: [
      { title: 'The Blazing World', author: 'Margaret Cavendish', year: '1666' },
      { title: 'Khichuri', author: 'Sukumar Ray', year: '1923' },
    ],
    quotes: [
      { text: '…though I cannot be Henry the Fifth, or Charles the Second, yet I endeavour to be Margaret the First.', lang: 'en', cite: 'Cavendish, preface “To All Noble and Worthy Ladies”' },
      { text: 'হাঁস ছিল, সজারু, (ব্যাকরণ মানি না), / হয়ে গেল ‘হাঁসজারু’ কেমনে তা জানি না।', lang: 'bn', cite: 'Sukumar Ray, “Khichuri”', gloss: 'There was a duck and a porcupine (grammar, I ignore it); how they became a “duck-o-pine” I do not know.' },
    ],
    theme: 'Worlds made of mixtures. Cavendish’s Empress rules a utopia of bear-men, bird-men and fox-men who each pursue a different science, and she reshapes knowledge as she pleases. Ray’s “Khichuri” (a dish of rice and lentils cooked together) fuses creatures and words into হাঁসজারু and বকচ্ছপ, and openly refuses the rules of grammar.',
    gameplay: 'The Bear-Men’s telescope shows walls that are not there and turns fleas into monsters; only by lowering it (Cavendish’s “sense and reason”) does the true golden path appear. Kindling the Fire-stone with water and aiming a prism at the Star-stone raises a mangrove archway, so Hatimi, half elephant and half whale, can settle without giving up either half. Insight means seeing past the instrument, and seeing a whole where the rules see only parts.',
    connections: [
      { tag: 'feminism', text: 'Cavendish was a woman publishing philosophy and fiction under her own name in the 1660s. Her Empress is a female sovereign who authors her own world, as Cavendish authored hers.' },
      { tag: 'imagination', text: 'Hybridity against classification. The duck-o-pine laughs at the same taxonomies the prologue’s ledger tried to enforce.' },
      { tag: 'identity', text: 'A self can be more than one thing at once, which looks ahead to Whitman’s “I contain multitudes.”' },
    ],
  },
  {
    id: 'kitchen',
    level: 4,
    numeral: 'Chapter IV',
    title: 'Kitchen of Memories',
    titleBn: 'স্মৃতির রান্নাঘর',
    virtue: 'Transformation',
    emblem: 'kitchen',
    texts: [
      { title: 'Chickpea to Cook', author: 'Jalaluddin Rumi (tr. Coleman Barks)', year: '13th c.' },
      { title: 'The Settler’s Cookbook: A Memoir of Love, Migration and Food', author: 'Yasmin Alibhai-Brown', year: '2008' },
    ],
    quotes: [
      { text: 'A chickpea leaps almost over the rim of the pot / where it’s being boiled. / “Why are you doing this to me?” / The cook knocks him down with the ladle.', lang: 'en', cite: 'Rumi, “Chickpea to Cook”' },
      { text: 'There is no place on earth we can historically and unequivocally claim to be ours, and so we have become adept wayfarers who settle but cautiously, ready to move on if the winds change.', lang: 'en', cite: 'Alibhai-Brown, The Settler’s Cookbook' },
      { text: 'Here are the dishes that carry our collective memories and imagine our uncertain future.', lang: 'en', cite: 'Alibhai-Brown, The Settler’s Cookbook' },
    ],
    theme: 'Change through heat and time. Rumi’s cook tells the frightened chickpea that the boiling is not punishment but the way it gains flavour and becomes part of something larger. Alibhai-Brown’s memoir follows a family of East African Asians from Uganda to Britain, and keeps that history alive in recipes that shift as they travel.',
    gameplay: 'A chickpea leaps for the rim, and you tap it back with the ladle in rhythm, through Rebellion, Realization and Surrender, until its hard shell softens to gold. Then, among Kampala kitchen relics, you cook three dishes of migration from African, Indian and British ingredients, and each opens a memory postcard. Nothing returns to its original form, and the dish is the better for it.',
    connections: [
      { tag: 'colonialism', text: 'South Asian communities in East Africa grew up within the British Empire, and many were expelled from Uganda in 1972. The cookbook is an archive of that displacement.' },
      { tag: 'identity', text: 'Migrant identity as a recipe that adapts rather than a fixed original. It echoes the mixed “Khichuri” of the previous realm.' },
      { tag: 'feminism', text: 'Kitchens, often dismissed as “women’s work”, become sites of authorship, memory and survival.' },
    ],
  },
  {
    id: 'supper',
    level: 5,
    numeral: 'Chapter V',
    title: 'The Midnight Supper',
    titleBn: 'মধ্যরাতের নৈশভোজ',
    virtue: 'Connection',
    emblem: 'supper',
    texts: [
      { title: 'Inviting a Friend to Supper', author: 'Ben Jonson', year: '1616' },
      { title: 'Song of Myself', author: 'Walt Whitman', year: '1855' },
    ],
    quotes: [
      { text: 'Tonight, grave sir, both my poor house, and I / Do equally desire your company:', lang: 'en', cite: 'Jonson, “Inviting a Friend to Supper”' },
      { text: 'I celebrate myself, and sing myself, / And what I assume you shall assume, / For every atom belonging to me as good belongs to you.', lang: 'en', cite: 'Whitman, “Song of Myself,” 1' },
      { text: 'Do I contradict myself? / Very well then I contradict myself, / (I am large, I contain multitudes.)', lang: 'en', cite: 'Whitman, “Song of Myself,” 51' },
    ],
    theme: 'The table as a commons. Jonson promises a modest meal and free conversation, with no government spies like “Pooly or Parrot” listening in and nothing said that anyone will regret in the morning. Whitman widens the table to everyone: the self is shared, contradictory and endlessly hospitable.',
    gameplay: 'Every traveller of the Atlas sits at one candlelit Jacobean table, but two guests are Jonson’s informers, Pooley and Parrot, in disguise. You listen to each guest’s table-talk and dismiss the two who ask about the King and take notes; accuse two innocent friends and the feast goes cold. Then, in 25 seconds, you must warm the table to full mirth with Canary wine, shared cates and readings from Virgil and Livy without letting the Moderation needle cross the red line, for “nor shall our cups make any guilty men”. When it is done the table dissolves into stardust that links all five realms, Whitman’s every atom shared between them.',
    connections: [
      { tag: 'identity', text: '“I contain multitudes” gathers every earlier self: the caring prince, the dreaming hero, the hybrid creature and the migrant cook.' },
      { tag: 'imagination', text: 'Jonson’s supper is a refuge from surveillance, a free space like the torn ledger of the prologue.' },
      { tag: 'colonialism', text: 'Whitman’s democratic “you” is a radical invitation, and also a reminder to ask who has historically been left off the guest list.' },
    ],
  },
];

/* ----------------------------------------------------------------------------
   Codex UI
---------------------------------------------------------------------------- */
export class Codex {
  constructor(game) {
    this.game = game;
    this.root = document.getElementById('codex-root');
    this.index = 0;
    this.isOpen = false;
    this._build();
  }

  entryById(id) {
    return CODEX_ENTRIES.find((e) => e.id === id);
  }
  isUnlocked(entry) {
    return this.game.state.demo || this.game.state.codexUnlocked.includes(entry.id);
  }
  unreadCount() {
    const s = this.game.state;
    return CODEX_ENTRIES.filter((e) => s.codexUnlocked.includes(e.id) && !s.codexRead.includes(e.id)).length;
  }
  /** Returns true if newly unlocked. */
  unlock(id) {
    const s = this.game.state;
    if (s.codexUnlocked.includes(id)) return false;
    s.codexUnlocked.push(id);
    this.game.save();
    this.game.hud.setUnread(this.unreadCount());
    return true;
  }
  _markRead(entry) {
    const s = this.game.state;
    if (s.codexUnlocked.includes(entry.id) && !s.codexRead.includes(entry.id)) {
      s.codexRead.push(entry.id);
      this.game.save();
      this.game.hud.setUnread(this.unreadCount());
    }
  }

  _build() {
    this.root.innerHTML = `
      <div class="codex" role="dialog" aria-modal="true" aria-label="The Reflective Codex" hidden>
        <div class="codex__backdrop"></div>
        <div class="codex__book">
          <nav class="codex__tabs" aria-label="Codex entries"></nav>
          <div class="codex__spread">
            <section class="codex__page codex__page--left"></section>
            <div class="codex__gutter" aria-hidden="true"></div>
            <section class="codex__page codex__page--right"></section>
            <div class="codex__turner" aria-hidden="true"><div class="codex__turner-face"></div></div>
          </div>
          <footer class="codex__foot">
            <button class="codex__nav" data-dir="-1" aria-label="Previous entry">← Prev</button>
            <span class="codex__folio"></span>
            <button class="codex__nav" data-dir="1" aria-label="Next entry">Next →</button>
          </footer>
          <button class="codex__close" aria-label="Close Codex">×</button>
        </div>
      </div>`;
    this.el = this.root.querySelector('.codex');
    this.tabs = this.root.querySelector('.codex__tabs');
    this.left = this.root.querySelector('.codex__page--left');
    this.right = this.root.querySelector('.codex__page--right');
    this.turner = this.root.querySelector('.codex__turner');
    this.folio = this.root.querySelector('.codex__folio');
    this.el.querySelector('.codex__close').addEventListener('click', () => this.close());
    this.el.querySelector('.codex__backdrop').addEventListener('click', () => this.close());
    this.el.querySelectorAll('.codex__nav').forEach((b) =>
      b.addEventListener('click', () => this.go(this.index + Number(b.dataset.dir))),
    );
    this._onKey = (e) => {
      if (!this.isOpen) return;
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); this.close(); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); this.go(this.index + 1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); this.go(this.index - 1); }
    };
    window.addEventListener('keydown', this._onKey, true);
  }

  open(id) {
    if (this.isOpen) return;
    audio.unlock();
    audio.playPageTurn();
    if (id) {
      const i = CODEX_ENTRIES.findIndex((e) => e.id === id);
      if (i >= 0) this.index = i;
    } else {
      // jump to the first unread page, else the latest unlocked page
      const s = this.game.state;
      const unread = CODEX_ENTRIES.findIndex((e) => s.codexUnlocked.includes(e.id) && !s.codexRead.includes(e.id));
      if (unread >= 0) this.index = unread;
    }
    this.isOpen = true;
    this.game.inputLocks++;
    this.el.hidden = false;
    this._prevFocus = document.activeElement;
    requestAnimationFrame(() => this.el.classList.add('is-open'));
    this._render();
    setTimeout(() => this.el.querySelector('.codex__close').focus({ preventScroll: true }), 80);
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.game.inputLocks = Math.max(0, this.game.inputLocks - 1);
    audio.playPageTurn();
    this.el.classList.remove('is-open');
    setTimeout(() => { if (!this.isOpen) this.el.hidden = true; }, 450);
    this._prevFocus?.focus?.({ preventScroll: true });
  }

  go(i) {
    const n = CODEX_ENTRIES.length;
    if (i < 0 || i >= n || i === this.index) return;
    const dir = i > this.index ? 1 : -1;
    this.index = i;
    audio.playPageTurn();
    this.turner.classList.remove('turn-next', 'turn-prev');
    void this.turner.offsetWidth;
    this.turner.classList.add(dir > 0 ? 'turn-next' : 'turn-prev');
    // swap content mid-turn so the flip hides the change
    clearTimeout(this._swapT);
    this._swapT = setTimeout(() => this._render(), 260);
  }

  _render() {
    const entry = CODEX_ENTRIES[this.index];
    const unlocked = this.isUnlocked(entry);
    const s = this.game.state;
    if (unlocked) this._markRead(entry); // before drawing tabs, so the active tab loses its dot

    this.tabs.innerHTML = CODEX_ENTRIES.map((e, i) => {
      const u = this.isUnlocked(e);
      const unread = s.codexUnlocked.includes(e.id) && !s.codexRead.includes(e.id);
      const label = e.level ? ['I', 'II', 'III', 'IV', 'V'][e.level - 1] : '✧';
      return `<button class="codex__tab${i === this.index ? ' is-active' : ''}${u ? '' : ' is-locked'}${unread ? ' is-unread' : ''}"
        data-i="${i}" aria-label="${escapeHTML(e.numeral + ': ' + e.title)}${u ? '' : ' (sealed)'}">${label}</button>`;
    }).join('');
    this.tabs.querySelectorAll('.codex__tab').forEach((b) => b.addEventListener('click', () => this.go(Number(b.dataset.i))));
    this.folio.textContent = `${entry.numeral} · ${this.index + 1} / ${CODEX_ENTRIES.length}`;
    this.el.querySelector('[data-dir="-1"]').disabled = this.index === 0;
    this.el.querySelector('[data-dir="1"]').disabled = this.index === CODEX_ENTRIES.length - 1;

    if (!unlocked) {
      this.left.innerHTML = `
        <div class="codex__sealed">
          <canvas class="codex__art" width="260" height="200" aria-hidden="true"></canvas>
          <p class="codex__eyebrow">${escapeHTML(entry.numeral)}</p>
          <h2 class="codex__title">${escapeHTML(entry.title)}</h2>
          <p class="codex__title-bn" lang="bn">${escapeHTML(entry.titleBn)}</p>
        </div>`;
      this.right.innerHTML = `
        <div class="codex__sealed codex__sealed--right">
          <div class="wax-seal" aria-hidden="true"><span>✧</span></div>
          <p class="codex__sealed-text">This page is still sealed.</p>
          <p class="codex__sealed-hint">${entry.level ? `Complete <strong>${escapeHTML(entry.numeral)}: ${escapeHTML(entry.title)}</strong> to reveal its reflections.` : 'Break the ledger to begin.'}</p>
          <p class="codex__sealed-hint codex__sealed-hint--small">Presenting? Turn on <em>Unlock All (Demo Mode)</em> from the Atlas to read every page.</p>
        </div>`;
      this._paintArt(entry, true);
      return;
    }

    const quotes = entry.quotes.map((q) => `
      <blockquote class="codex__quote${q.lang === 'bn' ? ' is-bn' : ''}">
        <p ${q.lang === 'bn' ? 'lang="bn"' : ''}>${escapeHTML(q.text).replace(/ \/ /g, '<br>')}</p>
        ${q.gloss ? `<p class="codex__gloss">${escapeHTML(q.gloss)}</p>` : ''}
        <cite>${escapeHTML(q.cite)}</cite>
      </blockquote>`).join('');
    const texts = entry.texts.map((t) => `<li><em>${escapeHTML(t.title)}</em><span>${escapeHTML(t.author)} · ${escapeHTML(t.year)}</span></li>`).join('');

    this.left.innerHTML = `
      <canvas class="codex__art" width="260" height="200" aria-hidden="true"></canvas>
      <p class="codex__eyebrow">${escapeHTML(entry.numeral)}${entry.virtue ? ` · Virtue of <strong>${escapeHTML(entry.virtue)}</strong>` : ''}</p>
      <h2 class="codex__title">${escapeHTML(entry.title)}</h2>
      <p class="codex__title-bn" lang="bn">${escapeHTML(entry.titleBn)}</p>
      <ul class="codex__texts">${texts}</ul>
      <div class="codex__quotes">${quotes}</div>`;

    const note = s.notes?.[entry.id];
    const conns = entry.connections.map((c) => {
      const th = THEMES[c.tag];
      return `<li><span class="chip" style="--chip:${th.color}">${escapeHTML(th.label)}</span><p>${escapeHTML(c.text)}</p></li>`;
    }).join('');
    this.right.innerHTML = `
      <section class="codex__section"><h3>Literary Theme</h3><p>${escapeHTML(entry.theme)}</p></section>
      <section class="codex__section"><h3>How the Gameplay Reflects the Text</h3><p>${escapeHTML(entry.gameplay)}</p></section>
      <section class="codex__section"><h3>Cross-Text Connections</h3><ul class="codex__conns">${conns}</ul></section>
      ${note ? `<section class="codex__section codex__note"><h3>Your Journey</h3><p>${escapeHTML(note)}</p></section>` : ''}`;
    this.left.scrollTop = 0;
    this.right.scrollTop = 0;
    this._paintArt(entry, false);
  }

  _paintArt(entry, sealed) {
    const cv = this.left.querySelector('.codex__art');
    if (!cv) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = 260, H = 200;
    cv.width = W * dpr;
    cv.height = H * dpr;
    const c = cv.getContext('2d');
    c.scale(dpr, dpr);
    const tint = {
      prologue: PALETTE.gold, asteroid: PALETTE.terracotta, joradighi: PALETTE.indigo,
      labyrinth: PALETTE.sage, kitchen: PALETTE.terracotta, supper: PALETTE.rose,
    }[entry.emblem] || PALETTE.gold;
    c.globalAlpha = sealed ? 0.35 : 1;
    drawWash(c, W / 2 - 30, H / 2 + 6, 70, tint, { seed: 3, alpha: 0.035, layers: 18, sx: 1.3, sy: 0.9 });
    drawWash(c, W / 2 + 40, H / 2 - 18, 52, PALETTE.gold, { seed: 8, alpha: 0.035, layers: 16 });
    drawWash(c, W / 2 + 10, H / 2 + 24, 44, PALETTE.indigo, { seed: 5, alpha: 0.02, layers: 14, sx: 1.5, sy: 0.6 });
    inkCircle(c, W / 2, H / 2, 64, { width: 1.6, color: PALETTE.ink, alpha: 0.75, seed: entry.id.length * 7 });
    if (sealed) c.filter = 'grayscale(1)';
    drawEmblem(c, entry.emblem, W / 2, H / 2, 58, 0.6);
    c.filter = 'none';
    c.globalAlpha = 1;
  }
}
