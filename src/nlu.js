// Understanding what the worker said, with simple rules, no AI model and no keys.
// Speech recognition gives Devanagari; typing or Hinglish dictation gives Roman
// letters. Everything is turned into a rough Roman "skeleton" before matching,
// so "कमला", "Kamla" and "Kamala" all look the same. Bengali and other Indic
// scripts are first shifted onto Devanagari, so "কমলা" matches too.

import { ALL_WORDS } from './langs/index.js';

// ---------- Devanagari to rough Roman ----------
const CONSONANTS = {
  क: 'k', ख: 'kh', ग: 'g', घ: 'gh', ङ: 'n', च: 'ch', छ: 'chh', ज: 'j', झ: 'jh', ञ: 'n',
  ट: 't', ठ: 'th', ड: 'd', ढ: 'dh', ण: 'n', त: 't', थ: 'th', द: 'd', ध: 'dh', न: 'n',
  प: 'p', फ: 'ph', ब: 'b', भ: 'bh', म: 'm', य: 'y', र: 'r', ल: 'l', व: 'v', श: 'sh',
  ष: 'sh', स: 's', ह: 'h', क़: 'k', ख़: 'kh', ग़: 'g', ज़: 'z', ड़: 'r', ढ़: 'rh', फ़: 'f', य़: 'y',
};
const VOWELS = {
  अ: 'a', आ: 'aa', इ: 'i', ई: 'ee', उ: 'u', ऊ: 'oo', ए: 'e', ऐ: 'ai', ओ: 'o', औ: 'au', ऋ: 'ri',
};
const MATRAS = {
  'ा': 'aa', 'ि': 'i', 'ी': 'ee', 'ु': 'u', 'ू': 'oo', 'ृ': 'ri', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au',
};
const VIRAMA = '्';
const NUKTA = '़';
const NASAL = new Set(['ं', 'ँ']);

// Unicode lays out Bengali, Gurmukhi, Gujarati, Odia, Tamil, Telugu, Kannada and
// Malayalam in the same order as Devanagari, one block of 128 after another,
// so shifting a letter back to the Devanagari block gives its rough equivalent.
const INDIC_SPECIAL = { 'ৎ': 'त्' }; // Bengali khanda ta
export function toDevanagari(input) {
  let out = '';
  for (const ch of String(input).normalize('NFC')) {
    if (INDIC_SPECIAL[ch]) { out += INDIC_SPECIAL[ch]; continue; }
    const c = ch.codePointAt(0);
    if (c >= 0x0980 && c <= 0x0d7f && c !== 0x0964 && c !== 0x0965) out += String.fromCodePoint(0x0900 + (c % 0x80));
    else out += ch;
  }
  return out.normalize('NFC');
}

export function devToRoman(input) {
  const s = toDevanagari(input);
  let out = '';
  for (let i = 0; i < s.length; i++) {
    let ch = s[i];
    if (s[i + 1] === NUKTA) { ch += NUKTA; i++; }
    if (CONSONANTS[ch] !== undefined) {
      out += CONSONANTS[ch];
      const next = s[i + 1];
      if (next === VIRAMA) { i++; continue; }
      if (MATRAS[next] === undefined) out += 'a'; // inherent vowel
    } else if (MATRAS[ch] !== undefined) out += MATRAS[ch];
    else if (VOWELS[ch] !== undefined) out += VOWELS[ch];
    else if (NASAL.has(ch)) out += 'n';
    else if (ch === 'ः') out += 'h';
    else if (ch === '।') out += ' ';
    else if (/[०-९]/.test(ch)) out += String(ch.charCodeAt(0) - 0x0966);
    else out += ch;
  }
  return out;
}

// ---------- Normalising ----------
export function normalize(text) {
  return devToRoman(String(text || ''))
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Consonants only, with sounds that speech engines often swap merged together.
export function skeleton(word) {
  return normalize(word)
    .replace(/\s/g, '')
    .replace(/oy(?=a)/g, 'v') // Bengali writes the "w" sound as ওয়া: বরওয়াডিহ = Barwadih
    .replace(/chh/g, 'c').replace(/ch/g, 'c')
    .replace(/sh/g, 's').replace(/ph/g, 'f').replace(/w/g, 'v').replace(/z/g, 'j')
    .replace(/q/g, 'k').replace(/x/g, 'ks')
    .replace(/([bcdgjkpt])h/g, '$1') // aspirates: bh -> b, dh -> d, ...
    .replace(/[aeiouy]/g, '')
    .replace(/(.)\1+/g, '$1');
}

export function editDistance(a, b) {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
  }
  return dp[a.length][b.length];
}

// Short names must match closely ("Vimla" is not "Kamla"); longer ones may
// have one or two letters wrong ("Barwadi" is "Barwadih").
function allowedErrors(sk) {
  if (sk.length <= 3) return 0;
  if (sk.length <= 5) return 1;
  return 2;
}

export function wordMatches(spoken, candidates) {
  const s = skeleton(spoken);
  if (!s) return false;
  return candidates.some((c) => {
    const k = skeleton(c);
    return editDistance(s, k) <= allowedErrors(k);
  });
}

export function tokens(text) {
  return normalize(text).split(' ').filter(Boolean);
}

export function anyTokenMatches(text, candidates) {
  return tokens(text).some((t) => wordMatches(t, candidates));
}

// ---------- Word lists (all languages merged, see langs/) ----------
const norm = (list) => list.map((w) => normalize(w)).filter(Boolean);
const W = Object.fromEntries(Object.entries(ALL_WORDS).filter(([k]) => k !== 'numbers').map(([k, v]) => [k, norm(v)]));

const NUMBER_WORDS = {};
for (const [n, forms] of Object.entries(ALL_WORDS.numbers)) {
  for (const f of norm(forms)) NUMBER_WORDS[f] = Number(n);
}
// Devanagari number words also come out of devToRoman with a trailing inherent
// vowel ("छह" -> "chhaha"); speech engines and typists drop it, so allow both.
for (const [f, n] of Object.entries(NUMBER_WORDS)) {
  if (f.endsWith('a') && f.length > 2 && NUMBER_WORDS[f.slice(0, -1)] === undefined) NUMBER_WORDS[f.slice(0, -1)] = n;
}

const has = (text, list) => {
  const n = ` ${normalize(text)} `;
  return list.some((w) => n.includes(` ${w} `));
};

// Takes known phrases out of the text, so their words are not read on their own.
const without = (text, list) => {
  let n = ` ${normalize(text)} `;
  for (const w of list) n = n.split(` ${w} `).join(' ');
  return n.trim();
};

// ---------- Public helpers ----------
export function isRepeat(text) { return has(text, W.repeat); }
export function isStop(text) { return has(text, W.stop); }

// Yes or no, read in the light of what was asked:
//  - 'action'      "Shall I file a complaint?"  "हाँ, पैसा नहीं मिला, शिकायत करो" is a yes:
//                  "नहीं मिला" describes the problem, it doesn't refuse.
//  - 'received'    "Did you get the money?"     "नहीं मिला" is a no.
//  - 'notReceived' "Have your wages not come?"  "हाँ, नहीं आया" is a yes.
//  - otherwise     a "no" word wins: "ji nahi" and "theek nahi" both mean no.
export function yesNo(text, { kind } = {}) {
  let n = normalize(text);
  if (!n) return null;
  if (kind === 'received' && has(n, W.notReceived)) return 'no';
  if (kind === 'notReceived' && has(n, W.notReceived)) return 'yes';
  if (kind === 'action') {
    if (has(n, W.refuse)) return 'no';
    n = without(n, W.notReceived);
    if (has(n, W.doIt) && !has(n, W.no)) return 'yes';
    if (has(n, W.complaint) && !has(n, W.no)) return 'yes';
  }
  if (has(n, W.refuse)) return 'no';
  if (has(n, W.no)) return 'no';
  if (has(n, W.yes) || has(n, W.doIt)) return 'yes';
  return null;
}

export function mentionsWages(text) { return has(text, W.wage); }
export function saysNotReceived(text) { return has(text, W.notReceived); }
export function asksComplaint(text) { return has(text, W.complaint); }
export function asksStatus(text) { return has(text, W.status); }

const TENS = new Set([20, 30, 40, 50, 60, 70, 80, 90]);

// Number at position i, with English "twenty two" read as one number.
function numberAt(t, i) {
  const a = /^\d+$/.test(t[i]) ? Number(t[i]) : NUMBER_WORDS[t[i]];
  if (a === undefined) return null;
  const b = NUMBER_WORDS[t[i + 1]];
  if (TENS.has(a) && b > 0 && b < 10) return { n: a + b, len: 2 };
  return { n: a, len: 1 };
}

const isDay = (w) => /^(din|day)/.test(w) || W.day.includes(w);
const isWeek = (w) => W.week.includes(w);

export function parseDays(text) {
  const t = tokens(text);
  for (let i = 0; i < t.length; i++) {
    const num = numberAt(t, i);
    if (!num || !num.n) continue;
    const next = t[i + num.len] || '';
    if (isDay(next)) return num.n;
    if (isWeek(next)) return num.n * 7;
  }
  return null;
}

export function parseNumber(text) {
  const t = tokens(text);
  for (let i = 0; i < t.length; i++) {
    const num = numberAt(t, i);
    if (num) return isWeek(t[i + num.len] || '') ? num.n * 7 : num.n;
  }
  return null;
}

// A complaint number: "4721", or said digit by digit ("चार सात दो एक", "4 7 2 1").
// A number followed by a money word ("1800 रुपये", "2100 টাকা") is an amount, not a complaint number.
export function parseComplaintNumber(text) {
  const t = tokens(text);
  const isAmount = (i) => W.wage.includes(t[i + 1]) || ['rs', 'inr', 'rupees', 'rupee'].includes(t[i + 1]);
  const at = t.findIndex((x, i) => /^\d{4,6}$/.test(x) && !isAmount(i));
  if (at !== -1) return Number(t[at]);
  let run = '';
  for (const x of t) {
    const d = /^\d$/.test(x) ? Number(x) : NUMBER_WORDS[x];
    if (d !== undefined && d >= 0 && d <= 9) { run += d; if (run.length >= 4) return Number(run); } else run = '';
  }
  return null;
}

// Finds which known workers the words point to.
export function matchWorkers(text, workers) {
  const nameHits = workers.filter((w) => anyTokenMatches(text, w.firstName));
  const villageHits = workers.filter((w) => anyTokenMatches(text, w.village.match));
  return { nameHits, villageHits };
}

export function matchWorksite(text, workers) {
  const w = workers.find((x) => anyTokenMatches(text, x.worksite.match));
  return w ? w.worksite : null;
}
