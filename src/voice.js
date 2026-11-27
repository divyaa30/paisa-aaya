// Speaking and listening. Each input is an "ear" with the same shape:
//   ear.available, ear.listen() -> Promise<{ text, confidence } | null>, ear.stop()
// Today: the browser's own speech recognition. At the finale another ear
// (Wispr Flow's API, or a phone line) can be dropped in without touching the
// conversation code.

// ---------- speaking ----------
let hindiVoice = null;

function pickVoice() {
  const voices = window.speechSynthesis?.getVoices() || [];
  hindiVoice = voices.find((v) => v.lang === 'hi-IN' && /google/i.test(v.name))
    || voices.find((v) => v.lang?.toLowerCase().startsWith('hi'))
    || null;
  return hindiVoice;
}

export function voicesReady() {
  return new Promise((resolve) => {
    if (!window.speechSynthesis) return resolve(null);
    if (pickVoice()) return resolve(hindiVoice);
    window.speechSynthesis.addEventListener('voiceschanged', () => resolve(pickVoice()), { once: true });
    setTimeout(() => resolve(pickVoice()), 1500);
  });
}

export function hasHindiVoice() { return !!hindiVoice; }

export function speak(text, { rate = 0.9 } = {}) {
  return new Promise((resolve) => {
    if (!window.speechSynthesis) return resolve();
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'hi-IN';
    if (hindiVoice) u.voice = hindiVoice;
    u.rate = rate;
    // Long lines can stall in some browsers; never wait forever.
    const guard = setTimeout(resolve, 2000 + text.length * 120);
    u.onend = () => { clearTimeout(guard); resolve(); };
    u.onerror = () => { clearTimeout(guard); resolve(); };
    window.speechSynthesis.speak(u);
  });
}

export function stopSpeaking() { window.speechSynthesis?.cancel(); }

// ---------- listening: browser speech recognition ----------
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;

export function createBrowserEar({ lang = 'hi-IN' } = {}) {
  let rec = null;
  return {
    name: 'browser',
    available: !!Recognition && window.isSecureContext,
    listen() {
      return new Promise((resolve, reject) => {
        rec = new Recognition();
        rec.lang = lang;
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
