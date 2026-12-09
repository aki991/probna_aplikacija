// Poslovna logika radionice: status vozila, obračun, podsetnik za servis, firme za delove.
import { normalize, toLatin, intlPhone } from './search.js';

// ---------- status ----------
export const STATUSES = [
  { k: 'ceka', label: 'Čeka' },
  { k: 'radi', label: 'U radu' },
  { k: 'delovi', label: 'Čeka delove' },
  { k: 'gotovo', label: 'Gotovo' },
  { k: 'preuzeto', label: 'Preuzeto' }
];
export const statusLabel = (k) => (STATUSES.find((s) => s.k === k) || {}).label || '';
export const inShop = (v) => ['ceka', 'radi', 'delovi', 'gotovo'].includes(v.status);
export const statusOrder = (k) => { const i = STATUSES.findIndex((s) => s.k === k); return i < 0 ? 99 : i; };

// ---------- obračun ----------
export const billOf = (v) => v.bill || { items: [], paid: false };
export const itemSum = (i) => (Number(i.qty) || 0) * (Number(i.price) || 0);
export function billTotals(v) {
  const items = billOf(v).items;
  const parts = items.filter((i) => i.kind !== 'rad').reduce((s, i) => s + itemSum(i), 0);
  const labor = items.filter((i) => i.kind === 'rad').reduce((s, i) => s + itemSum(i), 0);
  return { parts, labor, total: parts + labor };
}
export const fmtMoney = (n) => Math.round(Number(n) || 0).toLocaleString('sr-RS') + ' din';
export const owes = (v) => billTotals(v).total > 0 && !billOf(v).paid;

const THOUSAND = new Set(['hiljada', 'hiljade', 'hiljadu', 'iljada']);
const UNIT = new Set(['komad', 'komada', 'kom', 'komadi', 'litar', 'litra', 'litara', 'l', 'lit', 'kesa', 'pakovanje', 'pakovanja', 'metar', 'metra', 'metara', 'kg', 'kila']);
const DROP = new Set(['dinara', 'din', 'dinar', 'rsd', 'po', 'cena', 'cenom', 'kosta', 'stavka', 'stavku', 'dodaj', 'upisi', 'ubaci', 'je', 'za', 'od', 'i', 'ukupno']);
const NUM_WORDS = {
  jedan: 1, jedna: 1, jedno: 1, jednu: 1, dva: 2, dve: 2, tri: 3, cetiri: 4, pet: 5, sest: 6, sedam: 7, osam: 8, devet: 9, deset: 10,
  jedanaest: 11, dvanaest: 12, trinaest: 13, cetrnaest: 14, petnaest: 15, sesnaest: 16, sedamnaest: 17, osamnaest: 18, devetnaest: 19,
  dvadeset: 20, trideset: 30, cetrdeset: 40, pedeset: 50, sezdeset: 60, sedamdeset: 70, osamdeset: 80, devedeset: 90,
  sto: 100, stotinu: 100, dvesta: 200, dvesto: 200, trista: 300, tristo: 300, cetiristo: 400, petsto: 500, seststo: 600, sesto: 600,
  sedamsto: 700, osamsto: 800, devetsto: 900
};
const LABOR = /^(rad|radna|radni|usluga|usluge|montaza|demontaza|dijagnostika|izrada|servisiranje|ugradnja|zamena)\b/;

// "8.500" / "8 500" / "dve hiljade petsto" -> broj; vraća { value, used: [indeksi] }
function readNumber(toks, i) {
  const used = [];
  const t0 = toks[i];
  const r = t0.raw.replace(/\./g, '').replace(',', '.');
  if (/^\d+(\.\d+)?$/.test(r)) {
    let value = Number(r);
    used.push(i);
    let j = i + 1;
    if (toks[j] && THOUSAND.has(toks[j].n)) { value *= 1000; used.push(j); j++; }
    else if (toks[j] && /^\d{3}$/.test(toks[j].raw) && Number.isInteger(value) && value >= 1 && value < 1000) { value = value * 1000 + Number(toks[j].raw); used.push(j); j++; }
    // "2 hiljade 500" / "dve hiljade petsto"
    if (value >= 1000 && value % 1000 === 0 && toks[j]) {
      const rest = readWords(toks, j);
      if (rest && rest.value < 1000) { value += rest.value; used.push(...rest.used); }
      else if (/^\d{1,3}$/.test(toks[j].raw) && used.length > 1) { value += Number(toks[j].raw); used.push(j); }
    }
    return { value, used };
  }
  return readWords(toks, i);
}

// niz reči-brojeva: "dve hiljade petsto" -> 2500
function readWords(toks, i) {
  let total = 0;
  let cur = 0;
  let j = i;
  const used = [];
  while (toks[j]) {
    const n = toks[j].n;
    if (NUM_WORDS[n] !== undefined) { cur += NUM_WORDS[n]; used.push(j); j++; continue; }
    if (THOUSAND.has(n)) { total += (cur || 1) * 1000; cur = 0; used.push(j); j++; continue; }
    break;
  }
  if (!used.length) return null;
  return { value: total + cur, used };
}

/**
 * Stavka obračuna iz izgovorenog teksta:
 * "alternator 8500 dinara" -> { name: 'Alternator', qty: 1, price: 8500, kind: 'deo' }
 * "ulje 4 litra po 1200"   -> { name: 'Ulje', qty: 4, price: 1200 }
 * "rad 3000"               -> { name: 'Rad', qty: 1, price: 3000, kind: 'rad' }
 */
export function parseItem(text) {
  const toks = toLatin(text).replace(/(\d)\s*[.,]\s*(\d{3})\b/g, '$1$2').split(/\s+/).filter(Boolean)
    .map((raw) => ({ raw: raw.replace(/[,;:]$/, ''), n: normalize(raw).replace(/\s+/g, '') }));
  const used = new Set();
  let qty = 1;
  let price = 0;
  const po = toks.findIndex((t) => t.n === 'po');
  if (po >= 0 && toks[po + 1]) {
    const p = readNumber(toks, po + 1);
    if (p) { price = p.value; p.used.forEach((u) => used.add(u)); }
    // količina: prvi broj ispred "po" ("4 litra po", "dve svećice po")
    for (let k = 0; k < po; k++) {
      const q = readNumber(toks, k);
      if (q) { qty = q.value; q.used.forEach((u) => used.add(u)); break; }
    }
  } else {
    const nums = [];
    for (let i = 0; i < toks.length; i++) {
      if (used.has(i)) continue;
      const r = readNumber(toks, i);
      if (r) { nums.push({ ...r, i }); r.used.forEach((u) => used.add(u)); i = r.used[r.used.length - 1]; }
    }
    // broj ispred jedinice je količina, poslednji broj je cena
    const qn = nums.find((x) => toks[x.used[x.used.length - 1] + 1] && UNIT.has(toks[x.used[x.used.length - 1] + 1].n));
    if (qn) qty = qn.value;
    const pn = [...nums].reverse().find((x) => x !== qn);
    if (pn) price = pn.value;
    for (const x of nums) if (x !== qn && x !== pn) x.used.forEach((u) => used.delete(u));
  }
  const words = toks.filter((t, i) => !used.has(i) && !UNIT.has(t.n) && !DROP.has(t.n)).map((t) => t.raw);
  let name = words.join(' ').trim();
  name = name.charAt(0).toUpperCase() + name.slice(1);
  const kind = LABOR.test(normalize(name)) ? 'rad' : 'deo';
  return { name, qty, price, kind };
}

// ---------- podsetnik za servis ----------
export const DEFAULT_INTERVALS = { maliKm: 15000, maliMonths: 12, velikiKm: 90000, velikiMonths: 60 };

function dateOf(d) {
  const m = String(d || '').match(/^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?$/);
  if (!m) return null;
  return new Date(+m[1], m[2] ? +m[2] - 1 : 6, m[3] ? +m[3] : m[2] ? 15 : 1);
}
const monthsBetween = (a, b) => (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth() - (b.getDate() < a.getDate() ? 1 : 0);
const addMonths = (d, n) => new Date(d.getFullYear(), d.getMonth() + n, d.getDate());

/**
 * Za mali i veliki servis: kad je bio poslednji, kad je sledeći i da li je vreme.
 * Vraća [{ kind, label, last, kmSince, monthsSince, nextKm, nextDate, due }] – samo za servise koji postoje u istoriji.
 */
export function serviceStatus(v, intervals = DEFAULT_INTERVALS, now = new Date()) {
  const iv = { ...DEFAULT_INTERVALS, ...intervals };
  const hist = [...(v.history || [])].sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  const out = [];
  for (const [kind, label, km, months] of [['mali', 'Mali servis', iv.maliKm, iv.maliMonths], ['veliki', 'Veliki servis', iv.velikiKm, iv.velikiMonths]]) {
    const last = hist.find((h) => normalize(h.text).includes(kind + ' servis'));
    if (!last) continue;
    const d = dateOf(last.date);
    const lastKm = Number(last.km) || 0;
    const curKm = Number(v.km) || 0;
    const kmSince = lastKm && curKm >= lastKm ? curKm - lastKm : null;
    const monthsSince = d ? monthsBetween(d, now) : null;
    const nextKm = lastKm && km ? lastKm + Number(km) : null;
    const nextDate = d && months ? addMonths(d, Number(months)) : null;
    const due = (kmSince !== null && km && kmSince >= Number(km) - 1000) || (monthsSince !== null && months && monthsSince >= Number(months) - 1);
    out.push({ kind, label, last, kmSince, monthsSince, nextKm, nextDate, due: !!due });
  }
  return out;
}

export function agoText(months) {
  if (months === null || months === undefined || months < 0) return '';
  const pl = (n, one, few, many) => (n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? few : many);
  if (months < 1) return 'manje od mesec dana';
  if (months < 12) return months === 1 ? 'mesec dana' : `${months} ${pl(months, 'mesec', 'meseca', 'meseci')}`;
  const y = Math.floor(months / 12);
  return y === 1 ? 'godinu dana' : `${y} ${pl(y, 'godinu', 'godine', 'godina')}`;
}

export function reminderText(v, s, shopName = '') {
  const what = s.label.toLowerCase();
  const since = s.monthsSince !== null ? `prošlo je ${agoText(s.monthsSince)}` : 'vreme je';
  const car = `${v.car}${v.plate ? ' (' + v.plate + ')' : ''}`;
  return `Poštovani, ${since} od poslednjeg ${what === 'mali servis' ? 'malog' : 'velikog'} servisa za vaš ${car}. ` +
    `Preporučujemo da zakažete ${what}. Javite se da dogovorimo termin.${shopName ? '\n' + shopName : ''}`;
}

// ---------- firme za delove ----------
export const VIA = [
  { k: 'viber', label: 'Viber' },
  { k: 'sms', label: 'SMS' },
  { k: 'whatsapp', label: 'WhatsApp' }
];

/** Link koji otvara razgovor sa firmom i već upisanim tekstom. */
export function supplierUrl(sup, text, viberPlus = true) {
  const num = intlPhone(sup.phone);
  const t = encodeURIComponent(text);
  if (sup.via === 'sms') return `sms:+${num}?body=${t}`;
  if (sup.via === 'whatsapp') return `https://wa.me/${num}?text=${t}`;
  return `viber://chat?number=${viberPlus ? '%2B' : ''}${num}&draft=${t}`;
}
