(() => {
'use strict';

/* ================= Pure logic ================= */
const LETTERS = ['B', 'I', 'N', 'G', 'O'];
const TOTAL = 75;
const STORE_KEY = 'bingo-caller-v1';

function letterFor(n) { return LETTERS[Math.min(4, Math.max(0, Math.floor((n - 1) / 15)))]; }

/** Unbiased random integer in [0, max) using crypto.getRandomValues + rejection sampling. */
function randomInt(max) {
  if (max <= 1) return 0;
  if (!(window.crypto && crypto.getRandomValues)) return Math.floor(Math.random() * max);
  const range = 0x100000000;
  const limit = range - (range % max);
  const buf = new Uint32Array(1);
  do { crypto.getRandomValues(buf); } while (buf[0] >= limit);
  return buf[0] % max;
}

function remainingNumbers(called) {
  const set = new Set(called);
  const out = [];
  for (let n = 1; n <= TOTAL; n++) if (!set.has(n)) out.push(n);
  return out;
}

/** Returns a random uncalled number, or null when all are called. */
function drawRandom(called) {
  const rem = remainingNumbers(called);
  return rem.length ? rem[randomInt(rem.length)] : null;
}

/** Returns { called, added } - toggling n in the called list (new array). */
function toggleIn(called, n) {
  const i = called.indexOf(n);
  if (i >= 0) return { called: called.filter(x => x !== n), added: false };
  return { called: called.concat(n), added: true };
}

function undoIn(called) { return called.slice(0, -1); }

/* ================= Data ================= */
const NICKNAMES = {
  1: "Kelly's Eye", 2: 'One Little Duck', 3: 'Cup of Tea', 4: 'Knock at the Door', 5: 'Man Alive',
  6: 'Half a Dozen', 7: 'Lucky Seven', 8: 'Garden Gate', 9: "Doctor's Orders", 10: 'Downing Street',
  11: 'Legs Eleven', 12: 'One Dozen', 13: 'Unlucky for Some', 14: "Valentine's Day", 15: 'Young and Keen',
  16: 'Sweet Sixteen', 17: 'Dancing Queen', 18: 'Coming of Age', 19: 'Goodbye Teens', 20: 'One Score',
  21: 'Key of the Door', 22: 'Two Little Ducks', 23: 'Thee and Me', 24: 'Two Dozen', 25: 'Duck and Dive',
  26: 'Pick and Mix', 27: 'Gateway to Heaven', 28: 'In a State', 29: 'Rise and Shine', 30: 'Dirty Gertie',
  31: 'Get Up and Run', 32: 'Buckle My Shoe', 33: 'Dirty Knee', 34: 'Ask for More', 35: 'Jump and Jive',
  36: 'Three Dozen', 37: 'More than Eleven', 38: 'Christmas Cake', 39: 'Steps', 40: 'Naughty Forty',
  41: 'Time for Fun', 42: 'Winnie the Pooh', 43: 'Down on Your Knees', 44: 'Droopy Drawers', 45: 'Halfway There',
  46: 'Up to Tricks', 47: 'Four and Seven', 48: 'Four Dozen', 49: 'PC', 50: 'Half a Century',
  51: 'Tweak of the Thumb', 52: 'Weeks in a Year', 53: 'Stuck in a Tree', 54: 'Clean the Floor', 55: 'Snakes Alive',
  56: 'Was She Worth It?', 57: 'Heinz Varieties', 58: 'Make Them Wait', 59: 'Brighton Line', 60: 'Three Score',
  61: "Baker's Bun", 62: 'Tickety-Boo', 63: 'Tickle Me', 64: 'Red Raw', 65: 'Old Age Pension',
  66: 'Clickety Click', 67: 'Made in Heaven', 68: 'Saving Grace', 69: 'Either Way Up', 70: 'Three Score and Ten',
  71: 'Bang on the Drum', 72: 'Six Dozen', 73: 'Queen Bee', 74: 'Candy Store', 75: 'Strive and Strive'
};

// 5x5 masks, row-major, 1 = square to cover. Center (index 12) is the free space.
const mask = rows => rows.join('').split('').map(c => c === '1');
const PATTERNS = {
  anyline:  { name: 'Any Line', note: 'Row, column or diagonal', cells: mask(['11111', '00000', '00000', '00000', '00000']) , label: 'Any one line' },
  corners:  { name: 'Four Corners', cells: mask(['10001', '00000', '00000', '00000', '10001']) },
  x:        { name: 'X', cells: mask(['10001', '01010', '00100', '01010', '10001']) },
  stamp:    { name: 'Postage Stamp', cells: mask(['00000', '00000', '00000', '00011', '00011']) },
  frame:    { name: 'Picture Frame', cells: mask(['11111', '10001', '10001', '10001', '11111']) },
  blackout: { name: 'Blackout / Coverall', cells: mask(['11111', '11111', '11111', '11111', '11111']) },
  t:        { name: 'Letter T', cells: mask(['11111', '00100', '00100', '00100', '00100']) },
  l:        { name: 'Letter L', cells: mask(['10000', '10000', '10000', '10000', '11111']) }
};
const AUTO_OPTIONS = [5, 10, 15, 20, 30];

/* ================= State ================= */
const state = {
  called: [],            // call order, oldest -> newest
  pattern: 'anyline',
  game: 1,
  startedAt: null,       // ms epoch of first call this game
  voice: false,
  nicknames: true,
  autoSecs: 10,
  auto: false,           // runtime only (not persisted)
  autoNextAt: 0
};
let resetSnapshot = null;
let lastShownCurrent = null;

function persistable() {
  return { called: state.called, pattern: state.pattern, game: state.game, startedAt: state.startedAt,
           voice: state.voice, nicknames: state.nicknames, autoSecs: state.autoSecs };
}
function save() { try { localStorage.setItem(STORE_KEY, JSON.stringify(persistable())); } catch (e) { /* ignore */ } }
function load() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return;
    const d = JSON.parse(raw);
    if (Array.isArray(d.called)) {
      const seen = new Set();
      state.called = d.called.filter(n => Number.isInteger(n) && n >= 1 && n <= TOTAL && !seen.has(n) && seen.add(n));
    }
    if (PATTERNS[d.pattern]) state.pattern = d.pattern;
    if (Number.isInteger(d.game) && d.game >= 1) state.game = d.game;
    if (typeof d.startedAt === 'number' && state.called.length) state.startedAt = d.startedAt;
    if (typeof d.voice === 'boolean') state.voice = d.voice;
    if (typeof d.nicknames === 'boolean') state.nicknames = d.nicknames;
    if (AUTO_OPTIONS.includes(d.autoSecs)) state.autoSecs = d.autoSecs;
  } catch (e) { /* ignore corrupt state */ }
}

/* ================= DOM ================= */
const $ = id => document.getElementById(id);
const el = {};
['board', 'gameNum', 'elapsed', 'calledCount', 'currentCall', 'ccLetter', 'ccNum', 'nickname', 'recentList',
 'miniGrid', 'patternName', 'patternSelect', 'btnCall', 'btnUndo', 'btnNew', 'btnAuto', 'autoState', 'autoProgress',
 'autoSecs', 'btnVoice', 'voiceState', 'btnNick', 'nickState', 'btnFull', 'btnHelp', 'btnQuit', 'toast', 'toastMsg',
 'toastUndo', 'help', 'helpClose'].forEach(id => { el[id] = $(id); });
const cells = {};
const speechOK = 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';

function buildBoard() {
  LETTERS.forEach((L, r) => {
    const row = document.createElement('div');
    row.className = 'row'; row.dataset.l = L;
    const tile = document.createElement('div');
    tile.className = 'letter-tile'; tile.textContent = L; tile.setAttribute('aria-hidden', 'true');
    row.appendChild(tile);
    for (let i = 1; i <= 15; i++) {
      const n = r * 15 + i;
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'cell'; b.dataset.n = n; b.dataset.l = L; b.textContent = n;
      cells[n] = b;
      row.appendChild(b);
    }
    el.board.appendChild(row);
  });
}

function buildMini() {
  el.miniGrid.innerHTML = '';
  LETTERS.forEach(L => { const h = document.createElement('div'); h.className = 'mh'; h.dataset.l = L; h.textContent = L; el.miniGrid.appendChild(h); });
  const cellsOn = PATTERNS[state.pattern].cells;
  for (let i = 0; i < 25; i++) {
    const c = document.createElement('div');
    c.className = 'mc' + (cellsOn[i] ? ' on' : '') + (i === 12 ? ' free' : '');
    if (i === 12) c.textContent = 'FREE';
    el.miniGrid.appendChild(c);
  }
}

function fmtTime(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const p = x => String(x).padStart(2, '0');
  return (h ? h + ':' + p(m) : p(m)) + ':' + p(sec);
}

/* ================= Render ================= */
function render() {
  const set = new Set(state.called);
  const cur = state.called.length ? state.called[state.called.length - 1] : null;
  for (let n = 1; n <= TOTAL; n++) {
    const b = cells[n], on = set.has(n);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.setAttribute('aria-label', letterFor(n) + ' ' + n + (on ? ', called' : ', not called'));
    b.classList.toggle('current', n === cur);
  }
  el.calledCount.textContent = state.called.length;
  el.gameNum.textContent = state.game;

  // current call
  if (cur) {
    el.ccLetter.textContent = letterFor(cur); el.ccNum.textContent = cur;
    el.currentCall.dataset.l = letterFor(cur);
    el.nickname.textContent = state.nicknames && NICKNAMES[cur] ? '“' + NICKNAMES[cur] + '”' : ' ';
  } else {
    el.ccLetter.textContent = '–'; el.ccNum.textContent = '';
    el.currentCall.dataset.l = ''; el.nickname.textContent = ' ';
  }
  if (cur !== lastShownCurrent) {
    if (cur && state.called.length && lastShownCurrent !== undefined && cur !== lastShownCurrent) {
      el.currentCall.classList.remove('pop'); void el.currentCall.offsetWidth; el.currentCall.classList.add('pop');
    }
    lastShownCurrent = cur;
  }

  // recent
  el.recentList.innerHTML = '';
  const recent = state.called.slice(-10).reverse();
  if (!recent.length) {
    const p = document.createElement('li'); p.className = 'recent-empty'; p.textContent = 'No numbers called yet'; el.recentList.appendChild(p);
  }
  recent.forEach((n, i) => {
    const li = document.createElement('li'); li.dataset.l = letterFor(n); li.textContent = letterFor(n) + ' ' + n;
    if (i === 0) li.classList.add('first');
    el.recentList.appendChild(li);
  });

  // pattern
  el.patternName.textContent = PATTERNS[state.pattern].name;
  if (el.patternSelect.value !== state.pattern) el.patternSelect.value = state.pattern;
  buildMini();

  // controls
  const all = state.called.length >= TOTAL;
  el.btnCall.disabled = all;
  el.btnCall.textContent = all ? 'All called' : 'Call Next';
  el.btnUndo.disabled = state.called.length === 0;
  setToggle(el.btnAuto, state.auto); el.autoState.textContent = state.auto ? 'On' : 'Off';
  if (!state.auto) el.autoProgress.style.width = '0';
  el.autoSecs.value = String(state.autoSecs);
  setToggle(el.btnVoice, state.voice); el.voiceState.textContent = state.voice ? 'On' : 'Off';
  setToggle(el.btnNick, state.nicknames); el.nickState.textContent = state.nicknames ? 'On' : 'Off';
  updateElapsed();
}
function setToggle(btn, on) { btn.setAttribute('aria-pressed', on ? 'true' : 'false'); }
function updateElapsed() { el.elapsed.textContent = state.startedAt ? fmtTime(Date.now() - state.startedAt) : '00:00'; }

function commit() { render(); save(); }

/* ================= Actions ================= */
const SPOKEN = { B: 'Bee', I: 'Eye', N: 'En', G: 'Gee', O: 'Oh' };
function speak(n) {
  if (!speechOK || !state.voice) return;
  try {
    const L = SPOKEN[letterFor(n)];
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(L + '... ' + n + '. ' + L + ', ' + n + '.');
    u.rate = 0.85;
    speechSynthesis.speak(u);
  } catch (e) { /* ignore */ }
}

function afterCallAdded(n) {
  if (!state.startedAt) state.startedAt = Date.now();
  state.autoNextAt = Date.now() + state.autoSecs * 1000;
  speak(n);
}

function callNext() {
  const n = drawRandom(state.called);
  if (n === null) { stopAuto(); commit(); return null; }
  state.called = state.called.concat(n);
  afterCallAdded(n);
  if (state.called.length >= TOTAL) state.auto = false;
  commit();
  return n;
}

function toggle(n) {
  if (!Number.isInteger(n) || n < 1 || n > TOTAL) return;
  const r = toggleIn(state.called, n);
  state.called = r.called;
  if (r.added) afterCallAdded(n);
  if (!state.called.length) state.startedAt = null;
  if (state.called.length >= TOTAL) state.auto = false;
  commit();
}

function undo() {
  if (!state.called.length) return;
  state.called = undoIn(state.called);
  if (!state.called.length) state.startedAt = null;
  commit();
}

let toastTimer = null;
function newGame() {
  resetSnapshot = { called: state.called.slice(), game: state.game, startedAt: state.startedAt, pattern: state.pattern };
  state.called = []; state.game += 1; state.startedAt = null; state.auto = false;
  try { if (speechOK) speechSynthesis.cancel(); } catch (e) { /* ignore */ }
  commit();
  showToast('Game reset — ');
}
function restoreReset() {
  if (!resetSnapshot) return;
  Object.assign(state, resetSnapshot);
  resetSnapshot = null; state.auto = false;
  hideToast(); commit();
}
function showToast(msg) {
  el.toastMsg.textContent = msg; el.toast.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(hideToast, 8000);
}
function hideToast() { clearTimeout(toastTimer); el.toast.hidden = true; }

function stopAuto() { state.auto = false; }
function toggleAuto() {
  if (state.called.length >= TOTAL) { state.auto = false; commit(); return; }
  state.auto = !state.auto;
  state.autoNextAt = Date.now() + state.autoSecs * 1000;
  commit();
}
function toggleVoice() {
  if (!speechOK) return;
  state.voice = !state.voice;
  if (!state.voice) { try { speechSynthesis.cancel(); } catch (e) { /* ignore */ } }
  commit();
}
function toggleFullscreen() {
  if (window.bingoApp && typeof window.bingoApp.toggleFullscreen === 'function') { window.bingoApp.toggleFullscreen(); return; }
  try {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen();
  } catch (e) { /* ignore */ }
}
function toggleHelp(show) {
  const want = show === undefined ? el.help.hidden : show;
  el.help.hidden = !want;
  if (want) el.helpClose.focus();
}

/* ================= Wiring ================= */
function init() {
  load();
  buildBoard();
  Object.keys(PATTERNS).forEach(k => {
    const o = document.createElement('option'); o.value = k; o.textContent = PATTERNS[k].name; el.patternSelect.appendChild(o);
  });
  AUTO_OPTIONS.forEach(s => {
    const o = document.createElement('option'); o.value = String(s); o.textContent = s + 's'; el.autoSecs.appendChild(o);
  });
  if (!speechOK) { el.btnVoice.hidden = true; state.voice = false; }
  if (window.bingoApp && typeof window.bingoApp.quit === 'function') {
    el.btnQuit.hidden = false; el.btnQuit.addEventListener('click', () => window.bingoApp.quit());
  }

  el.board.addEventListener('click', e => {
    const b = e.target.closest('.cell'); if (!b) return;
    toggle(Number(b.dataset.n));
    if (e.detail > 0) b.blur();
  });
  el.btnCall.addEventListener('click', callNext);
  el.btnUndo.addEventListener('click', undo);
  el.btnNew.addEventListener('click', newGame);
  el.btnAuto.addEventListener('click', toggleAuto);
  el.btnVoice.addEventListener('click', toggleVoice);
  el.btnNick.addEventListener('click', () => { state.nicknames = !state.nicknames; commit(); });
  el.btnFull.addEventListener('click', toggleFullscreen);
  el.btnHelp.addEventListener('click', () => toggleHelp(true));
  el.helpClose.addEventListener('click', () => toggleHelp(false));
  el.help.addEventListener('click', e => { if (e.target === el.help) toggleHelp(false); });
  el.toastUndo.addEventListener('click', restoreReset);
  el.patternSelect.addEventListener('change', () => { state.pattern = el.patternSelect.value; commit(); el.patternSelect.blur(); });
  el.autoSecs.addEventListener('change', () => {
    state.autoSecs = Number(el.autoSecs.value); state.autoNextAt = Date.now() + state.autoSecs * 1000; commit(); el.autoSecs.blur();
  });
  // Drop focus from toolbar buttons after a mouse click so Space/Enter always means "Call Next".
  document.querySelector('.controls').addEventListener('click', e => {
    const b = e.target.closest('button'); if (b && e.detail > 0) b.blur();
  });

  document.addEventListener('keydown', onKey);
  setInterval(() => {
    updateElapsed();
    if (state.auto) {
      if (state.called.length >= TOTAL) { state.auto = false; render(); return; }
      const left = state.autoNextAt - Date.now();
      el.autoProgress.style.width = Math.min(100, Math.max(0, 100 - (left / (state.autoSecs * 1000)) * 100)) + '%';
      if (left <= 0) callNext();
    }
  }, 100);

  lastShownCurrent = state.called.length ? state.called[state.called.length - 1] : null;
  render();
}

function onKey(e) {
  const t = e.target, tag = t && t.tagName;
  if (tag === 'SELECT' || tag === 'INPUT' || tag === 'TEXTAREA') return;
  const k = e.key, lower = k.length === 1 ? k.toLowerCase() : k;
  if (!el.help.hidden) {
    if (k === 'Escape' || k === '?' || lower === 'h') { e.preventDefault(); toggleHelp(false); }
    return;
  }
  if (e.ctrlKey && e.shiftKey && lower === 'n') { e.preventDefault(); newGame(); return; }
  if (e.ctrlKey && !e.shiftKey && lower === 'z') { e.preventDefault(); undo(); return; }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (k === ' ' || k === 'Enter') {
    if (tag === 'BUTTON') return; // let a focused button act normally
    e.preventDefault(); callNext();
  } else if (k === 'Backspace') { e.preventDefault(); undo(); }
  else if (k === 'F11' || lower === 'f') { e.preventDefault(); toggleFullscreen(); }
  else if (lower === 'v') { toggleVoice(); }
  else if (lower === 'a') { toggleAuto(); }
  else if (k === '?' || lower === 'h') { toggleHelp(); }
  else if (k === 'Escape') { toggleHelp(false); }
}

window.__bingo = { state, callNext, toggle, undo, newGame, letterFor, restoreReset, drawRandom, randomInt };

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
