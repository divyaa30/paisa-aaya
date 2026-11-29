// Worker screen: wires the conversation to the screen, the voice and the store.

import { Conversation } from './conversation.js';
import { VOICE_WORKERS, lastDigits } from './data.js';
import { complaintLetter } from './complaint.js';
import { createStore, changesFor, addToMemory, rememberedIds } from './store.js';
import { LANGS, LANG_ORDER, DEFAULT_LANG, pick, voiceFor } from './langs/index.js';
import { setupPwa } from './pwa.js';
import { speakLine, stopSpeaking, voicesReady, hasVoice, createBrowserEar } from './voice.js';

const $ = (id) => document.getElementById(id);
const el = {
  lineHi: $('lineHi'), lineEn: $('lineEn'), replay: $('replay'), card: $('card'), heard: $('heard'),
  mic: $('mic'), micLabel: $('micLabel'), warn: $('warn'), chips: $('chips'), steps: $('steps'),
  typing: $('typing'), typeForm: $('typeForm'), typeInput: $('typeInput'), restart: $('restart'),
  mode: $('mode'), captions: $('captions'), print: $('print'), langs: $('langs'), notice: $('notice'),
};

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rupees = (n) => `₹${Number(n).toLocaleString('en-IN')}`;

// ---------- language ----------
const LANG_KEY = 'paisaAaya.lang';
const fromUrl = new URLSearchParams(location.search).get('lang');
let lang = LANGS[fromUrl] ? fromUrl : (LANGS[localStorage.getItem(LANG_KEY)] ? localStorage.getItem(LANG_KEY) : DEFAULT_LANG);
const ui = () => LANGS[lang].ui;
const EN = LANGS.en.ui;
// A small English caption after a label, unless the screen is already in English.
const cap = (key) => (lang === 'en' ? '' : ` <span class="en">${esc(EN[key].replace(/^[^\p{L}]+/u, ''))}</span>`);

// ---------- complaints filed from this phone ----------
// Kept on the phone so she still hears "paisa aa gaya" after closing the app.
// Each entry is { id, createdAt } (see store.js); v1 kept numbers only.
const MINE_KEY = 'paisaAaya.mine.v2';
localStorage.removeItem('paisaAaya.mine.v1');
const memory = () => { try { return JSON.parse(localStorage.getItem(MINE_KEY) || '[]'); } catch { return []; } };
const remember = (c) => localStorage.setItem(MINE_KEY, JSON.stringify(addToMemory(memory(), c)));
const mine = (list = lastList) => rememberedIds(memory(), list);

const ear = createBrowserEar({ lang });
const store = await createStore();
let lastList = null;
let mic = 'idle'; // idle | listening | speaking
let speechChain = Promise.resolve();
let pendingLines = 0;
let silences = 0;
// Conversation states where an office update would interrupt her mid-answer.
const ACTIVE = ['PROBLEM', 'IDENTIFY', 'HUSBAND', 'CONFIRM', 'DAYS', 'ASK_COMPLAINT'];
let deferred = [];

// ---------- conversation ----------
const conv = new Conversation({
  workers: VOICE_WORKERS,
  lang,
  onSay: (line, { listen }) => queueLine(line, listen),
  onCard: renderCard,
  onStep: renderStep,
  onEnd: () => setMic('idle', ui().micNew),
  onFile: async (draft) => { const c = await store.create(draft); remember(c); el.notice.hidden = true; return c; },
  onLookup: (id) => (lastList || []).find((c) => c.id === id) || null,
  myComplaints: mine,
  onLang: (code) => setLang(code, { restart: false }),
});

function queueLine(line, listen) {
  pendingLines += 1;
  showLine(line);
  renderChips();
  const speakIn = conv.lang;
  speechChain = speechChain.then(async () => {
    setMic('speaking', ui().micSpeaking);
    await speakLine(line, speakIn);
    pendingLines -= 1;
    if (pendingLines > 0) return;
    renderChips();
    if (!ACTIVE.includes(conv.state) && deferred.length) { const d = deferred; deferred = []; d.forEach(announce); return; }
    if (conv.state === 'IDLE') return setMic('idle', ui().micStart);
    if (conv.state === 'ENDED' || conv.state === 'FILED') return setMic('idle', conv.state === 'FILED' ? ui().micFiled : ui().micNew);
    if (listen && ear.available) return listenOnce();
    setMic('idle', ear.available ? ui().micTap : ui().micType);
  });
}

function showLine(line) {
  el.lineHi.textContent = line.text;
  el.lineEn.textContent = line.en || '';
  el.replay.hidden = false;
}

async function listenOnce() {
  setMic('listening', ui().micListening);
  ear.lang = conv.lang;
  let res = null;
  try {
    res = await ear.listen();
  } catch (e) {
    setMic('idle', ui().micTap);
    if (e.message === 'not-allowed') showWarn(ui().micDenied, EN.micDenied);
    return;
  }
  if (mic !== 'listening') return; // stopped by the user
  if (!res || !res.text.trim()) {
    silences += 1;
    if (silences === 1 && conv.lastLine) return queueLine(conv.lastLine, true);
    silences = 0;
    return setMic('idle', ui().micTap);
  }
  silences = 0;
  setMic('idle', '');
  heard(res.text);
  conv.handle(res.text, res.confidence);
}

function heard(text) {
  el.heard.hidden = false;
  el.heard.innerHTML = `${esc(ui().heard)} <b>${esc(text)}</b>`;
}

function setMic(state, label) {
  mic = state;
  el.mic.dataset.state = state;
  if (label !== undefined) el.micLabel.textContent = label;
}

// ---------- user actions ----------
el.mic.addEventListener('click', () => {
  if (conv.state === 'IDLE' || conv.state === 'ENDED') { resetScreen(); return conv.start(); }
  if (mic === 'listening') { ear.stop(); return setMic('idle', ui().micTap); }
  if (mic === 'speaking') { stopSpeaking(); }
  if (!ear.available) { el.typing.open = true; return el.typeInput.focus(); }
  listenOnce();
});

el.replay.addEventListener('click', () => conv.lastLine && queueLine(conv.lastLine, false));

el.typeForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const text = el.typeInput.value.trim();
  if (!text) return;
  el.typeInput.value = '';
  submitText(text);
});

function submitText(text) {
  if (mic === 'listening') ear.stop();
  stopSpeaking();
  if (conv.state === 'IDLE' || conv.state === 'ENDED') { resetScreen(); conv.start(); }
  heard(text);
  conv.handle(text, null);
}

el.restart.addEventListener('click', () => { ear.stop(); stopSpeaking(); resetScreen(); conv.start(); });

el.captions.addEventListener('click', () => {
  const on = el.captions.getAttribute('aria-pressed') !== 'true';
  el.captions.setAttribute('aria-pressed', String(on));
  document.body.classList.toggle('no-captions', !on);
});

function resetScreen() {
  el.card.innerHTML = '';
  el.heard.hidden = true;
  renderStep(0);
}

// Switching by hand restarts the conversation in the new language; switching
// because she spoke another language keeps it going.
function setLang(code, { restart = true } = {}) {
  if (!LANGS[code]) return;
  lang = code;
  localStorage.setItem(LANG_KEY, code);
  conv.setLang(code);
  ear.lang = code;
  applyUi();
  checkVoices();
  if (!restart) return;
  ear.stop(); stopSpeaking();
  if (conv.state === 'IDLE') return queueLine(LANGS[code].lines.hello(), false);
  resetScreen();
  conv.start();
}

// ---------- rendering ----------
function applyUi() {
  const u = ui();
  document.documentElement.lang = lang;
  document.body.classList.toggle('lang-en', lang === 'en');
  document.querySelectorAll('[data-ui]').forEach((n) => { if (typeof u[n.dataset.ui] === 'string') n.textContent = u[n.dataset.ui]; });
  el.steps.querySelectorAll('li i').forEach((n, i) => { n.textContent = u.steps[i]; });
  el.typeInput.placeholder = u.typePlaceholder;
  el.mode.textContent = store.mode === 'server' ? u.modeServer : u.modeLocal;
  if (conv.state === 'IDLE') {
    el.lineHi.textContent = u.intro;
    el.lineEn.textContent = lang === 'en' ? '' : EN.intro;
    setMic('idle', u.micStart);
  } else if (mic === 'idle' && el.micLabel.textContent) {
    setMic('idle', conv.state === 'ENDED' ? u.micNew : u.micTap);
  }
  renderLangs();
  pwa?.refresh();
  renderChips();
  renderNotice();
}

function renderLangs() {
  el.langs.innerHTML = LANG_ORDER.map((code) => `
    <button type="button" role="radio" class="lang" lang="${code}" data-lang="${code}" aria-checked="${code === lang}">${esc(LANGS[code].label)}</button>`).join('');
  el.langs.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.lang !== lang) setLang(b.dataset.lang);
  }));
}

function renderStep(n) {
  el.steps.querySelectorAll('li').forEach((li) => {
    const s = Number(li.dataset.step);
    li.className = s < n ? 'done' : s === n ? 'now' : '';
  });
}

function renderChips() {
  const u = ui();
  const list = [...conv.suggestions(), ...(conv.state !== 'ENDED' && conv.state !== 'IDLE' ? [u.repeatWord, u.stopWord] : [])];
  el.chips.innerHTML = '';
  [...new Set(list)].forEach((t) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip';
    b.textContent = t;
    b.addEventListener('click', () => submitText(t));
    el.chips.appendChild(b);
  });
}

// "Your complaint 4721 is open": shown when she comes back to the app.
function renderNotice() {
  const open = (lastList || []).filter((c) => mine().includes(c.id) && c.status === 'OPEN');
  const c = open[open.length - 1];
  if (!c || conv.state !== 'IDLE') { el.notice.hidden = true; return; }
  el.notice.hidden = false;
  el.notice.innerHTML = `<span>📨 ${esc(ui().openHint(c.id))}</span> <button class="btn ghost" type="button" id="hearStatus">${esc(ui().openHintBtn)}</button>`;
  $('hearStatus').addEventListener('click', () => { el.notice.hidden = true; resetScreen(); conv.reportComplaint(c); });
}

function maskCard(jc) {
  return `•••• ${lastDigits(jc).join('')}`;
}

function renderCard(c) {
  if (!c) { el.card.innerHTML = ''; return; }
  const u = ui();
  const p = (o) => esc(pick(o, lang));
  const w = c.worker;
  if (c.type === 'jobcard') {
    const rel = w.relative.rel || 'husband';
    el.card.innerHTML = `
      <div class="card jobcard">
        <div class="card-head">🪪 ${esc(u.jobCard)}${cap('jobCard')}</div>
        <div class="kv"><span>${esc(u.name)}</span><b>${p(w.name)}</b></div>
        <div class="kv"><span>${esc(u.relation[rel])}</span><b>${p(w.relative)}</b></div>
        <div class="kv"><span>${esc(u.village)}</span><b>${p(w.village)}</b></div>
        <div class="kv"><span>${esc(u.card)}</span><b class="mono">${maskCard(w.jobCard)}</b></div>
      </div>`;
  } else if (c.type === 'status') {
    const map = {
      PAID: () => ({ cls: 'ok', icon: '✅', key: 'paid', detail: `${pick(w.paidOn, lang)} · ${pick(w.bank, lang)}` }),
      REJECTED: () => ({ cls: 'bad', icon: '⚠️', key: 'rejected', detail: pick(w.reason, lang) }),
      PENDING: () => ({ cls: 'wait', icon: '⏳', key: 'pending', detail: u.daysSince(w.pendingDays) }),
    }[w.status]();
    el.card.innerHTML = `
      <div class="card status ${map.cls}">
        <div class="status-icon">${map.icon}</div>
        <div>
          <div class="amount">${rupees(w.amount)}</div>
          <div class="status-label">${esc(u[map.key])}${cap(map.key)}</div>
          <div class="status-detail">${esc(map.detail)}</div>
          <div class="status-detail">${p(w.worksite)} · ${esc(u.daysWorked(w.days))}</div>
          ${w.status === 'REJECTED' ? `<div class="fix">👉 ${p(w.reason.fix)}</div>` : ''}
        </div>
      </div>`;
  } else if (c.type === 'unverified') {
    el.card.innerHTML = `<div class="card status wait"><div class="status-icon">🔍</div><div><div class="status-label">${esc(u.unverified)}${cap('unverified')}</div><div class="status-detail">${esc(u.unverifiedDetail)}</div></div></div>`;
  } else if (c.type === 'complaint') {
    const k = c.complaint;
    const paid = k.status === 'PAID';
    el.card.innerHTML = `
      <div class="card receipt">
        <div class="card-head">📨 ${esc(u.filed)}${cap('filed')}</div>
        <div class="receipt-no" aria-label="Complaint number">${k.id}</div>
        <div class="status-detail">${esc(u.kinds[k.kind] || '')} · ${esc(u.sentTo)}</div>
        <div class="receipt-actions">
          <button class="btn" id="seeLetter">${esc(u.seeLetter)}</button>
          <button class="btn ghost" id="printLetter">${esc(u.print)}</button>
        </div>
        <pre class="letter" id="letter" hidden>${esc(complaintLetter(k))}</pre>
        <div class="${paid ? 'money' : 'waiting'}" id="waiting">${esc(paid ? u.money : u.waiting)}${cap(paid ? 'money' : 'waiting')}</div>
      </div>`;
    $('seeLetter').addEventListener('click', () => { $('letter').hidden = !$('letter').hidden; });
    $('printLetter').addEventListener('click', () => printLetter(k));
  } else if (c.type === 'money') {
    const waiting = $('waiting');
    if (waiting) {
      waiting.className = 'money';
      waiting.innerHTML = `${esc(u.money)}${cap('money')}`;
    }
  }
}

function printLetter(k) {
  el.print.innerHTML = `<pre>${esc(complaintLetter(k))}</pre>`;
  window.print();
}

function showWarn(text, en) {
  el.warn.hidden = false;
  el.warn.innerHTML = `${esc(text)}${lang === 'en' ? '' : `<br><span class="en">${esc(en)}</span>`}`;
}

// ---------- office updates ----------
// Watches every complaint filed from this phone, not only the one on screen.
// An update for another complaint is spoken when the screen is free.
function announce(u) {
  if (ACTIVE.includes(conv.state)) { deferred.push(u); return; }
  const L = LANGS[conv.lang].lines;
  if (u.type === 'paid') queueLine(L.moneyCame(u.complaint.name), false);
  else queueLine(L.officeReply(u.text, u.voice), false);
}

store.subscribe((list) => {
  if (lastList) {
    // Only complaints that are still the very ones this phone filed, before and after.
    const now = mine(list);
    for (const id of mine(lastList).filter((x) => now.includes(x))) {
      const onScreen = conv.complaint?.id === id && conv.complaint.createdAt === list.find((c) => c.id === id)?.createdAt;
      changesFor(id, lastList, list).forEach((u) => {
        if (u.type === 'reply') u.voice = voiceFor(u.text);
        if (onScreen) conv.notify(u);
        else announce(u);
      });
    }
  }
  lastList = list;
  if (!ACTIVE.includes(conv.state) && deferred.length) { const d = deferred; deferred = []; d.forEach(announce); }
  renderNotice();
});

// ---------- start-up checks ----------
el.mode.title = store.mode === 'server' ? 'Synced through server.py' : 'Saved in this browser only';

function checkVoices() {
  el.warn.hidden = true;
  if (!ear.available) {
    el.typing.open = true;
    showWarn(ui().noRecognition, EN.noRecognition);
  } else if (!hasVoice(lang)) {
    showWarn(ui().noVoice, EN.noVoice);
  }
}

const pwa = setupPwa({ button: $('install'), labels: () => ui() });
applyUi();
voicesReady().then(checkVoices);

// Handy for debugging in the browser console.
window.paisa = { conv, store, ear, setLang };
