// Test records. In a real launch these would come from the scheme's public
// payment records through a district partner. Everything here is made up.

export const WORKERS = [
  {
    id: 'w1',
    name: { hi: 'कमला देवी', en: 'Kamla Devi' },
    firstName: ['kamla', 'kamala', 'कमला'],
    husband: { hi: 'रमेश', en: 'Ramesh', match: ['ramesh', 'रमेश'] },
    village: { hi: 'बरवाडीह', en: 'Barwadih', match: ['barwadih', 'बरवाडीह'] },
    jobCard: 'JH-03-008-012-001/4412',
    worksite: { hi: 'तालाब खुदाई', en: 'pond digging', match: ['talab', 'pond', 'तालाब'] },
    days: 6,
    amount: 1800,
    status: 'PENDING',
    pendingDays: 22,
  },
  {
    id: 'w2',
    name: { hi: 'कमला देवी', en: 'Kamla Devi' },
    firstName: ['kamla', 'kamala', 'कमला'],
    husband: { hi: 'सुरेश', en: 'Suresh', match: ['suresh', 'सुरेश'] },
    village: { hi: 'बरवाडीह', en: 'Barwadih', match: ['barwadih', 'बरवाडीह'] },
    jobCard: 'JH-03-008-012-002/7730',
    worksite: { hi: 'सड़क निर्माण', en: 'road work', match: ['sadak', 'road', 'सड़क', 'सडक'] },
    days: 4,
    amount: 1200,
    status: 'PAID',
    paidOn: { hi: '10 नवंबर', en: '10 November' },
    bank: { hi: 'स्टेट बैंक', en: 'State Bank' },
  },
  {
    id: 'w3',
    name: { hi: 'फूलमती', en: 'Phoolmati' },
    firstName: ['phoolmati', 'fulmati', 'फूलमती'],
    husband: { hi: 'मोहन', en: 'Mohan', match: ['mohan', 'मोहन'] },
    village: { hi: 'रामपुर', en: 'Rampur', match: ['rampur', 'रामपुर'] },
    jobCard: 'JH-03-008-015-004/2981',
    worksite: { hi: 'तालाब खुदाई', en: 'pond digging', match: ['talab', 'pond', 'तालाब'] },
    days: 7,
    amount: 2100,
    status: 'REJECTED',
    reason: {
      hi: 'आधार बैंक खाते से जुड़ा नहीं है',
      en: 'Aadhaar is not linked to the bank account',
      fix: 'पासबुक और आधार लेकर बैंक जाइए।',
      fixEn: 'Take your passbook and Aadhaar to the bank.',
    },
  },
  // Extra workers who only appear in the office's sample complaints.
  {
    id: 'w4',
    name: { hi: 'सुनीता', en: 'Sunita' },
    firstName: ['sunita', 'सुनीता'],
    husband: { hi: 'राजू', en: 'Raju', match: ['raju', 'राजू'] },
    village: { hi: 'रामपुर', en: 'Rampur', match: ['rampur', 'रामपुर'] },
    jobCard: 'JH-03-008-015-009/5530',
    worksite: { hi: 'मेड़बंदी', en: 'field bunding', match: ['medbandi', 'मेड़बंदी'] },
    days: 5,
    amount: 1500,
    status: 'PENDING',
    pendingDays: 31,
  },
  {
    id: 'w5',
    name: { hi: 'गीता देवी', en: 'Geeta Devi' },
    firstName: ['geeta', 'gita', 'गीता'],
    husband: { hi: 'श्याम', en: 'Shyam', match: ['shyam', 'श्याम'] },
    village: { hi: 'बरवाडीह', en: 'Barwadih', match: ['barwadih', 'बरवाडीह'] },
    jobCard: 'JH-03-008-012-017/6104',
    worksite: { hi: 'कुआँ निर्माण', en: 'well construction', match: ['kuan', 'well', 'कुआँ'] },
    days: 8,
    amount: 2400,
    status: 'PENDING',
    pendingDays: 9,
  },
];

// Only these three are reachable by voice in the demo; the others exist so the
// office dashboard looks like a real block, not an empty table.
export const VOICE_WORKERS = WORKERS.filter((w) => ['w1', 'w2', 'w3'].includes(w.id));

export const BLOCK_OFFICE = { hi: 'ब्लॉक कार्यालय, बरवाडीह', en: 'Block office, Barwadih' };

export function workerById(id) {
  return WORKERS.find((w) => w.id === id) || null;
}

export function lastDigits(jobCard) {
  return jobCard.slice(-4).split('');
}
