// Every line the app says, in one place. `hi` is spoken and shown large;
// `en` is a small caption so judges and office staff can follow along.
// To add a language later, add another file with the same function names.

const digits = (arr) => arr.join(', ');
const rupees = (n) => n.toLocaleString('en-IN');

export const LINES = {
  greet: () => ({
    hi: 'नमस्ते। मैं पैसा आया हूँ। बताइए, मज़दूरी के पैसे को लेकर क्या परेशानी है?',
    en: 'Hello, I am Paisa Aaya. Tell me, what is the problem with your wages?',
  }),
  askNameVillage: () => ({
    hi: 'आपका नाम और गाँव बताइए।',
    en: 'Tell me your name and village.',
  }),
  askVillage: () => ({ hi: 'आपका गाँव बताइए।', en: 'Tell me your village.' }),
  askName: () => ({ hi: 'आपका नाम बताइए।', en: 'Tell me your name.' }),
  askHusband: (a, b) => ({
    hi: `इस नाम के दो जॉब कार्ड हैं। पति का नाम ${a} है या ${b}?`,
    en: `There are two job cards with this name. Is your husband's name ${a} or ${b}?`,
  }),
  confirm: (w, last4) => ({
    hi: `${w.name.hi}, गाँव ${w.village.hi}, जॉब कार्ड के आख़िरी अंक ${digits(last4)}। सही है?`,
    en: `${w.name.en}, village ${w.village.en}, job card ending ${digits(last4)}. Is that right?`,
  }),
  daysMismatch: (said, record) => ({
    hi: `आपने ${said} दिन कहा, रिकॉर्ड में ${record} दिन हैं। कौन सा सही है?`,
    en: `You said ${said} days, the record shows ${record}. Which is right?`,
  }),
  paid: (w) => ({
    hi: `आपके ${rupees(w.amount)} रुपये ${w.paidOn.hi} को ${w.bank.hi} के खाते में भेज दिए गए। क्या पैसा मिला?`,
    en: `Your ${rupees(w.amount)} rupees were sent to your ${w.bank.en} account on ${w.paidOn.en}. Did you get it?`,
  }),
  rejected: (w) => ({
    hi: `आपका ${rupees(w.amount)} रुपये का भुगतान रुक गया है, क्योंकि ${w.reason.hi}। ${w.reason.fix} क्या शिकायत दर्ज करूँ?`,
    en: `Your ${rupees(w.amount)} rupee payment was stopped because ${w.reason.en}. ${w.reason.fixEn} Shall I file a complaint?`,
  }),
  pending: (w) => ({
    hi: `आपका ${rupees(w.amount)} रुपये का भुगतान ${w.pendingDays} दिन से रुका है। क्या शिकायत दर्ज करूँ?`,
    en: `Your ${rupees(w.amount)} rupee payment has been stuck for ${w.pendingDays} days. Shall I file a complaint?`,
  }),
  askComplaint: () => ({ hi: 'क्या शिकायत दर्ज करूँ?', en: 'Shall I file a complaint?' }),
  filed: (id) => ({
    hi: `शिकायत ब्लॉक कार्यालय को भेज दी गई। आपका शिकायत नंबर ${digits(String(id).split(''))} है। पैसा आने पर हम आपको बताएँगे।`,
    en: `The complaint was sent to the block office. Your complaint number is ${digits(String(id).split(''))}. We will tell you when the money comes.`,
  }),
  moneyCame: (w) => ({
    hi: `${w.name.hi}, आपका पैसा आ गया।`,
    en: `${w.name.en}, your money has arrived.`,
  }),
  officeReply: (text) => ({
    hi: `ब्लॉक कार्यालय का जवाब: ${text}`,
    en: `Reply from the block office: ${text}`,
  }),
  thanks: () => ({ hi: 'ठीक है। धन्यवाद।', en: 'Okay. Thank you.' }),
  thanksPaid: () => ({ hi: 'बहुत अच्छा। धन्यवाद।', en: 'Very good. Thank you.' }),
  notWages: () => ({
    hi: 'अभी मैं सिर्फ़ मज़दूरी के भुगतान में मदद कर सकता हूँ। धन्यवाद।',
    en: 'Right now I can only help with wage payments. Thank you.',
  }),
  unclear: () => ({
    hi: 'आवाज़ साफ़ नहीं आई। फ़ोन मुँह के पास रखकर दोबारा बोलिए।',
    en: 'I could not hear clearly. Hold the phone near your mouth and speak again.',
  }),
  didYouSay: (text) => ({
    hi: `आपने कहा: "${text}"। सही है?`,
    en: `You said: "${text}". Is that right?`,
  }),
  nameNotFound: () => ({
    hi: 'नाम नहीं मिला। दोबारा नाम और गाँव बताइए।',
    en: 'Name not found. Tell me your name and village again.',
  }),
  noJobCard: () => ({
    hi: 'इस नाम का जॉब कार्ड नहीं मिला। मैं आपकी शिकायत बिना जाँच के दर्ज कर सकता हूँ। क्या शिकायत दर्ज करूँ?',
    en: 'No job card found for this name. I can file your complaint unverified. Shall I file it?',
  }),
  callLater: () => ({
    hi: 'माफ़ कीजिए। हम आपको बाद में कॉल करेंगे। धन्यवाद।',
    en: 'Sorry. We will call you back later. Thank you.',
  }),
  // Yes/no fallbacks after two unclear answers. Each ends the same way so the
  // worker learns the pattern.
  ynWages: () => ({
    hi: 'क्या आपकी मज़दूरी का पैसा नहीं आया? हाँ या ना बोलिए।',
    en: 'Have your wages not arrived? Say yes or no.',
  }),
  ynVillage: (v) => ({
    hi: `क्या आपका गाँव ${v.hi} है? हाँ या ना बोलिए।`,
    en: `Is your village ${v.en}? Say yes or no.`,
  }),
  ynName: (n) => ({
    hi: `क्या आपका नाम ${n.hi} है? हाँ या ना बोलिए।`,
    en: `Is your name ${n.en}? Say yes or no.`,
  }),
  ynHusband: (h) => ({
    hi: `क्या आपके पति का नाम ${h.hi} है? हाँ या ना बोलिए।`,
    en: `Is your husband's name ${h.en}? Say yes or no.`,
  }),
  ynGeneric: () => ({ hi: 'हाँ या ना बोलिए।', en: 'Say yes or no.' }),
  silence: () => ({
    hi: 'मैं सुन रहा हूँ। माइक का बटन दबाकर बोलिए।',
    en: 'I am listening. Press the mic button and speak.',
  }),
};
