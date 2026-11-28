// Small helpers shared by the language files.

// Picks one language's text from a { hi, bn, en } object, falling back to Hindi.
export const pick = (o, code) => {
  if (o == null) return '';
  if (typeof o === 'string') return o;
  return o[code] ?? o.hi ?? o.en ?? '';
};

// "4721" -> "4, 7, 2, 1": spoken digit by digit so it can be written down.
export const spaced = (s) => String(s).split('').join(', ');

export const BN_DIGITS = '০১২৩৪৫৬৭৮৯';
export const bnNum = (s) => String(s).replace(/\d/g, (d) => BN_DIGITS[d]);

export const rupees = (n, locale = 'en-IN') => Number(n).toLocaleString(locale);

export const DAY_MS = 24 * 60 * 60 * 1000;
export const daysSince = (ts) => Math.max(0, Math.floor((Date.now() - ts) / DAY_MS));
