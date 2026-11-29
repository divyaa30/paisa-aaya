// The conversation, as a small state machine. It knows nothing about screens
// or microphones: it gets text in and sends lines, cards and step numbers out
// through callbacks. That keeps it reusable for a phone-call (IVR) version later.

import { LANGS, DEFAULT_LANG, detectLang, pick, voiceFor } from './langs/index.js';
import { lastDigits } from './data.js';
import * as nlu from './nlu.js';

export const STEP = { PROBLEM: 1, IDENTIFY: 2, CONFIRM: 3, STATUS: 4, COMPLAINT: 5 };

export class Conversation {
  // onLookup(id) -> complaint | null, and myComplaints() -> [ids filed from this
  // phone] let the worker ask about a complaint she already filed.
  // onLang(code) is told when the language switches by itself.
  constructor({ workers, lang = DEFAULT_LANG, onSay, onCard, onStep, onEnd, onFile, onLookup, myComplaints, onLang }) {
    this.workers = workers;
    this.lang = LANGS[lang] ? lang : DEFAULT_LANG;
    this.cb = { onSay, onCard, onStep, onEnd, onFile, onLookup, myComplaints, onLang };
    this.reset();
  }

  get L() { return LANGS[this.lang].lines; }
  get ui() { return LANGS[this.lang].ui; }

  setLang(code) {
    if (LANGS[code]) this.lang = code;
  }

  reset() {
    this.state = 'IDLE';
    this.ctx = { idText: '', quote: [], unclear: 0, notFound: 0, asked: null, worker: null, candidates: [], turns: 0 };
    this.yn = null; // pending yes/no question: { onYes, onNo, kind }
    this.guided = []; // queue of yes/no guesses used after repeated failures
    this.lastLine = null;
    this.complaint = null;
  }

  // ---------- output helpers ----------
  say(line, opts = {}) {
    this.lastLine = line;
    this.cb.onSay?.(line, { listen: opts.listen !== false && this.state !== 'ENDED' });
  }
  card(c) { this.cb.onCard?.(c); }
  step(n) { this.cb.onStep?.(n); }
  end(line) {
    this.state = 'ENDED';
    this.yn = null;
    this.say(line, { listen: false });
    this.cb.onEnd?.();
  }

  suggestions() {
    const s = LANGS[this.lang].samples;
    if (this.yn) return s.YESNO;
    if (this.state === 'HUSBAND') return this.ctx.candidates.map((w) => pick(w.relative, this.lang));
    return s[this.state] || [];
  }

  // ---------- entry points ----------
  start() {
    this.reset();
    this.state = 'PROBLEM';
    this.step(STEP.PROBLEM);
    this.say(this.L.greet());
  }

  async handle(rawText, confidence = null) {
    const text = String(rawText || '').trim();
    if (this.state === 'IDLE') return this.start();
    if (this.state === 'ENDED') return;
    if (!text) return this.unclear();

    // On the first thing she says, follow her language if it's clearly another one.
    if (this.state === 'PROBLEM' && this.ctx.turns === 0) {
      const d = detectLang(text);
      if (d && d !== this.lang) { this.setLang(d); this.cb.onLang?.(d); }
    }
    this.ctx.turns += 1;

    if (nlu.isStop(text)) return this.end(this.L.thanks());
    if (nlu.isRepeat(text) && this.lastLine) return this.say(this.lastLine);

    if (this.yn) return this.answerYesNo(text);

    if (confidence !== null && confidence < 0.5) return this.unclear();
    const openAnswer = ['PROBLEM', 'IDENTIFY'].includes(this.state);
    if (openAnswer && confidence !== null && confidence < 0.8) {
      return this.askYesNo(this.L.didYouSay(text), () => this.process(text), () => this.say(this.questionFor()));
    }
    return this.process(text);
  }

  // Updates pushed from the block office (via the store).
  notify(update) {
    if (!this.complaint || update.id !== this.complaint.id) return;
    if (update.type === 'paid') {
      this.card({ type: 'money', worker: this.ctx.worker, complaint: update.complaint });
      this.end(this.L.moneyCame(this.ctx.worker?.name || this.complaint.name));
    } else if (update.type === 'reply') {
      this.say(this.L.officeReply(update.text, update.voice || 'hi'), { listen: false });
    }
  }

  // Reads out a complaint already filed, e.g. when she comes back to the app.
  reportComplaint(c) {
    if (this.state === 'IDLE' || this.state === 'ENDED') { this.reset(); }
    this.complaint = c;
    this.yn = null;
    this.step(STEP.COMPLAINT);
    this.card({ type: 'complaint', complaint: c });
    if (c.status === 'PAID') return this.end(this.L.statusPaid(c));
    this.state = 'FILED';
    const last = c.replies?.length ? c.replies[c.replies.length - 1].text : null;
    return this.say(this.L.statusOpen(c, last, last ? voiceFor(last) : undefined), { listen: false });
  }

  // ---------- yes/no machinery ----------
  // kind tells the understanding what a "no" word would mean here (see nlu.yesNo).
  askYesNo(line, onYes, onNo, kind) {
    this.yn = { onYes, onNo, line, kind };
    this.say(line);
  }

  answerYesNo(text) {
    const a = nlu.yesNo(text, { kind: this.yn.kind });
    if (!a) return this.unclear();
    const { onYes, onNo } = this.yn;
    this.yn = null;
    this.ctx.unclear = 0;
    return a === 'yes' ? onYes() : onNo();
  }

  unclear() {
    this.ctx.unclear += 1;
    if (this.ctx.unclear >= 3) return this.end(this.L.callLater());
    if (this.ctx.unclear === 2) return this.fallback();
    this.say(this.L.unclear());
  }

  // After two unclear answers, switch to questions answered with yes or no.
  fallback() {
    if (this.yn) return this.say(this.L.ynGeneric());
    switch (this.state) {
      case 'PROBLEM':
        return this.askYesNo(this.L.ynWages(), () => {
          this.ctx.quote.push(this.ui.quoteWages);
          this.goIdentify('');
        }, () => this.end(this.L.notWages()), 'notReceived');
      case 'IDENTIFY':
        return this.startGuidedIdentify();
      case 'HUSBAND': {
        const [a, b] = this.ctx.candidates;
        return this.askYesNo(this.L.ynRelative(a.relative), () => this.chooseWorker(a), () => this.chooseWorker(b));
      }
      default:
        return this.say(this.L.ynGeneric());
    }
  }

  startGuidedIdentify() {
    const villages = [...new Map(this.workers.map((w) => [w.village.en, w.village])).values()];
    const known = this.ctx.villageHits?.[0]?.village;
    this.guided = [];
    const pushNames = (village) => {
      this.workers.filter((w) => w.village.en === village.en).forEach((w) => {
        if (!this.guided.some((g) => g.worker && g.worker.name.en === w.name.en && g.worker.village.en === w.village.en)) {
          this.guided.push({ line: () => this.L.ynName(w.name), worker: w });
        }
      });
    };
    if (known) pushNames(known);
    else villages.forEach((v) => this.guided.push({ line: () => this.L.ynVillage(v), village: v, pushNames }));
    this.nextGuess();
  }

  nextGuess() {
    const g = this.guided.shift();
    if (!g) return this.noJobCard();
    this.askYesNo(g.line(), () => {
      if (g.village) { this.guided = []; g.pushNames(g.village); return this.nextGuess(); }
      const matches = this.workers.filter((w) => w.name.en === g.worker.name.en && w.village.en === g.worker.village.en);
      this.guided = [];
      if (matches.length > 1) return this.askHusband(matches);
      return this.chooseWorker(g.worker);
    }, () => this.nextGuess());
  }

  questionFor() {
    switch (this.state) {
      case 'PROBLEM': return this.L.greet();
      case 'IDENTIFY':
        if (this.ctx.asked === 'name') return this.L.askName();
        if (this.ctx.asked === 'village') return this.L.askVillage();
        return this.L.askNameVillage();
      default: return this.lastLine;
    }
  }

  // ---------- the main steps ----------
  async process(text) {
    switch (this.state) {
      case 'PROBLEM': return this.onProblem(text);
      case 'IDENTIFY': return this.goIdentify(text);
      case 'HUSBAND': return this.onHusband(text);
      case 'DAYS': return this.onDays(text);
      case 'ASK_COMPLAINT':
        if (nlu.asksComplaint(text)) return this.file();
        return this.unclear();
      case 'FILED': return this.say(this.lastLine);
      default: return this.unclear();
    }
  }

  onProblem(text) {
    if (this.checkStatus(text)) return;
    if (!(nlu.mentionsWages(text) || nlu.saysNotReceived(text) || nlu.asksComplaint(text))) return this.unclear();
    this.ctx.quote.push(text);
    this.ctx.saidDays = nlu.parseDays(text);
    this.ctx.worksite = nlu.matchWorksite(text, this.workers);
    return this.goIdentify(text, { fromProblem: true });
  }

  // "मेरी शिकायत 4721 का क्या हुआ?" Returns true if it handled the request.
  checkStatus(text) {
    // Only a status question ("क्या हुआ", "स्थिति") may end in "not found". The
    // word "शिकायत" alone is how many workers start a new complaint:
    // "मुझे शिकायत करनी है, 1800 रुपये नहीं आए" must go on to file it.
    const asking = nlu.asksStatus(text);
    const id = nlu.parseComplaintNumber(text);
    if (id) {
      const c = this.cb.onLookup?.(id);
      if (c) { this.reportComplaint(c); return true; }
      if (!asking) return false;
      this.state = 'IDENTIFY';
      this.ctx.asked = null;
      this.step(STEP.IDENTIFY);
      this.say(this.L.complaintNotFound(id));
      return true;
    }
    if (!nlu.asksStatus(text)) return false;
    // No number: use the last complaint filed from this phone, if any.
    const mine = this.cb.myComplaints?.() || [];
    for (let i = mine.length - 1; i >= 0; i--) {
      const c = this.cb.onLookup?.(mine[i]);
      if (c) { this.reportComplaint(c); return true; }
    }
    return false;
  }

  goIdentify(text, { fromProblem = false } = {}) {
    if (this.state !== 'IDENTIFY') {
      this.state = 'IDENTIFY';
      this.ctx.unclear = 0;
      this.step(STEP.IDENTIFY);
    }
    const combined = `${this.ctx.idText} ${text}`.trim();
    const { nameHits, villageHits } = nlu.matchWorkers(combined, this.workers);
    const both = nameHits.filter((w) => villageHits.includes(w));
    this.ctx.villageHits = villageHits;

    if (both.length === 1) return this.chooseWorker(both[0]);
    if (both.length > 1) return this.askHusband(both);

    if (fromProblem && !nameHits.length && !villageHits.length) {
      this.ctx.asked = null;
      return this.say(this.L.askNameVillage());
    }
    if (!text) { this.ctx.asked = null; return this.say(this.L.askNameVillage()); }

    // Ask for the missing half once; after a failed search, don't loop.
    const firstTry = this.ctx.notFound === 0;
    if (nameHits.length && !villageHits.length && this.ctx.asked !== 'village' && firstTry) {
      this.ctx.idText = combined; this.ctx.asked = 'village';
      return this.say(this.L.askVillage());
    }
    if (villageHits.length && !nameHits.length && this.ctx.asked !== 'name' && firstTry) {
      this.ctx.idText = combined; this.ctx.asked = 'name';
      return this.say(this.L.askName());
    }
    return this.notFound();
  }

  notFound() {
    this.ctx.notFound += 1;
    this.ctx.idText = '';
    this.ctx.asked = null;
    if (this.ctx.notFound === 1) return this.say(this.L.nameNotFound());
    return this.noJobCard();
  }

  noJobCard() {
    this.state = 'ASK_COMPLAINT';
    this.ctx.worker = null;
    this.ctx.verified = false;
    this.step(STEP.STATUS);
    this.card({ type: 'unverified' });
    this.askYesNo(this.L.noJobCard(), () => this.file(), () => this.end(this.L.thanks()), 'action');
  }

  askHusband(candidates) {
    this.state = 'HUSBAND';
    this.ctx.candidates = candidates;
    const [a, b] = candidates;
    this.say(this.L.askRelative(a.relative, b.relative, a.relative.rel));
  }

  onHusband(text) {
    const pick = this.ctx.candidates.find((w) => nlu.anyTokenMatches(text, w.relative.match));
    if (!pick) return this.unclear();
    return this.chooseWorker(pick);
  }

  chooseWorker(w) {
    this.ctx.worker = w;
    this.ctx.verified = true;
    this.ctx.unclear = 0;
    this.state = 'CONFIRM';
    this.step(STEP.CONFIRM);
    this.card({ type: 'jobcard', worker: w });
    this.askYesNo(this.L.confirm(w, lastDigits(w.jobCard)), () => this.afterConfirm(), () => {
      this.ctx.worker = null;
      this.ctx.idText = '';
      this.ctx.asked = null;
      this.state = 'IDENTIFY';
      this.step(STEP.IDENTIFY);
      this.card(null);
      this.say(this.L.askNameVillage());
    });
  }

  afterConfirm() {
    const w = this.ctx.worker;
    if (this.ctx.saidDays && this.ctx.saidDays !== w.days) {
      this.state = 'DAYS';
      return this.say(this.L.daysMismatch(this.ctx.saidDays, w.days));
    }
    this.ctx.claimDays = w.days;
    return this.showStatus();
  }

  onDays(text) {
    const n = nlu.parseNumber(text);
    if (!n) return this.unclear();
    this.ctx.claimDays = n;
    return this.showStatus();
  }

  showStatus() {
    const w = this.ctx.worker;
    this.state = 'ASK_COMPLAINT';
    this.ctx.unclear = 0;
    this.step(STEP.STATUS);
    this.card({ type: 'status', worker: w });
    if (w.status === 'PAID') {
      return this.askYesNo(this.L.paid(w), () => this.end(this.L.thanksPaid()), () => {
        this.ctx.kind = 'PAID_NOT_RECEIVED';
        this.askYesNo(this.L.askComplaint(), () => this.file(), () => this.end(this.L.thanks()), 'action');
      }, 'received');
    }
    this.ctx.kind = w.status;
    const line = w.status === 'REJECTED' ? this.L.rejected(w) : this.L.pending(w);
    return this.askYesNo(line, () => this.file(), () => this.end(this.L.thanks()), 'action');
  }

  async file() {
    const w = this.ctx.worker;
    const draft = {
      verified: !!w,
      kind: w ? (this.ctx.kind || w.status) : 'UNVERIFIED',
      lang: this.lang,
      workerId: w?.id || null,
      gender: w?.gender || null,
      name: w ? w.name : { hi: '(नाम दर्ज नहीं)', en: '(name not recorded)' },
      relative: w?.relative ? { rel: w.relative.rel, hi: w.relative.hi, en: w.relative.en } : null,
      village: w?.village || null,
      jobCard: w?.jobCard || null,
      worksite: this.ctx.worksite || w?.worksite || null,
      days: this.ctx.claimDays || this.ctx.saidDays || w?.days || null,
      recordDays: w?.days || null,
      amount: w?.amount || null,
      overdueDays: w?.pendingDays || null,
      reason: w?.reason || null,
      quote: this.ctx.quote.join(' … '),
    };
    const complaint = await this.cb.onFile(draft);
    this.complaint = complaint;
    this.state = 'FILED';
    this.step(STEP.COMPLAINT);
    this.card({ type: 'complaint', complaint });
    this.say(this.L.filed(complaint.id, complaint.kind), { listen: false });
  }
}
