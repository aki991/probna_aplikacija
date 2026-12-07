// Pretraga po imenu vlasnika i nazivu auta, bez interneta i bez AI.
// Radi sa padežima ("astru" -> Astra, "dragana stefanovića" -> Dragan Stefanović).

const STOP = new Set([
  'nadji', 'nadjes', 'pronadji', 'trazi', 'potrazi', 'pokazi', 'prikazi', 'otvori',
  'mi', 'mu', 'joj', 'meni', 'auto', 'automobil', 'kola', 'vozilo', 'od', 'za', 'kod',
  'je', 'i', 'a', 'sa', 'iz', 'na', 'u', 'to', 'taj', 'tu', 'onaj', 'molim', 'te',
  'gospodina', 'gospodin', 'gospodje', 'gospodja', 'cika', 'ciku', 'majstor'
]);

const CMD = { pozovi: 'call', zovi: 'call', okreni: 'call', poruka: 'sms', posalji: 'sms', javi: 'sms', viber: 'viber' };

// Google ponekad vrati srpski na ćirilici – prebaci u latinicu.
const CYR = { а:'a',б:'b',в:'v',г:'g',д:'d',ђ:'đ',е:'e',ж:'ž',з:'z',и:'i',ј:'j',к:'k',л:'l',љ:'lj',м:'m',н:'n',њ:'nj',о:'o',п:'p',р:'r',с:'s',т:'t',ћ:'ć',у:'u',ф:'f',х:'h',ц:'c',ч:'č',џ:'dž',ш:'š' };
export function toLatin(s) {
  return String(s || '').replace(/[Ѐ-ӿ]/g, (ch) => {
    const lo = ch.toLowerCase();
    const t = CYR[lo];
    if (t === undefined) return ch;
    return ch === lo ? t : t.charAt(0).toUpperCase() + t.slice(1);
  });
}

export function normalize(s) {
  return toLatin(s)
    .toLowerCase()
    .replace(/đ/g, 'dj').replace(/[čć]/g, 'c').replace(/š/g, 's').replace(/ž/g, 'z')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function commonPrefix(a, b) {
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return i;
}

// Da li izgovorena reč (q) odgovara reči iz baze (w), uz padeže.
export function wordMatch(q, w) {
  if (q === w) return 1;
  if (q.length < 2 || w.length < 2) return 0;          // "j", "x" samo tačno
  if (/^\d+$/.test(q) || /^\d+$/.test(w)) return 0;    // brojevi samo tačno
  if (q.startsWith(w) && w.length >= 3) return 0.9;    // dragana -> dragan
  if (w.startsWith(q) && q.length >= 3) return 0.8;    // stef -> stefanovic
  const p = commonPrefix(q, w);
  const min = Math.min(q.length, w.length);
  if (p >= 3 && p >= min - 1) return 0.75;             // astru -> astra, marka -> marko
  return 0;
}

export function vehicleWords(v) {
  return normalize([v.owner, v.car, v.year].filter(Boolean).join(' ')).split(' ').filter(Boolean);
}

export function parseCommand(text) {
  const words = normalize(text).split(' ').filter(Boolean);
  let command = null;
  if (words.length && CMD[words[0]]) command = CMD[words.shift()];
  return { command, words: words.filter((w) => !STOP.has(w)) };
}

export function search(vehicles, text) {
  const { command, words } = parseCommand(text);
  if (!words.length) return { command, results: [] };
  const results = [];
  for (const v of vehicles) {
    const vw = vehicleWords(v);
    let score = 0;
    let hits = 0;
    for (const q of words) {
      let best = 0;
      for (const w of vw) best = Math.max(best, wordMatch(q, w));
      if (best > 0) { score += best; hits++; }
    }
    if (hits) results.push({ v, score: score + hits / (vw.length + 1) * 0.1, hits });
  }
  results.sort((a, b) => b.score - a.score);
  // Ako se nešto poklapa sa svim rečima, prikaži samo takve.
  const maxHits = results.length ? Math.max(...results.map((r) => r.hits)) : 0;
  return { command, results: results.filter((r) => r.hits === maxHits).slice(0, 8).map((r) => r.v) };
}

// Od više varijanti koje vrati prepoznavanje govora, uzmi onu sa najboljim rezultatom.
export function searchBest(vehicles, variants) {
  let best = { text: variants[0] || '', command: null, results: [] };
  for (const t of variants) {
    const r = search(vehicles, t);
    if (r.results.length && (!best.results.length || r.results.length < best.results.length)) {
      best = { text: t, ...r };
    }
  }
  return best;
}

// 064 123 4567 -> 381641234567
export function intlPhone(phone) {
  let d = String(phone || '').replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('0')) d = '381' + d.slice(1);
  return d;
}
