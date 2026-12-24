// Dates, the hour count, the plan and the backup file. Nothing here touches the page.
import { COURSES, TOPICS, byId } from './data.js';

export const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
export const parse = s => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
  if (!m) return null;
  const d = new Date(+m[1], m[2] - 1, +m[3]);
  return iso(d) === s ? d : null;
};
export const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
export const daysTo = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
export const cycleStart = exp => { const d = parse(exp); return iso(new Date(d.getFullYear() - 2, d.getMonth(), d.getDate() + 1)); };
export const nextExp = exp => { const d = parse(exp); return iso(new Date(d.getFullYear() + 2, d.getMonth(), d.getDate())); };
export const nice = s => parse(s).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
export const fmt = n => String(Number(Number(n).toFixed(2)));
export const hrs = n => fmt(n) + (fmt(n) === '1' ? ' hour' : ' hours');
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const NEED = 30;
export const EPS = 1e-6;

// New Jersey nursing licenses expire May 31, so only the year is a question.
export function expiryChoices(today) {
  const y = parse(today).getFullYear(), out = [];
  for (let i = y - 1; i <= y + 3; i++) {
    const left = daysTo(today, i + '-05-31');
    if (left >= -30 && left <= 820) out.push(i + '-05-31');
  }
  return out;
}

// How many hours count, and which required topics are still open.
export function ledger(p, certs) {
  const start = cycleStart(p.exp);
  const inCycle = c => c.date >= start && c.date <= p.exp;
  const sum = f => certs.filter(f).reduce((t, c) => t + (Number(c.hours) || 0), 0);
  const carry = clamp(Number(p.carry) || 0, 0, 15);
  const total = carry + sum(inCycle);
  const reqs = [];
  const add = (key, need, prior) => {
    const got = sum(c => c.topic === key && inCycle(c));
    reqs.push({ key, need, prior: !!prior, label: TOPICS[key].label, got, met: !!prior || got >= need - EPS });
  };
  add('opioid', 1);
  if (p.perinatal === 'yes') add('bias', 1, p.biasDone);
  if (p.license !== 'LPN' && p.organ !== 'yes') add('organ', 1, certs.some(c => c.topic === 'organ' && c.date < start && c.hours >= 1));
  if (p.license === 'APN') add('eol', 2);
  const topicGap = reqs.filter(r => !r.prior).reduce((t, r) => t + Math.max(0, r.need - r.got), 0);
  const left = Math.max(NEED - total, topicGap, 0);
  return { start, end: p.exp, carry, total, reqs, left, extra: Math.max(0, total - NEED), complete: left < EPS && reqs.every(r => r.met), inCycle };
}

// The list of classes that gets from the hours already logged to 30. It is worked
// out fresh each time, so it shrinks by itself as certificates are added.
export function buildPlan(L, certs, prefs, today) {
  const skip = new Set(prefs.skip), added = new Set(prefs.add);
  const logged = id => certs.filter(c => c.cid === id).reduce((t, c) => t + c.hours, 0);
  const room = c => c.flex ? Math.max(0, c.flex - logged(c.id)) : logged(c.id) ? 0 : c.hours;
  const out = [];
  const open = c => !skip.has(c.id) && room(c) > EPS && (!c.until || c.until >= today) && !out.some(x => x.id === c.id);
  const auto = c => open(c) && (!c.until || daysTo(today, c.until) >= 21);
  const take = (c, h) => out.push({ ...c, hours: h || c.hours });

  for (const r of L.reqs) {
    let gap = r.met ? 0 : r.need - r.got;
    for (const c of COURSES) if (gap > EPS && c.topic === r.key && (auto(c) || (added.has(c.id) && open(c)))) { take(c); gap -= c.hours; }
  }
  // The guideline class is light on signs of addiction, so its half-hour companion comes along.
  const guideline = out.some(c => c.id === 'cdc4701') || (!L.complete && certs.some(c => c.cid === 'cdc4701' && L.inCycle(c)));
  if (guideline && auto(byId.cdc4664)) take(byId.cdc4664);
  for (const id of prefs.add) if (byId[id] && open(byId[id])) take(byId[id], Math.min(byId[id].hours, room(byId[id])));

  if (!L.complete) {
    const after = () => L.total + out.reduce((t, c) => t + c.hours, 0);
    for (const c of COURSES) if (c.topic === 'general' && !c.flex && auto(c) && after() < NEED - EPS) take(c);
    for (const [id, most] of [['uwhepb', 6], ['uwhiv', Infinity]]) {
      const c = byId[id], gap = Math.ceil((NEED - after()) * 2 - EPS) / 2;
      const can = Math.min(gap, room(c), most - logged(id));
      if (can > EPS && auto(c)) take(c, can);
    }
  }
  // Anything whose credit is about to end goes to the front.
  const soon = c => c.until && daysTo(today, c.until) <= 21;
  return [...out.filter(soon).sort((a, b) => a.until < b.until ? -1 : 1), ...out.filter(c => !soon(c))];
}

// What the plan still cannot cover, in words, or an empty string.
export function shortfall(L, plan) {
  for (const r of L.reqs) {
    const gap = r.met ? 0 : r.need - r.got - plan.filter(c => c.topic === r.key).reduce((t, c) => t + c.hours, 0);
    if (gap > EPS) return hrs(gap) + ' short on ' + r.label.toLowerCase();
  }
  const gap = NEED - L.total - plan.reduce((t, c) => t + c.hours, 0);
  return gap > EPS ? hrs(gap) + ' short of 30' : '';
}

/* ---------- backup file ---------- */

export const APP = 'nj-nursing-ce';
export const FILE_TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' };
const str = (v, max) => typeof v === 'string' ? v.slice(0, max) : '';
const ident = v => typeof v === 'string' && /^[\w-]{1,60}$/.test(v) ? v : null;
const ids = v => (Array.isArray(v) ? v : []).filter(x => byId[x]);
const stamp = v => Number.isFinite(v) ? v : 0;

function cleanCert(d) {
  const hours = Number(d.hours);
  if (!str(d.title, 300) || !parse(d.date) || !(hours > 0 && hours <= 100)) return null;
  return { kind: 'cert', title: str(d.title, 300), by: str(d.by, 200), date: d.date, hours, topic: TOPICS[d.topic] ? d.topic : 'general',
    acc: str(d.acc, 200), cid: byId[d.cid] ? d.cid : null, file: ident(d.file), saved: stamp(d.saved) };
}
function cleanProfile(d) {
  if (!d || !parse(d.exp) || !['RN', 'LPN', 'APN'].includes(d.license)) return null;
  return { license: d.license, exp: d.exp, perinatal: d.perinatal === 'yes' ? 'yes' : 'no', organ: ['yes', 'no'].includes(d.organ) ? d.organ : 'unsure',
    carry: clamp(Number(d.carry) || 0, 0, 15), biasDone: !!d.biasDone, saved: stamp(d.saved) };
}

// Reads a backup file's text and keeps only what has the right shape.
export function readBackup(text) {
  let raw;
  try { raw = JSON.parse(text); } catch { raw = null; }
  if (!raw || raw.app !== APP || typeof raw.docs !== 'object' || !raw.docs) throw new Error('That is not a backup from this app. Look for a file that starts with “nj-nursing-ce-backup”.');
  if (raw.version > 1) throw new Error('That backup was made by a newer version. Close this app, open it again with internet on, and try once more.');
  const docs = new Map(), files = [];
  const p = cleanProfile(raw.docs.profile);
  if (p) docs.set('profile', p);
  if (raw.docs.prefs) docs.set('prefs', { skip: ids(raw.docs.prefs.skip), add: ids(raw.docs.prefs.add) });
  if (raw.docs.steps && parse(raw.docs.steps.exp)) {
    const d = raw.docs.steps.done || {};
    docs.set('steps', { exp: raw.docs.steps.exp, done: { addr: !!d.addr, pay: !!d.pay, check: !!d.check }, saved: stamp(raw.docs.steps.saved) });
  }
  for (const f of Array.isArray(raw.files) ? raw.files : []) {
    if (f && ident(f.id) && FILE_TYPES[f.type] && typeof f.data === 'string') files.push({ id: f.id, type: f.type, data: f.data });
  }
  const have = new Set(files.map(f => f.id));
  for (const [id, d] of Object.entries(raw.docs)) {
    const c = /^c-/.test(id) && ident(id) && d ? cleanCert(d) : null;
    if (c) docs.set(id, { ...c, file: have.has(c.file) ? c.file : null });
  }
  return { made: parse(String(raw.made).slice(0, 10)) ? raw.made.slice(0, 10) : null, docs, files };
}

// Joins a backup to what is on this device. Nothing here is removed: a record that
// is in both places keeps whichever copy was saved last.
export function mergeBackup(here, back) {
  const out = new Map();
  const newer = (id, d) => !here.get(id) || (d.saved || 0) > (here.get(id).saved || 0);
  for (const [id, d] of back.docs) {
    if (id === 'prefs') {
      const mine = here.get('prefs') || { skip: [], add: [] };
      const skip = new Set([...mine.skip, ...d.skip.filter(x => !mine.add.includes(x))]);
      const add = new Set([...mine.add, ...d.add.filter(x => !skip.has(x))]);
      out.set(id, { skip: [...skip], add: [...add] });
    } else if (newer(id, d)) {
      const old = here.get(id);
      out.set(id, d.kind === 'cert' && !d.file && old && old.file ? { ...d, file: old.file } : d);
    } else if (d.file && !here.get(id).file) out.set(id, { ...here.get(id), file: d.file });
  }
  const wanted = new Set([...out.values()].map(d => d.file).filter(Boolean));
  return { docs: out, files: back.files.filter(f => wanted.has(f.id)) };
}

/* ---------- files to take away ---------- */

export function auditList(p, certs) {
  const q = v => { v = String(v ?? ''); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
  const L = ledger(p, certs);
  return [['Date completed', 'Course', 'Provider', 'Contact hours', 'Topic', 'Accredited by', 'Certificate saved', 'In this cycle'],
    ...certs.map(c => [c.date, c.title, c.by, c.hours, (TOPICS[c.topic] || TOPICS.general).label, c.acc, c.file ? 'Yes' : 'No', L.inCycle(c) ? 'Yes' : 'No'])]
    .map(r => r.map(q).join(',')).join('\r\n');
}

export const importantDates = p => [
  [cycleStart(p.exp), 'Hours start counting from this date'],
  [addDays(p.exp, -90), 'Last day to ask the Board for a hardship waiver'],
  [addDays(p.exp, -60), 'Renewal notice due from the Board'],
  [p.exp, 'License expires. Hours and renewal are due'],
  [addDays(p.exp, 30), 'Last day to renew late, with a fee'],
];

export function calendarFile(p, today) {
  const events = [
    [-180, 'NJ nursing CE: check your hours', 'Six months to renewal.'],
    [-90, 'NJ nursing CE: last day for a waiver request', 'Hardship waivers must be requested in writing at least 90 days before renewal.'],
    [-60, 'NJ nursing license: look for your renewal notice', 'Board of Nursing: (973) 504-6430'],
    [-30, 'NJ nursing license: finish hours and renew', 'One month left.'],
    [0, 'NJ nursing license expires today', 'Renew before midnight. Late renewal is allowed for 30 days with a fee.'],
  ].map(([n, s, d]) => [addDays(p.exp, n), s, d]).filter(x => x[0] >= today);
  const c = d => d.replace(/-/g, ''), now = new Date().toISOString().replace(/[-:]|\.\d+/g, '');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//NJ Nursing CE//EN', ...events.flatMap(([d, s, x]) => ['BEGIN:VEVENT', 'UID:' + c(d) + '@nj-nursing-ce', 'DTSTAMP:' + now,
    'DTSTART;VALUE=DATE:' + c(d), 'DTEND;VALUE=DATE:' + c(addDays(d, 1)), 'SUMMARY:' + s, 'DESCRIPTION:' + x.replace(/,/g, '\\,'),
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + s, 'TRIGGER:PT9H', 'END:VALARM', 'END:VEVENT']), 'END:VCALENDAR'].join('\r\n');
}
