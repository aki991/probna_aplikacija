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
  popravka: 'work', popravku: 'work', popraviti: 'work', zamena: 'work', zamenu: 'work', zameniti: 'work', servis: 'work', uraditi: 'work'
};
// Ove ključne reči su deo opisa posla ("popravka alternatora"), pa ostaju u tekstu.
const WORK_KEEP = new Set(['popravka', 'popravku', 'popraviti', 'zamena', 'zamenu', 'zameniti', 'servis']);
// Kad je posao počeo, prekidaju ga samo ova polja (da "auto ne pali" ostane u opisu).
const WORK_BREAKERS = new Set(['owner', 'phone', 'plate']);

const FILLER = {
  owner: new Set(['je', 'se', 'zove', 'zovu', 'mu', 'ime', 'gospodin', 'gospodja', 'gospodjica', 'to', 'od', 'i']),
  car: new Set(['je', 'marke', 'marka', 'model', 'modela', 'tip', 'to', 'jedan', 'neki', 'i']),
  year: new Set(['je', 'iz', 'od', 'godine', 'godiste', 'i']),
  phone: new Set(['je', 'mu', 'njegov', 'njen', 'i']),
  plate: new Set(['je', 'su', 'mu', 'i']),
  work: new Set(['da', 'se', 'je', 'mu', 'joj', 'uradi', 'uradio', 'uraditi', 'radi', 'treba', 'potrebno', 'potrebna', 'potreban', 'i', 'na', 'to'])
};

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
  ibiza: 'Seat', leon: 'Seat', toledo: 'Seat'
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
    .replace(/[“”„"!?;:()]/g, ' ')
    .replace(/,/g, ' ');
  return src.split(/\s+/).filter(Boolean).map((raw) => {
    const clean = raw.replace(/^[.\-]+|[.\-]+$/g, '');
    return { raw: clean, n: normalize(clean).replace(/\s+/g, '') };
  }).filter((t) => t.raw);
}

// Razbij reči u polja po ključnim rečima.
function segment(toks) {
  const seg = { owner: [], car: [], year: [], phone: [], plate: [], work: [] };
  const order = [];               // redosled polja (za godište ispred ključne reči)
  let field = null;
  let i = 0;
  // preskoči "ubaci mi novi auto"
  if (toks.length && ADD_VERBS.has(toks[0].n)) {
    i = 1;
    while (i < toks.length && ADD_FILLER.has(toks[i].n)) {
      // "auto" posle glagola je deo komande, osim ako odmah iza ide marka ("ubaci auto pežo ...")
      if (['auto', 'automobil', 'vozilo', 'kola'].includes(toks[i].n) && i + 1 < toks.length && !MARKERS[toks[i + 1].n] && !ADD_FILLER.has(toks[i + 1].n)) {
        i++; field = 'car'; order.push('car'); break;
      }
      i++;
    }
  }
  for (; i < toks.length; i++) {
    const t = toks[i];
    const m = MARKERS[t.n];
    if (m && !(field === 'work' && !WORK_BREAKERS.has(m))) {
      if (m !== field) { field = m; order.push(m); }
      if (m === 'work' && WORK_KEEP.has(t.n)) seg.work.push(t);
      continue;
    }
    if (!field) {
      // pre prve ključne reči: ako liči na marku, to je auto, inače vlasnik
      field = BRANDS[t.n] || MODELS[t.n] ? 'car' : 'owner';
      order.push(field);
    }
    seg[field].push(t);
  }
  return { seg, order };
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
  const m = p.match(/^([A-ZČĆŠĐŽ]{2})(\d{3,5})([A-ZČĆŠĐŽ]{1,2})$/);
  return m ? `${m[1]} ${m[2]}-${m[3]}` : p;
}

/**
 * Iz izgovorene rečenice izvuci podatke o vozilu.
 * Vraća { owner, phone, car, year, plate, work } – prazna polja su ''.
 */
export function parseVehicle(text) {
  const { seg, order } = segment(tokens(text));

  // Godište: prvo u delu posle "godište", pa poslednji broj sa 4 cifre u autu ispred "godište".
  let year = '';
  const yi = seg.year.findIndex((t) => isYear(t.raw));
  if (yi >= 0) {
    year = seg.year[yi].raw.replace('.', '');
    seg.year.splice(yi, 1);
  } else {
    const carBeforeYear = order.indexOf('year') > order.indexOf('car');
    const pool = carBeforeYear || order.includes('year') ? seg.car : [];
    for (let k = pool.length - 1; k >= 0; k--) if (isYear(pool[k].raw)) { year = pool[k].raw.replace('.', ''); pool.splice(k, 1); break; }
  }
  // Bez reči "godište": poslednji broj 19xx/20xx u autu, ako ispred ima bar 2 reči ("Golf 7 2015", ne "Peugeot 2008").
  if (!year && !order.includes('year')) {
    for (let k = seg.car.length - 1; k >= 2; k--) if (isYear(seg.car[k].raw)) { year = seg.car[k].raw.replace('.', ''); seg.car.splice(k, 1); break; }
  }
  // Ostatak iza "godište" ("2005 godište 1.6 HDi") vraćamo u auto.
  const yearRest = stripFiller(seg.year, 'year');
  if (yearRest.length) seg.car.push(...yearRest);

  const owner = stripFiller(seg.owner, 'owner').map((t) => cap(t.raw.toLowerCase())).join(' ');
  const car = buildCar(stripFiller(seg.car, 'car'));
  const phone = buildPhone(stripFiller(seg.phone, 'phone'));
  const plate = buildPlate(stripFiller(seg.plate, 'plate'));
  const workWords = stripFiller(seg.work, 'work').map((t) => t.raw);
  const work = cap(workWords.join(' ').toLowerCase());

  return { owner, phone, car, year, plate, work };
}
