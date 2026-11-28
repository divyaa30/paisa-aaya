// Test records. In a real launch these would come from the scheme's public
// payment records through a district partner. Everything here is made up.
//
// `relative` is the name used to tell apart two workers with the same name:
// a husband or a father, as on the job card. `match` lists spellings the
// understanding should accept; other scripts are matched by transliteration.

export const WORKERS = [
  {
    id: 'w1',
    gender: 'f',
    name: { hi: 'कमला देवी', bn: 'কমলা দেবী', en: 'Kamla Devi' },
    firstName: ['kamla', 'kamala', 'कमला', 'কমলা'],
    relative: { rel: 'husband', hi: 'रमेश', bn: 'রমেশ', en: 'Ramesh', match: ['ramesh', 'रमेश', 'রমেশ'] },
    village: { hi: 'बरवाडीह', bn: 'বরওয়াডিহ', en: 'Barwadih', match: ['barwadih', 'बरवाडीह', 'বরওয়াডিহ', 'বারওয়াডি'] },
    jobCard: 'JH-03-008-012-001/4412',
    worksite: { hi: 'तालाब खुदाई', bn: 'পুকুর খোঁড়া', en: 'pond digging', match: ['talab', 'pond', 'तालाब', 'পুকুর', 'পুকুরে'] },
    days: 6,
    amount: 1800,
    status: 'PENDING',
    pendingDays: 22,
  },
  {
    id: 'w2',
    gender: 'f',
    name: { hi: 'कमला देवी', bn: 'কমলা দেবী', en: 'Kamla Devi' },
    firstName: ['kamla', 'kamala', 'कमला', 'কমলা'],
    relative: { rel: 'husband', hi: 'सुरेश', bn: 'সুরেশ', en: 'Suresh', match: ['suresh', 'सुरेश', 'সুরেশ'] },
    village: { hi: 'बरवाडीह', bn: 'বরওয়াডিহ', en: 'Barwadih', match: ['barwadih', 'बरवाडीह', 'বরওয়াডিহ', 'বারওয়াডি'] },
    jobCard: 'JH-03-008-012-002/7730',
    worksite: { hi: 'सड़क निर्माण', bn: 'রাস্তা তৈরি', en: 'road work', match: ['sadak', 'road', 'सड़क', 'सडक', 'রাস্তা'] },
    days: 4,
    amount: 1200,
    status: 'PAID',
    paidOn: { hi: '10 नवंबर', bn: '১০ নভেম্বর', en: '10 November' },
    bank: { hi: 'स्टेट बैंक', bn: 'স্টেট ব্যাংক', en: 'State Bank' },
  },
  {
    id: 'w3',
    gender: 'f',
    name: { hi: 'फूलमती', bn: 'ফুলমতী', en: 'Phoolmati' },
    firstName: ['phoolmati', 'fulmati', 'फूलमती', 'ফুলমতী'],
    relative: { rel: 'husband', hi: 'मोहन', bn: 'মোহন', en: 'Mohan', match: ['mohan', 'मोहन', 'মোহন'] },
    village: { hi: 'रामपुर', bn: 'রামপুর', en: 'Rampur', match: ['rampur', 'रामपुर', 'রামপুর'] },
    jobCard: 'JH-03-008-015-004/2981',
    worksite: { hi: 'तालाब खुदाई', bn: 'পুকুর খোঁড়া', en: 'pond digging', match: ['talab', 'pond', 'तालाब', 'পুকুর', 'পুকুরে'] },
    days: 7,
    amount: 2100,
    status: 'REJECTED',
    reason: {
      hi: 'आधार बैंक खाते से जुड़ा नहीं है',
      bn: 'আধার ব্যাংক অ্যাকাউন্টের সঙ্গে যুক্ত নয়',
      en: 'Aadhaar is not linked to the bank account',
      fix: {
        hi: 'पासबुक और आधार लेकर बैंक जाइए।',
        bn: 'পাসবই আর আধার নিয়ে ব্যাংকে যান।',
        en: 'Take your passbook and Aadhaar to the bank.',
      },
    },
  },
  {
    id: 'w6',
    gender: 'm',
    name: { hi: 'रामू', bn: 'রামু', en: 'Ramu' },
    firstName: ['ramu', 'रामू', 'রামু'],
    relative: { rel: 'father', hi: 'किशन', bn: 'কিষণ', en: 'Kishan', match: ['kishan', 'किशन', 'কিষণ'] },
    village: { hi: 'रामपुर', bn: 'রামপুর', en: 'Rampur', match: ['rampur', 'रामपुर', 'রামপুর'] },
    jobCard: 'JH-03-008-015-011/3307',
    worksite: { hi: 'सड़क निर्माण', bn: 'রাস্তা তৈরি', en: 'road work', match: ['sadak', 'road', 'सड़क', 'सडक', 'রাস্তা'] },
    days: 10,
    amount: 3000,
    status: 'PENDING',
    pendingDays: 18,
  },
  // Extra workers who only appear in the office's sample complaints.
  {
    id: 'w4',
    gender: 'f',
    name: { hi: 'सुनीता', bn: 'সুনীতা', en: 'Sunita' },
    firstName: ['sunita', 'सुनीता'],
    relative: { rel: 'husband', hi: 'राजू', bn: 'রাজু', en: 'Raju', match: ['raju', 'राजू'] },
    village: { hi: 'रामपुर', bn: 'রামপুর', en: 'Rampur', match: ['rampur', 'रामपुर'] },
    jobCard: 'JH-03-008-015-009/5530',
    worksite: { hi: 'मेड़बंदी', bn: 'আল বাঁধা', en: 'field bunding', match: ['medbandi', 'मेड़बंदी'] },
    days: 5,
    amount: 1500,
    status: 'PENDING',
    pendingDays: 31,
  },
  {
    id: 'w5',
    gender: 'f',
    name: { hi: 'गीता देवी', bn: 'গীতা দেবী', en: 'Geeta Devi' },
    firstName: ['geeta', 'gita', 'गीता'],
    relative: { rel: 'husband', hi: 'श्याम', bn: 'শ্যাম', en: 'Shyam', match: ['shyam', 'श्याम'] },
    village: { hi: 'बरवाडीह', bn: 'বরওয়াডিহ', en: 'Barwadih', match: ['barwadih', 'बरवाडीह'] },
    jobCard: 'JH-03-008-012-017/6104',
    worksite: { hi: 'कुआँ निर्माण', bn: 'কুয়ো তৈরি', en: 'well construction', match: ['kuan', 'well', 'कुआँ'] },
    days: 8,
    amount: 2400,
    status: 'PENDING',
    pendingDays: 9,
  },
];

// Only these are reachable by voice in the demo; the others exist so the
// office dashboard looks like a real block, not an empty table.
export const VOICE_WORKERS = WORKERS.filter((w) => ['w1', 'w2', 'w3', 'w6'].includes(w.id));

export const BLOCK_OFFICE = { hi: 'ब्लॉक कार्यालय, बरवाडीह', en: 'Block office, Barwadih' };

export function workerById(id) {
  return WORKERS.find((w) => w.id === id) || null;
}

export function lastDigits(jobCard) {
  return jobCard.slice(-4).split('');
}
