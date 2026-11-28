// The languages the app can speak. To add one: copy hi.js, translate it, add it here,
// and add that language's names to data.js (optional: names in other scripts are
// matched through transliteration anyway).

import hi from './hi.js';
import bn from './bn.js';
import en from './en.js';

export { pick } from './util.js';

export const LANGS = { hi, bn, en };
export const LANG_ORDER = ['hi', 'bn', 'en'];
export const DEFAULT_LANG = 'hi';

export const lang = (code) => LANGS[code] || LANGS[DEFAULT_LANG];

// Which script most of the letters are in.
export function scriptOf(text) {
  const n = { hi: 0, bn: 0, latin: 0 };
  for (const ch of String(text || '')) {
    const c = ch.codePointAt(0);
    if (c >= 0x0900 && c <= 0x097f) n.hi++;
    else if (c >= 0x0980 && c <= 0x09ff) n.bn++;
    else if (/[a-z]/i.test(ch)) n.latin++;
  }
  const best = Object.entries(n).sort((a, b) => b[1] - a[1])[0];
  return best[1] ? best[0] : null;
}

// Roman letters can be English or Hinglish ("payment nahi aaya"), so only call
// it English when English words clearly outnumber Hinglish ones.
const EN_HINTS = new Set(['i', 'my', 'me', 'have', 'has', 'not', 'the', 'is', 'was', 'did', 'didn', 'haven', 'hasn',
  'got', 'come', 'came', 'received', 'wages', 'money', 'what', 'happened', 'to', 'on', 'worked', 'days', 'please', 'yet',
  'it', 'will', 'be', 'by', 'you', 'your', 'been', 'soon', 'today', 'tomorrow', 'week', 'bank', 'visit', 'office', 'and']);
const HINGLISH_HINTS = new Set(['nahi', 'nahin', 'aaya', 'aya', 'mera', 'meri', 'paisa', 'paise', 'haan', 'kiya', 'din',
  'kaam', 'naam', 'gaon', 'hai', 'ka', 'ki', 'ke', 'se', 'mila', 'majoori', 'na', 'ji', 'pe', 'kya', 'hua',
  'aap', 'aapka', 'aapki', 'jayega', 'jaega', 'gaya', 'ho', 'hoga', 'tak', 'kal', 'aaj', 'mil', 'jaiye', 'aaiye']);

export function detectLang(text) {
  const s = scriptOf(text);
  if (s === 'hi' || s === 'bn') return s;
  if (s !== 'latin') return null;
  const t = String(text).toLowerCase().split(/[^a-z]+/).filter(Boolean);
  const e = t.filter((w) => EN_HINTS.has(w)).length;
  const h = t.filter((w) => HINGLISH_HINTS.has(w)).length;
  return e >= 2 && e > h ? 'en' : null;
}

// Which voice should read a piece of text the office typed.
export function voiceFor(text, fallback = DEFAULT_LANG) {
  const s = scriptOf(text);
  if (s === 'latin') {
    // The office is writing, not a worker: Roman text is English unless it reads as Hinglish.
    const t = String(text).toLowerCase().split(/[^a-z]+/).filter(Boolean);
    const h = t.filter((w) => HINGLISH_HINTS.has(w)).length;
    return h > t.filter((w) => EN_HINTS.has(w)).length ? 'hi' : 'en';
  }
  return s || fallback;
}

// Every language's words, merged: a worker may mix languages, so the
// understanding listens for all of them whatever language is selected.
export const ALL_WORDS = (() => {
  const out = { numbers: {} };
  for (const l of Object.values(LANGS)) {
    for (const [k, v] of Object.entries(l.words)) {
      if (k === 'numbers') {
        for (const [num, forms] of Object.entries(v)) out.numbers[num] = [...(out.numbers[num] || []), ...forms];
      } else out[k] = [...(out[k] || []), ...v];
    }
  }
  return out;
})();
