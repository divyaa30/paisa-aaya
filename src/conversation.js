// The conversation, as a small state machine. It knows nothing about screens
// or microphones: it gets text in and sends lines, cards and step numbers out
// through callbacks. That keeps it reusable for a phone-call (IVR) version later.

import { LINES } from './lines.js';
import { lastDigits } from './data.js';
import * as nlu from './nlu.js';

export const STEP = { PROBLEM: 1, IDENTIFY: 2, CONFIRM: 3, STATUS: 4, COMPLAINT: 5 };

const SUGGESTIONS = {
  PROBLEM: ['छह दिन तालाब पे काम किया, पेमेंट नहीं आया', 'majoori na aail', 'मेरा पैसा नहीं आया'],
  IDENTIFY: ['कमला देवी, बरवाडीह', 'फूलमती, रामपुर', 'Kamala, Barwadi', 'विमला, बरवाडीह'],
  HUSBAND: ['रमेश', 'सुरेश'],
  DAYS: ['छह दिन', 'चार दिन'],
  YESNO: ['हाँ', 'ना', 'जी नहीं'],
  FILED: ['दोबारा'],
  ENDED: [],
};

export class Conversation {
  constructor({ workers, onSay, onCard, onStep, onEnd, onFile }) {
    this.workers = workers;
    this.cb = { onSay, onCard, onStep, onEnd, onFile };
    this.reset();
  }

  reset() {
    this.state = 'IDLE';
    this.ctx = { idText: '', quote: [], unclear: 0, notFound: 0, asked: null, worker: null, candidates: [] };
    this.yn = null; // pending yes/no question: { onYes, onNo }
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
    if (this.yn) return SUGGESTIONS.YESNO;
    return SUGGESTIONS[this.state] || [];
  }

  // ---------- entry points ----------
  start() {
    this.reset();
    this.state = 'PROBLEM';
    this.step(STEP.PROBLEM);
    this.say(LINES.greet());
  }

  async handle(rawText, confidence = null) {
    const text = String(rawText || '').trim();
    if (this.state === 'IDLE') return this.start();
    if (this.state === 'ENDED') return;
    if (!text) return this.unclear();
    if (nlu.isStop(text)) return this.end(LINES.thanks());
    if (nlu.isRepeat(text) && this.lastLine) return this.say(this.lastLine);

    if (this.yn) return this.answerYesNo(text);

    if (confidence !== null && confidence < 0.5) return this.unclear();
    const openAnswer = ['PROBLEM', 'IDENTIFY'].includes(this.state);
    if (openAnswer && confidence !== null && confidence < 0.8) {
      return this.askYesNo(LINES.didYouSay(text), () => this.process(text), () => this.say(this.questionFor()));
    }
    return this.process(text);
  }

  // Updates pushed from the block office (via the store).
  notify(update) {
    if (!this.complaint || update.id !== this.complaint.id) return;
    if (update.type === 'paid') {
      this.card({ type: 'money', worker: this.ctx.worker, complaint: update.complaint });
      this.end(LINES.moneyCame(this.ctx.worker || { name: { hi: this.complaint.name.hi, en: this.complaint.name.en } }));
    } else if (update.type === 'reply') {
      this.say(LINES.officeReply(update.text), { listen: false });
    }
  }

  // ---------- yes/no machinery ----------
  askYesNo(line, onYes, onNo) {
    this.yn = { onYes, onNo, line };
    this.say(line);
  }

  answerYesNo(text) {
    const a = nlu.yesNo(text);
    if (!a) return this.unclear();
    const { onYes, onNo } = this.yn;
    this.yn = null;
    this.ctx.unclear = 0;
    return a === 'yes' ? onYes() : onNo();
  }

  unclear() {
    this.ctx.unclear += 1;
    if (this.ctx.unclear >= 3) return this.end(LINES.callLater());
    if (this.ctx.unclear === 2) return this.fallback();
    this.say(LINES.unclear());
  }

  // After two unclear answers, switch to questions answered with yes or no.
  fallback() {
    if (this.yn) return this.say(LINES.ynGeneric());
    switch (this.state) {
      case 'PROBLEM':
        return this.askYesNo(LINES.ynWages(), () => {
          this.ctx.quote.push('मज़दूरी का पैसा नहीं आया');
          this.goIdentify('');
        }, () => this.end(LINES.notWages()));
      case 'IDENTIFY':
        return this.startGuidedIdentify();
      case 'HUSBAND': {
        const [a, b] = this.ctx.candidates;
        return this.askYesNo(LINES.ynHusband(a.husband), () => this.chooseWorker(a), () => this.chooseWorker(b));
      }
      default:
        return this.say(LINES.ynGeneric());
    }
  }

  startGuidedIdentify() {
    const villages = [...new Map(this.workers.map((w) => [w.village.en, w.village])).values()];
    const known = this.ctx.villageHits?.[0]?.village;
    this.guided = [];
    const pushNames = (village) => {
      this.workers.filter((w) => w.village.en === village.en).forEach((w) => {
        if (!this.guided.some((g) => g.worker && g.worker.name.en === w.name.en && g.worker.village.en === w.village.en)) {
          this.guided.push({ line: LINES.ynName(w.name), worker: w });
        }
      });
    };
    if (known) pushNames(known);
    else villages.forEach((v) => this.guided.push({ line: LINES.ynVillage(v), village: v, pushNames }));
    this.nextGuess();
  }

  nextGuess() {
    const g = this.guided.shift();
    if (!g) return this.noJobCard();
    this.askYesNo(g.line, () => {
      if (g.village) { this.guided = []; g.pushNames(g.village); return this.nextGuess(); }
      const matches = this.workers.filter((w) => w.name.en === g.worker.name.en && w.village.en === g.worker.village.en);
      this.guided = [];
      if (matches.length > 1) return this.askHusband(matches);
      return this.chooseWorker(g.worker);
    }, () => this.nextGuess());
  }

  questionFor() {
    switch (this.state) {
      case 'PROBLEM': return LINES.greet();
      case 'IDENTIFY':
        if (this.ctx.asked === 'name') return LINES.askName();
        if (this.ctx.asked === 'village') return LINES.askVillage();
        return LINES.askNameVillage();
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
    if (!(nlu.mentionsWages(text) || nlu.saysNotReceived(text) || nlu.asksComplaint(text))) return this.unclear();
    this.ctx.quote.push(text);
    this.ctx.saidDays = nlu.parseDays(text);
    this.ctx.worksite = nlu.matchWorksite(text, this.workers);
    return this.goIdentify(text, { fromProblem: true });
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
      return this.say(LINES.askNameVillage());
    }
    if (!text) { this.ctx.asked = null; return this.say(LINES.askNameVillage()); }

    // Ask for the missing half once; after a failed search, don't loop.
    const firstTry = this.ctx.notFound === 0;
    if (nameHits.length && !villageHits.length && this.ctx.asked !== 'village' && firstTry) {
      this.ctx.idText = combined; this.ctx.asked = 'village';
      return this.say(LINES.askVillage());
    }
    if (villageHits.length && !nameHits.length && this.ctx.asked !== 'name' && firstTry) {
      this.ctx.idText = combined; this.ctx.asked = 'name';
      return this.say(LINES.askName());
    }
    return this.notFound();
  }

  notFound() {
    this.ctx.notFound += 1;
    this.ctx.idText = '';
    this.ctx.asked = null;
    if (this.ctx.notFound === 1) return this.say(LINES.nameNotFound());
    return this.noJobCard();
  }

  noJobCard() {
    this.state = 'ASK_COMPLAINT';
    this.ctx.worker = null;
    this.ctx.verified = false;
    this.step(STEP.STATUS);
    this.card({ type: 'unverified' });
    this.askYesNo(LINES.noJobCard(), () => this.file(), () => this.end(LINES.thanks()));
  }

  askHusband(candidates) {
    this.state = 'HUSBAND';
    this.ctx.candidates = candidates;
    this.say(LINES.askHusband(candidates[0].husband.hi, candidates[1].husband.hi));
  }

  onHusband(text) {
    const pick = this.ctx.candidates.find((w) => nlu.anyTokenMatches(text, w.husband.match));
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
    this.askYesNo(LINES.confirm(w, lastDigits(w.jobCard)), () => this.afterConfirm(), () => {
      this.ctx.worker = null;
      this.ctx.idText = '';
      this.ctx.asked = null;
      this.state = 'IDENTIFY';
      this.step(STEP.IDENTIFY);
      this.card(null);
      this.say(LINES.askNameVillage());
    });
  }

  afterConfirm() {
    const w = this.ctx.worker;
    if (this.ctx.saidDays && this.ctx.saidDays !== w.days) {
      this.state = 'DAYS';
      return this.say(LINES.daysMismatch(this.ctx.saidDays, w.days));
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
      return this.askYesNo(LINES.paid(w), () => this.end(LINES.thanksPaid()), () => {
        this.ctx.kind = 'PAID_NOT_RECEIVED';
        this.askYesNo(LINES.askComplaint(), () => this.file(), () => this.end(LINES.thanks()));
      });
    }
    this.ctx.kind = w.status;
    const line = w.status === 'REJECTED' ? LINES.rejected(w) : LINES.pending(w);
    return this.askYesNo(line, () => this.file(), () => this.end(LINES.thanks()));
  }

  async file() {
    const w = this.ctx.worker;
    const draft = {
      verified: !!w,
      kind: w ? (this.ctx.kind || w.status) : 'UNVERIFIED',
      workerId: w?.id || null,
      name: w ? w.name : { hi: '(नाम दर्ज नहीं)', en: '(name not recorded)' },
      husband: w?.husband || null,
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
    this.say(LINES.filed(complaint.id), { listen: false });
  }
}
