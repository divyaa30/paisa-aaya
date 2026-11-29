// English (Indian English voice). Mostly so visitors who don't speak Hindi can
// try the whole flow; the captions in the other languages also come from here.

import { spaced, rupees, daysSince } from './util.js';

const REL = { husband: 'husband', father: 'father' };

const lines = {
  greet: () => ({ text: 'Hello, I am Paisa Aaya. Tell me, what is the problem with your wages?' }),
  hello: () => ({ text: "Hello. Let's talk in English." }),
  askNameVillage: () => ({ text: 'Tell me your name and village.' }),
  askVillage: () => ({ text: 'Tell me your village.' }),
  askName: () => ({ text: 'Tell me your name.' }),
  askRelative: (a, b, rel = 'husband') => ({
    text: `There are two job cards with this name. Is your ${REL[rel]}'s name ${a.en} or ${b.en}?`,
  }),
  confirm: (w, last4) => ({ text: `${w.name.en}, village ${w.village.en}, job card ending ${last4.join(', ')}. Is that right?` }),
  daysMismatch: (said, record) => ({ text: `You said ${said} days, the record shows ${record}. Which is right?` }),
  paid: (w) => ({ text: `Your ${rupees(w.amount)} rupees were sent to your ${w.bank.en} account on ${w.paidOn.en}. Did you get it?` }),
  rejected: (w) => ({
    text: `Your ${rupees(w.amount)} rupee payment was stopped because ${w.reason.en}. ${w.reason.fix.en} Shall I file a complaint?`,
  }),
  pending: (w) => ({ text: `Your ${rupees(w.amount)} rupee payment has been stuck for ${w.pendingDays} days. Shall I file a complaint?` }),
  askComplaint: () => ({ text: 'Shall I file a complaint?' }),
  filed: (id, kind) => ({
    text: kind === 'REJECTED'
      ? `The complaint was sent to the block office. Your complaint number is ${spaced(id)}. A few days after you get Aadhaar linked at the bank, the block office can send the money again. Say your complaint number to hear the status.`
      : `The complaint was sent to the block office. Your complaint number is ${spaced(id)}. We will tell you when the money comes.`,
  }),
  moneyCame: (name) => ({ text: `${name.en}, your money has arrived.` }),
  officeReply: (text, textLang) => ({
    text: `Reply from the block office: ${text}`,
    parts: [{ text: 'Reply from the block office:', lang: 'en' }, { text, lang: textLang }],
  }),
  statusOpen: (c, lastReply, replyLang = 'hi') => {
    const d = daysSince(c.createdAt);
    const main = `Complaint ${spaced(c.id)} ${d === 0 ? 'was filed today' : `was filed ${d} days ago`} and is still open at the block office.`;
    return {
      text: lastReply ? `${main} Last reply from the office: ${lastReply}` : main,
      parts: lastReply ? [{ text: main, lang: 'en' }, { text: 'Last reply from the office:', lang: 'en' }, { text: lastReply, lang: replyLang }] : undefined,
    };
  },
  statusPaid: (c) => ({ text: `Complaint ${spaced(c.id)} has been paid.` }),
  complaintNotFound: (id) => ({ text: `Complaint ${spaced(id)} was not found. Tell me your name and village.` }),
  thanks: () => ({ text: 'Okay. Thank you.' }),
  thanksPaid: () => ({ text: 'Very good. Thank you.' }),
  notWages: () => ({ text: 'Right now I can only help with wage payments. Thank you.' }),
  unclear: () => ({ text: 'I could not hear clearly. Hold the phone near your mouth and speak again.' }),
  didYouSay: (text) => ({ text: `You said: "${text}". Is that right?` }),
  nameNotFound: () => ({ text: 'Name not found. Tell me your name and village again.' }),
  noJobCard: () => ({ text: 'No job card found for this name. I can file your complaint unverified. Shall I file it?' }),
  callLater: () => ({ text: 'Sorry. We will call you back later. Thank you.' }),
  ynWages: () => ({ text: 'Have your wages not arrived? Say yes or no.' }),
  ynVillage: (v) => ({ text: `Is your village ${v.en}? Say yes or no.` }),
  ynName: (n) => ({ text: `Is your name ${n.en}? Say yes or no.` }),
  ynRelative: (r) => ({ text: `Is your ${REL[r.rel || 'husband']}'s name ${r.en}? Say yes or no.` }),
  ynGeneric: () => ({ text: 'Say yes or no.' }),
};
// English lines are their own caption.
for (const [k, fn] of Object.entries(lines)) lines[k] = (...a) => { const l = fn(...a); return { ...l, en: l.text }; };

const ui = {
  intro: 'Ask by voice whether your wages have been paid.',
  sub: 'Wage status and complaints',
  steps: ['Problem', 'Identity', 'Confirm', 'Status', 'Complaint'],
  micStart: 'Press to start',
  micTap: 'Press to speak',
  micSpeaking: 'Speaking…',
  micListening: 'Listening… speak now',
  micFiled: 'Complaint filed',
  micNew: 'Press for a new conversation',
  micType: 'Type below',
  replay: '🔁 Hear again',
  heard: 'You said:',
  micDenied: 'Microphone permission was denied. Allow it in the browser, or type below.',
  noRecognition: 'Speech recognition is not available here. Open in Chrome, or type below.',
  noVoice: 'No English voice found in this browser; replies are shown on screen.',
  typing: 'Try without a mic',
  typePlaceholder: 'e.g. my wages have not come',
  send: 'Send',
  restart: '↺ New conversation',
  office: 'Block office →',
  install: '⬇ Install',
  installIos: 'In Safari, tap Share ⬆️, then choose "Add to Home Screen".',
  jobCard: 'Job card',
  name: 'Name',
  relation: REL,
  village: 'Village',
  card: 'Card',
  paid: 'Paid',
  rejected: 'Rejected',
  pending: 'Pending',
  daysSince: (n) => `for ${n} days`,
  daysWorked: (n) => `${n} days`,
  unverified: 'No job card found',
  unverifiedDetail: 'The complaint will be filed unverified',
  filed: 'Complaint filed',
  sentTo: 'sent to the block office',
  seeLetter: '📄 See the complaint',
  print: '🖨️ Print / PDF',
  waiting: '⏳ Waiting for the office…',
  money: '🎉 Money has arrived!',
  kinds: { PENDING: 'Payment pending', REJECTED: 'Payment rejected', PAID_NOT_RECEIVED: 'Sent but not received', UNVERIFIED: 'Job card not found' },
  modeServer: '● Synced through the server',
  modeLocal: '● Saved in this browser only',
  openHint: (id) => `Your complaint ${id} is open.`,
  openHintBtn: '🔊 Hear its status',
  quoteWages: 'My wages have not arrived',
  repeatWord: 'repeat',
  stopWord: 'stop',
};

const samples = {
  PROBLEM: ['I worked six days on the pond, payment not received', 'my wages have not come', 'what happened to complaint 4721?'],
  IDENTIFY: ['Kamla Devi, Barwadih', 'Phoolmati, Rampur', 'Ramu, Rampur', 'Vimla, Barwadih'],
  DAYS: ['six days', 'four days'],
  YESNO: ['yes', 'no', 'yes, I did not get it, please file it'],
};

const words = {
  wage: ['wages', 'wage', 'payment', 'money', 'salary', 'pay'],
  notReceived: ['not received', 'not come', 'not came', 'not arrived', 'not paid', 'not got', 'did not get', 'didn t get',
    'haven t got', 'have not got', 'has not come', 'hasn t come', 'have not come', 'haven t come', 'stuck', 'never came'],
  yes: ['yes', 'yeah', 'yep', 'sure', 'correct', 'right', 'ok', 'okay', 'of course'],
  no: ['no', 'nope', 'wrong', 'not', 'don t'],
  doIt: ['file it', 'please file', 'go ahead', 'do it'],
  refuse: ['don t file', 'do not file', 'no need', 'not needed'],
  repeat: ['repeat', 'say again', 'say that again', 'pardon'],
  stop: ['stop', 'cancel'],
  complaint: ['complaint', 'complain', 'grievance'],
  status: ['status', 'what happened', 'any update', 'update on'],
  day: ['day', 'days'],
  week: ['week', 'weeks'],
  numbers: {
    0: ['zero'], 1: ['one'], 2: ['two'], 3: ['three'], 4: ['four'], 5: ['five'], 6: ['six'], 7: ['seven'], 8: ['eight'],
    9: ['nine'], 10: ['ten'], 11: ['eleven'], 12: ['twelve'], 13: ['thirteen'], 14: ['fourteen'], 15: ['fifteen'],
    16: ['sixteen'], 17: ['seventeen'], 18: ['eighteen'], 19: ['nineteen'], 20: ['twenty'], 30: ['thirty'],
  },
};

export default {
  code: 'en', speech: 'en-IN', label: 'English', english: 'English', locale: 'en-IN', lines, ui, samples, words,
};
