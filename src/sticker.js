// Servisna nalepnica: slika koja se sama popuni iz onoga što je urađeno, a majstor može da je ispravi pre slanja.
import { normalize, toLatin } from './search.js';
import { parseHistory, fmtDate } from './voiceAdd.js';

const INK = '#17181A';
const ACCENT = '#C2410C';
const LIGHT = '#F4F4F2';
const MUTED = '#5B5F66';

// ---------- šta je urađeno ----------
// Redosled je bitan: posebne stvari (filter ulja, ulje menjača) se uzmu pre opšteg „ulje".
const RULES = [
  ['Mali servis', /\bmali\w* servis\w*/],
  ['Veliki servis', /\bvelik\w* servis\w*/],
  ['Ulje menjača', /\bulj\w* (u |za )?menjac\w*|\bmenjac\w* ulj\w*/],
  ['Filter ulja', /\bfilter\w* (za )?ulj\w*|\buljn\w* filter\w*/],
  ['Filter vazduha', /\bfilter\w* (za )?vazduh\w*|\bvazdusn\w* filter\w*|\bvazduh\w*/],
  ['Filter kabine', /\bfilter\w* (za )?(kabin|klim|polen)\w*|\b(kabin|polen)\w*( filter\w*)?|\bklim\w* filter\w*/],
  ['Filter goriva', /\bfilter\w* (za )?(goriv|naft|dizel)\w*|\bgoriv\w*( filter\w*)?|\bdizel filter\w*/],
  ['Motorno ulje', /\bmotorn\w* ulj\w*|\bulj\w*|\b\d{1,2} ?w ?\d{2}\b/],
  ['Svećice', /\bsvecic\w*/],
  ['Grejači', /\bgrejac\w*/],
  ['Zupčasti kaiš', /\b(set )?zup(cast|cen)\w*( kais\w*)?|\brazvod\w*/],
  ['PK kaiš', /\bpk( kais\w*)?\b|\bpomocn\w* kais\w*|\bkais\w* alternator\w*|\bmikro ?kais\w*/],
  ['Antifriz', /\bantifriz\w*|\brashladn\w* tecnost\w*/],
  ['Kočiona tečnost', /\bkocion\w* tecnost\w*/],
  ['', /\b\d{1,2}( \d{1,2})? (l|lit|litr\w*)\b/]   // količina ulja („4,3 l") – ide uz ulje, nije posebna stavka
];
const GENERIC_FILTER = /^(zamena |zamenjen\w* |nov\w* )?filter(a|i)?$/;
const OIL = 'Motorno ulje';

function detect(n) {
  let rest = ` ${n} `;
  const labels = [];
  for (const [label, re] of RULES) {
    const g = new RegExp(re.source, 'g');
    if (g.test(rest)) { if (label) labels.push(label); rest = rest.replace(new RegExp(re.source, 'g'), ' '); }
  }
  return labels;
}

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/** Stavke za nalepnicu iz teksta posla (npr. „mali servis, ulje 5W30 4,3 l i filter vazduha") i delova iz obračuna. */
export function workItems(text, billItems = []) {
  const out = [];
  const has = (label) => out.some((x) => normalize(x) === normalize(label));
  const add = (label) => { if (label && !has(label)) out.push(label); };
  let genericFilter = false;

  const frags = [];
  for (const f of String(text || '').split(/(?<!\d),|,(?!\d)|[;\n+]|\s\/\s/)) {
    // „ulje i filter" se deli na dve stavke; „kočnice prednje i zadnje" ostaje jedna
    if (detect(normalize(f)).length && /\si\s/.test(f)) frags.push(...f.split(/\s+i\s+/));
    else frags.push(f);
  }
  for (const raw of frags) {
    const f = raw.replace(/^\s*(urađeno|uradjeno)\s*:\s*/i, '').trim().replace(/[.!]+$/, '');
    const n = normalize(f);
    if (!n) continue;
    if (GENERIC_FILTER.test(n)) { genericFilter = true; continue; }
    const labels = detect(n);
    if (labels.length) labels.forEach(add);
    else add(cap(f));
  }
  if (genericFilter) add(has(OIL) ? 'Filter ulja' : 'Filteri');

  for (const it of billItems || []) {
    if (it.kind === 'rad' || !String(it.name || '').trim()) continue;
    const labels = detect(normalize(it.name));
    if (labels.length) labels.forEach(add);
    else add(String(it.name).trim().slice(0, 70));
  }

  return withOilDetails(out, [text, ...(billItems || []).map((x) => x.name)].join(' '));
}

// Ulju dodaj gradaciju i količinu ako su napisane: „Motorno ulje 5W-30 (4,3 l)".
function withOilDetails(items, text) {
  const i = items.findIndex((x) => x === OIL);
  if (i < 0) return items;
  const t = String(text || '');
  const g = t.match(/\b(\d{1,2})\s*[wW]\s*-?\s*(\d{2})\b/);
  const q = t.match(/\b(\d{1,2}(?:[.,]\d{1,2})?)\s*(?:l|lit|litr\w*)\b/i);
  const out = [...items];
  out[i] = OIL + (g ? ` ${g[1]}W-${g[2]}` : '') + (q ? ` (${q[1].replace('.', ',')} l)` : '');
  return out;
}

/** Sledeći servis ima smisla samo posle servisa ili zamene ulja (ne posle popravke alternatora). */
export const wantsNext = (items) => items.some((x) => /^(Mali servis|Veliki servis|Motorno ulje)/.test(x));

// ---------- sledeći servis ----------
/** „11.12.2026." / „12.2026." / „2026." -> Date */
export function parseShownDate(s) {
  let m = String(s || '').match(/(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})/);
  if (m) return new Date(+m[3], +m[2] - 1, +m[1]);
  m = String(s || '').match(/(\d{1,2})\.\s*(\d{4})/);
  if (m) return new Date(+m[2], +m[1] - 1, 15);
  m = String(s || '').match(/\b(\d{4})\b/);
  return m ? new Date(+m[1], 6, 1) : null;
}
const monthYear = (d) => `${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}.`;

/** Sledeći servis = kilometraža + interval malog servisa, ili datum + meseci iz podešavanja. */
export function nextService(km, date, iv) {
  const k = Number(String(km ?? '').replace(/\D/g, '')) || 0;
  const d = parseShownDate(date);
  const months = Number(iv?.maliMonths) || 0;
  return {
    km: k && Number(iv?.maliKm) ? String(k + Number(iv.maliKm)) : '',
    date: d && months ? monthYear(new Date(d.getFullYear(), d.getMonth() + months, d.getDate())) : ''
  };
}

// ---------- glasom ----------
// „mali servis veliki servis pločice", „kilometraža 180 hiljada", „napomena …", „sledeći servis 195000",
// „bez sledećeg servisa", „datum 15. marta", „obriši poslednje", „obriši pločice", „obriši sve".
const NUMW = {
  nula: 0, jedan: 1, jedna: 1, jednu: 1, dva: 2, dve: 2, tri: 3, cetiri: 4, pet: 5, sest: 6, sedam: 7, osam: 8, devet: 9, deset: 10,
  jedanaest: 11, dvanaest: 12, trinaest: 13, cetrnaest: 14, petnaest: 15, sesnaest: 16, sedamnaest: 17, osamnaest: 18, devetnaest: 19,
  dvadeset: 20, trideset: 30, cetrdeset: 40, pedeset: 50, sezdeset: 60, sedamdeset: 70, osamdeset: 80, devedeset: 90,
  sto: 100, stotinu: 100, dvesta: 200, dvesto: 200, trista: 300, tristo: 300, cetiristo: 400, petsto: 500, sesto: 600, seststo: 600,
  sedamsto: 700, osamsto: 800, devetsto: 900
};
const isThousand = (n) => /^(hiljad|iljad|hilj)/.test(n);
const NUM_FILLER = /^(km|kilometar\w*|kilometr\w*|je|na|iznosi|ima|trenutn\w*|sad|sada|oko|tacno|do|pri|od)$/;
const MONTH_WORD = /^(januar|februar|mart|april|maj|jun|jul|avgust|septemb|oktob|novemb|decemb)\w*$/;
const DATE_FILLER = /^(danas|juce|godine|godina|je|na|dana)$/;
// reči koje razdvajaju stavke i same se ne upisuju
const SPLIT_WORDS = /^(i|a|pa|jos|je|smo|su|sam|takodje|plus|onda|zatim|uradjen\w*|odradjen\w*|radjen\w*|uradili|uradio|trenutn\w*|molim|te|dodaj|upisi|ubaci|stavi|napisi|i jos)$/;
const DROP_CHUNK = /^((zamena|zamenu|zamenjen\w*|promena|promenu|promenjen\w*|nov\w*|servis|stavke?|takodje)\s*)+$/;

/** Broj iz govora: „180000", „180.000", „180 000", „180 hiljada", „sto osamdeset hiljada", „180 hiljada 500". */
export function spokenNumber(text) {
  const raw = toLatin(String(text || '')).replace(/(\d)[.\s](?=\d{3}(?!\d))/g, '$1');
  let total = 0, cur = 0, any = false;
  for (const w of raw.split(/\s+/)) {
    const n = normalize(w).replace(/\s+/g, '');
    if (!n) continue;
    if (/^\d+$/.test(n)) { cur += Number(n); any = true; } else if (n in NUMW) { cur += NUMW[n]; any = true; } else if (isThousand(n)) { total += (cur || 1) * 1000; cur = 0; any = true; }
  }
  return any ? total + cur : 0;
}

function wordList(text) {
  return toLatin(String(text || '')).replace(/(\d)\s*,\s*(\d)/g, '$1,$2').replace(/(\d)[.\s](?=\d{3}(?!\d))/g, '$1')
    .split(/[\s;]+|(?<!\d),|,(?!\d)/).map((raw) => ({ raw: raw.replace(/^[.\-–:]+|[.\-–:!?]+$/g, ''), n: normalize(raw).replace(/\s+/g, ' ') }))
    .filter((w) => w.n);
}
const isNumWord = (w) => /^\d[\d ]*$/.test(w.n) || w.n in NUMW || isThousand(w.n);

// Stavke iz reči bez zareza: poznate stvari po pravilima, ostalo kako je izgovoreno, redom.
function itemsFromWords(words) {
  if (!words.length) return [];
  const starts = [];
  let s = '';
  for (const w of words) { starts.push(s.length + 1); s += ' ' + w.n; }
  s += ' ';
  const covered = new Array(words.length).fill(false);
  const found = [];   // [wordIndex, label]
  const wordAt = (pos) => { let k = 0; while (k + 1 < starts.length && starts[k + 1] <= pos) k++; return k; };
  for (const [label, re] of RULES) {
    const g = new RegExp(re.source, 'g');
    let m;
    while ((m = g.exec(s))) {
      if (!m[0].trim()) { g.lastIndex++; continue; }
      const a = wordAt(m.index + (m[0].length - m[0].trimStart().length));
      const b = wordAt(m.index + m[0].trimEnd().length - 1);
      for (let k = a; k <= b; k++) covered[k] = true;
      if (label && !found.some((f) => f[1] === label)) found.push([a, label]);
    }
    s = s.replace(new RegExp(re.source, 'g'), (x) => ' '.repeat(x.length));
  }
  const chunks = [];   // [wordIndex, tekst]
  let run = [];
  const flush = () => {
    if (!run.length) return;
    const n = run.map((k) => words[k].n).join(' ');
    if (!DROP_CHUNK.test(n)) chunks.push([run[0], GENERIC_FILTER.test(n) ? '__filter' : cap(run.map((k) => words[k].raw).join(' '))]);
    run = [];
  };
  const SIDE = /^(prednj|zadnj|lev|desn|ob[ea]$|gornj|donj|unutrasnj|spoljn)/;
  words.forEach((w, k) => {
    // „prednje i zadnje" ostaje jedna stavka
    const keepI = w.n === 'i' && run.length && SIDE.test(words[k - 1].n) && words[k + 1] && SIDE.test(words[k + 1].n) && !covered[k + 1];
    if (covered[k] || (SPLIT_WORDS.test(w.n) && !keepI)) flush(); else run.push(k);
  });
  flush();
  const all = [...found, ...chunks].sort((x, y) => x[0] - y[0]).map((x) => x[1]);
  const hasOil = all.includes(OIL);
  const out = [];
  for (const it of all) {
    const v = it === '__filter' ? (hasOil ? 'Filter ulja' : 'Filteri') : it;
    if (!out.some((x) => normalize(x) === normalize(v))) out.push(v);
  }
  return withOilDetails(out, words.map((w) => w.raw).join(' '));
}

/**
 * Šta je izgovoreno za nalepnicu.
 * Vraća { items, km, nextKm, next (true/false/undefined), note, date, removeLast, clear, remove: [stavke] }.
 */
export function parseStickerVoice(text, now = new Date()) {
  const words = wordList(text);
  const r = { items: [], km: '', nextKm: '', next: undefined, note: '', date: '', removeLast: false, clear: false, remove: [] };
  const N = (i) => (words[i] ? words[i].n : '');
  const itemWords = [];
  let i = 0;
  while (i < words.length) {
    const n = N(i);
    // brisanje
    if (/^(obrisi|izbrisi|ukloni|skloni|izbaci|brisi)$/.test(n) && !/^(sledec|slijedec|naredn)/.test(N(i + 1))) {
      const rest = words.slice(i + 1);
      const rn = rest.map((w) => w.n).join(' ');
      if (/^(sve|svе|sve stavke|celu listu|sve to)\b/.test(rn)) r.clear = true;
      else if (!rest.length || /^(poslednj|zadnj)/.test(rn)) r.removeLast = true;
      else r.remove.push(...itemsFromWords(rest));
      break;
    }
    // napomena: uzima sve do kraja
    if (/^napomen/.test(n)) {
      r.note = cap(words.slice(i + 1).map((w) => w.raw).join(' ').replace(/^(je|glasi)\s+/i, '').trim());
      break;
    }
    // sledeći servis (ili bez njega)
    if (/^(sledec|slijedec|naredn|sljedec)/.test(n) && /^servis/.test(N(i + 1))) {
      const neg = /^(bez|ukloni|obrisi|izbrisi|skloni|izbaci|nema|ne)$/.test(N(i - 1));
      if (neg) { itemWords.pop(); r.next = false; i += 2; continue; }
      r.next = true;
      let j = i + 2;
      const num = [];
      while (j < words.length && (isNumWord(words[j]) || NUM_FILLER.test(N(j)))) { num.push(words[j].raw); j++; }
      const k = spokenNumber(num.join(' '));
      if (k >= 1000) r.nextKm = String(k);
      i = j;
      continue;
    }
    if (/^(bez|nema)$/.test(n) && /^(sledec|slijedec|naredn|sljedec)/.test(N(i + 1))) { r.next = false; i += 3; continue; }
    // kilometraža
    if (/^kilometraz/.test(n) || (/^(km|kilometar\w*|kilometr\w*)$/.test(n) && isNumWord(words[i + 1] || { n: '' }))) {
      if (/^trenutn/.test(N(i - 1))) itemWords.pop();
      let j = i + 1;
      const num = [];
      while (j < words.length && (isNumWord(words[j]) || NUM_FILLER.test(N(j)))) { num.push(words[j].raw); j++; }
      const k = spokenNumber(num.join(' '));
      if (k) r.km = String(k);
      i = j;
      continue;
    }
    // datum
    if (/^datum/.test(n)) {
      let j = i + 1;
      const part = [];
      while (j < words.length && (/^\d/.test(N(j)) || N(j) in NUMW || MONTH_WORD.test(N(j)) || DATE_FILLER.test(N(j)))) { part.push(words[j].raw); j++; }
      const t = part.join(' ');
      r.date = /^danas$/i.test(t.trim()) ? '' : (parseHistory('datum ' + t, now).date || '');
      if (!r.date && /danas/i.test(t)) r.date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      i = j;
      continue;
    }
    itemWords.push(words[i]);
    i++;
  }
  r.items = itemsFromWords(itemWords);
  return r;
}

const sameItem = (a, b) => {
  const x = normalize(a), y = normalize(b);
  return x === y || x.startsWith(y + ' ') || y.startsWith(x + ' ');
};

/**
 * Primeni izgovoreno na stanje nalepnice { items (tekst, red po stavka), note, date, km, showNext, nextKm, nextDate, nextTouched, nextChosen }.
 * Vraća spisak polja koja su promenjena.
 */
export function applyStickerVoice(st, r, intervals) {
  const changed = new Set();
  let lines = String(st.items || '').split('\n').map((x) => x.trim()).filter(Boolean);
  const before = lines.join('\n');
  if (r.clear) lines = [];
  if (r.removeLast) lines.pop();
  for (const rm of r.remove) lines = lines.filter((l) => !sameItem(l, rm) && !normalize(l).includes(normalize(rm)));
  for (const it of r.items) {
    const k = lines.findIndex((l) => sameItem(l, it));
    if (k < 0) lines.push(it);
    else if (it.length > lines[k].length && it.startsWith(OIL)) lines[k] = it;   // „Motorno ulje" -> „Motorno ulje 5W-30"
  }
  if (lines.join('\n') !== before) { st.items = lines.join('\n'); changed.add('items'); }
  if (r.note) { st.note = st.note && st.note.trim() ? st.note.trim() + '\n' + r.note : r.note; changed.add('note'); }
  if (r.date) { st.date = fmtDate(r.date); changed.add('date'); }
  if (r.km) { st.km = r.km; changed.add('km'); }
  if ((changed.has('km') || changed.has('date')) && !st.nextTouched) {
    const nx = nextService(st.km, st.date, intervals);
    st.nextKm = nx.km; st.nextDate = nx.date; changed.add('next');
  }
  if (r.nextKm) { st.nextKm = r.nextKm; st.nextTouched = true; changed.add('next'); }
  if (r.next !== undefined) { st.showNext = r.next; st.nextChosen = true; changed.add('show'); }
  else if (!st.nextChosen && !st.showNext && wantsNext(lines)) { st.showNext = true; changed.add('show'); }
  return [...changed];
}

// ---------- crtanje ----------
let logoImg = null;
function loadLogo() {
  if (logoImg) return logoImg;
  logoImg = new Promise((res) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = () => res(null);
    img.src = '/logo.svg';
  });
  return logoImg;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrap(ctx, text, maxW) {
  const lines = [];
  let line = '';
  for (const word of String(text).split(/\s+/).filter(Boolean)) {
    const t = line ? line + ' ' + word : word;
    if (line && ctx.measureText(t).width > maxW) { lines.push(line); line = word; } else line = t;
  }
  if (line) lines.push(line);
  return lines.length ? lines : [''];
}

function fit(ctx, text, maxW) {
  if (ctx.measureText(text).width <= maxW) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(t + '…').width > maxW) t = t.slice(0, -1);
  return t.trimEnd() + '…';
}

const spacing = (ctx, px) => { if ('letterSpacing' in ctx) ctx.letterSpacing = px + 'px'; };

// Jedna funkcija i meri i crta (draw=false samo vraća visinu), da raspored uvek bude isti.
function paint(ctx, d, logo, draw) {
  const W = 720, P = 36, CW = W - 2 * P;
  const HH = 150;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';

  // zaglavlje: logo + naziv
  const tx = P + 124, tw = W - tx - P;
  let size = 66;
  ctx.font = `700 ${size}px "Barlow Condensed"`;
  const title = String(d.title || '').toUpperCase();
  while (size > 36 && ctx.measureText(title).width > tw) { size -= 2; ctx.font = `700 ${size}px "Barlow Condensed"`; }
  if (draw) {
    ctx.fillStyle = INK; ctx.fillRect(0, 0, W, HH);
    ctx.fillStyle = ACCENT; ctx.fillRect(0, HH, W, 10);
    if (logo) ctx.drawImage(logo, P, 25, 100, 100);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(title, tx, d.subtitle ? 84 : 100);
    if (d.subtitle) {
      ctx.font = '500 28px Barlow';
      ctx.fillStyle = '#D6D7D2';
      ctx.fillText(fit(ctx, d.subtitle, tw), tx, 124);
    }
  }
  let y = HH + 10 + 30;

  // vozilo i tablice
  if (d.car || d.plate) {
    let pw = 0;
    if (d.plate) {
      // ista tablica kao u aplikaciji (.plate): bela, tamni okvir, plava traka levo, Barlow Condensed
      const PH = 48, STRIP = 13, PAD = 13;
      ctx.font = '700 33px "Barlow Condensed"';
      pw = STRIP + PAD * 2 + ctx.measureText(d.plate).width;
      if (draw) {
        const px = W - P - pw;
        ctx.save();
        rr(ctx, px, y, pw, PH, 9); ctx.clip();
        ctx.fillStyle = '#FFFFFF'; ctx.fillRect(px, y, pw, PH);
        ctx.fillStyle = '#1E40AF'; ctx.fillRect(px, y, STRIP, PH);
        ctx.restore();
        rr(ctx, px, y, pw, PH, 9);
        ctx.lineWidth = 3.3; ctx.strokeStyle = INK; ctx.stroke();
        ctx.fillStyle = INK; ctx.textBaseline = 'middle';
        ctx.fillText(d.plate, px + STRIP + PAD, y + PH / 2 + 1);
        ctx.textBaseline = 'alphabetic';
      }
    }
    if (d.car && draw) {
      ctx.font = '700 32px Barlow';
      ctx.fillStyle = INK;
      ctx.fillText(fit(ctx, d.car, CW - pw - (pw ? 16 : 0)), P, y + 34);
    }
    y += 70;
  }

  // datum i kilometraža
  const facts = [['Datum', d.date], ['Kilometraža', d.km]].filter((x) => x[1]);
  if (facts.length) {
    const bw = (CW - 16 * (facts.length - 1)) / facts.length;
    if (draw) facts.forEach(([label, val], i) => {
      const x = P + i * (bw + 16);
      rr(ctx, x, y, bw, 94, 14); ctx.fillStyle = LIGHT; ctx.fill();
      ctx.font = '700 19px Barlow'; ctx.fillStyle = ACCENT; spacing(ctx, 1.5);
      ctx.fillText(label.toUpperCase(), x + 18, y + 33); spacing(ctx, 0);
      ctx.font = '700 36px Barlow'; ctx.fillStyle = INK;
      ctx.fillText(fit(ctx, val, bw - 36), x + 18, y + 76);
    });
    y += 94 + 28;
  }

  // urađeno
  if (d.items.length) {
    if (draw) { ctx.font = '700 20px Barlow'; ctx.fillStyle = ACCENT; spacing(ctx, 1.5); ctx.fillText('URAĐENO', P, y + 18); spacing(ctx, 0); }
    y += 34;
    ctx.font = '500 30px Barlow';
    for (const item of d.items) {
      const lines = wrap(ctx, item, CW - 54);
      if (draw) {
        rr(ctx, P, y + 4, 34, 34, 8); ctx.fillStyle = ACCENT; ctx.fill();
        ctx.beginPath(); ctx.moveTo(P + 8, y + 21); ctx.lineTo(P + 15, y + 29); ctx.lineTo(P + 27, y + 13);
        ctx.lineWidth = 4.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#FFFFFF'; ctx.stroke();
        ctx.font = '500 30px Barlow'; ctx.fillStyle = INK;
        lines.forEach((l, i) => ctx.fillText(l, P + 54, y + 32 + i * 38));
      }
      y += Math.max(lines.length * 38, 40) + 8;
    }
    y += 16;
  }

  // napomena
  if (d.note) {
    if (draw) { ctx.font = '700 20px Barlow'; ctx.fillStyle = MUTED; spacing(ctx, 1.5); ctx.fillText('NAPOMENA', P, y + 18); spacing(ctx, 0); }
    y += 32;
    ctx.font = '500 28px Barlow';
    const lines = String(d.note).split('\n').flatMap((p) => wrap(ctx, p, CW - 32));
    const h = lines.length * 36 + 26;
    if (draw) {
      rr(ctx, P, y, CW, h, 14); ctx.fillStyle = LIGHT; ctx.fill();
      ctx.font = '500 28px Barlow'; ctx.fillStyle = INK;
      lines.forEach((l, i) => ctx.fillText(l, P + 16, y + 40 + i * 36));
    }
    y += h + 28;
  }

  // sledeći servis
  if (d.showNext && (d.nextKm || d.nextDate)) {
    const main = d.nextKm || d.nextDate;
    const sub = d.nextKm && d.nextDate ? `ili do ${d.nextDate}` : '';
    const h = sub ? 164 : 128;
    if (draw) {
      rr(ctx, P, y, CW, h, 16); ctx.fillStyle = ACCENT; ctx.fill();
      ctx.textAlign = 'center'; ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 20px Barlow'; spacing(ctx, 2); ctx.fillText('SLEDEĆI SERVIS', W / 2, y + 36); spacing(ctx, 0);
      ctx.font = '700 60px "Barlow Condensed"'; ctx.fillText(fit(ctx, main, CW - 30), W / 2, y + 100);
      if (sub) { ctx.font = '500 27px Barlow'; ctx.fillStyle = '#FFE4D3'; ctx.fillText(sub, W / 2, y + 140); }
      ctx.textAlign = 'left';
    }
    y += h + 26;
  }

  // zahvalnica
  if (draw) {
    ctx.textAlign = 'center'; ctx.font = '700 26px Barlow'; ctx.fillStyle = ACCENT;
    ctx.fillText('Hvala na poverenju!', W / 2, y + 22);
    ctx.textAlign = 'left';
  }
  return y + 50;
}

/**
 * Nacrta nalepnicu i vrati canvas.
 * d = { title, subtitle, car, plate, date, km, items: [], note, showNext, nextKm, nextDate }
 */
export async function drawSticker(d) {
  try {
    await Promise.all(['700 66px "Barlow Condensed"', '500 30px Barlow', '700 30px Barlow'].map((f) => document.fonts.load(f)));
  } catch (e) { /* crta i sistemskim fontom */ }
  const logo = await loadLogo();
  const W = 720, SCALE = 1.5;
  const probe = document.createElement('canvas').getContext('2d');
  const H = Math.ceil(paint(probe, d, logo, false));
  const c = document.createElement('canvas');
  c.width = Math.round(W * SCALE);
  c.height = Math.round(H * SCALE);
  const ctx = c.getContext('2d');
  ctx.scale(SCALE, SCALE);
  rr(ctx, 0, 0, W, H, 28);
  ctx.save();
  ctx.clip();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);
  paint(ctx, d, logo, true);
  ctx.restore();
  rr(ctx, 4, 4, W - 8, H - 8, 25);
  ctx.lineWidth = 8; ctx.strokeStyle = INK; ctx.stroke();
  return c;
}
