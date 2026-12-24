// The screens. Text always goes in as plain text, so nothing typed or loaded can run as code.
import * as db from './store.js';
import { COURSES, byId, TOPICS, RULES, RENEW_STEPS, OTHER_HOURS, CHECKED, PHONE, BOARD_EMAIL, LICENSING, VERIFY } from './data.js';
import { QUIZZES, quizById } from './quiz.js';
import { iso, parse, addDays, daysTo, nextExp, nice, fmt, hrs, clamp, NEED, EPS, expiryChoices, ledger, buildPlan, shortfall,
  APP, FILE_TYPES, readBackup, mergeBackup, auditList, importantDates, calendarFile } from './core.js';

/* ---------- small helpers ---------- */

const $ = id => document.getElementById(id);
function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat(9).filter(x => x != null && x !== false && x !== ''));
  return e;
}
const btn = (text, onclick, cls = '') => h('button', { type: 'button', class: 'btn ' + cls, onclick }, text);
const link = (href, text, cls) => h('a', { href, class: cls, target: '_blank', rel: 'noopener noreferrer' }, text);
const call = (text, cls) => h('a', { href: 'tel:+19735046430', class: cls }, text || PHONE);
const soft = (...kids) => h('p', { class: 'soft' }, ...kids);
const today = () => iso(new Date());
const shortDate = s => parse(s).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many || one + 's');
const newId = p => p + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// The message sits inside an open sheet, because a sheet covers everything outside it.
const toastBox = $('toast');
let toastTimer;
function toast(msg) { (sheet.open ? sheet : document.body).append(toastBox); toastBox.textContent = msg; clearTimeout(toastTimer); toastTimer = setTimeout(() => { toastBox.textContent = ''; }, 5000); }

const isApple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const onHomeScreen = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const device = /iPhone|Android.*Mobile/.test(navigator.userAgent) ? 'phone' : /iPad|Android/.test(navigator.userAgent) || isApple ? 'tablet' : 'computer';

// Hands a finished file to the person: the share menu on iPhones, a download elsewhere.
async function giveFile(file) {
  if (isApple && navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
  }
  const url = URL.createObjectURL(file);
  h('a', { href: url, download: file.name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return true;
}

/* ---------- what is saved ---------- */

let docs = new Map(), broken = false;
const profile = () => docs.get('profile') || null;
const prefs = () => docs.get('prefs') || { skip: [], add: [] };
const certs = () => [...docs].filter(([, d]) => d.kind === 'cert').map(([id, d]) => ({ id, ...d })).sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : (b.saved || 0) - (a.saved || 0));
const now = () => {
  const p = profile(), C = certs(), L = ledger(p, C);
  return { p, C, L, plan: buildPlan(L, C, prefs(), today()) };
};

async function save(change, { counts } = {}) {
  const list = [...(change.docs || [])];
  if (counts) { const b = docs.get('backup') || { last: null, changed: 0 }; list.push(['backup', { ...b, changed: b.changed + 1, since: b.since || today() }]); }
  try { await db.save({ ...change, docs: list }); } catch (e) {
    toast(e && e.name === 'QuotaExceededError' ? 'This ' + device + ' is out of space, so that did not save. Free some space and try again.' : 'That did not save. Close the app, open it again and retry.');
    return false;
  }
  for (const [id, d] of list) docs.set(id, d);
  for (const id of change.gone || []) docs.delete(id);
  return true;
}
const put = (id, d, o) => save({ docs: [[id, d]] }, o);

/* ---------- the sheet that slides up ---------- */

const sheet = $('sheet');
let onSheetClose = null;
function openSheet(title, content, done) {
  if (onSheetClose) onSheetClose();
  onSheetClose = done || null;
  sheet.replaceChildren(h('div', { class: 'sheet-top' }, h('h2', { id: 'sheet-title', tabindex: '-1' }, title), h('button', { type: 'button', class: 'x', 'aria-label': 'Close', onclick: closeSheet }, '×')), h('div', { class: 'sheet-body' }, content));
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
  $('sheet-title').focus({ preventScroll: true });
}
function closeSheet() { if (sheet.open) sheet.close(); }
sheet.addEventListener('close', () => { if (sheet.open) return; const f = onSheetClose; onSheetClose = null; sheet.replaceChildren(); if (f) f(); });
sheet.addEventListener('click', e => { if (e.target === sheet && !sheet.querySelector('form')) closeSheet(); });

/* ---------- moving around ---------- */

const PARENT = { practice: 'more', rules: 'more', renew: 'home', backup: 'more' };
let view = 'home', tab = 'plan', wizard = null, quiz = null;

function go(to) { if (location.hash.slice(1) === to) { render(); scrollTo(0, 0); } else location.hash = to; }
function route() {
  closeSheet();
  const to = location.hash.slice(1);
  if (to !== 'practice') quiz = null;
  if (to === 'renew' && view !== 'renew') PARENT.renew = view === 'more' ? 'more' : 'home';
  view = SCREENS[to] ? to : 'home';
  render();
  scrollTo(0, 0);
  $('main').focus({ preventScroll: true });
}
const page = (title, ...kids) => [h('header', { class: 'top' }, PARENT[view] && h('a', { class: 'back', href: '#' + PARENT[view] }, 'Back'), h('h1', {}, title)), ...kids];

function render() {
  const y = scrollY, main = $('main');
  const setup = !profile() || wizard;
  $('tabs').hidden = !!setup;
  document.body.classList.toggle('setup', !!setup);
  main.dataset.view = setup ? 'setup' : view;
  main.replaceChildren(...[broken && h('p', { class: 'alert', role: 'alert' }, 'This browser is not letting the app save. If this is a private tab, open the link in a normal one.'), setup ? setupScreen() : SCREENS[view]()].flat(9).filter(Boolean));
  for (const a of document.querySelectorAll('#tabs a')) {
    const here = a.getAttribute('href') === '#' + (PARENT[view] || view);
    if (here) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
  scrollTo(0, y);
}

/* ---------- first time, and changing the answers ---------- */

const SAFARI = () => isApple && !onHomeScreen();
function homeScreenHelp() {
  return h('ol', { class: 'how' },
    h('li', {}, 'Tap the Share button, a square with an arrow pointing up. On some iPhones it is behind the three dots.'),
    h('li', {}, 'Choose ', h('strong', {}, 'Add to Home Screen'), ', then ', h('strong', {}, 'Add'), '.'),
    h('li', {}, 'Close Safari and open NJ Nursing CE from your Home Screen.'));
}

const QUESTIONS = [
  { key: 'license', q: 'Which license do you have?', options: [['RN', 'RN'], ['LPN', 'LPN'], ['APN', 'APN', 'NP, CNS or CRNA']] },
  { key: 'exp', q: 'When does it expire?', options: () => expiryChoices(today()).map(d => [d, nice(d)]),
    help: () => ['New Jersey nursing licenses expire on May 31. Your year is printed on your license, or you can ', link(VERIFY, 'look it up on the state site'), '.'] },
  { key: 'perinatal', q: 'Do you care for pregnant patients, new mothers or newborns?', help: () => ['This includes labor, delivery and postpartum care.'], options: [['yes', 'Yes'], ['no', 'No']] },
  { key: 'organ', q: 'Have you ever had a class on organ and tissue donation?', skip: a => a.license === 'LPN', help: () => ['It counts if nursing school covered it.'], options: [['yes', 'Yes'], ['no', 'No'], ['unsure', 'Not sure']] },
  { key: 'extra', q: 'Did you have extra hours left over last time?', help: () => ['Up to 15 hours above 30 from your last renewal can count this time.'], options: [['no', 'No, or not sure'], ['yes', 'Yes']] },
];

function startSetup() {
  const p = profile();
  wizard = { step: 0, a: p ? { license: p.license, exp: p.exp, perinatal: p.perinatal, organ: p.organ, extra: p.carry > 0 ? 'yes' : 'no', carry: p.carry } : {} };
  render(); scrollTo(0, 0); $('main').focus({ preventScroll: true });
}

function setupScreen() {
  const flags = docs.get('flags') || {};
  if (!wizard) return [
    h('div', { class: 'cover' }, h('h1', {}, 'Renew your New Jersey nursing license, one step at a time'),
      h('p', {}, 'You need 30 hours of classes every two years. This app finds the classes, counts the hours and keeps your certificates.')),
    SAFARI() && !flags.inSafari
      ? h('section', { class: 'card' }, h('h2', {}, 'First, put it on your Home Screen'), h('p', {}, 'Safari can erase what a website has saved if you don’t open it for a while. The Home Screen version keeps it.'), homeScreenHelp(),
        btn('Use it in Safari anyway', async () => { await put('flags', { ...flags, inSafari: true }); render(); }, 'quiet'))
      : h('div', { class: 'stack' }, btn('Start', startSetup, 'main wide'), soft('Five quick questions. No account needed. What you enter stays on this ' + device + '.')),
    h('p', { class: 'center' }, h('button', { type: 'button', class: 'text', onclick: pickBackup }, 'I have a backup file')),
  ];
  const w = wizard, list = QUESTIONS.filter(q => !q.skip || !q.skip(w.a));
  const leave = () => { wizard = null; render(); scrollTo(0, 0); };
  if (w.done) return summary(leave);
  const q = list[w.step], n = w.step + 1;
  const move = to => { w.step = to; render(); scrollTo(0, 0); $('main').focus({ preventScroll: true }); };
  const answer = v => { w.a[q.key] = v; if (q.key === 'extra') { if (v === 'yes') return render(); w.a.carry = 0; return finish(); } move(n); };
  const options = typeof q.options === 'function' ? q.options() : q.options;
  return [
    h('div', { class: 'setup-top' }, h('button', { type: 'button', class: 'back', onclick: () => w.step ? move(w.step - 1) : leave() }, w.step || !profile() ? 'Back' : 'Cancel'), h('span', { class: 'soft' }, n + ' of ' + list.length)),
    h('h1', { class: 'question' }, q.q),
    q.help && soft(...q.help()),
    h('div', { class: 'choices' }, options.map(([v, label, small]) => h('button', { type: 'button', class: 'choice', 'aria-pressed': String(w.a[q.key] === v), onclick: () => answer(v) }, label, small && h('small', {}, small)))),
    q.key === 'extra' && w.a.extra === 'yes' && h('form', { class: 'stack', novalidate: true, onsubmit: e => { e.preventDefault(); const x = Number($('carry').value); if (!(x > 0 && x <= 15)) { $('carry-err').textContent = 'Enter a number from 0.25 to 15.'; return; } w.a.carry = x; finish(); } },
      h('label', { for: 'carry' }, 'How many extra hours?'), h('input', { id: 'carry', type: 'number', inputmode: 'decimal', min: '0', max: '15', step: 'any', value: w.a.carry || null }), h('p', { class: 'err', id: 'carry-err', role: 'alert' }), h('button', { class: 'btn main wide' }, 'Next')),
  ];
}
async function finish() {
  const a = wizard.a, old = profile() || {};
  if (!await put('profile', { ...old, license: a.license, exp: a.exp, perinatal: a.perinatal, organ: a.license === 'LPN' ? (old.organ || 'unsure') : a.organ, carry: clamp(Number(a.carry) || 0, 0, 15), biasDone: !!old.biasDone, saved: Date.now() })) return;
  db.keep();
  wizard.done = true; render(); scrollTo(0, 0); $('main').focus({ preventScroll: true });
}
// Points no source settles, for this person.
const boardQuestions = (p, L) => [
  L.reqs.some(r => r.key === 'bias' && !r.prior) && ['the bias hour', 'Is the hour on bias in perinatal care needed once, or at every renewal?'],
  L.reqs.some(r => r.key === 'organ' && !r.prior) && ['the organ donation hour', p.organ === 'unsure' ? 'Do I need the organ donation hour if I can’t tell whether nursing school covered it?' : 'Do I need the organ donation hour?'],
  p.license === 'APN' && ['extra pharmacology hours', 'As an APN, do I need extra pharmacology hours?'],
].filter(Boolean);
const APN_NOTE = 'You also need the CE your national certifying body requires. Track that with them.';

function summary(leave) {
  const { p, L, plan } = now(), ask = boardQuestions(p, L), cost = plan.filter(c => c.cost), hours = plan.reduce((t, c) => t + c.hours, 0);
  const must = L.reqs.filter(r => !r.prior);
  return [
    h('h1', { class: 'question' }, 'Here is what you need'),
    h('ul', { class: 'facts' },
      h('li', {}, h('strong', {}, '30 hours of classes by ' + nice(p.exp)), 'One hour means 60 minutes of class. Every class can be online.'),
      h('li', {}, h('strong', {}, must.length === 1 ? 'One must-have topic inside those 30' : plural(must.length, 'must-have topic') + ' inside those 30'), must.map(r => r.label + ', ' + hrs(r.need)).join('. ') + '.' + (p.license === 'APN' ? ' ' + APN_NOTE : '')),
      h('li', {}, h('strong', {}, 'A certificate for each class'), 'Keep them all. The Board checks some nurses at random.')),
    h('section', { class: 'card' }, h('h2', {}, plan.length ? 'Your class list is ready' : 'You are all set'),
      h('p', {}, plan.length ? plural(plan.length, 'class', 'classes') + ' that add up to ' + hrs(hours) + '. ' + (cost.length ? cost.map(c => c.by + ' charges ' + c.cost).join(', ') + '. The rest are free.' : 'All are free.') : 'Your hours are covered.'),
      h('p', {}, 'Already took some classes? Add those certificates and the list gets shorter by itself.')),
    btn('Show me the first step', () => { leave(); go('home'); }, 'main wide'),
    ask.length > 0 && h('section', { class: 'card tip' }, h('h2', {}, 'Confirm with the Board'), h('p', {}, 'The rules are not clear on ' + (ask.length === 1 ? 'one point' : 'these points') + '. When you have a minute, call ', call(), ' and ask:'), h('ul', { class: 'dots' }, ask.map(x => h('li', {}, x[1])))),
  ];
}

/* ---------- home: the five steps ---------- */

function boxes(L) {
  return h('div', { class: 'boxes', role: 'img', 'aria-label': fmt(L.total) + ' of 30 hours done' }, Array.from({ length: NEED }, (_, i) => {
    const b = h('i'); b.style.setProperty('--f', clamp(L.total - i, 0, 1) * 100 + '%'); return b;
  }));
}

// The one thing to do now.
function nextThing({ p, C, L, plan }) {
  const t = today(), left = daysTo(t, p.exp);
  if (left < -30) return { title: 'Is your expiration date still right?', body: 'The date saved here is ' + nice(p.exp) + '. If you renewed, start your next two years. If you did not, call the Board at ' + PHONE + ' before working.', acts: [btn('I renewed', renewed, 'main'), btn('Change the date', startSetup)] };
  if (left < 0) return { title: 'Your license date has passed. Renew today.', body: 'You can still renew until ' + nice(addDays(p.exp, 30)) + ' with a late fee. After that the license is suspended without a hearing.', acts: [link(LICENSING, 'Open the state site', 'btn main'), btn('I renewed', renewed)] };
  const closing = plan.find(c => c.until && daysTo(t, c.until) <= 21);
  if (closing) return { title: 'Finish this class by ' + nice(closing.until), body: 'It stops giving credit after that.', course: closing };
  const gap = L.reqs.find(r => !r.met);
  if (gap) {
    const c = plan.find(x => x.topic === gap.key);
    const why = { opioid: 'Every New Jersey nurse needs one hour on prescription opioids at each renewal.',
      bias: 'You care for perinatal patients, so one of your hours covers bias in that care.',
      organ: p.organ === 'unsure' ? 'You need this once, unless nursing school covered it. If you can’t tell, this one-hour class settles it.' : 'You need this once in your career, and you have not had it yet.',
      eol: 'APNs need two hours on end-of-life care within their 30.' }[gap.key];
    const title = { opioid: 'Take the opioid class', bias: 'Take the bias class', organ: 'Take the organ donation class', eol: 'Take an end-of-life class' }[gap.key];
    if (c) return { title, body: why, course: c };
    return { title: 'Find a class on ' + gap.label.toLowerCase(), body: 'You still need ' + hrs(gap.need - gap.got) + ', and the list in this app has no more. Any ANCC-approved class on the topic works. Add its certificate when you finish.', acts: [btn('Add a certificate', () => certForm(), 'main'), btn('See all classes', () => { tab = 'all'; go('classes'); })] };
  }
  if (L.complete) {
    const missing = C.filter(c => L.inCycle(c) && !c.file).length;
    if (missing) return { title: 'Hours done. Add ' + (missing === 1 ? 'your last certificate' : missing + ' certificates'), body: 'The Board checks nurses at random and asks for the certificates themselves. Add a photo or PDF of each.', acts: [btn('Open Certificates', () => go('certificates'), 'main')] };
    return { title: left <= 60 ? 'Time to renew' : 'Your hours are done', body: left <= 60 ? 'Renew online before ' + nice(p.exp) + '.' : 'The Board sends a renewal notice at least 60 days ahead. Look for it by ' + nice(addDays(p.exp, -60)) + '.', acts: [btn('See how to renew', () => go('renew'), 'main')] };
  }
  if (plan.length) return { title: 'Take your next class', body: null, course: plan[0] };
  return { title: 'Pick more classes', body: 'Your list is empty and you still need ' + hrs(L.left) + '.', acts: [btn('See all classes', () => { tab = 'all'; go('classes'); }, 'main')] };
}

const classLine = c => [c.by, hrs(c.hours), c.cost || 'Free'].join(', ');
function stepRow(n, state, title, line, act, ...extra) {
  const mark = state === 'done' ? '✓' : String(n);
  return h('li', { class: 'step ' + state }, h('button', { type: 'button', onclick: act },
    h('span', { class: 'mark', 'aria-hidden': 'true' }, mark), h('span', { class: 'what' }, h('strong', {}, title), h('span', {}, state === 'done' ? 'Done. ' : '', line))), extra);
}

function homeScreen() {
  const all = now(), { p, C, L, plan } = all, t = today(), left = daysTo(t, p.exp), n = nextThing(all);
  const inC = C.filter(L.inCycle), withFile = inC.filter(c => c.file).length;
  const months = Math.max(left / 30.4, 1), pace = Math.ceil(L.left / months * 10) / 10;
  const must = L.reqs.every(r => r.met), done = docs.get('steps'), paid = done && done.exp === p.exp && done.done.pay;
  const ask = boardQuestions(p, L);
  const state = (ok, now) => ok ? 'done' : now ? 'now' : 'later';
  const s2 = must, s3 = L.complete, s4 = L.complete && withFile === inC.length;
  return [
    h('header', { class: 'hero' },
      h('h1', {}, h('span', { class: 'big' }, fmt(L.total)), ' of 30 hours'), boxes(L),
      h('p', {}, left < 0 ? 'Your license expired ' + nice(p.exp) + '.' : ['Renew by ', h('strong', {}, nice(p.exp)), '. ' + plural(left, 'day') + ' left.'])),
    h('section', { class: 'card now', 'aria-labelledby': 'now-title' }, h('h2', { id: 'now-title' }, h('span', { class: 'kicker' }, 'Do this now'), n.title),
      n.body && h('p', {}, n.body),
      n.course && h('div', { class: 'pick' }, h('strong', {}, n.course.title), h('span', {}, classLine(n.course))),
      h('div', { class: 'acts' }, n.course ? [btn('Show me how', () => classSheet(n.course), 'main wide'), btn('I finished it', () => certForm(null, n.course), 'wide')] : n.acts)),
    backupCard(),
    h('section', {}, h('h2', {}, 'Your five steps'), h('ol', { class: 'steps' },
      stepRow(1, 'done', 'Answer the questions', p.license + ', expires ' + nice(p.exp), startSetup),
      stepRow(2, state(s2, !s2), 'Take the must-have classes', must ? plural(L.reqs.length, 'topic') + ' covered' : L.reqs.filter(r => r.met).length + ' of ' + L.reqs.length + ' done', () => { tab = 'plan'; go('classes'); },
        h('ul', { class: 'topics' }, L.reqs.map(r => h('li', { class: r.met ? 'met' : '' }, h('span', {}, r.label), h('span', {}, r.met ? 'Done' : hrs(r.need - r.got) + ' to go')))),
        !must && ask.length > 0 && h('p', { class: 'aside' }, 'Confirm with the Board: ' + ask.map(x => x[0]).join(', ') + '. ', h('a', { href: '#rules' }, 'Why')),
        p.license === 'APN' && h('p', { class: 'aside' }, APN_NOTE)),
      stepRow(3, state(s3, s2 && !s3), 'Reach 30 hours', s3 ? fmt(L.total) + ' hours logged' + (L.extra ? '. Up to 15 extra can carry over' : '') : hrs(L.left) + ' to go' + (left > 30 ? ', about ' + fmt(pace) + ' a month' : ''), () => { tab = 'plan'; go('classes'); }),
      stepRow(4, state(s4, s3 && !s4), 'Keep every certificate', inC.length ? withFile + ' of ' + inC.length + ' saved with a photo or PDF' : 'Add one after each class', () => go('certificates')),
      stepRow(5, state(paid, s4 && !paid), 'Renew online', paid ? 'Marked as paid' : 'By ' + nice(p.exp), () => go('renew')))),
    footer(),
  ];
}
const footer = () => h('footer', {}, h('p', {}, 'Not run by the New Jersey Board of Nursing. Rules were checked ' + nice(CHECKED) + '. The Board has the final word: ', call(), '.'),
  daysTo(CHECKED, today()) > 365 && h('p', { class: 'alert' }, 'That check is over a year old. Call the Board to confirm the rules before you renew.'));

function backupCard() {
  const b = docs.get('backup');
  if (!b || !b.changed) return null;
  const days = daysTo(b.last || b.since || today(), today());
  if (!(b.last ? days >= 30 || b.changed >= 5 : b.changed >= 2)) return null;
  return h('section', { class: 'card tip' }, h('h2', {}, 'Make a backup'), h('p', {}, (b.last ? 'You have changes since your last backup.' : 'Your certificates are only on this ' + device + '.') + ' A backup file brings everything back if it is lost or replaced.'), h('div', { class: 'acts' }, btn('Back up now', () => go('backup'))));
}

/* ---------- classes ---------- */

function classRow(c, right) {
  return h('li', {}, h('button', { type: 'button', class: 'row', onclick: () => classSheet(c) }, h('span', { class: 'what' }, h('strong', {}, c.title), right.line && h('span', {}, right.line)), h('span', { class: 'side' }, right.side)));
}
const credit = c => c.until && daysTo(today(), c.until) <= 21 ? 'Credit ends ' + shortDate(c.until) : null;

function classesScreen() {
  const { p, C, L, plan } = now(), t = today();
  const open = COURSES.filter(c => (!c.until || c.until >= t) && (c.topic !== 'eol' || p.license === 'APN'));
  const ending = open.filter(c => credit(c) && !plan.some(x => x.id === c.id) && !C.some(x => x.cid === c.id) && !prefs().skip.includes(c.id));
  const pick = (k, label) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(tab === k), onclick: () => { tab = k; render(); } }, label);
  return page('Classes', h('div', { class: 'switch', role: 'tablist', 'aria-label': 'Which classes to show' }, pick('plan', 'My list'), pick('all', 'All classes')),
    !L.complete && ending.length > 0 && h('section', { class: 'card tip' }, h('h2', {}, plural(ending.length, 'free class', 'free classes') + ' ending soon'),
      h('ul', { class: 'rows flat' }, ending.map(c => classRow(c, { line: c.by + '. Finish by ' + nice(c.until), side: hrs(c.hours) })))),
    tab === 'plan' ? myList(L, plan, C) : allClasses(open, plan, C));
}

function myList(L, plan, C) {
  const short = shortfall(L, plan), total = L.total + plan.reduce((t, c) => t + c.hours, 0), skipped = prefs().skip.filter(id => byId[id]);
  const groups = new Map();
  for (const c of plan) { const k = c.topic !== 'general' ? 'Must-have topics' : c.by; groups.set(k, [...(groups.get(k) || []), c]); }
  const byTopic = Object.keys(TOPICS), must = groups.get('Must-have topics');
  if (must) must.sort((a, b) => byTopic.indexOf(a.topic) - byTopic.indexOf(b.topic));
  const order = [...groups].sort((a, b) => (b[0] === 'Must-have topics') - (a[0] === 'Must-have topics'));
  return [
    plan.length ? h('p', {}, L.complete ? 'You have your 30 hours. These are extra.' : ['Take these and you reach ', h('strong', {}, fmt(total) + ' hours'), '. All are free unless a price shows. Tap one to see how.']) : h('p', {}, L.complete ? 'You have your 30 hours. Nothing left to take.' : 'Your list is empty. Pick some from All classes.'),
    short && !L.complete && h('p', { class: 'alert' }, 'This list is ' + short + '. ' + (skipped.length ? 'Put a skipped class back, or a' : 'A') + 'dd the certificate of a class you find elsewhere.'),
    order.map(([name, list]) => h('section', {}, h('h2', {}, name), name === 'CDC' && soft('One free CDC TRAIN account covers all of these.'),
      h('ul', { class: 'rows' }, list.map(c => classRow(c, { line: [name === c.by ? null : c.by, credit(c), c.cost].filter(Boolean).join('. '), side: hrs(c.hours) }))))),
    skipped.length > 0 && h('section', {}, h('h2', {}, 'Skipped'), h('ul', { class: 'rows' }, skipped.map(id => classRow(byId[id], { line: byId[id].by, side: 'Skipped' })))),
    h('p', {}, 'Took something else? ', h('button', { type: 'button', class: 'text', onclick: () => certForm() }, 'Add its certificate'), ' and this list gets shorter.'),
  ];
}
function allClasses(open, plan, C) {
  const row = c => classRow(c, {
    line: [c.by, credit(c), c.cost].filter(Boolean).join('. '),
    side: C.some(x => x.cid === c.id) && !c.flex ? 'Done' : plan.some(x => x.id === c.id) ? 'On my list' : c.flex ? 'You choose' : hrs(c.hours),
  });
  return [
    h('p', {}, 'All are free unless a price shows. Most need a free account with the provider. Every link was opened and checked on ' + nice(CHECKED) + '.'),
    h('section', {}, h('h2', {}, 'Must-have topics'), h('ul', { class: 'rows' }, open.filter(c => c.topic !== 'general').map(row))),
    h('section', {}, h('h2', {}, 'Any topic counts'), h('ul', { class: 'rows' }, open.filter(c => c.topic === 'general' && !c.flex).map(row))),
    h('section', {}, h('h2', {}, 'As many hours as you need'), soft('Do as many lessons as you like. Each gives its own hours.'), h('ul', { class: 'rows' }, open.filter(c => c.flex).map(row))),
    h('section', {}, h('h2', {}, 'Hours you may already have'), soft('New Jersey counts more than online classes. If you did any of these since your last renewal, add them with proof.'),
      h('ul', { class: 'rows' }, OTHER_HOURS.list.map(([what, side]) => h('li', {}, h('div', { class: 'row' }, h('span', { class: 'what' }, what), h('span', { class: 'side' }, side))))),
      soft('From ', link(OTHER_HOURS.source[1], OTHER_HOURS.source[0] + '(d)'), '. One activity can only be counted once.')),
  ];
}

const CONFIRM = {
  bias: 'Confirm this hour with the Board. Sources disagree on whether it is needed once or at every renewal.',
  organ: 'Confirm this hour with the Board. It is needed once, if nursing school did not cover it.',
};

function classSheet(c) {
  const base = byId[c.id], P = prefs(), plan = now().plan, on = plan.find(x => x.id === c.id), skipped = P.skip.includes(c.id);
  const done = certs().filter(x => x.cid === c.id), hours = on ? on.hours : base.hours;
  const change = async (skip, add, msg) => {
    const next = { skip: P.skip.filter(x => x !== c.id), add: P.add.filter(x => x !== c.id) };
    if (skip) next.skip.push(c.id); if (add) next.add.push(c.id);
    if (await put('prefs', next)) { closeSheet(); render(); toast(msg); }
  };
  const copy = async () => { try { await navigator.clipboard.writeText(base.train); toast('Copied ' + base.train + '.'); } catch { toast('Copying is blocked here. The number is ' + base.train + '.'); } };
  openSheet(base.title, [
    h('p', { class: 'meta' }, [base.by, base.flex ? (on ? hrs(hours) + ' on your list' : 'you choose the hours') : hrs(hours), base.cost || 'free'].join(', ') + '.'),
    done.length > 0 && h('p', { class: 'good' }, 'You logged ' + hrs(done.reduce((t, x) => t + x.hours, 0)) + ' from this class.'),
    base.until && h('p', { class: credit(base) ? 'alert' : 'soft' }, 'Gives credit until ' + nice(base.until) + '.'),
    base.note && h('p', {}, base.note),
    CONFIRM[base.topic] && h('p', { class: 'aside boxed' }, CONFIRM[base.topic] + ' Call ', call(), '.'),
    h('h3', {}, 'How to do it'),
    h('ol', { class: 'how' },
      base.train ? [h('li', {}, 'Open the class page, then register on CDC TRAIN. The account is free.'), h('li', {}, 'On CDC TRAIN, search for ', h('strong', {}, base.train), '. ', h('button', { type: 'button', class: 'text', onclick: copy }, 'Copy it'))]
        : h('li', {}, 'Open the class page and sign up if it asks.'),
      h('li', {}, 'Take the class and any test at the end. Save the certificate or take a photo of it.'),
      h('li', {}, 'Come back here and tap ', h('strong', {}, 'I finished it'), '.')),
    h('div', { class: 'acts' }, link(base.url, 'Open the class', 'btn main wide'), btn('I finished it', () => certForm(null, { ...base, hours }), 'wide')),
    h('div', { class: 'acts small' },
      base.quiz && btn('Practice questions', () => { closeSheet(); startQuiz(base.quiz); }, 'quiet'),
      skipped ? btn('Put it back', () => change(false, false, 'Back on your list if you need it.'), 'quiet')
        : on ? btn('Skip this class', () => change(true, false, 'Skipped. Your list has been updated.'), 'quiet')
        : (!done.length || base.flex) && btn('Add to my list', () => change(false, true, 'Added to your list.'), 'quiet')),
  ]);
}

/* ---------- certificates ---------- */

function certificatesScreen() {
  const { C, L } = now(), inC = C.filter(L.inCycle), old = C.filter(c => !L.inCycle(c));
  const row = c => h('li', {}, h('button', { type: 'button', class: 'row', onclick: () => certSheet(c.id) },
    h('span', { class: 'what' }, h('strong', {}, c.title), h('span', {}, [c.by, shortDate(c.date)].filter(Boolean).join(', ')), h('span', { class: c.file ? 'good' : 'warn' }, c.file ? 'Certificate saved' : 'Needs a photo or PDF')), h('span', { class: 'side' }, hrs(c.hours))));
  return page('Certificates',
    btn('Add a certificate', () => certForm(), 'main wide'),
    h('section', {}, h('h2', {}, 'This renewal'), soft('Classes finished ' + shortDate(L.start) + ' to ' + shortDate(L.end) + '.'),
      L.carry > 0 && h('p', {}, hrs(L.carry) + ' carried over from last time.'),
      inC.length ? h('ul', { class: 'rows' }, inC.map(row)) : h('p', { class: 'empty' }, 'Nothing yet. Have old certificates in your email? Start with those.')),
    old.length > 0 && h('section', {}, h('h2', {}, 'Other years'), soft('Kept in case of an audit. Not counted above.'), h('ul', { class: 'rows' }, old.map(row))),
    h('section', {}, h('h2', {}, 'Keep them safe'), h('p', {}, 'Everything is saved on this ' + device + ' only. The Board recommends keeping certificates for at least five years.'),
      h('div', { class: 'acts' }, btn('Back up', () => go('backup')), C.length > 0 && btn('Get a list for an audit', () => giveFile(new File([auditList(profile(), C)], 'nj-nursing-ce-list.csv', { type: 'text/csv' }))))));
}

async function certSheet(id) {
  const c = { id, ...docs.get(id) };
  const f = c.file ? await db.getFile(c.file).catch(() => null) : null;
  const file = f && new File([f.data], c.title.replace(/[^\w -]+/g, '').trim().slice(0, 60) + '.' + FILE_TYPES[f.type], { type: f.type });
  const url = file && f.type !== 'application/pdf' ? URL.createObjectURL(file) : null;
  let sure = false;
  const del = btn('Delete', async () => {
    if (!sure) { sure = true; del.textContent = 'Tap again to delete for good'; del.classList.add('danger'); return; }
    if (await save({ gone: [id], goneFiles: c.file ? [c.file] : [] }, { counts: true })) { closeSheet(); render(); toast('Deleted.'); }
  }, 'quiet');
  openSheet(c.title, [
    h('p', { class: 'meta' }, [c.by, hrs(c.hours), nice(c.date)].filter(Boolean).join(', ') + '.'),
    h('p', { class: 'soft' }, 'Counts as ' + (TOPICS[c.topic] || TOPICS.general).label.toLowerCase() + '.' + (c.acc ? ' Accredited by ' + c.acc + '.' : '')),
    url && h('img', { class: 'cert', src: url, alt: 'Certificate for ' + c.title }),
    file ? h('div', { class: 'acts' }, btn(f.type === 'application/pdf' ? 'Open or save the PDF' : 'Save or send the photo', () => giveFile(file), 'wide')) : h('p', { class: 'alert' }, 'No photo or PDF yet. The Board asks for the certificate itself if you are audited.'),
    h('div', { class: 'acts small' }, btn(file ? 'Edit' : 'Add the photo or PDF', () => certForm(c), file ? 'quiet' : 'main wide'), del),
  ], () => { if (url) URL.revokeObjectURL(url); });
}

// Photos are made smaller so years of certificates fit. PDFs are kept as they are.
async function takeFile(f) {
  if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)) {
    if (f.size > 15e6) throw new Error('That PDF is over 15 MB. Take a photo of the certificate instead.');
    return { type: 'application/pdf', data: await f.arrayBuffer() };
  }
  const url = URL.createObjectURL(f);
  try {
    const img = new Image(); img.src = url;
    await img.decode();
    const k = Math.min(1, 2000 / Math.max(img.naturalWidth, img.naturalHeight));
    const cv = h('canvas', { width: Math.max(1, Math.round(img.naturalWidth * k)), height: Math.max(1, Math.round(img.naturalHeight * k)) });
    const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(img, 0, 0, cv.width, cv.height);
    const blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', .85));
    if (!blob) throw new Error();
    return { type: 'image/jpeg', data: await blob.arrayBuffer() };
  } catch { throw new Error('That file can’t be opened here. Try a JPEG or PNG photo, or a PDF.'); } finally { URL.revokeObjectURL(url); }
}

function certForm(c, course) {
  const d = c || (course ? { title: course.title + (course.train ? ' (' + course.train + ')' : ''), by: course.by, hours: course.flex ? '' : course.hours, topic: course.topic, date: today(), acc: '', cid: course.id } : { title: '', by: '', hours: '', topic: 'general', date: '', acc: '' });
  let picked = null, busy = false;
  const field = (id, label, input, hint) => h('div', { class: 'field' }, h('label', { for: id }, label), input, hint && h('span', { class: 'soft' }, hint));
  const input = (id, type, value, more) => h('input', { id, type, value: value === '' ? null : value, autocomplete: 'off', ...more });
  const note = h('span', { class: 'soft', id: 'f-file-note' }, d.file ? 'A file is saved. Choose another to replace it.' : 'You can add it later.');
  const err = h('p', { class: 'err', role: 'alert' });
  const go2 = h('button', { class: 'btn main wide' }, 'Save');
  const form = h('form', { class: 'stack', novalidate: true, onsubmit: async e => {
    e.preventDefault(); if (busy) return;
    const v = id => $(id).value.trim(), n = Number(v('f-hours'));
    const bad = !v('f-title') ? ['f-title', 'Enter the class name.'] : !parse(v('f-date')) ? ['f-date', 'Enter the date you finished it.'] : v('f-date') > today() ? ['f-date', 'That date is in the future. Check it against the certificate.'] : !(n > 0 && n <= 100) ? ['f-hours', 'Enter the contact hours printed on the certificate.'] : null;
    err.textContent = bad ? bad[1] : ''; if (bad) { $(bad[0]).focus(); return; }
    busy = true; go2.textContent = 'Saving';
    const id = d.id || newId('c'), change = { docs: [], files: [], goneFiles: [] };
    let file = d.file || null;
    if (picked) { if (file) change.goneFiles.push(file); file = newId('f'); change.files.push({ id: file, ...picked }); }
    change.docs.push([id, { kind: 'cert', title: v('f-title'), by: v('f-by'), date: v('f-date'), hours: n, topic: $('f-topic').value, acc: v('f-acc'), cid: d.cid || null, file, saved: Date.now() }]);
    const ok = await save(change, { counts: true });
    busy = false; go2.textContent = 'Save';
    if (!ok) return;
    const { L } = now(), counted = L.inCycle({ date: v('f-date') });
    closeSheet(); if (view === 'classes' || view === 'home') scrollTo(0, 0); render();
    toast(d.id ? 'Saved.' : !counted ? 'Saved. That date is outside this renewal, so its hours are not counted.' : L.complete ? 'Saved. You have all your hours!' : 'Saved. ' + hrs(L.left) + ' to go.');
  } },
    field('f-title', 'Class name', input('f-title', 'text', d.title, { maxlength: 300 })),
    field('f-by', 'Who gave the class', input('f-by', 'text', d.by, { maxlength: 200 })),
    h('div', { class: 'two' }, field('f-date', 'Date finished', input('f-date', 'date', d.date, { max: today() })), field('f-hours', 'Contact hours', input('f-hours', 'number', d.hours, { inputmode: 'decimal', min: '0', max: '100', step: 'any' }))),
    field('f-topic', 'What was it about?', h('select', { id: 'f-topic' }, Object.entries(TOPICS).map(([k, t]) => h('option', { value: k, selected: k === d.topic }, k === 'general' ? 'Any other nursing topic' : t.label)))),
    field('f-acc', 'Accredited by (optional)', input('f-acc', 'text', d.acc, { maxlength: 200 }), 'Printed on the certificate, for example ANCC.'),
    h('div', { class: 'field' }, h('label', { for: 'f-file' }, 'Photo or PDF of the certificate'), h('input', { id: 'f-file', type: 'file', accept: 'image/*,application/pdf', 'aria-describedby': 'f-file-note', onchange: async e => {
      const f = e.target.files[0]; picked = null; if (!f) return;
      note.textContent = 'Getting it ready'; busy = true;
      try { picked = await takeFile(f); note.textContent = 'Ready to save.'; err.textContent = ''; } catch (x) { e.target.value = ''; note.textContent = 'Not added.'; err.textContent = x.message; }
      busy = false;
    } }), note),
    err, go2);
  openSheet(d.id ? 'Edit this certificate' : course ? 'Nice work. Add your certificate' : 'Add a certificate', [course && h('p', {}, 'Check these against the certificate.'), form]);
}

/* ---------- renewing ---------- */

function renewScreen() {
  const { p, C, L } = now(), s = docs.get('steps'), done = s && s.exp === p.exp ? s.done : {}, inC = C.filter(L.inCycle), withFile = inC.filter(c => c.file).length;
  const auto = { hours: L.complete, files: L.complete && withFile === inC.length }, t = today();
  const tick = (k, on) => put('steps', { exp: p.exp, done: { ...done, [k]: on }, saved: Date.now() }).then(render);
  return page('Renew online',
    h('p', {}, 'Renew by ', h('strong', {}, nice(p.exp)), '. The Board sends a notice at least 60 days before.'),
    h('ol', { class: 'checks' }, RENEW_STEPS.map(([k, title, text]) => h('li', {}, h('label', {},
      h('input', { type: 'checkbox', checked: k in auto ? auto[k] : !!done[k], disabled: k in auto, onchange: e => tick(k, e.target.checked) }),
      h('span', {}, h('strong', {}, title), h('span', {}, k === 'hours' ? (L.complete ? 'Done.' : hrs(L.left) + ' to go. This ticks itself.') : k === 'files' ? withFile + ' of ' + inC.length + ' saved. This ticks itself.' : text)))))),
    h('div', { class: 'acts' }, link(LICENSING, 'Open the state site', 'btn main wide'), link(VERIFY, 'Look up my license', 'btn wide')),
    h('section', {}, h('h2', {}, 'What it costs'), h('p', {}, RULES.find(r => r[0].startsWith('Late'))[1])),
    h('section', {}, h('h2', {}, 'Your dates'), h('dl', { class: 'dates' }, importantDates(p).map(([d, what]) => h('div', { class: d < t ? 'past' : '' }, h('dt', {}, nice(d)), h('dd', {}, what)))),
      !isApple && h('div', { class: 'acts' }, btn('Add dates to my calendar', () => giveFile(new File([calendarFile(p, t)], 'nj-nursing-renewal.ics', { type: 'text/calendar' }))))),
    h('section', { class: 'card' }, h('h2', {}, 'Finished renewing?'), h('p', {}, 'Start your next two years. Your certificates stay here, and extra hours carry over.'),
      h('div', { class: 'acts' }, L.complete ? btn('I renewed', renewed) : soft('This opens once your 30 hours are logged.'))),
    footer());
}
function renewed() {
  const { p, L } = now(), next = nextExp(p.exp), carry = Math.min(15, Number(L.extra.toFixed(2))), has = k => { const r = L.reqs.find(x => x.key === k); return r && r.met; };
  openSheet('Start your next two years?', [h('p', {}, 'Your new expiration date will be ' + nice(next) + '. ' + (carry ? hrs(carry) + ' will carry over. ' : '') + 'Your old certificates stay under Certificates.'),
    h('div', { class: 'acts' }, btn('Yes, I renewed', async () => {
      if (await put('profile', { ...p, exp: next, carry, organ: has('organ') ? 'yes' : p.organ, biasDone: p.biasDone || !!has('bias'), saved: Date.now() }, { counts: true })) { closeSheet(); go('home'); toast('You are set until ' + nice(next) + '.'); }
    }, 'main wide'), btn('Not yet', closeSheet, 'wide'))]);
}

/* ---------- rules ---------- */

function rulesScreen() {
  const item = ([title, text, , src]) => h('details', {}, h('summary', {}, title), h('p', {}, text), soft('Source: ', src.map(([n, u], i) => [i ? ', ' : '', link(u, n)])));
  return page('New Jersey rules',
    h('section', {}, h('h2', {}, 'What the rules say'), h('div', { class: 'rules' }, RULES.filter(r => !r[2]).map(item))),
    h('section', {}, h('h2', {}, 'Confirm these with the Board'), h('p', {}, 'Sources disagree or could not be checked fully. A quick call settles them.'), h('div', { class: 'rules ask' }, RULES.filter(r => r[2]).map(item)),
      h('div', { class: 'acts' }, call('Call ' + PHONE, 'btn main wide'))),
    h('section', {}, h('h2', {}, 'Reach the Board'), h('p', {}, 'Phone ', call(), '. Email ', h('a', { href: 'mailto:' + BOARD_EMAIL }, BOARD_EMAIL), '.'), h('p', {}, 'Many older links to the Board’s pages no longer work. The current site is ', link('https://dca.njoag.gov/nur/', 'dca.njoag.gov/nur'), '.')),
    footer());
}

/* ---------- practice questions ---------- */

function startQuiz(id) { quiz = { id, at: 0, picks: [] }; if (location.hash === '#practice') { render(); scrollTo(0, 0); } else location.hash = 'practice'; }
function practiceScreen() {
  if (!quiz) return page('Practice questions', h('p', {}, 'Five questions on each topic. They get you ready for a class, but they earn no hours.'),
    h('ul', { class: 'rows' }, QUIZZES.map(z => h('li', {}, h('button', { type: 'button', class: 'row', onclick: () => startQuiz(z.id) }, h('span', { class: 'what' }, h('strong', {}, z.title)), h('span', { class: 'side' }, plural(z.items.length, 'question')))))));
  const z = quizById[quiz.id], n = z.items.length, move = to => { quiz.at = to; render(); scrollTo(0, 0); $('main').focus({ preventScroll: true }); };
  const back = h('button', { type: 'button', class: 'back', onclick: () => { quiz = null; render(); scrollTo(0, 0); } }, 'All topics');
  if (quiz.at === n) {
    const right = quiz.picks.filter((x, i) => x === z.items[i].answer).length;
    return [h('div', { class: 'setup-top' }, back), h('h1', { class: 'question' }, right + ' of ' + n + ' right'),
      h('p', {}, right === n ? 'You know this one. Go take the class.' : 'Read the reasons again, or go over the source below.'),
      soft('Answers checked against ', link(z.source[1], z.source[0]), '. Guidance changes, so trust your class material and your facility’s policy over these.'),
      h('div', { class: 'acts' }, btn('Try again', () => startQuiz(z.id), 'main wide'), btn('Pick another topic', () => { quiz = null; render(); scrollTo(0, 0); }, 'wide'))];
  }
  const q = z.items[quiz.at], pick = quiz.picks[quiz.at], seen = pick !== undefined;
  return [h('div', { class: 'setup-top' }, back, h('span', { class: 'soft' }, quiz.at + 1 + ' of ' + n)), h('p', { class: 'soft quiz-title' }, z.title), h('h1', { class: 'question small' }, q.q),
    h('div', { class: 'choices' }, q.options.map((o, i) => h('button', { type: 'button', class: 'choice' + (seen && i === q.answer ? ' right' : seen && i === pick ? ' wrong' : ''), disabled: seen, onclick: () => { quiz.picks[quiz.at] = i; render(); const w = $('why'); w.focus({ preventScroll: true }); w.scrollIntoView({ block: 'nearest' }); } }, o, seen && i === q.answer && h('small', {}, 'Right answer'), seen && i === pick && i !== q.answer && h('small', {}, 'Your answer')))),
    seen && h('div', { class: 'why', id: 'why', tabindex: '-1' }, h('p', {}, h('strong', {}, pick === q.answer ? 'Right. ' : 'Not quite. '), q.why), btn(quiz.at + 1 === n ? 'See my score' : 'Next question', () => move(quiz.at + 1), 'main wide'))];
}

/* ---------- backup ---------- */

const toBase64 = buf => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result.slice(r.result.indexOf(',') + 1)); r.onerror = () => rej(r.error); r.readAsDataURL(new Blob([buf])); });
const fromBase64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;

async function makeBackup() {
  const files = [];
  for (const f of await db.allFiles()) files.push({ id: f.id, type: f.type, data: await toBase64(f.data) });
  const out = Object.fromEntries([...docs].filter(([id]) => !['backup', 'flags'].includes(id)));
  return new File([JSON.stringify({ app: APP, version: 1, made: today(), docs: out, files })], APP + '-backup-' + today() + '.json', { type: 'application/json' });
}

function backupScreen() {
  const b = docs.get('backup'), C = certs();
  const slot = h('div', { class: 'acts' });
  const ask = btn('Make a backup file', async () => {
    ask.disabled = true; ask.textContent = 'Getting it ready';
    try {
      const file = await makeBackup(), size = file.size < 1e6 ? Math.max(1, Math.round(file.size / 1e3)) + ' KB' : (file.size / 1e6).toFixed(1) + ' MB';
      slot.replaceChildren(btn('Save the file', async () => {
        if (!await giveFile(file)) return;
        await put('backup', { last: today(), changed: 0 }); render(); toast('Check that the file is where you saved it.');
      }, 'main wide'), soft(file.name + ', ' + size));
    } catch { ask.disabled = false; ask.textContent = 'Make a backup file'; toast('The backup could not be made. Close the app, open it again and retry.'); }
  }, 'main wide');
  slot.append(ask);
  return page('Backup',
    h('p', {}, 'Everything you enter stays on this ' + device + '. Nothing goes online. If it is lost, broken or replaced, a backup file brings it all back.'),
    h('section', { class: 'card' }, h('h2', {}, 'Save a backup'), h('p', {}, plural(C.length, 'certificate') + ', your answers and your class list. ' + (b && b.last ? 'Last backup: ' + nice(b.last) + '.' : 'No backup yet.')),
      h('p', {}, isApple ? 'Save it to Files, or email it to yourself.' : 'Keep it somewhere safe, like a drive you back up, or email it to yourself.'), slot, soft('The file holds your certificates, so keep it private.')),
    h('section', { class: 'card' }, h('h2', {}, 'Bring a backup back'), h('p', {}, 'Use this on a new phone, or to move to a computer. Nothing already here is removed.'), h('div', { class: 'acts' }, btn('Choose a backup file', pickBackup, 'wide'))),
    SAFARI() && h('section', { class: 'card tip' }, h('h2', {}, 'You are using this in Safari'), h('p', {}, 'Safari can erase what a website has saved if you don’t open it for a while. The Home Screen version keeps it, but starts empty. Make a backup first, then bring it back there.'), homeScreenHelp()));
}

function pickBackup() {
  const i = h('input', { type: 'file', accept: '.json,application/json' });
  i.addEventListener('change', async () => {
    const f = i.files[0]; if (!f) return;
    let back;
    try { back = readBackup(await f.text()); } catch (e) { openSheet('That file did not work', [h('p', {}, e.message), h('div', { class: 'acts' }, btn('Choose another', () => { closeSheet(); pickBackup(); }, 'main wide'))]); return; }
    const n = [...back.docs.values()].filter(d => d.kind === 'cert').length;
    openSheet('Bring this backup back?', [h('p', {}, (back.made ? 'Made ' + nice(back.made) + '. ' : '') + 'It has ' + plural(n, 'certificate') + ', ' + (back.files.length ? back.files.length + ' with a photo or PDF.' : 'none with a photo or PDF.')),
      soft('Anything already on this ' + device + ' stays. If a record is in both places, the newer one is kept.'),
      h('div', { class: 'acts' }, btn('Bring it back', async () => {
        const m = mergeBackup(docs, back);
        let files;
        try { files = m.files.map(x => ({ id: x.id, type: x.type, data: fromBase64(x.data) })); } catch { closeSheet(); toast('That backup file is damaged, so nothing was changed.'); return; }
        if (!await save({ docs: [...m.docs], files })) return;
        db.keep(); wizard = null; closeSheet(); go('home'); toast('Your backup is back.');
      }, 'main wide'), btn('Cancel', closeSheet, 'wide'))]);
  });
  i.click();
}

/* ---------- more ---------- */

function moreScreen() {
  const row = (title, line, act) => h('li', {}, h('button', { type: 'button', class: 'row', onclick: act }, h('span', { class: 'what' }, h('strong', {}, title), h('span', {}, line))));
  const p = profile(), b = docs.get('backup');
  return page('More', h('ul', { class: 'rows' },
    row('Practice questions', 'Get ready for a class', () => go('practice')),
    row('New Jersey rules', 'What is required, and what to confirm', () => go('rules')),
    row('How to renew', 'Steps, dates and costs', () => go('renew')),
    row('Backup', b && b.last ? 'Last one ' + shortDate(b.last) : 'Save a copy, or bring one back', () => go('backup')),
    row('My answers', p.license + ', expires ' + nice(p.exp), startSetup)),
    h('section', {}, h('h2', {}, 'Ask the Board'), h('p', {}, 'New Jersey Board of Nursing'), h('div', { class: 'acts' }, call('Call ' + PHONE, 'btn wide'))),
    footer());
}

/* ---------- start ---------- */

const SCREENS = { home: homeScreen, classes: classesScreen, certificates: certificatesScreen, more: moreScreen, practice: practiceScreen, rules: rulesScreen, renew: renewScreen, backup: backupScreen };

async function reload() { docs = await db.load(); }
async function start() {
  try { await reload(); } catch { broken = true; }
  addEventListener('hashchange', route);
  route();
  db.onOtherWindow(() => reload().then(() => { if (!sheet.open && !wizard) render(); }).catch(() => {}));
  // Dates move on while the app sleeps in the background.
  let day = today();
  document.addEventListener('visibilitychange', () => { if (!document.hidden && day !== today()) { day = today(); if (!sheet.open && !wizard) render(); } });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}
start();
