/* ==========================================================================
   ui.js - The Unseen Atlas
   DOM-side interface: top HUD, bottom control strip, level briefing modal,
   chapter-complete card and toasts. Canvas handles the art; the DOM handles
   crisp, accessible text and controls.
   ========================================================================== */
import { audio } from './audio.js';

const $ = (sel, root = document) => root.querySelector(sel);

export function escapeHTML(s = '') {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/* ----------------------------------------------------------------------------
   Keycaps
   A control is { keys: ['A','D'], alt: ['←','→'], label: 'Walk' }
---------------------------------------------------------------------------- */
const KEY_LABELS = { SPACE: 'Space', MOUSE: 'Mouse', CLICK: 'Click', ESC: 'Esc', ENTER: 'Enter', SHIFT: 'Shift' };
export function keycap(k) {
  const label = KEY_LABELS[k.toUpperCase?.()] ?? k;
  const wide = label.length > 2 ? ' kbd--wide' : '';
  const icon = /^(MOUSE|CLICK)$/i.test(k)
    ? '<svg viewBox="0 0 16 22" aria-hidden="true"><rect x="1.5" y="1.5" width="13" height="19" rx="6.5" fill="none" stroke="currentColor" stroke-width="1.6"/><line x1="8" y1="2" x2="8" y2="9" stroke="currentColor" stroke-width="1.6"/></svg>'
    : '';
  return `<kbd class="kbd${wide}">${icon}${escapeHTML(label)}</kbd>`;
}
export function controlsHTML(controls = []) {
  return controls
    .map((c) => {
      const keys = c.keys.map(keycap).join('');
      const alt = c.alt ? `<span class="kbd-or">or</span>${c.alt.map(keycap).join('')}` : '';
      return `<span class="ctrl${c.fresh ? ' ctrl--fresh' : ''}"><span class="ctrl__keys">${keys}${alt}</span><span class="ctrl__label">${escapeHTML(c.label)}</span></span>`;
    })
    .join('');
}

/* ----------------------------------------------------------------------------
   HUD
---------------------------------------------------------------------------- */
export class HUD {
  constructor(game) {
    this.game = game;
    this.el = $('#hud');
    this.back = $('#hud-back');
    this.title = $('#hud-title');
    this.titleBn = $('#hud-title-bn');
    this.codexBtn = $('#hud-codex');
    this.soundBtn = $('#hud-sound');
    this.volume = $('#hud-volume');
    this.demoBtn = $('#hud-demo');

    this.back.addEventListener('click', () => game.goToHub());
    this.codexBtn.addEventListener('click', () => game.codex.open());
    this.soundBtn.addEventListener('click', () => {
      audio.unlock();
      game.state.muted = audio.toggleMute();
      game.save();
      this.syncSound();
    });
    this.volume.addEventListener('input', () => {
      audio.unlock();
      audio.setVolume(this.volume.value / 100);
      game.state.volume = audio.volume;
      if (audio.muted && audio.volume > 0) {
        audio.setMuted(false);
        game.state.muted = false;
      }
      game.save();
      this.syncSound();
    });
    this.demoBtn.addEventListener('click', () => game.setDemoMode(!game.state.demo));
    for (const b of this.el.querySelectorAll('button')) {
      b.addEventListener('pointerenter', () => audio.playTick(0.025));
    }
    this.volume.value = Math.round(audio.volume * 100);
    this.syncSound();
    this.syncDemo();
  }

  setTitle(en = '', bn = '') {
    if (this.title.textContent === en && this.titleBn.textContent === bn) return;
    this.title.parentElement.classList.remove('is-in');
    void this.title.offsetWidth; // restart the reveal animation
    this.title.textContent = en;
    this.titleBn.textContent = bn;
    this.title.parentElement.classList.add('is-in');
  }

  /** 'intro' | 'hub' | 'level' */
  setMode(mode) {
    this.el.dataset.mode = mode;
  }

  setUnread(n) {
    this.codexBtn.classList.toggle('has-unread', n > 0);
    this.codexBtn.querySelector('.badge').textContent = n > 0 ? String(n) : '';
    this.codexBtn.setAttribute('aria-label', n > 0 ? `Open Reflective Codex (${n} unread)` : 'Open Reflective Codex');
  }

  syncSound() {
    const off = audio.muted || audio.volume === 0;
    this.soundBtn.classList.toggle('is-muted', off);
    this.soundBtn.setAttribute('aria-pressed', String(off));
    this.soundBtn.setAttribute('aria-label', off ? 'Unmute sound' : 'Mute sound');
  }

  syncDemo() {
    const on = !!this.game.state.demo;
    this.demoBtn.classList.toggle('is-on', on);
    this.demoBtn.setAttribute('aria-pressed', String(on));
  }
}

/* ----------------------------------------------------------------------------
   Bottom control strip
---------------------------------------------------------------------------- */
export class ControlStrip {
  constructor() {
    this.el = $('#control-strip');
    this.controls = $('.strip__controls', this.el);
    this.goal = $('.strip__goal-text', this.el);
    this.bar = $('.strip__bar-fill', this.el);
    this.pct = $('.strip__pct', this.el);
    this._p = -1;
  }
  set({ controls = [], goal = '', progress = 0 } = {}) {
    this._controlsHTML = controlsHTML(controls);
    this.controls.innerHTML = this._controlsHTML;
    this.setGoal(goal);
    this.setProgress(progress);
    this.show();
  }
  /** Swap the key list without touching goal/progress. Controls flagged
   *  { fresh: true } get a brief attention pulse when they appear. */
  setControls(controls = []) {
    const html = controlsHTML(controls);
    if (this._controlsHTML === html) return;
    this._controlsHTML = html;
    this.controls.innerHTML = html;
  }
  setGoal(text) {
    if (this.goal.textContent !== text) this.goal.textContent = text;
  }
  setProgress(p) {
    const v = Math.max(0, Math.min(1, p));
    const r = Math.round(v * 100);
    if (r === this._p) return;
    this._p = r;
    this.bar.style.transform = `scaleX(${v})`;
    this.pct.textContent = `${r}%`;
  }
  show() {
    this.el.classList.add('is-visible');
  }
  hide() {
    this.el.classList.remove('is-visible');
  }
}

/* ----------------------------------------------------------------------------
   Modal helper
---------------------------------------------------------------------------- */
let modalDepth = 0;
export const isModalOpen = () => modalDepth > 0;

function openModal(html, { className = '', onKey } = {}) {
  const root = $('#modal-root');
  const wrap = document.createElement('div');
  wrap.className = `modal ${className}`;
  wrap.setAttribute('role', 'dialog');
  wrap.setAttribute('aria-modal', 'true');
  wrap.innerHTML = `<div class="modal__backdrop"></div>${html}`;
  root.appendChild(wrap);
  modalDepth++;
  requestAnimationFrame(() => wrap.classList.add('is-open'));
  const prevFocus = document.activeElement;
  const keyHandler = (e) => onKey && onKey(e);
  window.addEventListener('keydown', keyHandler, true);
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    modalDepth = Math.max(0, modalDepth - 1);
    window.removeEventListener('keydown', keyHandler, true);
    wrap.classList.remove('is-open');
    wrap.classList.add('is-closing');
    setTimeout(() => wrap.remove(), 420);
    if (prevFocus && prevFocus.focus) prevFocus.focus({ preventScroll: true });
  };
  return { wrap, close };
}

/* ----------------------------------------------------------------------------
   Level briefing
   config: { chapter, realm, realmBn, sources:[{title, author}], hook, objective,
             controls:[{keys, alt, label}], accent, virtue, emblem, drawEmblem }
   Resolves true when the player begins, false if they step back.
---------------------------------------------------------------------------- */
export function showLevelBriefing(config) {
  return new Promise((resolve) => {
    audio.playPageTurn();
    const sources = (config.sources || [])
      .map((s) => `<span class="brief__source"><em>${escapeHTML(s.title)}</em> - ${escapeHTML(s.author)}</span>`)
      .join('<span class="brief__amp">&amp;</span>');
    const html = `
      <article class="brief paper-card" style="--accent:${config.accent || 'var(--gold)'}">
        <div class="brief__ribbon">${escapeHTML(config.chapter || '')}</div>
        <canvas class="brief__emblem" width="160" height="160" aria-hidden="true"></canvas>
        <header class="brief__head">
          <h2 class="brief__title">${escapeHTML(config.realm || '')}</h2>
          ${config.realmBn ? `<p class="brief__title-bn" lang="bn">${escapeHTML(config.realmBn)}</p>` : ''}
          <p class="brief__sources">${sources}</p>
        </header>
        <p class="brief__hook">${escapeHTML(config.hook || '')}</p>
        <div class="brief__grid">
          <section class="brief__box">
            <h3>Objective</h3>
            <p>${escapeHTML(config.objective || '')}</p>
            ${config.virtue ? `<p class="brief__virtue">Virtue to collect: <strong>${escapeHTML(config.virtue)}</strong></p>` : ''}
          </section>
          <section class="brief__box">
            <h3>Controls</h3>
            <div class="brief__controls">${controlsHTML(config.controls)}</div>
          </section>
        </div>
        <footer class="brief__foot">
          <button class="btn btn--ghost" data-act="back">Return to Atlas</button>
          <button class="btn btn--gold" data-act="begin">Begin Chapter <span aria-hidden="true">→</span></button>
        </footer>
      </article>`;
    let modal;
    const finish = (v) => {
      modal.close();
      resolve(v);
    };
    modal = openModal(html, {
      className: 'modal--brief',
      onKey: (e) => {
        if (e.key === 'Escape') { e.stopPropagation(); finish(false); }
        else if (e.key === 'Enter' && document.activeElement?.dataset?.act !== 'back') { e.preventDefault(); e.stopPropagation(); finish(true); }
      },
    });
    const { wrap } = modal;
    const cv = wrap.querySelector('.brief__emblem');
    if (config.drawEmblem && cv) {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = 160 * dpr;
      cv.height = 160 * dpr;
      const c = cv.getContext('2d');
      c.scale(dpr, dpr);
      config.drawEmblem(c, 80, 80, 0);
    }
    wrap.querySelector('[data-act="begin"]').addEventListener('click', () => {
      audio.playChime(4, { force: true });
      finish(true);
    });
    wrap.querySelector('[data-act="back"]').addEventListener('click', () => finish(false));
    wrap.querySelector('.modal__backdrop').addEventListener('click', () => finish(false));
    setTimeout(() => wrap.querySelector('[data-act="begin"]').focus({ preventScroll: true }), 60);
  });
}

/* ----------------------------------------------------------------------------
   Chapter complete
---------------------------------------------------------------------------- */
export function showChapterComplete({ chapter, realm, virtue, virtueBn, line }) {
  return new Promise((resolve) => {
    const html = `
      <article class="complete paper-card">
        <div class="complete__seal" aria-hidden="true"><span>${escapeHTML((virtue || '?')[0])}</span></div>
        <p class="complete__eyebrow">${escapeHTML(chapter)} · Complete</p>
        <h2 class="complete__title">${escapeHTML(realm)}</h2>
        <p class="complete__virtue">Virtue collected: <strong>${escapeHTML(virtue)}</strong>${virtueBn ? ` <span lang="bn">· ${escapeHTML(virtueBn)}</span>` : ''}</p>
        ${line ? `<p class="complete__line">${escapeHTML(line)}</p>` : ''}
        <footer class="brief__foot">
          <button class="btn btn--ghost" data-act="codex">Read Codex Entry</button>
          <button class="btn btn--gold" data-act="hub">Return to Atlas <span aria-hidden="true">→</span></button>
        </footer>
      </article>`;
    let modal;
    const finish = (v) => { modal.close(); resolve(v); };
    modal = openModal(html, {
      className: 'modal--complete',
      onKey: (e) => {
        if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); finish('hub'); }
      },
    });
    modal.wrap.querySelector('[data-act="hub"]').addEventListener('click', () => finish('hub'));
    modal.wrap.querySelector('[data-act="codex"]').addEventListener('click', () => finish('codex'));
    setTimeout(() => modal.wrap.querySelector('[data-act="hub"]').focus({ preventScroll: true }), 60);
  });
}

/* ----------------------------------------------------------------------------
   Chapter failed
   config: { chapter, realm, line, sub, attempt, accent }
   Resolves 'retry' or 'hub'. Enter retries, Escape returns to the Atlas.
---------------------------------------------------------------------------- */
export function showChapterFailed({ chapter, realm, line, sub, attempt = 1, accent }) {
  return new Promise((resolve) => {
    const html = `
      <article class="failed paper-card" style="--accent:${accent || 'var(--rose)'}">
        <div class="failed__seal" aria-hidden="true">
          <svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="25" fill="currentColor" opacity=".16"/>
            <path d="M32 7a25 25 0 1 0 .01 0z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-dasharray="4 3.2"/>
            <path d="M33 9l-5 13 8 6-7 9 6 8-4 10" fill="none" stroke="#2C2A29" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M21 25c3-2 6-2 8 0M35 25c3-2 6-2 8 0" fill="none" stroke="#2C2A29" stroke-width="1.6" stroke-linecap="round" opacity=".55"/></svg>
        </div>
        <p class="failed__eyebrow">${escapeHTML(chapter || '')} · ${escapeHTML(realm || '')}</p>
        <h2 class="failed__title">Chapter Failed</h2>
        ${line ? `<p class="failed__line">${escapeHTML(line)}</p>` : ''}
        ${sub ? `<p class="failed__sub">${escapeHTML(sub)}</p>` : ''}
        <p class="failed__attempt">${attempt > 1 ? `Attempt ${attempt} ended. ` : ''}The page is still yours to rewrite.</p>
        <footer class="brief__foot">
          <button class="btn btn--ghost" data-act="hub">Back to Atlas</button>
          <button class="btn btn--gold" data-act="retry">Retry Chapter <span aria-hidden="true">↻</span></button>
        </footer>
      </article>`;
    let modal;
    const finish = (v) => { modal.close(); resolve(v); };
    modal = openModal(html, {
      className: 'modal--failed',
      onKey: (e) => {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish('hub'); }
        else if (e.key === 'Enter' && document.activeElement?.dataset?.act !== 'hub') { e.preventDefault(); e.stopPropagation(); finish('retry'); }
      },
    });
    modal.wrap.querySelector('[data-act="retry"]').addEventListener('click', () => { audio.playChime(4, { force: true }); finish('retry'); });
    modal.wrap.querySelector('[data-act="hub"]').addEventListener('click', () => finish('hub'));
    setTimeout(() => modal.wrap.querySelector('[data-act="retry"]').focus({ preventScroll: true }), 60);
  });
}

/* ----------------------------------------------------------------------------
   Creator credits (also written into index.html's device gate, which needs no script)
---------------------------------------------------------------------------- */
export const CREATORS = [
  {
    name: 'Lotifur Shabbir', id: '24141131',
    links: [
      { label: 'Facebook', href: 'https://www.facebook.com/golirProgrammer/' },
      { label: 'LinkedIn', href: 'https://www.linkedin.com/in/say-hello-to-shabbir/' },
    ],
  },
  { name: 'Ashikur Rahman', id: '22201123', links: [] },
];
export const CREDIT_LINE = 'Created by Lotifur Shabbir (24141131) & Ashikur Rahman (22201123) · ENG110';

const LINK_ICONS = {
  Facebook: '<path d="M13.5 21v-7.6h2.6l.4-3h-3V8.5c0-.9.3-1.5 1.5-1.5h1.6V4.3c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H7.8v3h2.6V21z" fill="currentColor"/>',
  LinkedIn: '<path d="M6.9 8.6H4V20h2.9zM5.5 4A1.7 1.7 0 1 0 5.5 7.4 1.7 1.7 0 0 0 5.5 4zM20 13.3c0-3-1.6-4.9-4.2-4.9-1.4 0-2.4.7-2.9 1.5V8.6H10V20h2.9v-5.9c0-1.6.6-2.9 2.2-2.9s2 1.3 2 3V20H20z" fill="currentColor"/>',
};

/** Compact About & Credits card, opened from the Atlas. Resolves when closed. */
export function showCredits() {
  return new Promise((resolve) => {
    const people = CREATORS.map((c) => `
      <li class="credits__person">
        <span class="credits__mark" aria-hidden="true">✦</span>
        <div>
          <p class="credits__name">${escapeHTML(c.name)}</p>
          <p class="credits__id">Student ID · ${escapeHTML(c.id)}</p>
          ${c.links.length ? `<p class="credits__links">${c.links.map((l) => `
            <a class="credits__link" href="${escapeHTML(l.href)}" target="_blank" rel="noopener noreferrer">
              <svg viewBox="0 0 24 24" aria-hidden="true">${LINK_ICONS[l.label] || ''}</svg>${escapeHTML(l.label)}<span class="sr-only"> (opens in a new tab)</span></a>`).join('')}</p>` : ''}
        </div>
      </li>`).join('');
    const html = `
      <article class="credits paper-card" aria-labelledby="credits-title">
        <p class="credits__eyebrow">The Unseen Atlas · <span lang="bn">অদৃশ্য মানচিত্র</span></p>
        <h2 class="credits__title" id="credits-title">About &amp; Credits</h2>
        <p class="credits__blurb">A literary storybook game in five realms, made for ENG110: every picture and sound is drawn and played in code.</p>
        <ul class="credits__people">${people}</ul>
        <footer class="brief__foot credits__foot">
          <button class="btn btn--ghost" data-act="close">Close</button>
        </footer>
      </article>`;
    let modal;
    const finish = () => { modal.close(); resolve(); };
    modal = openModal(html, {
      className: 'modal--credits',
      onKey: (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(); } },
    });
    modal.wrap.querySelector('[data-act="close"]').addEventListener('click', finish);
    modal.wrap.querySelector('.modal__backdrop').addEventListener('click', finish);
    setTimeout(() => modal.wrap.querySelector('[data-act="close"]').focus({ preventScroll: true }), 60);
  });
}

/* ----------------------------------------------------------------------------
   Personal Reflection Card (the finale)
   config: { virtues:[{key,name,bn,done}], rows:[{numeral, realm, virtue, text}],
             quote, cite, footnote, drawEmblem(c,key,x,y,r) }
   Resolves 'codex' or 'hub'.
---------------------------------------------------------------------------- */
export function showReflectionCard({ virtues = [], rows = [], quote, cite, footnote, drawEmblem }) {
  return new Promise((resolve) => {
    audio.playPageTurn();
    const date = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    const seals = virtues.map((v) => `
      <li class="refl__virtue${v.done ? ' is-done' : ''}">
        <canvas class="refl__emblem" width="84" height="84" data-key="${escapeHTML(v.key)}" aria-hidden="true"></canvas>
        <span class="refl__vname">${escapeHTML(v.name)}</span>
        <span class="refl__vbn" lang="bn">${escapeHTML(v.bn || '')}</span>
      </li>`).join('');
    const list = rows.map((r) => `
      <li class="refl__row">
        <span class="refl__num">${escapeHTML(r.numeral)}</span>
        <div><h4 class="refl__realm">${escapeHTML(r.realm)} <em>· ${escapeHTML(r.virtue)}</em></h4>
        <p class="refl__text">${escapeHTML(r.text)}</p></div>
      </li>`).join('');
    const html = `
      <article class="refl paper-card" aria-labelledby="refl-title">
        <header class="refl__head">
          <p class="refl__eyebrow">The Unseen Atlas · <span lang="bn">অদৃশ্য মানচিত্র</span></p>
          <h2 class="refl__title" id="refl-title">Personal Reflection Card</h2>
          <p class="refl__date">Bound on ${escapeHTML(date)}</p>
        </header>
        <ul class="refl__virtues" aria-label="Virtues collected">${seals}</ul>
        <ol class="refl__rows">${list}</ol>
        ${quote ? `<blockquote class="refl__quote">“${escapeHTML(quote)}”<cite>${escapeHTML(cite || '')}</cite></blockquote>` : ''}
        ${footnote ? `<p class="refl__foot">${escapeHTML(footnote)}</p>` : ''}
        <footer class="brief__foot refl__actions">
          <button class="btn btn--ghost" data-act="hub">Return to Atlas / Replay</button>
          <button class="btn btn--gold" data-act="codex">Open Complete Reflective Codex <span aria-hidden="true">→</span></button>
        </footer>
        <p class="credit-line">${escapeHTML(CREDIT_LINE)}</p>
      </article>`;
    let modal;
    const finish = (v) => { modal.close(); resolve(v); };
    modal = openModal(html, {
      className: 'modal--refl',
      onKey: (e) => {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish('hub'); }
      },
    });
    if (drawEmblem) {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      modal.wrap.querySelectorAll('.refl__emblem').forEach((cv) => {
        cv.width = 84 * dpr;
        cv.height = 84 * dpr;
        const c = cv.getContext('2d');
        c.scale(dpr, dpr);
        drawEmblem(c, cv.dataset.key, 42, 42, 30);
      });
    }
    modal.wrap.querySelector('[data-act="hub"]').addEventListener('click', () => finish('hub'));
    modal.wrap.querySelector('[data-act="codex"]').addEventListener('click', () => finish('codex'));
    setTimeout(() => modal.wrap.querySelector('[data-act="codex"]').focus({ preventScroll: true }), 60);
  });
}

/* ----------------------------------------------------------------------------
   Toast
---------------------------------------------------------------------------- */
export function toast(message, { icon = '✦', duration = 3200 } = {}) {
  const root = $('#toast-root');
  const el = document.createElement('div');
  el.className = 'toast';
  el.setAttribute('role', 'status');
  el.innerHTML = `<span class="toast__icon" aria-hidden="true">${escapeHTML(icon)}</span><span>${escapeHTML(message)}</span>`;
  root.appendChild(el);
  requestAnimationFrame(() => el.classList.add('is-in'));
  setTimeout(() => {
    el.classList.remove('is-in');
    setTimeout(() => el.remove(), 500);
  }, duration);
}
