// Understanding what the worker said, with simple rules, no AI model and no keys.
// Speech recognition gives Devanagari; typing or Hinglish dictation gives Roman
// letters. Everything is turned into a rough Roman "skeleton" before matching,
// so "कमला", "Kamla" and "Kamala" all look the same.

// ---------- Devanagari to rough Roman ----------
const CONSONANTS = {
  क: 'k', ख: 'kh', ग: 'g', घ: 'gh', ङ: 'n', च: 'ch', छ: 'chh', ज: 'j', झ: 'jh', ञ: 'n',
  ट: 't', ठ: 'th', ड: 'd', ढ: 'dh', ण: 'n', त: 't', थ: 'th', द: 'd', ध: 'dh', न: 'n',
  प: 'p', फ: 'ph', ब: 'b', भ: 'bh', म: 'm', य: 'y', र: 'r', ल: 'l', व: 'v', श: 'sh',
  ष: 'sh', स: 's', ह: 'h', क़: 'k', ख़: 'kh', ग़: 'g', ज़: 'z', ड़: 'r', ढ़: 'rh', फ़: 'f',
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

export function devToRoman(input) {
  const s = input.normalize('NFC');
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

// ---------- Word lists (dialects included) ----------
const has = (text, list) => {
  const n = ` ${normalize(text)} `;
  return list.some((w) => n.includes(` ${normalize(w)} `));
};

const WAGE_WORDS = ['paisa', 'paise', 'payment', 'pement', 'majdoori', 'mazdoori', 'majoori', 'majuri',
  'pagar', 'talab', 'wages', 'wage', 'salary', 'mehnatana', 'paisaa', 'पैसा', 'पैसे', 'पेमेंट',
  'मज़दूरी', 'मजदूरी', 'मजूरी', 'पगार', 'भुगतान', 'bhugtan', 'rupaye', 'रुपये', 'रुपया'];
const NOT_RECEIVED = ['nahi aaya', 'nahin aaya', 'nahi aya', 'nai aaya', 'na aail', 'na ail', 'koni aayo',
  'nahi mila', 'nahin mila', 'nahi aayi', 'नहीं आया', 'नही आया', 'ना आइल', 'कोनी आयो', 'नहीं मिला',
  'not received', 'not come', 'नहीं आई', 'ruka', 'ruka hai', 'रुका', 'atka', 'अटका'];
const YES = ['haan', 'han', 'ha', 'haa', 'ji', 'ji haan', 'sahi', 'theek', 'thik', 'yes', 'ok', 'okay',
  'bilkul', 'हाँ', 'हां', 'हा', 'जी', 'सही', 'ठीक', 'बिल्कुल', 'कीजिए', 'karo', 'kar do', 'करो', 'कर दो'];
const NO = ['na', 'nahi', 'nahin', 'nai', 'galat', 'no', 'mat', 'ना', 'नहीं', 'नही', 'गलत', 'ग़लत', 'मत'];
const REPEAT = ['dobara', 'dubara', 'phir se', 'fir se', 'repeat', 'दोबारा', 'दुबारा', 'फिर से'];
const STOP = ['band karo', 'band kar do', 'ruko', 'stop', 'बंद करो', 'बंद कर दो', 'रुको'];
const COMPLAINT = ['shikayat', 'shikayat darj', 'complaint', 'शिकायत'];

const NUMBER_WORDS = {
  ek: 1, do: 2, teen: 3, tin: 3, char: 4, chaar: 4, paanch: 5, panch: 5, chhe: 6, chhah: 6, chah: 6, che: 6,
  saat: 7, sat: 7, aath: 8, ath: 8, nau: 9, das: 10, gyarah: 11, barah: 12, terah: 13, chaudah: 14, pandrah: 15,
  // as Devanagari number words come out of devToRoman
  eka: 1, teena: 3, chaara: 4, paancha: 5, chhaha: 6, chha: 6, saata: 7, aatha: 8, dasa: 10,
};

// ---------- Public helpers ----------
export function isRepeat(text) { return has(text, REPEAT); }
export function isStop(text) { return has(text, STOP); }

export function yesNo(text) {
  const n = normalize(text);
  if (!n) return null;
  // A "no" word wins: "ji nahi" and "theek nahi" both mean no.
  if (has(text, NO)) return 'no';
  if (has(text, YES)) return 'yes';
  return null;
}

export function mentionsWages(text) { return has(text, WAGE_WORDS); }
export function saysNotReceived(text) { return has(text, NOT_RECEIVED); }
export function asksComplaint(text) { return has(text, COMPLAINT); }

export function parseDays(text) {
  const t = tokens(text);
  for (let i = 0; i < t.length; i++) {
    const next = t[i + 1] || '';
    const isDayWord = /^din|^dina|^day/.test(next);
    const n = /^\d+$/.test(t[i]) ? Number(t[i]) : NUMBER_WORDS[t[i]];
    if (n && isDayWord) return n;
  }
  return null;
}

export function parseNumber(text) {
  for (const t of tokens(text)) {
    if (/^\d+$/.test(t)) return Number(t);
    if (NUMBER_WORDS[t]) return NUMBER_WORDS[t];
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
