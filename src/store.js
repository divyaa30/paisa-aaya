// Where complaints live. Two interchangeable stores with the same methods:
//  - ServerStore: talks to server.py, so a phone and the office laptop share data.
//  - LocalStore: browser storage only, for a static live link or no server.
// At the finale, a real database or the scheme's grievance system can be a
// third store with the same methods, and nothing else has to change.

const FIRST_ID = 4721;
const DAY = 24 * 60 * 60 * 1000;

function fromSeed(seed) {
  const { ageDays, ...rest } = seed;
  const createdAt = Date.now() - ageDays * DAY;
  return { ...rest, status: 'OPEN', replies: [], createdAt, updatedAt: createdAt };
}

async function loadSeeds() {
  const res = await fetch(new URL('./seed-complaints.json', import.meta.url));
  return (await res.json()).map(fromSeed);
}

// ---------- server ----------
class ServerStore {
  constructor() { this.mode = 'server'; this.listeners = new Set(); this.timer = null; this.last = ''; }

  async call(path, body) {
    const res = await fetch(`/api${path}`, body === undefined ? {} : {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`Server error ${res.status}`);
    return res.json();
  }

  list() { return this.call('/complaints'); }
  create(draft) { return this.call('/complaints', draft).then((c) => { this.poll(); return c; }); }
  markPaid(id) { return this.call(`/complaints/${id}/paid`, {}).then(() => this.poll()); }
  reply(id, text) { return this.call(`/complaints/${id}/reply`, { text }).then(() => this.poll()); }
  reset() { return this.call('/reset', {}).then(() => this.poll()); }

  subscribe(fn) {
    this.listeners.add(fn);
    if (!this.timer) this.timer = setInterval(() => this.poll(), 1500);
    this.poll();
    return () => this.listeners.delete(fn);
  }

  async poll() {
    try {
      const list = await this.list();
      const sig = JSON.stringify(list);
      if (sig === this.last) return;
      this.last = sig;
      this.listeners.forEach((fn) => fn(list));
    } catch { /* server briefly away; try again next tick */ }
  }
}

// ---------- browser only ----------
const KEY = 'paisaAaya.complaints.v1';

class LocalStore {
  constructor() {
    this.mode = 'local';
    this.listeners = new Set();
    this.channel = 'BroadcastChannel' in window ? new BroadcastChannel('paisa-aaya') : null;
    const emit = () => this.list().then((l) => this.listeners.forEach((fn) => fn(l)));
    this.channel?.addEventListener('message', emit);
    window.addEventListener('storage', (e) => { if (e.key === KEY) emit(); });
  }

  read() { return JSON.parse(localStorage.getItem(KEY) || 'null'); }
  write(list) {
    localStorage.setItem(KEY, JSON.stringify(list));
    this.channel?.postMessage('changed');
    this.listeners.forEach((fn) => fn(list));
  }

  async list() {
    let list = this.read();
    if (!list) { list = await loadSeeds(); localStorage.setItem(KEY, JSON.stringify(list)); }
    return list;
  }

  async create(draft) {
    const list = await this.list();
    const id = Math.max(FIRST_ID - 1, ...list.map((c) => c.id)) + 1;
    const now = Date.now();
    const c = { ...draft, id, status: 'OPEN', replies: [], createdAt: now, updatedAt: now };
    this.write([...list, c]);
    return c;
  }

  async update(id, fn) {
    const list = await this.list();
    this.write(list.map((c) => (c.id === id ? { ...fn(c), updatedAt: Date.now() } : c)));
  }

  markPaid(id) { return this.update(id, (c) => ({ ...c, status: 'PAID' })); }
  reply(id, text) { return this.update(id, (c) => ({ ...c, replies: [...c.replies, { text, at: Date.now() }] })); }
  async reset() { localStorage.removeItem(KEY); this.write(await this.list()); }

  subscribe(fn) {
    this.listeners.add(fn);
    this.list().then(fn);
    return () => this.listeners.delete(fn);
  }
}

export async function createStore() {
  if (new URLSearchParams(location.search).get('store') === 'local') return new LocalStore();
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 1500);
    const res = await fetch('/api/health', { signal: ctrl.signal });
    clearTimeout(t);
    if (res.ok) return new ServerStore();
  } catch { /* no server: fall through */ }
  return new LocalStore();
}

// ---------- which complaints this phone filed ----------
// The phone remembers each complaint by its number AND the moment it was filed.
// Numbers start again at 4721 after "Reset demo", so a number alone could
// point at someone else's new complaint; the filing time tells them apart.
export function addToMemory(memory, c) {
  const rest = memory.filter((m) => m && m.id !== c.id);
  return [...rest, { id: c.id, createdAt: c.createdAt }].slice(-20);
}

export function rememberedIds(memory, list) {
  return (list || [])
    .filter((c) => memory.some((m) => m && m.id === c.id && m.createdAt === c.createdAt))
    .map((c) => c.id);
}

// Compares two lists and reports what the office changed on one complaint.
export function changesFor(id, before, after) {
  const a = before.find((c) => c.id === id);
  const b = after.find((c) => c.id === id);
  if (!a || !b) return [];
  const out = [];
  if (a.status !== 'PAID' && b.status === 'PAID') out.push({ type: 'paid', id, complaint: b });
  b.replies.slice(a.replies.length).forEach((r) => out.push({ type: 'reply', id, text: r.text }));
  return out;
}
