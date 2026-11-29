// Block office dashboard: see spoken complaints, reply, mark them paid.

import { createStore } from './store.js';
import { complaintLetter, KIND_LABEL, formatDate } from './complaint.js';
import { LANGS } from './langs/index.js';
import { setupPwa } from './pwa.js';

setupPwa({
  button: document.getElementById('install'),
  labels: () => ({ install: '⬇ ऐप इंस्टॉल करें', installIos: 'Safari में शेयर ⬆️ दबाइए, फिर "Add to Home Screen" चुनिए।' }),
});

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rupees = (n) => (n ? `₹${Number(n).toLocaleString('en-IN')}` : '—');
const DAY = 24 * 60 * 60 * 1000;
// Only known languages get a badge, and every value is escaped: a complaint's
// fields come from outside and must never be read as page code.
const langBadge = (c) => (LANGS[c.lang] && c.lang !== 'hi' ? ` <span class="badge lang" lang="${esc(c.lang)}">${esc(LANGS[c.lang].label)}</span>` : '');

const store = await createStore();
let list = [];
let selected = null;

$('mode').textContent = store.mode === 'server' ? '● सर्वर से जुड़ा (shared)' : '● इसी ब्राउज़र में (this browser only)';

// How long the worker has been waiting: days pending before the complaint,
// plus days since it was filed.
function waitingDays(c) {
  return (c.overdueDays || 0) + Math.floor((Date.now() - c.createdAt) / DAY);
}

function sorted(items) {
  return [...items].sort((a, b) => {
    if (a.status !== b.status) return a.status === 'OPEN' ? -1 : 1;
    return waitingDays(b) - waitingDays(a);
  });
}

function renderTiles() {
  const open = list.filter((c) => c.status === 'OPEN');
  const late = open.filter((c) => waitingDays(c) > 15);
  const paid = list.filter((c) => c.status === 'PAID');
  const stuck = open.reduce((s, c) => s + (c.amount || 0), 0);
  $('tiles').innerHTML = [
    ['खुली शिकायतें', 'Open', open.length, ''],
    ['15 दिन से ज़्यादा', 'Over 15 days', late.length, 'alert'],
    ['रुकी राशि', 'Money stuck', rupees(stuck), ''],
    ['निपटाई गईं', 'Resolved', paid.length, 'good'],
  ].map(([hi, en, v, cls]) => `<div class="tile ${cls}"><div class="tile-v">${v}</div><div>${hi}</div><div class="en">${en}</div></div>`).join('');
}

function renderRows() {
  const rows = sorted(list);
  $('empty').hidden = rows.length > 0;
  $('rows').innerHTML = rows.map((c) => {
    const d = waitingDays(c);
    const isNew = Date.now() - c.createdAt < 5 * 60 * 1000;
    return `<tr data-id="${c.id}" class="${selected === c.id ? 'sel' : ''} ${c.status === 'PAID' ? 'closed' : ''}">
      <td class="mono">${c.id}${isNew ? ' <span class="badge new">नई</span>' : ''}</td>
      <td><b>${esc(c.name.hi)}</b><div class="en">${esc(c.village?.hi || '—')}</div></td>
      <td>${esc(KIND_LABEL[c.kind]?.hi || c.kind)}${c.verified ? '' : ' <span class="badge warn">जाँच बाकी</span>'}${langBadge(c)}</td>
      <td>${rupees(c.amount)}</td>
      <td><span class="days ${d > 15 ? 'late' : ''}">${d} दिन</span></td>
      <td>${c.status === 'PAID' ? '<span class="badge good">भुगतान हुआ</span>' : '<span class="badge">खुली</span>'}</td>
    </tr>`;
  }).join('');
  $('rows').querySelectorAll('tr').forEach((tr) => tr.addEventListener('click', () => {
    selected = Number(tr.dataset.id);
    render();
  }));
}

function renderDetail() {
  const c = list.find((x) => x.id === selected);
  if (!c) return;
  $('detail').innerHTML = `
    <div class="detail-head">
      <div><span class="mono big">#${c.id}</span> · ${esc(c.name.hi)} <span class="en">${esc(c.name.en)}</span></div>
      <div class="muted">दर्ज: ${formatDate(c.createdAt)} · ${c.jobCard ? esc(c.jobCard) : 'जॉब कार्ड नहीं मिला'}</div>
    </div>
    <blockquote class="quote" lang="${esc(c.lang || 'hi')}">"${esc(c.quote)}"<div class="en">The worker's own words, as spoken${c.lang && c.lang !== 'hi' ? ` in ${esc(LANGS[c.lang]?.english || c.lang)}` : ''}</div></blockquote>
    <pre class="letter">${esc(complaintLetter(c))}</pre>
    ${c.replies.length ? `<div class="replies"><b>भेजे गए जवाब</b>${c.replies.map((r) => `<div class="reply">💬 ${esc(r.text)}</div>`).join('')}</div>` : ''}
    ${c.status === 'OPEN' ? `
      <form class="reply-form" id="replyForm">
        <label for="replyText">कामगार को जवाब (फ़ोन पर बोलकर सुनाया जाएगा)<span class="en">Reply to the worker, read aloud on their phone. Write in Hindi, Bengali or English: it is read in that language's voice.</span></label>
        <textarea id="replyText" rows="2" placeholder="जैसे: आपका भुगतान शुक्रवार तक आ जाएगा।"></textarea>
        <div class="row">
          <button class="btn ghost" type="submit">💬 जवाब भेजें</button>
          <button class="btn" type="button" id="markPaid">✔ भुगतान हो गया</button>
        </div>
      </form>` : '<p class="badge good">✔ भुगतान हो गया · Marked paid</p>'}
    <button class="link-btn" id="printIt">🖨️ प्रिंट / PDF</button>`;
  $('printIt').addEventListener('click', () => {
    $('print').innerHTML = `<pre>${esc(complaintLetter(c))}</pre>`;
    window.print();
  });
  if (c.status !== 'OPEN') return;
  $('replyForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = $('replyText').value.trim();
    if (!text) return;
    $('replyText').value = '';
    await store.reply(c.id, text);
  });
  $('markPaid').addEventListener('click', () => store.markPaid(c.id));
}

function render() {
  renderTiles();
  renderRows();
  renderDetail();
}

$('reset').addEventListener('click', async () => {
  if (!confirm('Restore the sample complaints and remove all others?')) return;
  selected = null;
  $('detail').innerHTML = '<p class="muted">शिकायत खोलने के लिए किसी पंक्ति पर क्लिक करें।</p>';
  await store.reset();
});

let loaded = false;
store.subscribe((items) => {
  // A complaint that arrives while the dashboard is open gets opened for you.
  const fresh = loaded ? items.find((c) => !list.some((o) => o.id === c.id)) : null;
  const draft = $('replyText')?.value;
  list = items;
  loaded = true;
  if (fresh) selected = fresh.id;
  render();
  if (draft && $('replyText') && !fresh) $('replyText').value = draft;
});
