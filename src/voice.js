// Speaking and listening. Each input is an "ear" with the same shape:
//   ear.available, ear.listen() -> Promise<{ text, confidence } | null>, ear.stop()
// Today: the browser's own speech recognition. At the finale another ear
// (Wispr Flow's API, or a phone line) can be dropped in without touching the
// conversation code.

// ---------- speaking ----------
// One voice per language, picked from what this device has: a Google voice
// if there is one, otherwise any voice for that language.
const SPEECH = { hi: 'hi-IN', bn: 'bn-IN', en: 'en-IN' };
const chosen = {};

function pickVoices() {
  const voices = window.speechSynthesis?.getVoices() || [];
  for (const [code, bcp] of Object.entries(SPEECH)) {
    const base = bcp.slice(0, 2);
    chosen[code] = voices.find((v) => v.lang === bcp && /google/i.test(v.name))
      || voices.find((v) => v.lang === bcp)
      || voices.find((v) => v.lang?.replace('_', '-').toLowerCase().startsWith(base))
      || null;
  }
  return chosen;
}

export function voicesReady() {
  return new Promise((resolve) => {
    if (!window.speechSynthesis) return resolve(null);
    if (Object.values(pickVoices()).some(Boolean)) return resolve(chosen);
    window.speechSynthesis.addEventListener('voiceschanged', () => resolve(pickVoices()), { once: true });
    setTimeout(() => resolve(pickVoices()), 1500);
  });
}

export function hasVoice(code = 'hi') { return !!chosen[code]; }

export function speak(text, { rate = 0.9, lang = 'hi' } = {}) {
  return new Promise((resolve) => {
    if (!window.speechSynthesis || !text) return resolve();
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = SPEECH[lang] || lang;
    if (chosen[lang]) u.voice = chosen[lang];
    u.rate = rate;
    // Long lines can stall in some browsers; never wait forever.
    const guard = setTimeout(resolve, 2000 + text.length * 120);
    u.onend = () => { clearTimeout(guard); resolve(); };
    u.onerror = () => { clearTimeout(guard); resolve(); };
    window.speechSynthesis.speak(u);
  });
}

// A line may come in parts, each in its own language (an office reply typed in
// Hindi inside a Bengali sentence). Speaks them one after another.
export async function speakLine(line, lang) {
  for (const part of line.parts || [{ text: line.text, lang }]) await speak(part.text, { lang: part.lang || lang });
}

export function stopSpeaking() { window.speechSynthesis?.cancel(); }

// ---------- listening: browser speech recognition ----------
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;

export function createBrowserEar({ lang = 'hi' } = {}) {
  let rec = null;
  return {
    name: 'browser',
    available: !!Recognition && window.isSecureContext,
    lang,
    listen() {
      return new Promise((resolve, reject) => {
        rec = new Recognition();
        rec.lang = SPEECH[this.lang] || this.lang;
        rec.interimResults = false;
        rec.maxAlternatives = 1;
        rec.continuous = false; // stops by itself after a short silence
        let result = null;
        rec.onresult = (e) => {
          const alt = e.results[0][0];
          // Chrome reports 0 when it has no score; treat that as "unknown".
          result = { text: alt.transcript, confidence: alt.confidence || null };
        };
        rec.onerror = (e) => {
          if (e.error === 'no-speech' || e.error === 'aborted') return;
          reject(new Error(e.error));
        };
        rec.onend = () => resolve(result);
        rec.start();
      });
    },
    stop() { try { rec?.stop(); } catch { /* already stopped */ } },
  };
}
