// Worker screen: wires the conversation to the screen, the voice and the store.

import { Conversation } from './conversation.js';
import { VOICE_WORKERS, lastDigits } from './data.js';
import { complaintLetter, KIND_LABEL } from './complaint.js';
import { createStore, changesFor } from './store.js';
import { speak, stopSpeaking, voicesReady, hasHindiVoice, createBrowserEar } from './voice.js';

const $ = (id) => document.getElementById(id);
const el = {
  lineHi: $('lineHi'), lineEn: $('lineEn'), replay: $('replay'), card: $('card'), heard: $('heard'),
  mic: $('mic'), micLabel: $('micLabel'), warn: $('warn'), chips: $('chips'), steps: $('steps'),
  typing: $('typing'), typeForm: $('typeForm'), typeInput: $('typeInput'), restart: $('restart'),
  mode: $('mode'), captions: $('captions'), print: $('print'),
};

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rupees = (n) => `₹${Number(n).toLocaleString('en-IN')}`;

const ear = createBrowserEar();
const store = await createStore();
let lastList = [];
let mic = 'idle'; // idle | listening | speaking
let speechChain = Promise.resolve();
let pendingLines = 0;
let silences = 0;

// ---------- conversation ----------
const conv = new Conversation({
  workers: VOICE_WORKERS,
  onSay: (line, { listen }) => queueLine(line, listen),
  onCard: renderCard,
  onStep: renderStep,
  onEnd: () => setMic('idle', 'नई बातचीत के लिए दबाइए'),
  onFile: (draft) => store.create(draft),
});

function queueLine(line, listen) {
  pendingLines += 1;
  showLine(line);
  renderChips();
  speechChain = speechChain.then(async () => {
    setMic('speaking', 'बोल रहा है…');
    await speak(line.hi);
    pendingLines -= 1;
    if (pendingLines > 0) return;
    renderChips();
    if (conv.state === 'ENDED' || conv.state === 'FILED') return setMic('idle', conv.state === 'FILED' ? 'शिकायत दर्ज हो गई' : 'नई बातचीत के लिए दबाइए');
    if (listen && ear.available) return listenOnce();
    setMic('idle', ear.available ? 'बोलने के लिए दबाइए' : 'नीचे टाइप कीजिए');
  });
}

function showLine(line) {
  el.lineHi.textContent = line.hi;
  el.lineEn.textContent = line.en;
  el.replay.hidden = false;
}

async function listenOnce() {
  setMic('listening', 'सुन रहा है… बोलिए');
  let res = null;
  try {
    res = await ear.listen();
  } catch (e) {
    setMic('idle', 'बोलने के लिए दबाइए');
    if (e.message === 'not-allowed') showWarn('माइक की अनुमति नहीं मिली। ब्राउज़र में माइक चालू करें, या नीचे टाइप करें।', 'Microphone permission was denied. Allow it, or type below.');
    return;
  }
  if (mic !== 'listening') return; // stopped by the user
  if (!res || !res.text.trim()) {
    silences += 1;
    if (silences === 1 && conv.lastLine) return queueLine(conv.lastLine, true);
    silences = 0;
    return setMic('idle', 'बोलने के लिए दबाइए');
  }
  silences = 0;
  setMic('idle', '');
  heard(res.text);
  conv.handle(res.text, res.confidence);
}

function heard(text) {
  el.heard.hidden = false;
  el.heard.innerHTML = `आपने कहा: <b>${esc(text)}</b>`;
}

function setMic(state, label) {
  mic = state;
  el.mic.dataset.state = state;
  if (label !== undefined) el.micLabel.textContent = label;
}

// ---------- user actions ----------
el.mic.addEventListener('click', () => {
  if (conv.state === 'IDLE' || conv.state === 'ENDED') { resetScreen(); return conv.start(); }
  if (mic === 'listening') { ear.stop(); return setMic('idle', 'बोलने के लिए दबाइए'); }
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

// ---------- rendering ----------
function renderStep(n) {
  el.steps.querySelectorAll('li').forEach((li) => {
    const s = Number(li.dataset.step);
    li.className = s < n ? 'done' : s === n ? 'now' : '';
  });
}

function renderChips() {
  const list = [...conv.suggestions(), ...(conv.state !== 'ENDED' && conv.state !== 'IDLE' ? ['दोबारा', 'बंद करो'] : [])];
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

function maskCard(jc) {
  return `•••• ${lastDigits(jc).join('')}`;
}

function renderCard(c) {
  if (!c) { el.card.innerHTML = ''; return; }
  const w = c.worker;
  if (c.type === 'jobcard') {
    el.card.innerHTML = `
      <div class="card jobcard">
        <div class="card-head">🪪 जॉब कार्ड <span class="en">Job card</span></div>
        <div class="kv"><span>नाम</span><b>${esc(w.name.hi)}</b></div>
        <div class="kv"><span>पति</span><b>${esc(w.husband.hi)}</b></div>
        <div class="kv"><span>गाँव</span><b>${esc(w.village.hi)}</b></div>
        <div class="kv"><span>कार्ड</span><b class="mono">${maskCard(w.jobCard)}</b></div>
      </div>`;
  } else if (c.type === 'status') {
    const map = {
      PAID: () => ({ cls: 'ok', icon: '✅', hi: 'भेज दिया गया', en: 'Paid', detail: `${w.paidOn.hi} · ${w.bank.hi}` }),
      REJECTED: () => ({ cls: 'bad', icon: '⚠️', hi: 'भुगतान रुका', en: 'Rejected', detail: w.reason.hi }),
      PENDING: () => ({ cls: 'wait', icon: '⏳', hi: 'भुगतान लंबित', en: 'Pending', detail: `${w.pendingDays} दिन से` }),
    }[w.status]();
    el.card.innerHTML = `
      <div class="card status ${map.cls}">
        <div class="status-icon">${map.icon}</div>
        <div>
          <div class="amount">${rupees(w.amount)}</div>
          <div class="status-label">${map.hi} <span class="en">${map.en}</span></div>
          <div class="status-detail">${esc(map.detail)}</div>
          <div class="status-detail">${esc(w.worksite.hi)} · ${w.days} दिन</div>
          ${w.status === 'REJECTED' ? `<div class="fix">👉 ${esc(w.reason.fix)}</div>` : ''}
        </div>
      </div>`;
  } else if (c.type === 'unverified') {
    el.card.innerHTML = `<div class="card status wait"><div class="status-icon">🔍</div><div><div class="status-label">जॉब कार्ड नहीं मिला <span class="en">No job card found</span></div><div class="status-detail">शिकायत बिना जाँच के दर्ज होगी</div></div></div>`;
  } else if (c.type === 'complaint') {
    const k = c.complaint;
    el.card.innerHTML = `
      <div class="card receipt">
        <div class="card-head">📨 शिकायत दर्ज <span class="en">Complaint filed</span></div>
        <div class="receipt-no" aria-label="Complaint number">${k.id}</div>
        <div class="status-detail">${esc(KIND_LABEL[k.kind]?.hi || '')} · ब्लॉक कार्यालय को भेजी गई</div>
        <div class="receipt-actions">
          <button class="btn" id="seeLetter">📄 शिकायत देखिए</button>
          <button class="btn ghost" id="printLetter">🖨️ प्रिंट / PDF</button>
        </div>
        <pre class="letter" id="letter" hidden>${esc(complaintLetter(k))}</pre>
        <div class="waiting" id="waiting">⏳ कार्यालय के जवाब का इंतज़ार… <span class="en">Waiting for the office</span></div>
      </div>`;
    $('seeLetter').addEventListener('click', () => { $('letter').hidden = !$('letter').hidden; });
    $('printLetter').addEventListener('click', () => printLetter(k));
  } else if (c.type === 'money') {
    const waiting = $('waiting');
    if (waiting) {
      waiting.className = 'money';
      waiting.innerHTML = '🎉 पैसा आ गया! <span class="en">Marked paid by the block office</span>';
    }
  }
}

function printLetter(k) {
  el.print.innerHTML = `<pre>${esc(complaintLetter(k))}</pre>`;
  window.print();
}

function showWarn(hi, en) {
  el.warn.hidden = false;
  el.warn.innerHTML = `${esc(hi)}<br><span class="en">${esc(en)}</span>`;
}

// ---------- office updates ----------
store.subscribe((list) => {
  if (conv.complaint) {
    changesFor(conv.complaint.id, lastList, list).forEach((u) => conv.notify(u));
  }
  lastList = list;
});

// ---------- start-up checks ----------
el.mode.textContent = store.mode === 'server' ? '● सर्वर से जुड़ा' : '● इसी ब्राउज़र में';
el.mode.title = store.mode === 'server' ? 'Synced through server.py' : 'Saved in this browser only';

voicesReady().then(() => {
  if (!ear.available) {
    el.typing.open = true;
    showWarn('इस ब्राउज़र में आवाज़ पहचान नहीं है। Chrome में खोलें, या नीचे टाइप करें।',
      'Speech recognition is not available here. Open in Chrome, or type below.');
  } else if (!hasHindiVoice()) {
    showWarn('इस ब्राउज़र में हिंदी आवाज़ नहीं मिली। जवाब स्क्रीन पर दिखेंगे।',
      'No Hindi voice found in this browser; replies are shown on screen.');
  }
});
renderChips();

// Handy for debugging in the browser console.
window.paisa = { conv, store, ear };
