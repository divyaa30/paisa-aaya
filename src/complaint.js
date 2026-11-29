// Turns a filed complaint into a formal Hindi letter for the block office.

import { BLOCK_OFFICE } from './data.js';
import { LANGS } from './langs/index.js';

const rupees = (n) => (n ? `₹${Number(n).toLocaleString('en-IN')}` : '—');

export const KIND_LABEL = {
  PENDING: { hi: 'भुगतान लंबित', en: 'Payment pending' },
  REJECTED: { hi: 'भुगतान अस्वीकृत', en: 'Payment rejected' },
  PAID_NOT_RECEIVED: { hi: 'भेजा गया, पर मिला नहीं', en: 'Sent but not received' },
  UNVERIFIED: { hi: 'जॉब कार्ड नहीं मिला', en: 'Job card not found' },
};

export function formatDate(ts) {
  return new Date(ts).toLocaleDateString('hi-IN', { day: 'numeric', month: 'long', year: 'numeric' });
}

// "पत्नी रमेश", "पुत्र किशन": who the worker is, as written on the job card.
// Older complaints stored `husband` instead of `relative`.
export function relativeText(c) {
  const r = c.relative || (c.husband ? { ...c.husband, rel: 'husband' } : null);
  if (!r) return null;
  if (r.rel === 'father') return `${c.gender === 'm' ? 'पुत्र' : 'पुत्री'} ${r.hi}`;
  return `पत्नी ${r.hi}`;
}

export function complaintLetter(c) {
  const lines = [];
  lines.push('सेवा में,');
  lines.push(`कार्यक्रम अधिकारी, ${BLOCK_OFFICE.hi}`);
  lines.push('');
  lines.push(`विषय: मज़दूरी भुगतान के संबंध में शिकायत (शिकायत संख्या ${c.id})`);
  lines.push('');
  lines.push('महोदय/महोदया,');

  const details = [
    relativeText(c),
    c.village ? `गाँव ${c.village.hi}` : null,
    c.jobCard ? `जॉब कार्ड संख्या ${c.jobCard}` : 'जॉब कार्ड रिकॉर्ड में नहीं मिला',
  ].filter(Boolean).join(', ');

  let body = `निवेदन है कि मेरा नाम ${c.name.hi} है (${details})। `;
  if (c.worksite && c.days) body += `मैंने ${c.worksite.hi} के काम पर ${c.days} दिन मज़दूरी की। `;
  else if (c.days) body += `मैंने ${c.days} दिन मज़दूरी की। `;
  else body += 'मैंने योजना के अंतर्गत काम किया। ';

  if (c.kind === 'PENDING') body += `इसकी मज़दूरी ${rupees(c.amount)} ${c.overdueDays} दिन से नहीं मिली है।`;
  if (c.kind === 'REJECTED') body += `इसका ${rupees(c.amount)} का भुगतान अस्वीकृत हुआ है, कारण: ${c.reason?.hi || 'अज्ञात'}। कृपया बैंक खाते से आधार लिंक की स्थिति जाँचें और सक्रिय होते ही भुगतान दोबारा भेजें।`;
  if (c.kind === 'PAID_NOT_RECEIVED') body += `रिकॉर्ड के अनुसार ${rupees(c.amount)} भेजा गया है, पर यह पैसा मेरे खाते में नहीं आया।`;
  if (c.kind === 'UNVERIFIED') body += 'मेरी मज़दूरी का भुगतान नहीं हुआ है। कृपया मेरे जॉब कार्ड की जाँच भी करें।';
  if (c.recordDays && c.days && c.recordDays !== c.days) {
    body += ` मेरे अनुसार काम के दिन ${c.days} हैं, जबकि रिकॉर्ड में ${c.recordDays} दिन दर्ज हैं।`;
  }
  lines.push(body);
  lines.push('');
  if (c.quote) {
    const spoken = c.lang && c.lang !== 'hi' ? ` (${LANGS[c.lang]?.label || c.lang} में बोले गए)` : '';
    lines.push(`मेरे अपने शब्दों में${spoken}:`);
    lines.push(`"${c.quote}"`);
    lines.push('');
  }
  lines.push('कृपया जाँच करके जल्द से जल्द भुगतान कराने की कृपा करें और मुझे सूचित करें।');
  lines.push('');
  lines.push(`प्रार्थी: ${c.name.hi}`);
  lines.push(`दिनांक: ${formatDate(c.createdAt)}`);
  lines.push('');
  lines.push('यह शिकायत मौखिक रूप से "पैसा आया?" ऐप के ज़रिए दर्ज की गई।');
  return lines.join('\n');
}
