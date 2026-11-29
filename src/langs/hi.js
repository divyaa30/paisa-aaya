// Hindi. Every line returns { text, en }: `text` is spoken and shown large,
// `en` is a small English caption so judges and office staff can follow along.
// Lines with `parts` are spoken in pieces, each in its own voice.

import { pick, spaced, rupees, daysSince } from './util.js';

const p = (o) => pick(o, 'hi');
const REL = { husband: 'पति', father: 'पिता' };
const REL_EN = { husband: 'husband', father: 'father' };

const lines = {
  greet: () => ({
    text: 'नमस्ते। मैं पैसा आया हूँ। बताइए, मज़दूरी के पैसे को लेकर क्या परेशानी है?',
    en: 'Hello, I am Paisa Aaya. Tell me, what is the problem with your wages?',
  }),
  hello: () => ({ text: 'नमस्ते। हिंदी में बात करते हैं।', en: "Hello. Let's talk in Hindi." }),
  askNameVillage: () => ({ text: 'आपका नाम और गाँव बताइए।', en: 'Tell me your name and village.' }),
  askVillage: () => ({ text: 'आपका गाँव बताइए।', en: 'Tell me your village.' }),
  askName: () => ({ text: 'आपका नाम बताइए।', en: 'Tell me your name.' }),
  askRelative: (a, b, rel = 'husband') => ({
    text: `इस नाम के दो जॉब कार्ड हैं। ${REL[rel]} का नाम ${p(a)} है या ${p(b)}?`,
    en: `There are two job cards with this name. Is your ${REL_EN[rel]}'s name ${a.en} or ${b.en}?`,
  }),
  confirm: (w, last4) => ({
    text: `${p(w.name)}, गाँव ${p(w.village)}, जॉब कार्ड के आख़िरी अंक ${last4.join(', ')}। सही है?`,
    en: `${w.name.en}, village ${w.village.en}, job card ending ${last4.join(', ')}. Is that right?`,
  }),
  daysMismatch: (said, record) => ({
    text: `आपने ${said} दिन कहा, रिकॉर्ड में ${record} दिन हैं। कौन सा सही है?`,
    en: `You said ${said} days, the record shows ${record}. Which is right?`,
  }),
  paid: (w) => ({
    text: `आपके ${rupees(w.amount)} रुपये ${p(w.paidOn)} को ${p(w.bank)} के खाते में भेज दिए गए। क्या पैसा मिला?`,
    en: `Your ${rupees(w.amount)} rupees were sent to your ${w.bank.en} account on ${w.paidOn.en}. Did you get it?`,
  }),
  rejected: (w) => ({
    text: `आपका ${rupees(w.amount)} रुपये का भुगतान रुक गया है, क्योंकि ${p(w.reason)}। ${p(w.reason.fix)} क्या शिकायत दर्ज करूँ?`,
    en: `Your ${rupees(w.amount)} rupee payment was stopped because ${w.reason.en}. ${w.reason.fix.en} Shall I file a complaint?`,
  }),
  pending: (w) => ({
    text: `आपका ${rupees(w.amount)} रुपये का भुगतान ${w.pendingDays} दिन से रुका है। क्या शिकायत दर्ज करूँ?`,
    en: `Your ${rupees(w.amount)} rupee payment has been stuck for ${w.pendingDays} days. Shall I file a complaint?`,
  }),
  askComplaint: () => ({ text: 'क्या शिकायत दर्ज करूँ?', en: 'Shall I file a complaint?' }),
  filed: (id, kind) => (kind === 'REJECTED' ? {
    text: `शिकायत ब्लॉक कार्यालय को भेज दी गई। आपका शिकायत नंबर ${spaced(id)} है। बैंक में आधार जुड़वाने के कुछ दिन बाद ब्लॉक कार्यालय पैसा दोबारा भेज सकेगा। स्थिति जानने के लिए अपना शिकायत नंबर बोलिए।`,
    en: `The complaint was sent to the block office. Your complaint number is ${spaced(id)}. A few days after you get Aadhaar linked at the bank, the block office can send the money again. Say your complaint number to hear the status.`,
  } : {
    text: `शिकायत ब्लॉक कार्यालय को भेज दी गई। आपका शिकायत नंबर ${spaced(id)} है। पैसा आने पर हम आपको बताएँगे।`,
    en: `The complaint was sent to the block office. Your complaint number is ${spaced(id)}. We will tell you when the money comes.`,
  }),
  moneyCame: (name) => ({ text: `${p(name)}, आपका पैसा आ गया।`, en: `${name.en}, your money has arrived.` }),
  officeReply: (text, textLang) => ({
    text: `ब्लॉक कार्यालय का जवाब: ${text}`,
    en: `Reply from the block office: ${text}`,
    parts: [{ text: 'ब्लॉक कार्यालय का जवाब:', lang: 'hi' }, { text, lang: textLang }],
  }),
  statusOpen: (c, lastReply, replyLang = 'hi') => {
    const d = daysSince(c.createdAt);
    const when = d === 0 ? 'आज दर्ज हुई' : `${d} दिन पहले दर्ज हुई`;
    const when_en = d === 0 ? 'was filed today' : `was filed ${d} days ago`;
    const main = `शिकायत नंबर ${spaced(c.id)} ${when} और अभी ब्लॉक कार्यालय में खुली है।`;
    const reply = lastReply ? `कार्यालय का आख़िरी जवाब: ${lastReply}` : '';
    return {
      text: reply ? `${main} ${reply}` : main,
      en: `Complaint ${spaced(c.id)} ${when_en} and is still open at the block office.${lastReply ? ` Last reply from the office: ${lastReply}` : ''}`,
      parts: lastReply ? [{ text: main, lang: 'hi' }, { text: 'कार्यालय का आख़िरी जवाब:', lang: 'hi' }, { text: lastReply, lang: replyLang }] : undefined,
    };
  },
  statusPaid: (c) => ({
    text: `शिकायत नंबर ${spaced(c.id)} का भुगतान हो गया है।`,
    en: `Complaint ${spaced(c.id)} has been paid.`,
  }),
  complaintNotFound: (id) => ({
    text: `शिकायत नंबर ${spaced(id)} नहीं मिला। आपका नाम और गाँव बताइए।`,
    en: `Complaint ${spaced(id)} was not found. Tell me your name and village.`,
  }),
  thanks: () => ({ text: 'ठीक है। धन्यवाद।', en: 'Okay. Thank you.' }),
  thanksPaid: () => ({ text: 'बहुत अच्छा। धन्यवाद।', en: 'Very good. Thank you.' }),
  notWages: () => ({
    text: 'अभी मैं सिर्फ़ मज़दूरी के भुगतान में मदद कर सकता हूँ। धन्यवाद।',
    en: 'Right now I can only help with wage payments. Thank you.',
  }),
  unclear: () => ({
    text: 'आवाज़ साफ़ नहीं आई। फ़ोन मुँह के पास रखकर दोबारा बोलिए।',
    en: 'I could not hear clearly. Hold the phone near your mouth and speak again.',
  }),
  didYouSay: (text) => ({ text: `आपने कहा: "${text}"। सही है?`, en: `You said: "${text}". Is that right?` }),
  nameNotFound: () => ({
    text: 'नाम नहीं मिला। दोबारा नाम और गाँव बताइए।',
    en: 'Name not found. Tell me your name and village again.',
  }),
  noJobCard: () => ({
    text: 'इस नाम का जॉब कार्ड नहीं मिला। मैं आपकी शिकायत बिना जाँच के दर्ज कर सकता हूँ। क्या शिकायत दर्ज करूँ?',
    en: 'No job card found for this name. I can file your complaint unverified. Shall I file it?',
  }),
  callLater: () => ({
    text: 'माफ़ कीजिए। हम आपको बाद में कॉल करेंगे। धन्यवाद।',
    en: 'Sorry. We will call you back later. Thank you.',
  }),
  // Yes/no fallbacks after two unclear answers. Each ends the same way so the
  // worker learns the pattern.
  ynWages: () => ({ text: 'क्या आपकी मज़दूरी का पैसा नहीं आया? हाँ या ना बोलिए।', en: 'Have your wages not arrived? Say yes or no.' }),
  ynVillage: (v) => ({ text: `क्या आपका गाँव ${p(v)} है? हाँ या ना बोलिए।`, en: `Is your village ${v.en}? Say yes or no.` }),
  ynName: (n) => ({ text: `क्या आपका नाम ${p(n)} है? हाँ या ना बोलिए।`, en: `Is your name ${n.en}? Say yes or no.` }),
  ynRelative: (r) => ({
    text: `क्या आपके ${REL[r.rel || 'husband']} का नाम ${p(r)} है? हाँ या ना बोलिए।`,
    en: `Is your ${REL_EN[r.rel || 'husband']}'s name ${r.en}? Say yes or no.`,
  }),
  ynGeneric: () => ({ text: 'हाँ या ना बोलिए।', en: 'Say yes or no.' }),
};

// Words that are not spoken lines: labels, buttons, hints.
const ui = {
  intro: 'मज़दूरी का पैसा आया या नहीं, बोलकर पूछिए।',
  sub: 'मज़दूरी की जानकारी और शिकायत',
  steps: ['समस्या', 'पहचान', 'पुष्टि', 'स्थिति', 'शिकायत'],
  micStart: 'शुरू करने के लिए दबाइए',
  micTap: 'बोलने के लिए दबाइए',
  micSpeaking: 'बोल रहा है…',
  micListening: 'सुन रहा है… बोलिए',
  micFiled: 'शिकायत दर्ज है',
  micNew: 'नई बातचीत के लिए दबाइए',
  micType: 'नीचे टाइप कीजिए',
  replay: '🔁 दोबारा सुनिए',
  heard: 'आपने कहा:',
  micDenied: 'माइक की अनुमति नहीं मिली। ब्राउज़र में माइक चालू करें, या नीचे टाइप करें।',
  noRecognition: 'इस ब्राउज़र में आवाज़ पहचान नहीं है। Chrome में खोलें, या नीचे टाइप करें।',
  noVoice: 'इस ब्राउज़र में हिंदी आवाज़ नहीं मिली। जवाब स्क्रीन पर दिखेंगे।',
  typing: 'बिना माइक के आज़माएँ',
  typePlaceholder: 'जैसे: मेरा पैसा नहीं आया',
  send: 'भेजें',
  restart: '↺ नई बातचीत',
  office: 'ब्लॉक कार्यालय →',
  install: '⬇ इंस्टॉल',
  installIos: 'Safari में शेयर ⬆️ दबाइए, फिर "Add to Home Screen" चुनिए।',
  jobCard: 'जॉब कार्ड',
  name: 'नाम',
  relation: REL,
  village: 'गाँव',
  card: 'कार्ड',
  paid: 'भेज दिया गया',
  rejected: 'भुगतान रुका',
  pending: 'भुगतान लंबित',
  daysSince: (n) => `${n} दिन से`,
  daysWorked: (n) => `${n} दिन`,
  unverified: 'जॉब कार्ड नहीं मिला',
  unverifiedDetail: 'शिकायत बिना जाँच के दर्ज होगी',
  filed: 'शिकायत दर्ज',
  sentTo: 'ब्लॉक कार्यालय को भेजी गई',
  seeLetter: '📄 शिकायत देखिए',
  print: '🖨️ प्रिंट / PDF',
  waiting: '⏳ कार्यालय के जवाब का इंतज़ार…',
  money: '🎉 पैसा आ गया!',
  kinds: { PENDING: 'भुगतान लंबित', REJECTED: 'भुगतान अस्वीकृत', PAID_NOT_RECEIVED: 'भेजा गया, पर मिला नहीं', UNVERIFIED: 'जॉब कार्ड नहीं मिला' },
  modeServer: '● सर्वर से जुड़ा',
  modeLocal: '● इसी ब्राउज़र में',
  openHint: (id) => `आपकी शिकायत ${id} खुली है।`,
  openHintBtn: '🔊 स्थिति सुनिए',
  quoteWages: 'मज़दूरी का पैसा नहीं आया',
  repeatWord: 'दोबारा',
  stopWord: 'बंद करो',
};

// Tap-to-try phrases for the typing panel; they go through the same understanding as speech.
const samples = {
  PROBLEM: ['छह दिन तालाब पे काम किया, पेमेंट नहीं आया', 'majoori na aail', 'मेरी शिकायत 4721 का क्या हुआ?'],
  IDENTIFY: ['कमला देवी, बरवाडीह', 'फूलमती, रामपुर', 'रामू, रामपुर', 'Kamala, Barwadi', 'विमला, बरवाडीह'],
  DAYS: ['छह दिन', 'चार दिन'],
  YESNO: ['हाँ', 'ना', 'हाँ, पैसा नहीं मिला, शिकायत करो'],
};

// Words the understanding listens for. Roman spellings cover Hinglish typing
// and dictation; dialect words (Bhojpuri, Marwari, Sadri) are mixed in.
const words = {
  wage: ['paisa', 'paise', 'payment', 'pement', 'majdoori', 'mazdoori', 'majoori', 'majuri', 'pagar', 'talab',
    'mehnatana', 'paisaa', 'पैसा', 'पैसे', 'पइसा', 'पेमेंट', 'मज़दूरी', 'मजदूरी', 'मजूरी', 'पगार', 'भुगतान', 'bhugtan',
    'rupaye', 'रुपये', 'रुपया'],
  notReceived: ['nahi aaya', 'nahin aaya', 'nahi aya', 'nai aaya', 'na aail', 'na ail', 'koni aayo', 'nahi mila',
    'nahin mila', 'nahi aayi', 'नहीं आया', 'नही आया', 'ना आइल', 'कोनी आयो', 'नहीं मिला', 'नहीं मिली', 'नहीं आई',
    'नहीं आए', 'ruka', 'ruka hai', 'रुका', 'atka', 'अटका'],
  yes: ['haan', 'han', 'ha', 'haa', 'haanji', 'hanji', 'ji', 'ji haan', 'sahi', 'theek', 'thik', 'bilkul', 'हाँ', 'हां',
    'हा', 'हांजी', 'हाँजी', 'जी', 'सही', 'ठीक', 'बिल्कुल', 'कीजिए'],
  no: ['na', 'nahi', 'nahin', 'nai', 'galat', 'mat', 'ना', 'नहीं', 'नही', 'गलत', 'ग़लत', 'मत'],
  // "Do it" and "don't" for questions that ask permission to act.
  doIt: ['karo', 'kar do', 'kar dijiye', 'darj karo', 'करो', 'कर दो', 'कर दीजिए', 'दर्ज करो', 'दर्ज कीजिए'],
  refuse: ['mat karo', 'nahi karna', 'zaroorat nahi', 'मत करो', 'मत कीजिए', 'नहीं करना', 'ज़रूरत नहीं', 'जरूरत नहीं'],
  repeat: ['dobara', 'dubara', 'phir se', 'fir se', 'दोबारा', 'दुबारा', 'फिर से'],
  stop: ['band karo', 'band kar do', 'ruko', 'बंद करो', 'बंद कर दो', 'रुको'],
  complaint: ['shikayat', 'shikayat darj', 'शिकायत'],
  status: ['kya hua', 'kahan tak', 'क्या हुआ', 'कहाँ तक', 'कहां तक', 'स्थिति'],
  day: ['din', 'दिन'],
  week: ['hafta', 'hafte', 'हफ्ता', 'हफ़्ता', 'हफ्ते', 'हफ़्ते', 'सप्ताह'],
  numbers: {
    0: ['shunya', 'शून्य'], 1: ['ek', 'एक'], 2: ['do', 'दो'], 3: ['teen', 'tin', 'तीन'], 4: ['char', 'chaar', 'चार'],
    5: ['paanch', 'panch', 'पाँच', 'पांच'], 6: ['chhe', 'chhah', 'chah', 'che', 'छह', 'छः', 'छे'],
    7: ['saat', 'sat', 'सात'], 8: ['aath', 'ath', 'आठ'], 9: ['nau', 'नौ'], 10: ['das', 'दस'],
    11: ['gyarah', 'ग्यारह'], 12: ['barah', 'बारह'], 13: ['terah', 'तेरह'], 14: ['chaudah', 'चौदह'],
    15: ['pandrah', 'पंद्रह', 'पन्द्रह'], 16: ['solah', 'सोलह'], 17: ['satrah', 'सत्रह'], 18: ['atharah', 'अठारह'],
    19: ['unnis', 'उन्नीस'], 20: ['bees', 'bis', 'बीस'], 21: ['ikkis', 'इक्कीस'], 22: ['bais', 'baees', 'बाईस'],
    23: ['teis', 'तेईस'], 24: ['chaubis', 'चौबीस'], 25: ['pachchis', 'pachis', 'पच्चीस'], 26: ['chhabbis', 'छब्बीस'],
    27: ['sattais', 'सत्ताईस'], 28: ['atthais', 'अट्ठाईस'], 29: ['untis', 'उनतीस'], 30: ['tees', 'तीस'],
    31: ['iktis', 'इकतीस'],
  },
};

export default {
  code: 'hi', speech: 'hi-IN', label: 'हिंदी', english: 'Hindi', locale: 'hi-IN', lines, ui, samples, words,
};
