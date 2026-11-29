// Bengali (বাংলা), Jharkhand's second official language. Same shape as hi.js.
// Numbers are spoken and shown in Bengali digits.
// These lines were written for the prototype; have a native speaker review them before real use.

import { pick, spaced, bnNum, rupees, daysSince } from './util.js';

const p = (o) => pick(o, 'bn');
const n = (x) => bnNum(x);
const tk = (x) => bnNum(rupees(x));
const REL = { husband: 'স্বামী', father: 'বাবা' };
const REL_OF = { husband: 'স্বামীর', father: 'বাবার' };
const REL_EN = { husband: 'husband', father: 'father' };

const lines = {
  greet: () => ({
    text: 'নমস্কার। আমি পয়সা আয়া। বলুন, মজুরির টাকা নিয়ে কী সমস্যা?',
    en: 'Hello, I am Paisa Aaya. Tell me, what is the problem with your wages?',
  }),
  hello: () => ({ text: 'নমস্কার। বাংলায় কথা বলি।', en: "Hello. Let's talk in Bengali." }),
  askNameVillage: () => ({ text: 'আপনার নাম আর গ্রামের নাম বলুন।', en: 'Tell me your name and village.' }),
  askVillage: () => ({ text: 'আপনার গ্রামের নাম বলুন।', en: 'Tell me your village.' }),
  askName: () => ({ text: 'আপনার নাম বলুন।', en: 'Tell me your name.' }),
  askRelative: (a, b, rel = 'husband') => ({
    text: `এই নামে দুটো জব কার্ড আছে। আপনার ${REL_OF[rel]} নাম কি ${p(a)}, না ${p(b)}?`,
    en: `There are two job cards with this name. Is your ${REL_EN[rel]}'s name ${a.en} or ${b.en}?`,
  }),
  confirm: (w, last4) => ({
    text: `${p(w.name)}, গ্রাম ${p(w.village)}, জব কার্ডের শেষ সংখ্যা ${last4.map(n).join(', ')}। ঠিক আছে?`,
    en: `${w.name.en}, village ${w.village.en}, job card ending ${last4.join(', ')}. Is that right?`,
  }),
  daysMismatch: (said, record) => ({
    text: `আপনি ${n(said)} দিন বললেন, রেকর্ডে ${n(record)} দিন আছে। কোনটা ঠিক?`,
    en: `You said ${said} days, the record shows ${record}. Which is right?`,
  }),
  paid: (w) => ({
    text: `আপনার ${tk(w.amount)} টাকা ${p(w.paidOn)} তারিখে ${p(w.bank)}-এর অ্যাকাউন্টে পাঠানো হয়েছে। টাকা পেয়েছেন কি?`,
    en: `Your ${rupees(w.amount)} rupees were sent to your ${w.bank.en} account on ${w.paidOn.en}. Did you get it?`,
  }),
  rejected: (w) => ({
    text: `আপনার ${tk(w.amount)} টাকার পেমেন্ট আটকে গেছে, কারণ ${p(w.reason)}। ${p(w.reason.fix)} অভিযোগ দায়ের করব?`,
    en: `Your ${rupees(w.amount)} rupee payment was stopped because ${w.reason.en}. ${w.reason.fix.en} Shall I file a complaint?`,
  }),
  pending: (w) => ({
    text: `আপনার ${tk(w.amount)} টাকার পেমেন্ট ${n(w.pendingDays)} দিন ধরে আটকে আছে। অভিযোগ দায়ের করব?`,
    en: `Your ${rupees(w.amount)} rupee payment has been stuck for ${w.pendingDays} days. Shall I file a complaint?`,
  }),
  askComplaint: () => ({ text: 'অভিযোগ দায়ের করব?', en: 'Shall I file a complaint?' }),
  filed: (id, kind) => (kind === 'REJECTED' ? {
    text: `অভিযোগ ব্লক অফিসে পাঠানো হয়েছে। আপনার অভিযোগ নম্বর ${n(spaced(id))}। ব্যাংকে আধার যুক্ত করানোর কয়েক দিন পরে ব্লক অফিস টাকা আবার পাঠাতে পারবে। অবস্থা জানতে আপনার অভিযোগ নম্বর বলুন।`,
    en: `The complaint was sent to the block office. Your complaint number is ${spaced(id)}. A few days after you get Aadhaar linked at the bank, the block office can send the money again. Say your complaint number to hear the status.`,
  } : {
    text: `অভিযোগ ব্লক অফিসে পাঠানো হয়েছে। আপনার অভিযোগ নম্বর ${n(spaced(id))}। টাকা এলে আমরা আপনাকে জানাব।`,
    en: `The complaint was sent to the block office. Your complaint number is ${spaced(id)}. We will tell you when the money comes.`,
  }),
  moneyCame: (name) => ({ text: `${p(name)}, আপনার টাকা এসে গেছে।`, en: `${name.en}, your money has arrived.` }),
  officeReply: (text, textLang) => ({
    text: `ব্লক অফিসের উত্তর: ${text}`,
    en: `Reply from the block office: ${text}`,
    parts: [{ text: 'ব্লক অফিসের উত্তর:', lang: 'bn' }, { text, lang: textLang }],
  }),
  statusOpen: (c, lastReply, replyLang = 'hi') => {
    const d = daysSince(c.createdAt);
    const when = d === 0 ? 'আজ দায়ের হয়েছে' : `${n(d)} দিন আগে দায়ের হয়েছে`;
    const when_en = d === 0 ? 'was filed today' : `was filed ${d} days ago`;
    const main = `অভিযোগ নম্বর ${n(spaced(c.id))} ${when}, এখনও ব্লক অফিসে খোলা আছে।`;
    const reply = lastReply ? `অফিসের শেষ উত্তর: ${lastReply}` : '';
    return {
      text: reply ? `${main} ${reply}` : main,
      en: `Complaint ${spaced(c.id)} ${when_en} and is still open at the block office.${lastReply ? ` Last reply from the office: ${lastReply}` : ''}`,
      parts: lastReply ? [{ text: main, lang: 'bn' }, { text: 'অফিসের শেষ উত্তর:', lang: 'bn' }, { text: lastReply, lang: replyLang }] : undefined,
    };
  },
  statusPaid: (c) => ({
    text: `অভিযোগ নম্বর ${n(spaced(c.id))}-এর টাকা দেওয়া হয়ে গেছে।`,
    en: `Complaint ${spaced(c.id)} has been paid.`,
  }),
  complaintNotFound: (id) => ({
    text: `অভিযোগ নম্বর ${n(spaced(id))} পাওয়া গেল না। আপনার নাম আর গ্রামের নাম বলুন।`,
    en: `Complaint ${spaced(id)} was not found. Tell me your name and village.`,
  }),
  thanks: () => ({ text: 'ঠিক আছে। ধন্যবাদ।', en: 'Okay. Thank you.' }),
  thanksPaid: () => ({ text: 'খুব ভালো। ধন্যবাদ।', en: 'Very good. Thank you.' }),
  notWages: () => ({
    text: 'এখন আমি শুধু মজুরির টাকার ব্যাপারে সাহায্য করতে পারি। ধন্যবাদ।',
    en: 'Right now I can only help with wage payments. Thank you.',
  }),
  unclear: () => ({
    text: 'কথা পরিষ্কার শোনা গেল না। ফোন মুখের কাছে রেখে আবার বলুন।',
    en: 'I could not hear clearly. Hold the phone near your mouth and speak again.',
  }),
  didYouSay: (text) => ({ text: `আপনি বললেন: "${text}"। ঠিক আছে?`, en: `You said: "${text}". Is that right?` }),
  nameNotFound: () => ({
    text: 'নাম পাওয়া গেল না। আবার নাম আর গ্রামের নাম বলুন।',
    en: 'Name not found. Tell me your name and village again.',
  }),
  noJobCard: () => ({
    text: 'এই নামে কোনো জব কার্ড পাওয়া গেল না। আমি যাচাই ছাড়াই আপনার অভিযোগ দায়ের করতে পারি। অভিযোগ দায়ের করব?',
    en: 'No job card found for this name. I can file your complaint unverified. Shall I file it?',
  }),
  callLater: () => ({
    text: 'দুঃখিত। আমরা পরে আপনাকে ফোন করব। ধন্যবাদ।',
    en: 'Sorry. We will call you back later. Thank you.',
  }),
  ynWages: () => ({ text: 'আপনার মজুরির টাকা কি আসেনি? হ্যাঁ বা না বলুন।', en: 'Have your wages not arrived? Say yes or no.' }),
  ynVillage: (v) => ({ text: `আপনার গ্রাম কি ${p(v)}? হ্যাঁ বা না বলুন।`, en: `Is your village ${v.en}? Say yes or no.` }),
  ynName: (nm) => ({ text: `আপনার নাম কি ${p(nm)}? হ্যাঁ বা না বলুন।`, en: `Is your name ${nm.en}? Say yes or no.` }),
  ynRelative: (r) => ({
    text: `আপনার ${REL_OF[r.rel || 'husband']} নাম কি ${p(r)}? হ্যাঁ বা না বলুন।`,
    en: `Is your ${REL_EN[r.rel || 'husband']}'s name ${r.en}? Say yes or no.`,
  }),
  ynGeneric: () => ({ text: 'হ্যাঁ বা না বলুন।', en: 'Say yes or no.' }),
};

const ui = {
  intro: 'মজুরির টাকা এসেছে কি না, মুখে বলে জিজ্ঞেস করুন।',
  sub: 'মজুরির খবর আর অভিযোগ',
  steps: ['সমস্যা', 'পরিচয়', 'যাচাই', 'অবস্থা', 'অভিযোগ'],
  micStart: 'শুরু করতে চাপুন',
  micTap: 'বলার জন্য চাপুন',
  micSpeaking: 'বলছে…',
  micListening: 'শুনছে… বলুন',
  micFiled: 'অভিযোগ দায়ের হয়েছে',
  micNew: 'নতুন কথার জন্য চাপুন',
  micType: 'নিচে লিখুন',
  replay: '🔁 আবার শুনুন',
  heard: 'আপনি বললেন:',
  micDenied: 'মাইকের অনুমতি পাওয়া যায়নি। ব্রাউজারে মাইক চালু করুন, অথবা নিচে লিখুন।',
  noRecognition: 'এই ব্রাউজারে কথা চেনার ব্যবস্থা নেই। Chrome-এ খুলুন, অথবা নিচে লিখুন।',
  noVoice: 'এই ব্রাউজারে বাংলা কণ্ঠ পাওয়া যায়নি। উত্তর স্ক্রিনে দেখানো হবে।',
  typing: 'মাইক ছাড়া চেষ্টা করুন',
  typePlaceholder: 'যেমন: আমার টাকা আসেনি',
  send: 'পাঠান',
  restart: '↺ নতুন কথা',
  office: 'ব্লক অফিস →',
  install: '⬇ ইনস্টল',
  installIos: 'Safari-তে শেয়ার ⬆️ চাপুন, তারপর "Add to Home Screen" বেছে নিন।',
  jobCard: 'জব কার্ড',
  name: 'নাম',
  relation: REL,
  village: 'গ্রাম',
  card: 'কার্ড',
  paid: 'পাঠানো হয়েছে',
  rejected: 'পেমেন্ট আটকে গেছে',
  pending: 'পেমেন্ট বাকি',
  daysSince: (d) => `${n(d)} দিন ধরে`,
  daysWorked: (d) => `${n(d)} দিন`,
  unverified: 'জব কার্ড পাওয়া যায়নি',
  unverifiedDetail: 'অভিযোগ যাচাই ছাড়া দায়ের হবে',
  filed: 'অভিযোগ দায়ের হয়েছে',
  sentTo: 'ব্লক অফিসে পাঠানো হয়েছে',
  seeLetter: '📄 অভিযোগ দেখুন',
  print: '🖨️ প্রিন্ট / PDF',
  waiting: '⏳ অফিসের উত্তরের অপেক্ষা…',
  money: '🎉 টাকা এসে গেছে!',
  kinds: { PENDING: 'পেমেন্ট বাকি', REJECTED: 'পেমেন্ট বাতিল', PAID_NOT_RECEIVED: 'পাঠানো হয়েছে, কিন্তু পাওয়া যায়নি', UNVERIFIED: 'জব কার্ড পাওয়া যায়নি' },
  modeServer: '● সার্ভারের সঙ্গে যুক্ত',
  modeLocal: '● এই ব্রাউজারেই',
  openHint: (id) => `আপনার অভিযোগ ${n(id)} খোলা আছে।`,
  openHintBtn: '🔊 অবস্থা শুনুন',
  quoteWages: 'মজুরির টাকা আসেনি',
  repeatWord: 'আবার বলুন',
  stopWord: 'বন্ধ করুন',
};

const samples = {
  PROBLEM: ['ছয় দিন পুকুরে কাজ করেছি, টাকা আসেনি', 'আমার মজুরি পাইনি', 'আমার অভিযোগ ৪৭২১-এর কী হল?'],
  IDENTIFY: ['কমলা দেবী, বরওয়াডিহ', 'ফুলমতী, রামপুর', 'রামু, রামপুর'],
  DAYS: ['ছয় দিন', 'চার দিন'],
  YESNO: ['হ্যাঁ', 'না', 'হ্যাঁ, টাকা পাইনি, অভিযোগ করুন'],
};

const words = {
  wage: ['টাকা', 'টাকার', 'পয়সা', 'মজুরি', 'মজুরির', 'পেমেন্ট', 'বেতন', 'মাইনে', 'taka', 'mojuri'],
  notReceived: ['আসেনি', 'আসে নি', 'পাইনি', 'পাই নি', 'পাওয়া যায়নি', 'আটকে', 'আটকে আছে', 'আটকে গেছে', 'হয়নি',
    'asheni', 'paini'],
  yes: ['হ্যাঁ', 'হাঁ', 'হ্যা', 'হুঁ', 'ঠিক', 'ঠিক আছে', 'অবশ্যই', 'আচ্ছা'],
  no: ['না', 'নাহ', 'ভুল', 'নয়'],
  doIt: ['করুন', 'করে দিন', 'দায়ের করুন', 'করো'],
  refuse: ['করবেন না', 'কোরো না', 'দরকার নেই', 'লাগবে না'],
  repeat: ['আবার বলুন', 'আরেকবার বলুন', 'আবার বলো'],
  stop: ['বন্ধ করুন', 'বন্ধ করো', 'থামুন'],
  complaint: ['অভিযোগ', 'অভিযোগের', 'নালিশ', 'কমপ্লেন'],
  status: ['কী হল', 'কি হল', 'কী হয়েছে', 'কি হয়েছে', 'খবর কী', 'অবস্থা'],
  day: ['দিন'],
  week: ['সপ্তাহ', 'হপ্তা'],
  numbers: {
    0: ['শূন্য'], 1: ['এক'], 2: ['দুই', 'দু'], 3: ['তিন'], 4: ['চার'], 5: ['পাঁচ'], 6: ['ছয়', 'ছ'], 7: ['সাত'],
    8: ['আট'], 9: ['নয়'], 10: ['দশ'], 11: ['এগারো'], 12: ['বারো'], 13: ['তেরো'], 14: ['চোদ্দ', 'চৌদ্দ'],
    15: ['পনেরো'], 16: ['ষোলো'], 17: ['সতেরো'], 18: ['আঠারো'], 19: ['উনিশ'], 20: ['কুড়ি', 'বিশ'], 21: ['একুশ'],
    22: ['বাইশ'], 23: ['তেইশ'], 24: ['চব্বিশ'], 25: ['পঁচিশ'], 26: ['ছাব্বিশ'], 27: ['সাতাশ'], 28: ['আঠাশ'],
    29: ['ঊনত্রিশ'], 30: ['তিরিশ', 'ত্রিশ'], 31: ['একত্রিশ'],
  },
};

export default {
  code: 'bn', speech: 'bn-IN', label: 'বাংলা', english: 'Bengali', locale: 'bn-IN', lines, ui, samples, words,
};
