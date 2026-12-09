// Dodavanje vozila glasom: rečenicu razbija po ključnim rečima, bez interneta i bez AI.
// Primer: "ubaci mi novi auto vlasnik Marko Marković auto marke Pežo 206 2005 godište 1.6 HDI
//          treba da se uradi popravka alternatora"
import { normalize, toLatin } from './search.js';

// Reči kojima počinje komanda za dodavanje.
const ADD_VERBS = new Set(['ubaci', 'ubacis', 'dodaj', 'dodas', 'unesi', 'unesis', 'upisi', 'upises', 'zapisi', 'novi', 'novo', 'nova']);
const ADD_FILLER = new Set(['mi', 'novi', 'novo', 'nova', 'jedan', 'jedno', 'auto', 'automobil', 'vozilo', 'kola', 'molim', 'te']);

// Ključne reči -> polje. Upoređuje se normalizovan oblik (bez kvačica).
const MARKERS = {
  vlasnik: 'owner', vlasnika: 'owner', vlasnica: 'owner', vlasnice: 'owner', musterija: 'owner', klijent: 'owner', ime: 'owner',
  auto: 'car', automobil: 'car', vozilo: 'car', kola: 'car', marka: 'car', marke: 'car', marku: 'car', model: 'car', modela: 'car',
  godiste: 'year', godista: 'year', godina: 'year', godine: 'year', proizvodnje: 'year',
  telefon: 'phone', telefona: 'phone', broj: 'phone', mobilni: 'phone', tel: 'phone',
  tablice: 'plate', tablica: 'plate', tablicu: 'plate', registracija: 'plate', registracije: 'plate', registarske: 'plate', registarska: 'plate',
  treba: 'work', kvar: 'work', posao: 'work', potrebno: 'work', potrebna: 'work', potreban: 'work', problem: 'work',
  popravka: 'work', popravku: 'work', popraviti: 'work', zamena: 'work', zamenu: 'work', zameniti: 'work', servis: 'work', uraditi: 'work',
  presao: 'km', presla: 'km', preslo: 'km', kilometraza: 'km', kilometrazu: 'km', kilometraze: 'km', kilometara: 'km', kilometra: 'km',
  kilometre: 'km', kilometar: 'km', km: 'km', kilometri: 'km'
};
// Ove ključne reči su deo opisa posla ("popravka alternatora"), pa ostaju u tekstu.
const WORK_KEEP = new Set(['popravka', 'popravku', 'popraviti', 'zamena', 'zamenu', 'zameniti', 'servis']);
// Kad je posao počeo, prekidaju ga samo ova polja (da "auto ne pali" ostane u opisu).
const WORK_BREAKERS = new Set(['owner', 'phone', 'plate', 'km']);

const FILLER = {
  owner: new Set(['je', 'se', 'zove', 'zovu', 'mu', 'ime', 'gospodin', 'gospodja', 'gospodjica', 'to', 'od', 'i', 'u', 'na']),
  car: new Set(['je', 'marke', 'marka', 'model', 'modela', 'tip', 'to', 'jedan', 'neki', 'i', 'u', 'na']),
  year: new Set(['je', 'iz', 'od', 'godine', 'godiste', 'i', 'u', 'na']),
  phone: new Set(['je', 'mu', 'njegov', 'njen', 'i', 'u', 'na', 'telefona']),
  plate: new Set(['je', 'su', 'mu', 'i', 'na']),
  work: new Set(['da', 'se', 'je', 'mu', 'joj', 'uradi', 'uradio', 'uraditi', 'radi', 'treba', 'potrebno', 'potrebna', 'potreban', 'i', 'na', 'to']),
  km: new Set(['je', 'ima', 'oko', 'otprilike', 'preko', 'ukupno', 'i', 'u', 'na', 'km', 'kilometara', 'kilometra', 'kilometre'])
};
const THOUSAND = new Set(['hiljada', 'hiljade', 'hiljadu', 'hiljadi', 'iljada', 'hilj']);

// Marke kako ih ljudi izgovore -> kako se pišu.
const BRANDS = {
  pezo: 'Peugeot', pezho: 'Peugeot', pejo: 'Peugeot', pezot: 'Peugeot', peugeot: 'Peugeot', peugot: 'Peugeot', pegeot: 'Peugeot',
  reno: 'Renault', renault: 'Renault', renou: 'Renault',
  folcvagen: 'VW', folksvagen: 'VW', volkswagen: 'VW', folkswagen: 'VW', vw: 'VW', fau: 'VW',
  opel: 'Opel', skoda: 'Škoda', fiat: 'Fiat', fijat: 'Fiat', fiet: 'Fiat',
  citroen: 'Citroën', sitroen: 'Citroën', citroan: 'Citroën', sitroan: 'Citroën',
  bmw: 'BMW', beemve: 'BMW', mercedes: 'Mercedes-Benz', mercedez: 'Mercedes-Benz', merdzo: 'Mercedes-Benz', audi: 'Audi', ford: 'Ford',
  toyota: 'Toyota', tojota: 'Toyota', nissan: 'Nissan', nisan: 'Nissan',
  hyundai: 'Hyundai', hjundai: 'Hyundai', hjundaj: 'Hyundai', hundai: 'Hyundai', hundaj: 'Hyundai', hijundai: 'Hyundai',
  kia: 'Kia', kija: 'Kia', mazda: 'Mazda', honda: 'Honda', suzuki: 'Suzuki', dacia: 'Dacia', dacija: 'Dacia',
  seat: 'Seat', sit: 'Seat', volvo: 'Volvo', mitsubishi: 'Mitsubishi', micubisi: 'Mitsubishi', micubishi: 'Mitsubishi',
  chevrolet: 'Chevrolet', sevrolet: 'Chevrolet', cevrolet: 'Chevrolet', lada: 'Lada', zastava: 'Zastava', yugo: 'Yugo', jugo: 'Yugo',
  smart: 'Smart', mini: 'Mini', jeep: 'Jeep', dzip: 'Jeep', lancia: 'Lancia', lanca: 'Lancia', lancija: 'Lancia', subaru: 'Subaru',
  tesla: 'Tesla', alfa: 'Alfa Romeo', land: 'Land Rover', range: 'Range Rover', porsche: 'Porsche', porse: 'Porsche', jaguar: 'Jaguar', lexus: 'Lexus', leksus: 'Lexus'
};
// Druga reč marke koja se preskače ("alfa romeo", "mercedes benz", "land rover").
const BRAND_TAIL = new Set(['romeo', 'benz', 'rover', 've', 'vagen']);

// Model bez marke -> marka.
const MODELS = {
  golf: 'VW', passat: 'VW', pasat: 'VW', polo: 'VW', jetta: 'VW', dzeta: 'VW', touran: 'VW', turan: 'VW', caddy: 'VW', kedi: 'VW', tiguan: 'VW', sharan: 'VW', saran: 'VW',
  astra: 'Opel', corsa: 'Opel', korsa: 'Opel', vectra: 'Opel', vektra: 'Opel', insignia: 'Opel', insignija: 'Opel', zafira: 'Opel', meriva: 'Opel', omega: 'Opel', kadet: 'Opel',
  octavia: 'Škoda', oktavija: 'Škoda', oktavia: 'Škoda', fabia: 'Škoda', fabija: 'Škoda', superb: 'Škoda', rapid: 'Škoda', yeti: 'Škoda', jeti: 'Škoda',
  punto: 'Fiat', stilo: 'Fiat', panda: 'Fiat', bravo: 'Fiat', doblo: 'Fiat', tipo: 'Fiat', grande: 'Fiat',
  clio: 'Renault', klio: 'Renault', megane: 'Renault', megan: 'Renault', scenic: 'Renault', senik: 'Renault', laguna: 'Renault', kangoo: 'Renault', kangu: 'Renault', twingo: 'Renault', tvingo: 'Renault',
  logan: 'Dacia', sandero: 'Dacia', duster: 'Dacia', daster: 'Dacia',
  focus: 'Ford', fokus: 'Ford', fiesta: 'Ford', fijesta: 'Ford', mondeo: 'Ford', kuga: 'Ford',
  yaris: 'Toyota', jaris: 'Toyota', corolla: 'Toyota', korola: 'Toyota', auris: 'Toyota', avensis: 'Toyota', rav4: 'Toyota',
  qashqai: 'Nissan', kaskaj: 'Nissan', micra: 'Nissan', mikra: 'Nissan', note: 'Nissan',
  berlingo: 'Citroën', xsara: 'Citroën', ksara: 'Citroën', picasso: 'Citroën', pikaso: 'Citroën',
  ibiza: 'Seat', leon: 'Seat', toledo: 'Seat',
  x1: 'BMW', x2: 'BMW', x3: 'BMW', x4: 'BMW', x5: 'BMW', x6: 'BMW', x7: 'BMW',
  a1: 'Audi', a3: 'Audi', a4: 'Audi', a5: 'Audi', a6: 'Audi', a8: 'Audi', q3: 'Audi', q5: 'Audi', q7: 'Audi'
};

// Modeli izgovoreni "po srpski" -> kako se pišu.
const MODEL_SPELL = {
  pasat: 'Passat', dzeta: 'Jetta', turan: 'Touran', kedi: 'Caddy', saran: 'Sharan', korsa: 'Corsa', vektra: 'Vectra', insignija: 'Insignia',
  kadet: 'Kadett', oktavija: 'Octavia', oktavia: 'Octavia', fabija: 'Fabia', jeti: 'Yeti', klio: 'Clio', megan: 'Megane', senik: 'Scenic',
  kangu: 'Kangoo', tvingo: 'Twingo', daster: 'Duster', fokus: 'Focus', fijesta: 'Fiesta', jaris: 'Yaris', korola: 'Corolla',
  kaskaj: 'Qashqai', mikra: 'Micra', ksara: 'Xsara', pikaso: 'Picasso', rav4: 'RAV4'
};

// Oznake motora -> kako se pišu.
const ENGINES = {
  hdi: 'HDi', tdi: 'TDI', cdti: 'CDTI', dci: 'dCi', crdi: 'CRDi', jtd: 'JTD', jtdm: 'JTDm', multijet: 'Multijet', tsi: 'TSI', tfsi: 'TFSI',
  cdi: 'CDI', tdci: 'TDCi', vvt: 'VVT', vvti: 'VVT-i', gti: 'GTI', gtd: 'GTD', ecoboost: 'EcoBoost', tce: 'TCe', fsi: 'FSI', mpi: 'MPI',
  sdi: 'SDI', d4d: 'D-4D', bluehdi: 'BlueHDi', ehdi: 'e-HDi', tdid: 'TDDi', dizel: 'dizel', benzin: 'benzin', plin: 'plin', lpg: 'LPG', cng: 'CNG'
};
const ENGINE_RE = new RegExp('^(\\d[.,]\\d)(' + Object.keys(ENGINES).join('|') + ')$', 'i');

const DIGIT_WORDS = { nula: '0', jedan: '1', jedna: '1', jedno: '1', dva: '2', dve: '2', tri: '3', cetiri: '4', pet: '5', sest: '6', sedam: '7', osam: '8', devet: '9' };
const LETTER_NAMES = {
  a: 'A', be: 'B', ve: 'V', ge: 'G', de: 'D', dje: 'Đ', e: 'E', ze: 'Ž', zet: 'Z', i: 'I', je: 'J', ka: 'K', el: 'L', em: 'M', en: 'N',
  o: 'O', pe: 'P', er: 'R', es: 'S', te: 'T', u: 'U', ef: 'F', ha: 'H', ce: 'C', ci: 'C', se: 'Š', iks: 'X', ipsilon: 'Y', dablve: 'W'
};

const cap = (w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : w);
const isYear = (n) => /^(19[5-9]\d|20[0-4]\d)\.?$/.test(n);

/** Da li tekst izgleda kao komanda za dodavanje novog vozila. */
export function isAddCommand(text) {
  const w = normalize(text).split(' ').filter(Boolean);
  if (!w.length) return false;
  if (['ubaci', 'ubacis', 'dodaj', 'dodas', 'unesi', 'unesis', 'upisi', 'upises', 'zapisi'].includes(w[0])) return true;
  // "novi auto vlasnik ..." / "novo vozilo ..."
  return ['novi', 'novo', 'nova'].includes(w[0]) && ['auto', 'automobil', 'vozilo', 'kola'].includes(w[1]);
}

// Reči sa originalnim oblikom (kvačice, velika slova) i normalizovanim oblikom.
function tokens(text) {
  const src = toLatin(text)
    .replace(/(\d)\s*[,.]\s*(\d)/g, '$1.$2')            // "1, 6" -> "1.6"
    .replace(/(\d)(km)\b/gi, '$1 $2')                   // "245000km" -> "245000 km"
    .replace(/[“”„"!?;:()]/g, ' ')
    .replace(/,/g, ' ');
  return src.split(/\s+/).filter(Boolean).map((raw) => {
    const clean = raw.replace(/^[.\-]+|[.\-]+$/g, '');
    return { raw: clean, n: normalize(clean).replace(/\s+/g, '') };
  }).filter((t) => t.raw);
}

// Razbij reči u delove po ključnim rečima: [{ field, toks }] redom kako su izgovoreni.
// guess=false: reči pre prve ključne reči se ne pogađaju (za izmene: "promeni tablice ...").
function segment(toks, guess = true) {
  const runs = [];
  let run = null;
  let i = 0;
  const open = (field) => { run = { field, toks: [] }; runs.push(run); };
  // preskoči "ubaci mi novi auto"
  if (toks.length && ADD_VERBS.has(toks[0].n)) {
    i = 1;
    while (i < toks.length && ADD_FILLER.has(toks[i].n)) {
      // "auto" posle glagola je deo komande, osim ako odmah iza ide nešto drugo ("ubaci auto pežo ...")
      if (['auto', 'automobil', 'vozilo', 'kola'].includes(toks[i].n) && i + 1 < toks.length && !MARKERS[toks[i + 1].n] && !ADD_FILLER.has(toks[i + 1].n)) {
        i++; open('car'); break;
      }
      i++;
    }
  }
  for (; i < toks.length; i++) {
    const t = toks[i];
    let m = MARKERS[t.n];
    if (m && run && run.field === 'plate' && t.raw.length <= 2) m = null;   // "SD 455 KM" – slova na tablici
    // u imenu vlasnika marka znači da je počeo auto ("Petar Jović vlasnik Opel Astra")
    if (!m && run && run.field === 'owner' && ((BRANDS[t.n] && !NAME_LIKE_BRANDS.has(t.n)) || /^[xaq]\d$/.test(t.n))) open('car');
    if (m && !(run && run.field === 'work' && !WORK_BREAKERS.has(m))) {
      if (!run || m !== run.field) open(m);
      if (m === 'work' && WORK_KEEP.has(t.n)) run.toks.push(t);
      continue;
    }
    if (!run) {
      if (!guess) continue;
      // pre prve ključne reči: ako liči na marku, to je auto, inače vlasnik
      open(BRANDS[t.n] || MODELS[t.n] ? 'car' : 'owner');
    }
    run.toks.push(t);
  }
  return runs;
}

const isNameWord = (t) => /^[a-zčćšđž]{2,}$/i.test(t.raw) && !BRANDS[t.n] && !MODELS[t.n] && !ENGINES[t.n] && !MARKERS[t.n] && !THOUSAND.has(t.n);
const isKmWord = (t) => (/^\d[\d.]*$/.test(t.raw) && !isYear(t.raw)) || THOUSAND.has(t.n);
// Marke koje su i imena ljudi – ne prekidaju ime vlasnika.
const NAME_LIKE_BRANDS = new Set(['lada', 'mini', 'smart', 'sit', 'fau', 'alfa', 'land', 'range', 'kija', 'jaguar', 'tesla']);

// Ključna reč posle vrednosti: "Jovana Milenković vlasnik", "2005 godište", "245 hiljada kilometara".
// Ako je deo posle ključne reči prazan (ili bez broja), uzmi kraj prethodnog dela.
function borrowBackwards(runs) {
  for (let r = 1; r < runs.length; r++) {
    const cur = runs[r];
    const prev = runs[r - 1].toks;
    if (cur.field === 'owner' && !stripFiller(cur.toks, 'owner').length) {
      let k = prev.length;
      while (k > 0 && prev.length - k < 3 && isNameWord(prev[k - 1])) k--;
      if (k < prev.length) cur.toks = prev.splice(k);
    } else if (cur.field === 'year' && !cur.toks.some((t) => isYear(t.raw))) {
      const k = prev.length - 1;
      if (k >= 0 && isYear(prev[k].raw)) cur.toks.unshift(...prev.splice(k));
    } else if (cur.field === 'km' && !cur.toks.some((t) => /^\d/.test(t.raw))) {
      let k = prev.length;
      while (k > 0 && isKmWord(prev[k - 1])) k--;
      if (k < prev.length) cur.toks.unshift(...prev.splice(k));
    }
  }
  return runs;
}

function stripFiller(list, field) {
  const f = FILLER[field];
  let a = 0;
  while (a < list.length && f.has(list[a].n)) a++;
  let b = list.length;
  while (b > a && f.has(list[b - 1].n)) b--;
  return list.slice(a, b);
}

// "jedan zarez šest" / "jedan šest hdi" / "16 hdi" / "1.6hdi" -> "1.6 HDi"
function fixEngine(words) {
  const out = [];
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const n = normalize(w).replace(/\s+/g, '');
    const next = words[i + 1] ? normalize(words[i + 1]).replace(/\s+/g, '') : '';
    const next2 = words[i + 2] ? normalize(words[i + 2]).replace(/\s+/g, '') : '';
    const m = w.match(ENGINE_RE);
    if (m) { out.push(m[1].replace(',', '.'), ENGINES[m[2].toLowerCase()]); continue; }
    // "jedan zarez šest" / "jedan tačka šest"
    if (DIGIT_WORDS[n] && (next === 'zarez' || next === 'tacka' || next === 'koma') && DIGIT_WORDS[next2]) {
      out.push(DIGIT_WORDS[n] + '.' + DIGIT_WORDS[next2]); i += 2; continue;
    }
    // "jedan šest hdi"
    if (DIGIT_WORDS[n] && DIGIT_WORDS[next] && ENGINES[next2]) {
      out.push(DIGIT_WORDS[n] + '.' + DIGIT_WORDS[next]); i += 1; continue;
    }
    // "16 hdi" -> "1.6"
    if (/^[1-6]\d$/.test(w) && ENGINES[next] && !['dizel', 'benzin', 'plin', 'lpg', 'cng'].includes(next)) {
      out.push(w[0] + '.' + w[1]); continue;
    }
    if (ENGINES[n]) { out.push(ENGINES[n]); continue; }
    out.push(w);
  }
  return out;
}

function buildCar(list) {
  let words = list.map((t) => t.raw);
  words = fixEngine(words);
  const res = [];
  let brand = null;
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const n = normalize(w).replace(/\s+/g, '');
    if (!brand && i === 0 && n === 'fau' && normalize(words[1] || '') === 've') { brand = 'VW'; res.push('VW'); i++; continue; }
    if (!brand && BRANDS[n]) {
      brand = BRANDS[n];
      res.push(brand);
      if (BRAND_TAIL.has(normalize(words[i + 1] || ''))) i++;
      continue;
    }
    if (!brand && MODELS[n]) { brand = MODELS[n]; res.push(brand); }
    if (MODEL_SPELL[n]) res.push(MODEL_SPELL[n]);
    else if (/^\d/.test(w) || Object.values(ENGINES).includes(w)) res.push(w);
    else if (w.length <= 2 && /^[a-zčćšđž]+$/i.test(w)) res.push(w.toUpperCase());   // "astra j", "golf 7", "clio 4"
    else res.push(cap(w));
  }
  return res.join(' ').replace(/\s+/g, ' ').trim();
}

function buildPhone(list) {
  const d = list.map((t) => DIGIT_WORDS[t.n] ?? t.raw.replace(/[^\d+]/g, '')).join('');
  const p = d.replace(/^\+?381/, '0');
  const m = p.match(/^(0\d{2})(\d{3})(\d{3,4})$/);     // 0641234567 -> 064 123 4567
  return m ? `${m[1]} ${m[2]} ${m[3]}` : p;
}

function buildPlate(list) {
  const parts = list.map((t) => (/^\d+$/.test(t.raw) ? t.raw : (LETTER_NAMES[t.n] ?? t.raw.toUpperCase()))).join('');
  const p = toLatin(parts).toUpperCase().replace(/[^A-ZČĆŠĐŽ0-9]/g, '');
  let m = p.match(/^([A-ZČĆŠĐŽ]{2})(\d{3,5})([A-ZČĆŠĐŽ]{1,2})$/);
  if (!m) m = p.match(/^U([A-ZČĆŠĐŽ]{2})(\d{3,5})([A-ZČĆŠĐŽ]{1,2})$/);   // "promeni tablice u SD 123 AB"
  return m ? `${m[1]} ${m[2]}-${m[3]}` : p;
}

// "245 hiljada" / "245.000" / "245 000" -> "245000"
function buildKm(list) {
  let n = 0;
  let prevNum = false;
  for (const t of list) {
    if (THOUSAND.has(t.n)) { n = (n || 1) * 1000; prevNum = false; continue; }
    const d = t.raw.replace(/\./g, '');
    if (!/^\d+$/.test(d)) continue;
    n = prevNum && d.length === 3 ? n * 1000 + Number(d) : n + Number(d);
    prevNum = true;
  }
  return n ? String(n) : '';
}

/**
 * Iz izgovorene rečenice izvuci podatke o vozilu.
 * Vraća { owner, phone, car, year, plate, work, km } – prazna polja su ''.
 * guess=false: bez pogađanja polja kad nema ključne reči (za izmene postojećeg vozila).
 */
export function parseVehicle(text, guess = true) {
  const runs = borrowBackwards(segment(tokens(text), guess));
  const seg = { owner: [], car: [], year: [], phone: [], plate: [], work: [], km: [] };
  for (const r of runs) seg[r.field].push(...r.toks);
  const hasYearWord = runs.some((r) => r.field === 'year');

  // Godište: u delu posle (ili ispred) reči "godište".
  let year = '';
  const yi = seg.year.findIndex((t) => isYear(t.raw));
  if (yi >= 0) { year = seg.year[yi].raw.replace('.', ''); seg.year.splice(yi, 1); }
  // Bez reči "godište": poslednji broj 19xx/20xx u autu, ako ispred ima bar 2 reči ("Golf 7 2015", ne "Peugeot 2008").
  if (!year && !hasYearWord) {
    for (let k = seg.car.length - 1; k >= 2; k--) if (isYear(seg.car[k].raw)) { year = seg.car[k].raw.replace('.', ''); seg.car.splice(k, 1); break; }
  }
  // Ostatak iza "godište" ("2005 godište 1.6 HDi") vraćamo u auto.
  const yearRest = stripFiller(seg.year, 'year');
  if (yearRest.length) seg.car.push(...yearRest);

  const owner = stripFiller(seg.owner, 'owner').map((t) => cap(t.raw.toLowerCase())).join(' ');
  const car = buildCar(stripFiller(seg.car, 'car'));
  const phone = buildPhone(stripFiller(seg.phone, 'phone'));
  const plate = buildPlate(stripFiller(seg.plate, 'plate'));
  const work = cap(stripFiller(seg.work, 'work').map((t) => t.raw).join(' ').toLowerCase());
  const km = buildKm(stripFiller(seg.km, 'km'));

  return { owner, phone, car, year, plate, work, km };
}

// ---------- izmene postojećeg vozila glasom ----------
const EDIT_VERBS = new Set(['promeni', 'promenis', 'izmeni', 'izmenis', 'ispravi', 'stavi', 'postavi', 'upisi', 'unesi', 'dodaj', 'ubaci', 'zameni', 'napisi', 'posalji']);
const EDIT_FILLER = new Set(['mu', 'joj', 'mi', 'molim', 'te', 'novi', 'nova', 'novo', 'novu', 'novom']);
const MSG_WORDS = new Set(['poruka', 'poruku', 'poruke', 'poruci', 'sms', 'tekst']);
const PARTS_WORDS = new Set(['delovi', 'delove', 'deo', 'naruci', 'narudzbina', 'porudzbina', 'porudzbinu', 'narudzbinu']);
const MSG_PREFIX = new Set(['za', 'vlasnika', 'vlasniku', 'vlasnici', 'musteriju', 'musteriji', 'klijentu', 'klijenta', 'glasi', 'sledeca', 'sledecu', 'su', 'potrebni', 'potrebno', 'treba']);

/**
 * Glasovna izmena u kartonu vozila. Vraća jedno od:
 *  { type: 'message', text }  – "poruka za vlasnika auto je gotov…"
 *  { type: 'parts', text }    – "delovi set kvačila i zamajac"
 *  { type: 'fields', fields } – "promeni tablice SD 123 AB", "telefon 064…", "kilometraža 245 hiljada"
 */
export function parseEdit(text) {
  const words = toLatin(text).trim().split(/\s+/).filter(Boolean);
  const norm = words.map((w) => normalize(w).replace(/\s+/g, ''));
  let k = 0;
  while (k < words.length && (EDIT_VERBS.has(norm[k]) || EDIT_FILLER.has(norm[k]))) k++;
  if (MSG_WORDS.has(norm[k]) || PARTS_WORDS.has(norm[k])) {
    const type = MSG_WORDS.has(norm[k]) ? 'message' : 'parts';
    k++;
    while (k < words.length && MSG_PREFIX.has(norm[k])) k++;
    return { type, text: cap(words.slice(k).join(' ')) };
  }
  return { type: 'fields', fields: parseVehicle(words.slice(k).join(' '), false) };
}

// ---------- istorija radova ----------
const MONTHS = {
  januar: 1, januara: 1, januaru: 1, februar: 2, februara: 2, februaru: 2, mart: 3, marta: 3, martu: 3,
  april: 4, aprila: 4, aprilu: 4, maj: 5, maja: 5, maju: 5, jun: 6, juna: 6, junu: 6, jul: 7, jula: 7, julu: 7,
  avgust: 8, avgusta: 8, avgustu: 8, septembar: 9, septembra: 9, septembru: 9, oktobar: 10, oktobra: 10, oktobru: 10,
  novembar: 11, novembra: 11, novembru: 11, decembar: 12, decembra: 12, decembru: 12
};
const COUNT_WORDS = {
  jedan: 1, jednu: 1, jedno: 1, jedna: 1, dva: 2, dve: 2, tri: 3, cetiri: 4, pet: 5, sest: 6, sedam: 7, osam: 8, devet: 9,
  deset: 10, jedanaest: 11, dvanaest: 12, par: 2, nekoliko: 3
};
const UNITS = {
  dan: 'd', dana: 'd', nedelju: 'w', nedelje: 'w', nedelja: 'w', mesec: 'm', meseca: 'm', meseci: 'm',
  godinu: 'y', godine: 'y', godina: 'y'
};
const HIST_WORDS = new Set(['istorija', 'istoriju', 'istoriji', 'uradjeno', 'uradjen', 'uradjena', 'uradjeni', 'uradio', 'uradila', 'uradili',
  'radjeno', 'radjen', 'radjena', 'radjeni', 'odradjen', 'odradjeno', 'odradjena', 'odradjeni', 'zavrseno', 'zavrsen', 'zavrsena', 'servisiran']);
const HIST_FILLER = new Set(['u', 'je', 'sam', 'smo', 'su', 'mu', 'joj', 'na', 'pri', 'sa', 'kod', 'i', 'godine', 'godina', 'km', 'kilometara',
  'kilometraza', 'kilometrazi', 'kilometrazu', 'presao', 'presla', 'dana', 'to', 'mi', 'istoriju', 'istoriji', 'istorija']);

const ACCUSATIVE = {
  zamenu: 'zamena', popravku: 'popravka', proveru: 'provera', ugradnju: 'ugradnja', reparaciju: 'reparacija',
  dijagnostiku: 'dijagnostika', promenu: 'promena', zamjenu: 'zamjena', regulaciju: 'regulacija', zamenio: 'zamena', promenio: 'promena'
};
const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** "15.03.2024" / "3.2024" / "2023" / "danas" / "juče" -> "2024-03-15" / "2024-03" / "2023" / ...; '' ako nije jasno. */
export function parseDateText(s, now = new Date()) {
  const t = normalize(s).replace(/\s+/g, ' ').trim();
  const raw = String(s || '').trim().replace(/\s+/g, '').replace(/\.$/, '');
  if (!raw) return '';
  if (t === 'danas') return iso(now);
  if (t === 'juce') return iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
  let m = raw.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  if (m && +m[2] >= 1 && +m[2] <= 12 && +m[1] >= 1 && +m[1] <= 31) return `${m[3]}-${pad(m[2])}-${pad(m[1])}`;
  m = raw.match(/^(\d{1,2})[./-](\d{4})$/);
  if (m && +m[1] >= 1 && +m[1] <= 12) return `${m[2]}-${pad(m[1])}`;
  m = raw.match(/^(\d{4})-(\d{2})(-(\d{2}))?$/);
  if (m) return raw;
  if (isYear(raw)) return raw;
  return '';
}

/** "2024-03-15" -> "15.03.2024.", "2024-03" -> "03.2024.", "2023" -> "2023." */
export function fmtDate(d) {
  const m = String(d || '').match(/^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?$/);
  if (!m) return d || '';
  return m[3] ? `${m[3]}.${m[2]}.${m[1]}.` : m[2] ? `${m[2]}.${m[1]}.` : `${m[1]}.`;
}

/**
 * Upis u istoriju iz izgovorene rečenice:
 * "mali servis na 180 hiljada 15. marta 2024" -> { text: 'Mali servis', km: '180000', date: '2024-03-15' }
 * Bez datuma -> današnji dan.
 */
export function parseHistory(text, now = new Date()) {
  const toks = tokens(text);
  const used = new Array(toks.length).fill(false);
  let date = '';
  let km = '';
  const N = (i) => (toks[i] ? toks[i].n : '');
  const R = (i) => (toks[i] ? toks[i].raw : '');

  // kilometraža: "180 hiljada", "180.000 km", "kilometraža 180000", "na 245000 kilometara"
  for (let i = 0; i < toks.length && !km; i++) {
    const d = R(i).replace(/\./g, '');
    if (!/^\d+$/.test(d) || /^\d{1,2}\.\d{1,2}/.test(R(i))) continue;
    const before = N(i - 1);
    const after = N(i + 1);
    if (THOUSAND.has(after)) {
      km = String(Number(d) * 1000); used[i] = used[i + 1] = true;
      if (MARKERS[N(i + 2)] === 'km') used[i + 2] = true;
    } else if (MARKERS[after] === 'km' || MARKERS[before] === 'km') {
      km = d; used[i] = true;
      if (MARKERS[after] === 'km') used[i + 1] = true;
    }
    if (km && MARKERS[before] === 'km') used[i - 1] = true;
  }

  // datum
  for (let i = 0; i < toks.length && !date; i++) {
    if (used[i]) continue;
    const r = R(i);
    const n = N(i);
    let m = r.match(/^(\d{1,2})\.(\d{1,2})(?:\.(\d{4}))?$/);
    if (m && +m[2] >= 1 && +m[2] <= 12 && +m[1] <= 31) {
      let y = m[3];
      if (!y && isYear(R(i + 1))) { y = R(i + 1).replace('.', ''); used[i + 1] = true; }
      date = `${y || now.getFullYear()}-${pad(m[2])}-${pad(m[1])}`; used[i] = true; break;
    }
    if (MONTHS[n]) {
      const mon = MONTHS[n];
      let day = '';
      if (/^\d{1,2}$/.test(R(i - 1)) && !used[i - 1] && +R(i - 1) <= 31) { day = pad(R(i - 1)); used[i - 1] = true; }
      let y = String(now.getFullYear());
      if (isYear(R(i + 1))) { y = R(i + 1).replace('.', ''); used[i + 1] = true; }
      else if (mon > now.getMonth() + 1 && !day) y = String(now.getFullYear() - 1);   // "u martu" -> poslednji mart
      date = day ? `${y}-${pad(mon)}-${day}` : `${y}-${pad(mon)}`; used[i] = true; break;
    }
    if (n === 'danas') { date = iso(now); used[i] = true; break; }
    if (n === 'juce') { date = iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)); used[i] = true; break; }
    if (n === 'prekjuce') { date = iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 2)); used[i] = true; break; }
    if ((n === 'prosle' || n === 'proslog') && (N(i + 1) === 'godine' || N(i + 1) === 'leta')) { date = String(now.getFullYear() - 1); used[i] = used[i + 1] = true; break; }
    if ((n === 'ove' || n === 'ovog') && N(i + 1) === 'godine') { date = String(now.getFullYear()); used[i] = used[i + 1] = true; break; }
    if (n === 'pre') {
      // "pre dve godine", "pre 3 meseca", "pre godinu dana", "pre mesec dana"
      let cnt = COUNT_WORDS[N(i + 1)] || (/^\d+$/.test(R(i + 1)) ? +R(i + 1) : 0);
      let unit = UNITS[N(cnt ? i + 2 : i + 1)];
      if (unit) {
        if (!cnt) cnt = 1;
        const k = cnt && (COUNT_WORDS[N(i + 1)] || /^\d+$/.test(R(i + 1))) ? i + 2 : i + 1;
        const d = new Date(now);
        if (unit === 'd') d.setDate(d.getDate() - cnt);
        if (unit === 'w') d.setDate(d.getDate() - 7 * cnt);
        if (unit === 'm') d.setMonth(d.getMonth() - cnt);
        if (unit === 'y') d.setFullYear(d.getFullYear() - cnt);
        date = unit === 'y' ? String(d.getFullYear()) : unit === 'm' ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}` : iso(d);
        for (let j = i; j <= k; j++) used[j] = true;
        if (N(k + 1) === 'dana') used[k + 1] = true;
        break;
      }
    }
    if (isYear(r) && !THOUSAND.has(N(i + 1))) { date = r.replace('.', ''); used[i] = true; if (N(i + 1) === 'godine') used[i + 1] = true; break; }
  }

  // opis: ostatak bez uvodnih reči ("upiši u istoriju", "urađen")
  let rest = toks.filter((_, i) => !used[i]);
  while (rest.length && (EDIT_VERBS.has(rest[0].n) || HIST_WORDS.has(rest[0].n) || HIST_FILLER.has(rest[0].n))) rest.shift();
  while (rest.length && HIST_FILLER.has(rest[rest.length - 1].n)) rest.pop();
  // "uradio sam zamenu kvačila" -> "Zamena kvačila"
  if (rest.length && ACCUSATIVE[rest[0].n]) rest[0] = { ...rest[0], raw: ACCUSATIVE[rest[0].n] };
  const desc = rest.map((t) => t.raw).join(' ').replace(/\s+([,.])/g, '$1');
  return { text: cap(desc.charAt(0).toLowerCase() + desc.slice(1)), km, date: date || iso(now), dated: !!date };
}

/** Da li izmena glasom traži upis u istoriju ("urađen mali servis", "upiši u istoriju ..."). */
export function isHistoryCommand(text) {
  const w = normalize(text).split(' ').filter(Boolean);
  let k = 0;
  while (k < w.length && (EDIT_VERBS.has(w[k]) || EDIT_FILLER.has(w[k]) || w[k] === 'u')) k++;
  return HIST_WORDS.has(w[k]);
}
