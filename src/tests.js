// Runs in the browser: open /tests.html. Checks the understanding rules and
// walks full conversations, the same way a judge or a worker would.

import * as nlu from './nlu.js';
import { Conversation } from './conversation.js';
import { VOICE_WORKERS } from './data.js';
import { complaintLetter } from './complaint.js';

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
eq('days: "छह दिन तालाब पे"', nlu.parseDays('छह दिन तालाब पे काम किया'), 6);
eq('days: "6 दिन"', nlu.parseDays('6 दिन काम किया'), 6);
eq('days: "chhe din"', nlu.parseDays('chhe din kaam kiya'), 6);
eq('number: "चार दिन"', nlu.parseNumber('चार दिन'), 4);
check('repeat: दोबारा', nlu.isRepeat('दोबारा बोलो'));
check('stop: बंद करो', nlu.isStop('बंद करो'));

// ---------- whole conversations ----------
async function talk(turns) {
  const said = [];
  const cards = [];
  let filed = null;
  const c = new Conversation({
    workers: VOICE_WORKERS,
    onSay: (l) => said.push(l.hi),
    onCard: (x) => cards.push(x?.type),
    onStep: () => {},
    onEnd: () => {},
    onFile: async (d) => { filed = { ...d, id: 4721, createdAt: Date.now(), replies: [], status: 'OPEN' }; return filed; },
  });
  c.start();
  for (const t of turns) await c.handle(t, null);
  return { said, cards, filed, state: c.state, conv: c };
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
