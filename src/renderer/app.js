(() => {
'use strict';

/* ================= Pure logic ================= */
const LETTERS = ['B', 'I', 'N', 'G', 'O'];
const TOTAL = 75;
const STORE_KEY = 'bingo-caller-v1';
const PATTERN_KEY = 'bingo-caller-patterns-v1';
const NAME_MAX = 30;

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
  l:        { name: 'Letter L', cells: mask(['10000', '10000', '10000', '10000', '11111']) },
  diamond:  { name: 'Diamond', cells: mask(['00100', '01010', '10001', '01010', '00100']) },
  plus:     { name: 'Plus / Cross', cells: mask(['00100', '00100', '11111', '00100', '00100']) },
  kite:     { name: 'Kite', cells: mask(['11000', '11000', '00100', '00010', '00001']) },
  h:        { name: 'Letter H', cells: mask(['10001', '10001', '11111', '10001', '10001']) },
  e:        { name: 'Letter E', cells: mask(['11111', '10000', '11110', '10000', '11111']) },
  smallbox: { name: 'Small Box', cells: mask(['00000', '01110', '01010', '01110', '00000']) }
};

/* ---- Custom patterns (user-made, stored in localStorage) ---- */
let customPatterns = [];   // [{ id, name, rows:[5 strings of 0/1] }]
const rowsOf = cells => [0, 1, 2, 3, 4].map(r => cells.slice(r * 5, r * 5 + 5).map((on, c) => (on && r * 5 + c !== 12 ? '1' : '0')).join(''));
const validRows = rows => Array.isArray(rows) && rows.length === 5 && rows.every(r => typeof r === 'string' && /^[01]{5}$/.test(r));
const normRows = rows => rows.map((r, i) => (i === 2 ? r.slice(0, 2) + '0' + r.slice(3) : r));
const hasSquare = rows => rows.some(r => r.indexOf('1') >= 0);
function getPattern(id) {
  if (PATTERNS[id]) return { id, name: PATTERNS[id].name, cells: PATTERNS[id].cells, rows: rowsOf(PATTERNS[id].cells), custom: false };
  const c = customPatterns.find(p => p.id === id);
  return c ? { id: c.id, name: c.name, cells: mask(c.rows), rows: c.rows.slice(), custom: true } : null;
}
function allPatternList() {
  return Object.keys(PATTERNS).map(getPattern).concat(customPatterns.map(c => getPattern(c.id)));
}
function newCustomId() {
  let id; do { id = 'c_' + Math.random().toString(36).slice(2, 10); } while (getPattern(id));
  return id;
}
/** '' when OK, else a human-readable problem. ownId = pattern being edited (allowed to keep its name). */
function validatePattern(name, rows, ownId) {
  const n = String(name == null ? '' : name).trim();
  if (!n) return 'Give your pattern a name.';
  if (n.length > NAME_MAX) return 'Name must be ' + NAME_MAX + ' characters or fewer.';
  const lc = n.toLowerCase();
  if (allPatternList().some(p => p.id !== ownId && p.name.toLowerCase() === lc)) return 'A pattern called \u201c' + n + '\u201d already exists.';
  if (!validRows(rows) || !hasSquare(normRows(rows))) return 'Select at least one square (the centre is free).';
  return '';
}
function uniqueName(base) {
  base = String(base).trim().slice(0, NAME_MAX);
  const taken = new Set(allPatternList().map(p => p.name.toLowerCase()));
  if (!taken.has(base.toLowerCase())) return base;
  for (let i = 2; ; i++) {
    const suf = ' (' + i + ')';
    const cand = base.slice(0, NAME_MAX - suf.length).trimEnd() + suf;
    if (!taken.has(cand.toLowerCase())) return cand;
  }
}
function savePatternsStore() { try { localStorage.setItem(PATTERN_KEY, JSON.stringify(customPatterns)); } catch (e) { /* ignore */ } }
function loadPatternsStore() {
  try {
    const raw = localStorage.getItem(PATTERN_KEY);
    if (!raw) return;
    const d = JSON.parse(raw);
    if (!Array.isArray(d)) return;
    const ids = new Set(), names = new Set(Object.keys(PATTERNS).map(k => PATTERNS[k].name.toLowerCase()));
    d.forEach(p => {
      if (!p || typeof p.id !== 'string' || !p.id || PATTERNS[p.id] || ids.has(p.id)) return;
      if (typeof p.name !== 'string' || !p.name.trim() || p.name.length > NAME_MAX || !validRows(p.rows)) return;
      if (names.has(p.name.toLowerCase())) return;
      ids.add(p.id); names.add(p.name.toLowerCase());
      customPatterns.push({ id: p.id, name: p.name, rows: normRows(p.rows) });
    });
  } catch (e) { /* ignore corrupt data */ }
}
const AUTO_OPTIONS = [5, 10, 15, 20, 30];

/* ================= Voices ================= */
const VOICES = [
  { id: 'linda', label: 'Linda (US)' },
  { id: 'cori', label: 'Cori (UK)' },
  { id: 'norman', label: 'Norman (US)' },
  { id: 'computer', label: 'Computer' }
];
const VOICE_IDS = VOICES.map(v => v.id);
const NICK_GAP_MS = 250;

/* ================= State ================= */
const state = {
  called: [],            // call order, oldest -> newest
  pattern: 'anyline',
  game: 1,
  startedAt: null,       // ms epoch of first call this game
  voice: false,
  voiceId: 'linda',
  nicknames: true,
  autoSecs: 10,
  auto: false,           // runtime only (not persisted)
  autoNextAt: 0
};
let resetSnapshot = null;
let lastShownCurrent = null;

function persistable() {
  return { called: state.called, pattern: state.pattern, game: state.game, startedAt: state.startedAt,
           voice: state.voice, voiceId: state.voiceId, nicknames: state.nicknames, autoSecs: state.autoSecs };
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
    if (typeof d.pattern === 'string' && getPattern(d.pattern)) state.pattern = d.pattern;
    if (Number.isInteger(d.game) && d.game >= 1) state.game = d.game;
    if (typeof d.startedAt === 'number' && state.called.length) state.startedAt = d.startedAt;
    if (typeof d.voice === 'boolean') state.voice = d.voice;
    if (VOICE_IDS.includes(d.voiceId)) state.voiceId = d.voiceId;
    if (typeof d.nicknames === 'boolean') state.nicknames = d.nicknames;
    if (AUTO_OPTIONS.includes(d.autoSecs)) state.autoSecs = d.autoSecs;
  } catch (e) { /* ignore corrupt state */ }
}

/* ================= DOM ================= */
const $ = id => document.getElementById(id);
const el = {};
['board', 'gameNum', 'elapsed', 'calledCount', 'currentCall', 'ccLetter', 'ccNum', 'nickname', 'recentList',
 'miniGrid', 'patternName', 'patternSelect', 'btnCall', 'btnUndo', 'btnNew', 'btnAuto', 'autoState', 'autoProgress',
 'autoSecs', 'btnVoice', 'voiceSel', 'voiceState', 'btnNick', 'nickState', 'btnFull', 'btnHelp', 'btnQuit', 'toast', 'toastMsg',
 'toastUndo', 'help', 'helpClose', 'btnPatNew', 'btnPatEdit', 'btnPatDup', 'btnPatExport', 'btnPatImport',
 'importFile', 'demoBadge', 'editor', 'edTitle', 'edName', 'edGrid', 'edClear', 'edFill', 'edMsg', 'edDelete', 'edCancel', 'edSave', 'edCount'].forEach(id => { el[id] = $(id); });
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
  const cellsOn = getPattern(state.pattern).cells;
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
  if (!getPattern(state.pattern)) state.pattern = 'anyline';
  const curPat = getPattern(state.pattern);
  el.patternName.textContent = curPat.name; el.patternName.title = curPat.name;
  if (el.patternSelect.value !== state.pattern) el.patternSelect.value = state.pattern;
  el.btnPatEdit.disabled = !curPat.custom;
  el.btnPatExport.disabled = !customPatterns.length;
  buildMini();

  // controls
  const all = state.called.length >= TOTAL;
  el.btnCall.disabled = all;
  el.btnCall.textContent = all ? 'All called' : 'Call Next';
  el.btnUndo.disabled = state.called.length === 0;
  setToggle(el.btnAuto, state.auto); el.autoState.textContent = state.auto ? 'On' : 'Off';
  if (!state.auto) el.autoProgress.style.width = '0';
  el.autoSecs.value = String(state.autoSecs);
  el.voiceSel.value = state.voiceId;
  setToggle(el.btnVoice, state.voice); el.voiceState.textContent = state.voice ? 'On' : 'Off';
  setToggle(el.btnNick, state.nicknames); el.nickState.textContent = state.nicknames ? 'On' : 'Off';
  updateElapsed();
}
function setToggle(btn, on) { btn.setAttribute('aria-pressed', on ? 'true' : 'false'); }
function updateElapsed() { el.elapsed.textContent = state.startedAt ? fmtTime(Date.now() - state.startedAt) : '00:00'; }

function commit() { render(); save(); }

/* ================= Actions ================= */
const SPOKEN = { B: 'Bee', I: 'Eye', N: 'En', G: 'Gee', O: 'Oh' };
const pad2 = n => (n < 10 ? '0' : '') + n;
let seq = 0;              // bumped on every announce/stop; stale callbacks compare against it
let player = null;        // single reused HTMLAudioElement
let nickTimer = null;
const lastPlayed = [];    // URLs handed to the audio element (for tests / diagnostics)

function speakText(text, cancelFirst) {
  if (!speechOK) return;
  try {
    if (cancelFirst) speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 0.85;
    speechSynthesis.speak(u);
  } catch (e) { /* ignore */ }
}
function speakCall(n, withNick, cancelFirst) {
  const L = SPOKEN[letterFor(n)];
  speakText(L + '... ' + n + '. ' + L + ', ' + n + '.', cancelFirst);
  if (withNick && NICKNAMES[n]) speakText(NICKNAMES[n], false);
}
function stopSpeech() {
  seq++;
  clearTimeout(nickTimer); nickTimer = null;
  if (player) { player.onended = null; player.onerror = null; try { player.pause(); } catch (e) { /* ignore */ } }
  try { if (speechOK) speechSynthesis.cancel(); } catch (e) { /* ignore */ }
}
/** Play one clip; onEnd runs when it finishes, onFail if it cannot load/play. Stale (superseded) runs are ignored. */
function playClip(url, mySeq, onEnd, onFail) {
  try {
    if (!player) player = new Audio();
    player.onended = () => { if (mySeq === seq) onEnd(); };
    player.onerror = () => { if (mySeq === seq) onFail(); };
    player.src = url;
    lastPlayed.push(url); if (lastPlayed.length > 200) lastPlayed.shift();
    const p = player.play();
    if (p && typeof p.catch === 'function') {
      p.catch(err => { if (mySeq === seq && !(err && err.name === 'AbortError')) onFail(); });
    }
  } catch (e) { if (mySeq === seq) onFail(); }
}
/** Announce number n with the selected voice. nick: also say the nickname. */
function announce(n, nick) {
  stopSpeech();
  if (!state.voice) return;
  const my = seq;
  const hasNick = nick && NICKNAMES[n];
  if (state.voiceId === 'computer') { speakCall(n, hasNick, true); return; }
  const base = 'audio/' + state.voiceId + '/';
  const nn = pad2(n);
  const playNick = () => {
    nickTimer = setTimeout(() => {
      nickTimer = null;
      if (my !== seq) return;
      playClip(base + 'nick-' + nn + '.ogg', my, () => {}, () => speakText(NICKNAMES[n], true));
    }, NICK_GAP_MS);
  };
  playClip(base + 'call-' + nn + '.ogg', my,
    () => { if (hasNick) playNick(); },
    () => speakCall(n, hasNick, true));
}
function speak(n) { announce(n, state.nicknames); }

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
  if (r.added) afterCallAdded(n); else stopSpeech();
  if (!state.called.length) state.startedAt = null;
  if (state.called.length >= TOTAL) state.auto = false;
  commit();
}

function undo() {
  if (!state.called.length) return;
  state.called = undoIn(state.called);
  stopSpeech();
  if (!state.called.length) state.startedAt = null;
  commit();
}

let toastTimer = null;
function newGame() {
  resetSnapshot = { called: state.called.slice(), game: state.game, startedAt: state.startedAt, pattern: state.pattern };
  state.called = []; state.game += 1; state.startedAt = null; state.auto = false;
  stopSpeech();
  commit();
  showToast('Game reset — ');
}
function restoreReset() {
  if (!resetSnapshot) return;
  Object.assign(state, resetSnapshot);
  resetSnapshot = null; state.auto = false;
  hideToast(); commit();
}
function showToast(msg, withUndo) {
  el.toastMsg.textContent = msg; el.toastUndo.hidden = withUndo === false; el.toast.hidden = false;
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
  state.voice = !state.voice;
  if (!state.voice) stopSpeech();
  commit();
}
function toggleFullscreen() {
  if (window.bingoApp && typeof window.bingoApp.toggleFullscreen === 'function') { window.bingoApp.toggleFullscreen(); return; }
  try {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen();
  } catch (e) { /* ignore */ }
}
function exitFullscreen() {
  try {
    if (window.bingoApp && typeof window.bingoApp.exitFullscreen === 'function') { window.bingoApp.exitFullscreen(); return; }
    if (document.fullscreenElement) { const p = document.exitFullscreen(); if (p && p.catch) p.catch(() => {}); }
  } catch (e) { /* ignore */ }
}
/** Escape: close the topmost overlay, otherwise leave fullscreen. */
function handleEscape() {
  if (!el.editor.hidden) closeEditor();
  else if (!el.help.hidden) toggleHelp(false);
  else exitFullscreen();
}
function toggleHelp(show) {
  const want = show === undefined ? el.help.hidden : show;
  el.help.hidden = !want;
  if (want) el.helpClose.focus();
}

/* ================= Patterns UI ================= */
const NEW_OPT = '__new__';
function addOpts(parent, list) {
  list.forEach(p => { const o = document.createElement('option'); o.value = p.id; o.textContent = p.name; parent.appendChild(o); });
}
function buildPatternSelect() {
  const sel = el.patternSelect;
  sel.innerHTML = '';
  const g1 = document.createElement('optgroup'); g1.label = 'Built-in';
  addOpts(g1, Object.keys(PATTERNS).map(getPattern)); sel.appendChild(g1);
  if (customPatterns.length) {
    const g2 = document.createElement('optgroup'); g2.label = 'My patterns';
    addOpts(g2, customPatterns.map(c => getPattern(c.id))); sel.appendChild(g2);
  }
  const o = document.createElement('option'); o.value = NEW_OPT; o.textContent = '\u2795 New custom pattern\u2026'; sel.appendChild(o);
  sel.value = state.pattern;
}
function selectPattern(id) {
  if (!getPattern(id)) return false;
  state.pattern = id; commit(); return true;
}
function patternsChanged() { savePatternsStore(); buildPatternSelect(); }

/** Create (no id) or update (id of an existing custom pattern). Returns { ok, id } or { ok:false, error }. */
function saveCustomPattern(p) {
  const rows = validRows(p && p.rows) ? normRows(p.rows) : (p && p.rows);
  const ex = p && p.id ? customPatterns.find(c => c.id === p.id) : null;
  const err = validatePattern(p && p.name, rows, ex ? ex.id : null);
  if (err) return { ok: false, error: err };
  const name = p.name.trim();
  let id;
  if (ex) { ex.name = name; ex.rows = rows; id = ex.id; }
  else { id = newCustomId(); customPatterns.push({ id, name, rows }); }
  patternsChanged();
  selectPattern(id);
  return { ok: true, id };
}
function deleteCustomPattern(id) {
  const i = customPatterns.findIndex(c => c.id === id);
  if (i < 0) return false;
  customPatterns.splice(i, 1);
  if (state.pattern === id) state.pattern = 'anyline';
  patternsChanged(); commit();
  return true;
}

function importPatterns(text) {
  let data;
  try { data = JSON.parse(text); } catch (e) { data = null; }
  if (!Array.isArray(data)) return { imported: 0, skipped: 0, error: 'Not a pattern list' };
  let imported = 0, skipped = 0;
  data.forEach(p => {
    const ok = p && typeof p === 'object' && typeof p.name === 'string' && p.name.trim() && p.name.length <= NAME_MAX &&
      validRows(p.rows) && hasSquare(normRows(p.rows));
    if (!ok) { skipped++; return; }
    customPatterns.push({ id: newCustomId(), name: uniqueName(p.name), rows: normRows(p.rows) });
    imported++;
  });
  if (imported) patternsChanged();
  commit();
  return { imported, skipped };
}
function reportImport(r) {
  if (r.error) { showToast('Import failed \u2014 not a valid pattern file', false); return; }
  let msg = 'Imported ' + r.imported + ' pattern' + (r.imported === 1 ? '' : 's');
  if (r.skipped) msg += ' (' + r.skipped + ' skipped as invalid)';
  showToast(msg, false);
}
function exportPatterns() {
  if (!customPatterns.length) { showToast('No custom patterns to export', false); return; }
  const json = JSON.stringify(customPatterns.map(c => ({ name: c.name, rows: c.rows })), null, 2);
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url; a.download = 'my-bingo-patterns.json'; a.hidden = true;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

/* ---- Editor ---- */
const ed = { id: null, cells: new Array(25).fill(false), armed: false, armTimer: null };
const edCells = [];
function buildEditorGrid() {
  LETTERS.forEach(L => { const h = document.createElement('div'); h.className = 'ed-h'; h.dataset.l = L; h.textContent = L; h.setAttribute('aria-hidden', 'true'); el.edGrid.appendChild(h); });
  for (let i = 0; i < 25; i++) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'ed-cell'; b.dataset.i = i;
    const r = Math.floor(i / 5) + 1, c = LETTERS[i % 5];
    if (i === 12) { b.textContent = 'FREE'; b.disabled = true; b.classList.add('free'); b.setAttribute('aria-label', 'Centre, free space'); }
    else { b.setAttribute('aria-pressed', 'false'); b.setAttribute('aria-label', c + ' column, row ' + r); }
    edCells.push(b); el.edGrid.appendChild(b);
  }
}
function edRows() { return rowsOf(ed.cells); }
function edRefresh() {
  let n = 0;
  edCells.forEach((b, i) => {
    if (i === 12) return;
    b.setAttribute('aria-pressed', ed.cells[i] ? 'true' : 'false'); if (ed.cells[i]) n++;
  });
  el.edCount.textContent = n + ' of 24 squares';
  const err = validatePattern(el.edName.value, edRows(), ed.id);
  el.edMsg.textContent = err || 'Looks good \u2014 ready to save.';
  el.edMsg.classList.toggle('bad', !!err);
  el.edSave.classList.toggle('invalid', !!err);
  return err;
}
function disarmDelete() {
  ed.armed = false; clearTimeout(ed.armTimer);
  el.edDelete.textContent = 'Delete'; el.edDelete.classList.remove('armed');
}
function openEditor(opts) {
  opts = opts || {};
  hideToast();
  toggleHelp(false);
  stopAuto();
  disarmDelete();
  ed.id = opts.id || null;
  ed.cells = mask(opts.rows || ['00000', '00000', '00000', '00000', '00000']).map((v, i) => i !== 12 && v);
  el.edName.value = opts.name || '';
  el.edTitle.textContent = ed.id ? 'Edit pattern' : 'New pattern';
  el.edDelete.hidden = !ed.id;
  el.editor.hidden = false;
  edRefresh();
  el.edName.focus();
  el.edName.select();
}
function closeEditor() {
  if (el.editor.hidden) return;
  disarmDelete();
  el.editor.hidden = true;
  if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
  el.patternSelect.value = state.pattern;
}
function editorSave() {
  const err = edRefresh();
  if (err) { (err.startsWith('Select') ? edCells[0] : el.edName).focus(); return; }
  const r = saveCustomPattern({ id: ed.id, name: el.edName.value, rows: edRows() });
  if (r.ok) closeEditor(); else { el.edMsg.textContent = r.error; el.edMsg.classList.add('bad'); }
}
function editorDelete() {
  if (!ed.id) return;
  if (!ed.armed) {
    ed.armed = true; el.edDelete.textContent = 'Confirm delete'; el.edDelete.classList.add('armed');
    clearTimeout(ed.armTimer); ed.armTimer = setTimeout(disarmDelete, 5000);
    return;
  }
  const id = ed.id;
  closeEditor();
  deleteCustomPattern(id);
}
function openEditFor(id) {
  const p = getPattern(id);
  if (p && p.custom) openEditor({ id: p.id, name: p.name, rows: p.rows });
}
function openDuplicate() {
  const p = getPattern(state.pattern);
  openEditor({ name: uniqueName(p.name.slice(0, NAME_MAX - 5) + ' copy'), rows: p.rows });
}
function trapTab(e) {
  const f = Array.from(el.editor.querySelectorAll('input, button')).filter(x => !x.disabled && !x.hidden && x.offsetParent !== null);
  if (!f.length) return;
  const first = f[0], last = f[f.length - 1], a = document.activeElement;
  if (e.shiftKey && (a === first || !el.editor.contains(a))) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && (a === last || !el.editor.contains(a))) { e.preventDefault(); first.focus(); }
}

/* ================= Wiring ================= */
function init() {
  loadPatternsStore();   // before load(): a saved custom selection must resolve
  load();
  buildBoard();
  buildPatternSelect();
  buildEditorGrid();
  AUTO_OPTIONS.forEach(s => {
    const o = document.createElement('option'); o.value = String(s); o.textContent = s + 's'; el.autoSecs.appendChild(o);
  });
  VOICES.forEach(v => {
    if (v.id === 'computer' && !speechOK) return;
    const o = document.createElement('option'); o.value = v.id; o.textContent = v.label; el.voiceSel.appendChild(o);
  });
  if (!speechOK && state.voiceId === 'computer') state.voiceId = 'linda';
  // Hosted web demo (e.g. GitHub Pages): point visitors at the desktop app.
  if (!window.bingoApp && /^https?:$/.test(location.protocol)) el.demoBadge.hidden = false;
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
  el.voiceSel.addEventListener('change', () => {
    state.voiceId = el.voiceSel.value;
    el.voiceSel.blur();
    commit();
    if (state.voice) {   // short preview: call 7, then its nickname
      announce(7, true);
    }
  });
  el.btnNick.addEventListener('click', () => { state.nicknames = !state.nicknames; commit(); });
  el.btnFull.addEventListener('click', toggleFullscreen);
  el.btnHelp.addEventListener('click', () => toggleHelp(true));
  el.helpClose.addEventListener('click', () => toggleHelp(false));
  el.help.addEventListener('click', e => { if (e.target === el.help) toggleHelp(false); });
  el.toastUndo.addEventListener('click', restoreReset);
  el.patternSelect.addEventListener('change', () => {
    const v = el.patternSelect.value;
    el.patternSelect.blur();
    if (v === NEW_OPT) { el.patternSelect.value = state.pattern; openEditor(); return; }
    state.pattern = v; commit();
  });
  el.btnPatNew.addEventListener('click', () => openEditor());
  el.btnPatEdit.addEventListener('click', () => openEditFor(state.pattern));
  el.btnPatDup.addEventListener('click', openDuplicate);
  el.btnPatExport.addEventListener('click', exportPatterns);
  el.btnPatImport.addEventListener('click', () => el.importFile.click());
  el.importFile.addEventListener('change', async () => {
    const f = el.importFile.files && el.importFile.files[0];
    if (!f) return;
    let text = '';
    try { text = await f.text(); } catch (e) { /* ignore */ }
    el.importFile.value = '';
    reportImport(importPatterns(text));
  });
  document.querySelector('.pattern-actions').addEventListener('click', e => {
    const b = e.target.closest('button'); if (b && e.detail > 0) b.blur();
  });
  el.edGrid.addEventListener('click', e => {
    const b = e.target.closest('.ed-cell'); if (!b || b.disabled) return;
    const i = Number(b.dataset.i); ed.cells[i] = !ed.cells[i]; disarmDelete(); edRefresh();
  });
  el.edName.addEventListener('input', () => { disarmDelete(); edRefresh(); });
  el.edClear.addEventListener('click', () => { ed.cells.fill(false); edRefresh(); });
  el.edFill.addEventListener('click', () => { ed.cells = ed.cells.map((_, i) => i !== 12); edRefresh(); });
  el.edSave.addEventListener('click', editorSave);
  el.edCancel.addEventListener('click', closeEditor);
  el.edDelete.addEventListener('click', editorDelete);
  el.edDelete.addEventListener('blur', () => { if (ed.armed) disarmDelete(); });
  el.editor.addEventListener('mousedown', e => { if (e.target === el.editor) e.preventDefault(); });
  el.editor.addEventListener('click', e => { if (e.target === el.editor) closeEditor(); });
  el.editor.addEventListener('keydown', e => {
    if (e.key === 'Tab') trapTab(e);
    else if (e.key === 'Enter' && e.target === el.edName) { e.preventDefault(); editorSave(); }
  });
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
  const k = e.key, lower = k.length === 1 ? k.toLowerCase() : k;
  if (k === 'Escape') { e.preventDefault(); handleEscape(); return; }
  // Pattern editor open: every other global shortcut is suspended (typing a name must not call numbers).
  if (!el.editor.hidden) return;
  if (tag === 'SELECT' || tag === 'INPUT' || tag === 'TEXTAREA') return;
  if (!el.help.hidden) {
    if (k === '?' || lower === 'h') { e.preventDefault(); toggleHelp(false); }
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
}

window.__bingo = {
  state, getVoice: () => state.voiceId, setVoice: id => { state.voiceId = id; commit(); }, lastPlayed, stopSpeech, getPlayer: () => player,
  callNext, toggle, undo, newGame, letterFor, restoreReset, drawRandom, randomInt,
  getPatterns: allPatternList, getPattern, saveCustomPattern, deleteCustomPattern, selectPattern, importPatterns, validatePattern
};

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
