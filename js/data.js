// Classes, New Jersey rules and renewal steps. Links and rules were checked on the date below.
// When anything here changes, also raise VERSION in sw.js.

export const CHECKED = '2026-12-23';
export const PHONE = '(973) 504-6430';
export const BOARD_EMAIL = 'NursingUpdates@dca.njoag.gov';
export const LICENSING = 'https://newjersey.mylicense.com/eGov/Login.aspx';
export const VERIFY = 'https://newjersey.mylicense.com/verification/';

export const TOPICS = {
  general: { label: 'General nursing' },
  opioid: { label: 'Prescription opioids' },
  bias: { label: 'Bias in perinatal care' },
  organ: { label: 'Organ and tissue donation' },
  eol: { label: 'End-of-life care' },
};

const CDC = 'https://www.cdc.gov/overdose-prevention/hcp/trainings/';

// hours: contact hours. flex: the most hours a by-the-lesson class can give.
// until: last day credit was offered. train: course number to search on CDC TRAIN.
// quiz: the practice questions that go with it.
export const COURSES = [
  { id: 'cdc4701', topic: 'opioid', hours: 1, title: 'CDC’s 2022 guideline for prescribing opioids for pain', train: 'WB4701R', by: 'CDC', until: '2027-04-30', url: CDC + 'guideline-for-prescribing-opioids-for-pain.html', quiz: 'opioids',
    note: 'A match for the opioid hour. The rule also names signs of abuse, addiction and diversion, so pair it with the half-hour opioid use disorder class.' },
  { id: 'cdc4664', topic: 'opioid', hours: .5, title: 'Assessing and addressing opioid use disorder', train: 'WB4664R', by: 'CDC', until: '2027-06-16', url: CDC + 'assessing-and-addressing-opioid-use-disorder-oud.html', quiz: 'addiction',
    note: 'Covers recognizing and treating opioid use disorder.' },
  { id: 'advbias', topic: 'bias', hours: 1, title: 'Implicit bias: maternal health (2026)', by: 'Advocate Health', until: '2028-12-31', url: 'https://ce.advocatehealth.org/node/96200', quiz: 'bias',
    note: 'Covers explicit and implicit bias in maternal care. Written for Illinois, so ask the New Jersey Board whether it satisfies this hour.' },
  { id: 'netceorgan', topic: 'organ', hours: 1, cost: '$15', title: 'Organ and tissue donation and recovery: the New Jersey requirement', by: 'NetCE', until: '2028-12-31', url: 'https://www.netce.com/course/overview/organ-and-tissue-donation-and-recovery-the-new-jersey-requirement/38554/3310', quiz: 'organ',
    note: 'Written for this New Jersey requirement.' },
  { id: 'primedeol', topic: 'eol', hours: 1, title: 'Navigating end-of-life care: palliative principles and practice', by: 'Pri-Med', url: 'https://www.pri-med.com/topic/nj-end-of-life-care-cme', quiz: 'eol',
    note: 'One of two free classes on this page. Together they give 1.75 hours, so you need a little more to reach 2.' },
  { id: 'primedeol2', topic: 'eol', hours: .75, title: 'What matters most: end-of-life and palliative care', by: 'Pri-Med', url: 'https://www.pri-med.com/topic/nj-end-of-life-care-cme', quiz: 'eol',
    note: 'The second free class on the same page.' },
  { id: 'tchnurse', topic: 'general', hours: 4, title: 'Culturally and linguistically appropriate services in nursing', by: 'HHS Think Cultural Health', until: '2026-12-31', url: 'https://thinkculturalhealth.hhs.gov/education/nurses', note: 'Needs 80% on the post-test.' },
  { id: 'tchmat', topic: 'general', hours: 2, title: 'Culturally and linguistically appropriate services in maternal health care', by: 'HHS Think Cultural Health', until: '2026-12-31', url: 'https://thinkculturalhealth.hhs.gov/education/maternal-health-care', note: 'Needs 80% on the post-test.' },
  { id: 'cdc4891', topic: 'general', hours: 1, title: 'A clinician’s role in overdose prevention', train: 'WB4891', by: 'CDC', until: '2027-09-30', url: CDC + 'overdose-prevention.html', quiz: 'overdose' },
  { id: 'cdc4974', topic: 'general', hours: .75, title: 'Managing pain without opioids', train: 'WB4974', by: 'CDC', until: '2027-09-30', url: CDC + 'manage-pain-without-opioids.html', quiz: 'pain' },
  { id: 'cdc4716', topic: 'general', hours: .75, title: 'A nurse’s role in integrated pain management', train: 'WB4716R', by: 'CDC', until: '2027-11-01', url: CDC + 'nurse-role-in-pain-management.html', quiz: 'pain' },
  { id: 'cdc4713', topic: 'general', hours: .75, title: 'Pain and opioid use disorder in the emergency department', train: 'WB4713R', by: 'CDC', until: '2027-10-31', url: CDC + 'managing-treating-in-emergency-departments.html', quiz: 'addiction' },
  { id: 'cdc4731', topic: 'general', hours: .75, title: 'Opioid use and pregnancy', train: 'WB4731R', by: 'CDC', until: '2027-10-31', url: CDC + 'opioid-use-and-pregnancy.html' },
  { id: 'cdc4978', topic: 'general', hours: 1, title: 'Jaden’s story: adolescent substance use', train: 'WB4978', by: 'CDC', until: '2027-09-30', url: CDC + 'adolescent-substance-use.html' },
  { id: 'cdc4712', topic: 'general', hours: .5, title: 'Tapering opioids', train: 'WB4712R', by: 'CDC', until: '2027-09-30', url: CDC + 'tapering.html' },
  { id: 'cdc4663', topic: 'general', hours: .5, title: 'Motivational interviewing', train: 'WB4663R', by: 'CDC', until: '2027-07-31', url: CDC + 'motivational-interviewing.html' },
  { id: 'anavet', topic: 'general', hours: 2, title: 'Caring for veterans', by: 'American Nurses Association', until: '2029-06-15', url: 'https://www.nursingworld.org/continuing-education/Veterans-Health/' },
  { id: 'anaenv', topic: 'general', hours: 1, title: 'Environmental infection control: high-touch cleaning', by: 'American Nurses Association', until: '2028-09-01', url: 'https://www.nursingworld.org/continuing-education/environmental-infection-control-a-focus-on-high-t/', quiz: 'hands' },
  { id: 'anahand', topic: 'general', hours: .7, title: 'What is hand hygiene?', by: 'American Nurses Association', until: '2028-03-29', url: 'https://www.nursingworld.org/continuing-education/what-is-hand-hygiene-free/', quiz: 'hands' },
  { id: 'tchbh', topic: 'general', hours: 5, title: 'Cultural competency for behavioral health professionals', by: 'HHS Think Cultural Health', until: '2027-03-31', url: 'https://thinkculturalhealth.hhs.gov/education/behavioral-health', note: 'Four short courses, 4 to 5.5 hours in all. Needs 80% on the post-test.' },
  { id: 'uwhiv', topic: 'general', hours: 6, flex: 77.5, title: 'National HIV Curriculum, by lesson', by: 'University of Washington', url: 'https://www.hiv.uw.edu/page/site/about', note: 'Up to 77.5 free hours. Do as many lessons as you need. Prints a transcript.' },
  { id: 'uwhepb', topic: 'general', hours: 4, flex: 12, title: 'Hepatitis B Online, by lesson', by: 'University of Washington', url: 'https://www.hepatitisb.uw.edu/page/site/about', note: 'Up to 12 free hours, funded by CDC.' },
  { id: 'uwhepc', topic: 'general', hours: 4, flex: 30, title: 'Hepatitis C Online, by lesson', by: 'University of Washington', url: 'https://www.hepatitisc.uw.edu/page/site/about', note: 'Free lessons, funded by CDC. Hours are shown on each lesson.' },
  { id: 'cdcshots', topic: 'general', hours: 1, flex: 8, title: 'You Call the Shots: vaccine modules', by: 'CDC', url: 'https://www.cdc.gov/immunization-training/hcp/you-call-the-shots/index.html', note: 'Six modules had current credit when checked, including Vaccine Administration and Storage and Handling. Hours are on CDC TRAIN.' },
  { id: 'aacn', topic: 'general', hours: 1, flex: 6, title: 'Free critical care activities', by: 'American Association of Critical-Care Nurses', url: 'https://www.aacn.org/education/free-continuing-education-nurse-courses', note: 'A small set that changes. Hours are shown on each activity.' },
];
export const byId = Object.fromEntries(COURSES.map(c => [c.id, c]));

const CE_RULE = ['N.J.A.C. 13:37-5.3', 'https://www.law.cornell.edu/regulations/new-jersey/N-J-A-C-13-37-5-3'];
const FAQ = ['Board FAQ', 'https://dca.njoag.gov/nur/frequently-asked-questions/'];

export const OTHER_HOURS = {
  source: CE_RULE,
  list: [
    ['Employer classes, if the employer is an ANCC-approved provider and gave you a certificate with contact hours', '1 hour per 60 minutes'],
    ['Precepting for at least 100 hours in an organized program', '10 hours'],
    ['College nursing courses at an accredited school', '5 hours per credit'],
    ['A published, peer-reviewed article', '15 hours'],
  ],
};

// [title, details, needs confirming with the Board, sources]
export const RULES = [
  ['30 contact hours in the two years before renewal', 'One contact hour is 60 minutes. This applies to every active license, including nurses who are retired or work in another state.', false, [FAQ]],
  ['One hour on prescription opioids, every renewal', 'It must cover alternatives to opioids for pain, and the risks and signs of abuse, addiction and diversion. It counts toward the 30.', false, [FAQ, CE_RULE]],
  ['Online classes count', 'All 30 hours can be online. Classes should come from a provider accredited or approved through the ANCC. The rule also accepts AMA, ACPE and some other credit.', false, [FAQ]],
  ['Up to 15 extra hours carry over', 'Hours above 30 can move into your next cycle, up to 15.', false, [FAQ]],
  ['Keep every certificate for five years', 'The Board audits at random and asks for the certificates themselves. It recommends keeping them for at least five years.', false, [FAQ]],
  ['Late renewal: 30 days, with a fee', 'Published fees are $120 to renew and $50 more if late, plus a $5 surcharge. After 30 days the license is suspended. Check the amount on your notice, since the copy of the fee rule used here may be older.', false,
    [['N.J.A.C. 13:37-5.2', 'https://www.law.cornell.edu/regulations/new-jersey/N-J-A-C-13-37-5-2'], ['5.5, fees', 'https://www.law.cornell.edu/regulations/new-jersey/N-J-A-C-13-37-5-5']]],
  ['Menopause classes are optional', 'A 2025 law recognizes them for renewal credit. Nobody is required to take one.', false, [['Board alert, Oct 8, 2026', 'https://dca.njoag.gov/nur/board-alerts/']]],
  ['Organ and tissue donation: one hour, once', 'For RNs whose nursing program did not cover it and who never took CE on it. Some course sellers list it for LPNs too.', true, [['N.J.S.A. 45:11-26.1', 'https://law.justia.com/codes/new-jersey/title-45/section-45-11-26-1/']]],
  ['Bias in perinatal care: one hour', 'Adopted in July 2025 for nurses who care for perinatal patients. The proposed text asks for it at the first renewal after the rule took effect. Course sellers disagree on whether it repeats, and the Board’s FAQ does not mention it.', true,
    [['Summary of the 2025 rule', 'https://www.mccarter.com/insights/new-jersey-2025-regulatory-updates-part-2/']]],
  ['APNs: two hours on end-of-life care', 'Part of the 30. APNs also complete the CE their national certifying body requires. Course sellers describe extra pharmacology hours for prescribers and for independent practice under a 2026 law. Confirm those with the Board.', true,
    [['N.J.A.C. 13:37-7.8', 'https://www.law.cornell.edu/regulations/new-jersey/N-J-A-C-13-37-7-8']]],
];

export const RENEW_STEPS = [
  ['addr', 'Check your mailing address and email', 'Renewal notices go to what the state has on file. You can change it on the state licensing site.'],
  ['hours', 'Reach 30 hours, with every must-have topic', null],
  ['files', 'Save a certificate for every class', null],
  ['pay', 'Renew online and pay', 'You attest that your CE is done. False answers can lead to penalties or loss of license.'],
  ['check', 'Confirm the new expiration date', 'Look yourself up on the state’s license lookup, then tell your employer.'],
];
