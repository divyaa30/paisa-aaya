// Runs in the browser: open /tests.html. Checks the understanding rules and
// walks full conversations, the same way a judge or a worker would.

import * as nlu from './nlu.js';
import { Conversation } from './conversation.js';
import { VOICE_WORKERS } from './data.js';
import { complaintLetter } from './complaint.js';
import { detectLang, voiceFor } from './langs/index.js';
import { addToMemory, rememberedIds } from './store.js';

const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok: !!ok, detail });
const eq = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);

// ---------- understanding ----------
eq('Devanagari to Roman: कमला', nlu.normalize('कमला'), 'kamalaa');
eq('skeleton: Kamla = कमला', nlu.skeleton('Kamla'), nlu.skeleton('कमला'));
eq('skeleton: Barwadih = बरवाडीह', nlu.skeleton('Barwadih'), nlu.skeleton('बरवाडीह'));
eq('skeleton: Phoolmati = फूलमती', nlu.skeleton('Phoolmati'), nlu.skeleton('फूलमती'));
check('"Kamala" matches Kamla', nlu.wordMatches('Kamala', ['kamla']));
check('"Barwadi" matches Barwadih', nlu.wordMatches('Barwadi', ['barwadih']));
check('"Vimla" does not match Kamla', !nlu.wordMatches('Vimla', ['kamla', 'कमला']));
check('"विमला" does not match Kamla', !nlu.wordMatches('विमला', ['kamla', 'कमला']));
check('wages: "payment nahi aaya"', nlu.mentionsWages('payment nahi aaya'));
check('wages: "पेमेंट नहीं आया"', nlu.saysNotReceived('पेमेंट नहीं आया'));
check('dialect: "majoori na aail"', nlu.mentionsWages('majoori na aail') && nlu.saysNotReceived('majoori na aail'));
check('dialect: "पैसा कोनी आयो"', nlu.saysNotReceived('पैसा कोनी आयो'));
check('not wages: "बिजली का बिल"', !nlu.mentionsWages('बिजली का बिल ज़्यादा आया'));
eq('yes: हाँ', nlu.yesNo('हाँ'), 'yes');
eq('yes: "ji haan sahi hai"', nlu.yesNo('ji haan sahi hai'), 'yes');
eq('no: ना', nlu.yesNo('ना'), 'no');
eq('no: "जी नहीं"', nlu.yesNo('जी नहीं'), 'no');
eq('no: "galat hai"', nlu.yesNo('galat hai'), 'no');
eq('unclear yes/no: "शायद"', nlu.yesNo('शायद'), null);
eq('yes: हांजी', nlu.yesNo('हांजी'), 'yes');
// The bug: "नहीं मिला" describes the problem, it doesn't refuse the complaint.
eq('file? "हाँ, पैसा नहीं मिला, शिकायत करो"', nlu.yesNo('हाँ, पैसा नहीं मिला, शिकायत करो', { kind: 'action' }), 'yes');
eq('file? "पैसा नहीं मिला, शिकायत कर दो"', nlu.yesNo('पैसा नहीं मिला, शिकायत कर दो', { kind: 'action' }), 'yes');
eq('file? "शिकायत मत करो"', nlu.yesNo('शिकायत मत करो', { kind: 'action' }), 'no');
eq('file? "ना"', nlu.yesNo('ना', { kind: 'action' }), 'no');
eq('got it? "नहीं मिला"', nlu.yesNo('नहीं मिला', { kind: 'received' }), 'no');
eq('got it? "हाँ मिल गया"', nlu.yesNo('हाँ मिल गया', { kind: 'received' }), 'yes');
eq('not come? "हाँ, नहीं आया"', nlu.yesNo('हाँ, नहीं आया', { kind: 'notReceived' }), 'yes');
eq('Bengali yes: "হ্যাঁ"', nlu.yesNo('হ্যাঁ'), 'yes');
eq('Bengali no: "না"', nlu.yesNo('না'), 'no');
eq('Bengali "ঠিক নয়" is no', nlu.yesNo('ঠিক নয়'), 'no');
eq('Bengali file? "হ্যাঁ, টাকা পাইনি, অভিযোগ করুন"', nlu.yesNo('হ্যাঁ, টাকা পাইনি, অভিযোগ করুন', { kind: 'action' }), 'yes');
eq('English file? "yes, I did not get it, please file it"', nlu.yesNo('yes, I did not get it, please file it', { kind: 'action' }), 'yes');
eq('English "that is not right" is no', nlu.yesNo('that is not right'), 'no');
// ---------- other scripts and languages ----------
eq('skeleton: Bengali কমলা = कमला', nlu.skeleton('কমলা'), nlu.skeleton('कमला'));
check('Bengali "বারওয়াডি" matches Barwadih', nlu.wordMatches('বারওয়াডি', ['barwadih']));
check('Bengali "বরওয়াডিহ" matches बरवाडीह', nlu.wordMatches('বরওয়াডিহ', ['बरवाडीह']));
check('Bengali wages: "টাকা আসেনি"', nlu.mentionsWages('টাকা আসেনি') && nlu.saysNotReceived('টাকা আসেনি'));
check('English wages: "my wages have not come"', nlu.mentionsWages('my wages have not come') && nlu.saysNotReceived('my wages have not come'));
eq('detect: Bengali script', detectLang('আমার টাকা আসেনি'), 'bn');
eq('detect: Devanagari', detectLang('मेरा पैसा नहीं आया'), 'hi');
eq('detect: English', detectLang('my wages have not come'), 'en');
eq('detect: Hinglish stays put', detectLang('payment nahi aaya'), null);
eq('office reply voice: Hindi text', voiceFor('शुक्रवार तक आ जाएगा'), 'hi');
eq('office reply voice: English text', voiceFor('It will come by Friday'), 'en');
eq('office reply voice: Hinglish text', voiceFor('aapka paisa kal tak aa jayega'), 'hi');
eq('days: "छह दिन तालाब पे"', nlu.parseDays('छह दिन तालाब पे काम किया'), 6);
eq('days: "6 दिन"', nlu.parseDays('6 दिन काम किया'), 6);
eq('days: "chhe din"', nlu.parseDays('chhe din kaam kiya'), 6);
eq('number: "चार दिन"', nlu.parseNumber('चार दिन'), 4);
eq('days over 15: "बाईस दिन"', nlu.parseDays('बाईस दिन काम किया'), 22);
eq('days over 15: "bees din"', nlu.parseDays('bees din'), 20);
eq('weeks: "एक हफ्ता"', nlu.parseDays('एक हफ्ता काम किया'), 7);
eq('weeks: "दो हफ़्ते"', nlu.parseDays('दो हफ़्ते'), 14);
eq('English compound: "twenty two days"', nlu.parseDays('twenty two days'), 22);
eq('Bengali days: "ছয় দিন"', nlu.parseDays('ছয় দিন পুকুরে কাজ করেছি'), 6);
eq('Bengali digits: "৬ দিন"', nlu.parseDays('৬ দিন'), 6);
eq('complaint number: "4721"', nlu.parseComplaintNumber('शिकायत 4721 का क्या हुआ'), 4721);
eq('complaint number by digit: "चार सात दो एक"', nlu.parseComplaintNumber('चार सात दो एक'), 4721);
eq('complaint number: Bengali "৪৭২১"', nlu.parseComplaintNumber('অভিযোগ ৪৭২১'), 4721);
eq('not a complaint number: "छह दिन"', nlu.parseComplaintNumber('छह दिन'), null);
check('repeat: दोबारा', nlu.isRepeat('दोबारा बोलो'));
check('stop: बंद करो', nlu.isStop('बंद करो'));

// ---------- whole conversations ----------
async function talk(turns, { lang = 'hi', complaints = [] } = {}) {
  const said = [];
  const cards = [];
  let filed = null;
  const c = new Conversation({
    workers: VOICE_WORKERS,
    lang,
    onSay: (l) => said.push(l.text),
    onLookup: (id) => complaints.find((x) => x.id === id) || null,
    myComplaints: () => complaints.map((x) => x.id),
    onCard: (x) => cards.push(x?.type),
    onStep: () => {},
    onEnd: () => {},
    onFile: async (d) => { filed = { ...d, id: 4721, createdAt: Date.now(), replies: [], status: 'OPEN' }; return filed; },
  });
  c.start();
  for (const t of turns) await c.handle(t, null);
  return { said, cards, filed, state: c.state, conv: c, lang: c.lang };
}
const last = (r) => r.said[r.said.length - 1];

let r = await talk(['छह दिन तालाब पे काम किया, पेमेंट नहीं आया', 'कमला देवी, बरवाडीह', 'रमेश', 'हाँ', 'हाँ']);
check('Kamla (Ramesh): asks husband', r.said.some((s) => s.includes('रमेश है या सुरेश')));
check('Kamla (Ramesh): pending status read out', r.said.some((s) => s.includes('22 दिन से रुका')));
check('Kamla (Ramesh): complaint filed as 4721', r.filed?.id === 4721 && last(r).includes('4, 7, 2, 1'));
check('Kamla (Ramesh): her words quoted', r.filed?.quote.includes('पेमेंट नहीं आया'));
check('Kamla (Ramesh): letter has job card', complaintLetter(r.filed).includes('4412'));

r = await talk(['payment nahi aaya', 'Kamala Barwadi', 'suresh', 'haan', 'nahi', 'haan']);
check('Kamla (Suresh): paid, asks if received', r.said.some((s) => s.includes('10 नवंबर')));
check('Kamla (Suresh): paid-not-received complaint', r.filed?.kind === 'PAID_NOT_RECEIVED');

r = await talk(['मेरा पैसा नहीं आया', 'फूलमती', 'रामपुर', 'हाँ', 'हाँ']);
check('Phoolmati: asks village when only name given', r.said.some((s) => s.includes('आपका गाँव बताइए')));
check('Phoolmati: rejection reason spoken', r.said.some((s) => s.includes('आधार बैंक खाते से जुड़ा नहीं')));
check('Phoolmati: complaint filed', r.filed?.kind === 'REJECTED');
check('Phoolmati: told the office re-sends after the bank link', last(r).includes('दोबारा भेज सकेगा'));
check('Phoolmati: letter asks the office to re-send', complaintLetter(r.filed).includes('सक्रिय होते ही भुगतान दोबारा भेजें'));

r = await talk(['पैसा नहीं आया', 'विमला, बरवाडीह', 'विमला', 'विमला, बरवाडीह', 'हाँ']);
check('Unknown name: "naam nahi mila" first', r.said.some((s) => s.includes('नाम नहीं मिला')));
check('Unknown name: unverified complaint filed', r.filed?.kind === 'UNVERIFIED' && r.filed?.verified === false);

r = await talk(['छह दिन तालाब पे काम किया, पैसा नहीं आया', 'कमला, बरवाडीह', 'सुरेश', 'हाँ']);
check('Days mismatch is asked', last(r).includes('आपने 6 दिन कहा, रिकॉर्ड में 4 दिन'));

r = await talk(['उम्म', 'हम्म']);
check('Two unclear answers: yes/no fallback', last(r).includes('हाँ या ना बोलिए'));
r = await talk(['उम्म', 'हम्म', 'हाँ', 'कमला', 'बरवाडीह', 'रमेश', 'हाँ']);
check('Fallback "yes" continues to identify', r.said.some((s) => s.includes('22 दिन से रुका')));

r = await talk(['उम्म', 'हम्म', 'क्या']);
check('Three unclear answers: call back later', last(r).includes('बाद में कॉल') && r.state === 'ENDED');

r = await talk(['पैसा नहीं आया', 'दोबारा']);
check('"dobara" repeats the last line', r.said[r.said.length - 1] === r.said[r.said.length - 2]);

// The bug: a natural "yes, file it" used to end the call with nothing filed.
r = await talk(['पैसा नहीं आया', 'फूलमती रामपुर', 'हाँ', 'हाँ, पैसा नहीं मिला, शिकायत करो']);
check('"हाँ, पैसा नहीं मिला, शिकायत करो" files the complaint', r.filed?.kind === 'REJECTED');

r = await talk(['उम्म', 'हम्म', 'हाँ, नहीं आया', 'कमला बरवाडीह', 'रमेश', 'हाँ', 'हाँ']);
check('"wages not come?" answered "हाँ, नहीं आया" continues', r.filed?.kind === 'PENDING');

r = await talk(['पैसा नहीं आया', 'रामू, रामपुर', 'हाँ', 'हाँ']);
check('Male worker: filed', r.filed?.kind === 'PENDING' && r.filed?.gender === 'm');
check('Male worker: letter says पुत्र, not पत्नी', complaintLetter(r.filed).includes('पुत्र किशन') && !complaintLetter(r.filed).includes('पत्नी'));
check('Female worker: letter says पत्नी', complaintLetter((await talk(['पैसा नहीं आया', 'कमला बरवाडीह', 'रमेश', 'हाँ', 'हाँ'])).filed).includes('पत्नी रमेश'));

// Status of a complaint already filed
const old = { id: 4721, status: 'OPEN', kind: 'PENDING', name: { hi: 'कमला देवी', en: 'Kamla Devi' }, createdAt: Date.now() - 3 * 86400000, replies: [{ text: 'शुक्रवार तक आ जाएगा', at: Date.now() }] };
r = await talk(['मेरी शिकायत 4721 का क्या हुआ?'], { complaints: [old] });
check('Status by number: open, with days and last reply', last(r).includes('3 दिन पहले') && last(r).includes('शुक्रवार तक') && r.state === 'FILED');
r = await talk(['मेरी शिकायत का क्या हुआ?'], { complaints: [old] });
check('Status without number: uses the one filed from this phone', last(r).includes('4, 7, 2, 1'));
r = await talk(['शिकायत 9999 का क्या हुआ?'], { complaints: [old] });
check('Status: unknown number asks name and village', last(r).includes('नहीं मिला') && r.state === 'IDENTIFY');
r = await talk(['1800 रुपये नहीं आए', 'कमला बरवाडीह'], { complaints: [old] });
check('An amount is not taken as a complaint number', r.said.some((s) => s.includes('रमेश है या सुरेश')));
r = await talk(['what happened to complaint 4721?'], { lang: 'en', complaints: [{ ...old, status: 'PAID' }] });
check('Status: paid complaint, in English', last(r).includes('has been paid') && r.state === 'ENDED');

// Fix 1: "शिकायत" plus an amount starts a new complaint, it is not a status question.
r = await talk(['मुझे शिकायत करनी है, 1800 रुपये नहीं आए', 'कमला बरवाडीह', 'रमेश', 'हाँ', 'हाँ'], { complaints: [old] });
check('"शिकायत" + amount: no "complaint 1800 not found"', !r.said.some((s) => s.includes('1, 8, 0, 0')));
check('"शिकायत" + amount: goes on to file', r.filed?.kind === 'PENDING');
r = await talk(['मेरी शिकायत 4721 है, पैसा नहीं आया', 'कमला बरवाडीह'], { complaints: [] });
check('"शिकायत" + unknown number, no status question: no "not found"', !r.said.some((s) => s.includes('नहीं मिला')));
eq('Amount is not a complaint number: "4721 रुपये"', nlu.parseComplaintNumber('4721 रुपये नहीं आए'), null);
eq('Amount is not a complaint number: Bengali "২১০০ টাকা"', nlu.parseComplaintNumber('২১০০ টাকা আসেনি'), null);
eq('Complaint number still read: "शिकायत 4721 का क्या हुआ"', nlu.parseComplaintNumber('शिकायत 4721 का क्या हुआ'), 4721);

// Fix 2: after "Reset demo" numbers start again; the phone must not claim the new 4721.
const first = { id: 4721, createdAt: 1000 };
let memoryNow = addToMemory([], first);
eq('Phone remembers its own complaint', rememberedIds(memoryNow, [{ id: 4721, createdAt: 1000 }]), [4721]);
eq('After a reset, a new 4721 (filed later) is not "mine"', rememberedIds(memoryNow, [{ id: 4721, createdAt: 5000 }]), []);
memoryNow = addToMemory(memoryNow, { id: 4721, createdAt: 5000 });
eq('Filing 4721 again replaces the old memory', memoryNow, [{ id: 4721, createdAt: 5000 }]);

// Bengali, end to end
r = await talk(['ছয় দিন পুকুরে কাজ করেছি, টাকা আসেনি', 'কমলা দেবী, বরওয়াডিহ', 'রমেশ', 'হ্যাঁ', 'হ্যাঁ'], { lang: 'bn' });
check('Bengali: asks husband in Bengali', r.said.some((s) => s.includes('স্বামীর নাম কি রমেশ, না সুরেশ')));
check('Bengali: pending read out with Bengali digits', r.said.some((s) => s.includes('২২ দিন ধরে')));
check('Bengali: complaint filed, language recorded', r.filed?.kind === 'PENDING' && r.filed?.lang === 'bn');
check('Bengali: letter is Hindi, quotes her Bengali words', complaintLetter(r.filed).includes('বাংলা में बोले गए') && complaintLetter(r.filed).includes('টাকা আসেনি'));

// Switching language by what she says first
r = await talk(['আমার মজুরি পাইনি']);
check('Starts in Hindi, Bengali speech switches to Bengali', r.lang === 'bn' && last(r).includes('নাম আর গ্রামের নাম'));
r = await talk(['my wages have not come', 'Phoolmati, Rampur', 'yes', 'yes, please file it']);
check('English: switches and files', r.lang === 'en' && r.filed?.kind === 'REJECTED' && last(r).includes('complaint number is 4, 7, 2, 1'));
r = await talk(['payment nahi aaya']);
check('Hinglish stays in Hindi', r.lang === 'hi');

r = await talk(['बंद करो']);
check('"band karo" ends politely', last(r).includes('धन्यवाद') && r.state === 'ENDED');

r = await talk(['पैसा नहीं आया', 'कमला बरवाडीह', 'रमेश', 'हाँ', 'हाँ']);
r.conv.notify({ type: 'reply', id: 4721, text: 'शुक्रवार तक आ जाएगा' });
check('Office reply is read to the worker', last(r).includes('शुक्रवार तक आ जाएगा'));
r.conv.notify({ type: 'paid', id: 4721, complaint: r.filed });
check('Mark paid tells the worker', last(r).includes('आपका पैसा आ गया'));

// ---------- report ----------
const passed = results.filter((x) => x.ok).length;
document.getElementById('summary').textContent = `${passed} / ${results.length} passed`;
document.getElementById('summary').className = passed === results.length ? 'pass' : 'fail';
document.getElementById('list').innerHTML = results
  .map((x) => `<li class="${x.ok ? 'pass' : 'fail'}">${x.ok ? '✔' : '✘'} ${x.name}${x.ok ? '' : ` <small>${x.detail}</small>`}</li>`)
  .join('');
window.__testResults = { passed, total: results.length, failed: results.filter((x) => !x.ok) };
