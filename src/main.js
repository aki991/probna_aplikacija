import '@fontsource/barlow/400.css';
import '@fontsource/barlow/500.css';
import '@fontsource/barlow/600.css';
import '@fontsource/barlow/700.css';
import '@fontsource/barlow-condensed/700.css';
import './style.css';

import { Capacitor } from '@capacitor/core';
import { SpeechRecognition } from '@capacitor-community/speech-recognition';
import { Camera } from '@capacitor/camera';
import { AppLauncher } from '@capacitor/app-launcher';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { get, set, del, keys } from 'idb-keyval';
import { search, searchBest, intlPhone, toLatin, normalize } from './search.js';
import { parseVehicle, parseEdit, isAddCommand, parseHistory, isHistoryCommand, parseDateText, fmtDate } from './voiceAdd.js';

const isNative = Capacitor.isNativePlatform();
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const enc = encodeURIComponent;

const ICON = {
  mic: '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
  call: '<svg viewBox="0 0 24 24"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg>',
  msg: '<svg viewBox="0 0 24 24"><path d="M4 5h16v11H9l-5 4z"/></svg>',
  cam: '<svg viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
  cart: '<svg viewBox="0 0 24 24"><path d="M3 7h18l-2 11H5zM8 7V5a4 4 0 0 1 8 0v2"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>',
  hist: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  gear: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>'
};

const SEED = [
  { owner: 'Dragan Stefanović', phone: '060 000 0001', car: 'Opel Astra J 1.7 CDTI', year: '2012', plate: 'SP 112-TR' },
  { owner: 'Dragan Milić', phone: '060 000 0002', car: 'Opel Corsa D 1.2', year: '2009', plate: 'SD 331-AB' },
  { owner: 'Marko Petrović', phone: '060 000 0003', car: 'VW Golf 7 1.6 TDI', year: '2015', plate: 'SD 045-KM' },
  { owner: 'Jelena Marković', phone: '060 000 0004', car: 'Fiat Punto 1.2', year: '2008', plate: 'SD 090-VN' },
  { owner: 'Stefan Đorđević', phone: '060 000 0005', car: 'BMW X1 2.0d', year: '2010', plate: 'BG 2281-AE' },
  { owner: 'Milan Stefanović', phone: '060 000 0006', car: 'Opel Astra H 1.4', year: '2007', plate: 'SP 077-LO' },
  { owner: 'Nenad Ilić', phone: '060 000 0007', car: 'Škoda Octavia 2.0 TDI', year: '2014', plate: 'SD 512-CC' },
  { owner: 'Ivana Jovanović', phone: '060 000 0008', car: 'Renault Clio 4 1.5 dCi', year: '2016', plate: 'SD 208-IJ' }
].map((v, i) => ({ id: 'v' + (i + 1), ...v }));

const S = {
  tab: 'pretraga',
  vehicles: [],
  query: '',
  heard: '',
  results: null,
  settings: { lang: 'sr-RS', viberPlus: true, testPhone: '', voiceMode: 'long', pause: 3 },
  log: []
};

// ---------- podaci (samo na telefonu) ----------
async function load() {
  S.vehicles = (await get('vehicles')) || SEED;
  S.settings = { ...S.settings, ...((await get('settings')) || {}) };
  if (!(await get('vehicles'))) await set('vehicles', S.vehicles);
}
const saveVehicles = () => set('vehicles', S.vehicles);
const saveSettings = () => set('settings', S.settings);
const getPhotos = async (id) => (await get('photos:' + id)) || [];
const setPhotos = (id, list) => set('photos:' + id, list);

// ---------- pomoćne ----------
function toast(msg, ms = 2600) {
  const t = $('#toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => (t.hidden = true), ms);
}
function logTest(line) {
  S.log.unshift(new Date().toLocaleTimeString('sr-RS') + ' – ' + line);
  S.log = S.log.slice(0, 12);
}

async function openUrl(url, what) {
  try {
    if (isNative) {
      const r = await AppLauncher.openUrl({ url });
      if (r && r.completed === false) { toast(what + ': aplikacija nije pronađena'); logTest(what + ': NIJE otvoreno'); return; }
    } else {
      window.location.href = url;
    }
    logTest(what + ': otvoreno');
  } catch (e) {
    toast(what + ': ne može da se otvori (' + (e.message || e) + ')');
    logTest(what + ': GREŠKA ' + (e.message || e));
  }
}
const urls = {
  call: (p) => `tel:+${intlPhone(p)}`,
  sms: (p, t) => `sms:+${intlPhone(p)}?body=${enc(t)}`,
  viber: (p, t, plus = S.settings.viberPlus) => `viber://chat?number=${plus ? '%2B' : ''}${intlPhone(p)}&draft=${enc(t)}`,
  forward: (t) => `viber://forward?text=${enc(t)}`
};

const firstName = (owner) => String(owner || '').split(' ')[0];
const doneMsg = (v) => `Poštovani, vaš ${v.car}${v.plate ? ' (' + v.plate + ')' : ''} je gotov.\nUrađeno: \nUkupno:  din\nMožete doći po auto.`;
const partsMsg = (v) => `${v.car}${v.year ? ', ' + v.year : ''}\nPotrebni delovi:\n- `;

// ---------- glas ----------
async function listen(prompt = 'Recite ime ili auto…') {
  if (!isNative) { toast('Glas radi samo u instaliranoj aplikaciji na telefonu'); return null; }
  try {
    const av = await SpeechRecognition.available();
    if (!av.available) { toast('Prepoznavanje govora nije dostupno na ovom telefonu'); return null; }
    let p = await SpeechRecognition.checkPermissions();
    if (p.speechRecognition !== 'granted') p = await SpeechRecognition.requestPermissions();
    if (p.speechRecognition !== 'granted') { toast('Potrebna je dozvola za mikrofon'); return null; }
    if (S.settings.voiceMode !== 'popup') return await dictate(prompt);
    const r = await SpeechRecognition.start({
      language: S.settings.lang, maxResults: 5, prompt, partialResults: false, popup: true
    });
    return (r.matches || []).map(toLatin);
  } catch (e) {
    const m = String(e.message || e);
    if (!/cancel|no match|didn't understand/i.test(m)) toast('Glas: ' + m);
    return null;
  }
}

// Duže slušanje: Google prekida posle ~1 s tišine, pa ga odmah ponovo pokrećemo i
// spajamo delove, sve dok korisnik ne ćuti zadati broj sekundi ili ne pritisne "Gotovo".
function dictate(prompt) {
  return new Promise((resolve) => {
    const pauseMs = (S.settings.pause || 3) * 1000;
    const MAX_MS = 90000;
    const started = Date.now();
    const parts = [];             // završeni delovi (najbolja varijanta)
    let lastAlts = [];            // sve varijante poslednjeg završenog dela
    let cur = '';                 // deo koji se upravo sluša
    let alts = [];
    let lastVoice = Date.now();   // kad je poslednji put nešto izgovoreno
    let lastEvent = 0;
    let ending = 0;               // kad je Google prestao da sluša
    let userStop = false;
    let busy = false;
    let finished = false;
    let timer = null;
    const handles = [];

    const ov = $('#listen');
    ov.innerHTML = `<div class="lpanel">
      <div class="lhead"><span class="ldot"></span><b id="lstate">Slušam…</b></div>
      <div class="lprompt">${esc(prompt)}</div>
      <div class="ltext" id="ltext"><span class="lmuted">Počni da govoriš…</span></div>
      <div class="lbar"><i id="lbar"></i></div>
      <div class="grid2"><button class="btn light small" id="lcancel">Otkaži</button><button class="btn small" id="ldone">Gotovo</button></div>
    </div>`;
    ov.hidden = false;

    const showText = () => {
      const t = [...parts, cur].filter(Boolean).join(' ');
      $('#ltext').innerHTML = t ? esc(t) : '<span class="lmuted">Počni da govoriš…</span>';
    };
    const commit = () => {
      if (cur.trim()) { parts.push(cur.trim()); lastAlts = alts.length ? alts : [cur.trim()]; }
      cur = ''; alts = [];
    };
    const startSeg = () => {
      cur = ''; alts = [];
      return SpeechRecognition.start({ language: S.settings.lang, maxResults: 5, partialResults: true, popup: false }).catch(() => {});
    };
    const finish = (cancelled) => {
      if (finished) return;
      finished = true;
      clearInterval(timer);
      SpeechRecognition.stop().catch(() => {});   // stop() u pluginu nikad ne vrati odgovor – ne čekamo ga
      handles.forEach((h) => h.remove());
      ov.hidden = true;
      ov.innerHTML = '';
      if (cancelled) return resolve(null);
      commit();
      if (!parts.length) return resolve(null);
      resolve(parts.length === 1 ? lastAlts : [parts.join(' ')]);
    };

    $('#lcancel').onclick = () => finish(true);
    $('#ldone').onclick = () => {
      userStop = true;
      $('#lstate').textContent = 'Završavam…';
      SpeechRecognition.stop().catch(() => {});
    };

    const tick = async () => {
      if (busy || finished) return;
      busy = true;
      try {
        const now = Date.now();
        const silent = now - lastVoice;
        const hasText = parts.length || cur;
        if (!userStop) {
          $('#lstate').textContent = hasText && silent > 1000
            ? `Čekam… završavam za ${Math.max(0, Math.ceil((pauseMs - silent) / 1000))} s`
            : 'Slušam…';
          $('#lbar').style.width = hasText && silent > 1000 ? Math.min(100, (silent / pauseMs) * 100) + '%' : '0%';
        }
        const { listening } = await SpeechRecognition.isListening();
        if (finished) return;
        if (listening) { ending = 0; return; }
        if (!ending) ending = now;
        // sačekaj konačan rezultat dela: 800 ms bez novih događaja, najviše 2,5 s
        if (now - Math.max(ending, lastEvent) < 800 && now - ending < 2500) return;
        commit();
        if (userStop || now - lastVoice >= pauseMs || now - started > MAX_MS) return finish(false);
        ending = 0;
        await startSeg();
      } catch (e) {
        finish(false);
      } finally {
        busy = false;
      }
    };

    (async () => {
      handles.push(await SpeechRecognition.addListener('partialResults', (d) => {
        const m = (d.matches || []).map(toLatin).filter(Boolean);
        if (!m.length || finished) return;
        cur = m[0]; alts = m;
        lastVoice = lastEvent = Date.now();
        showText();
      }));
      handles.push(await SpeechRecognition.addListener('listeningState', (d) => {
        if (d.status === 'started') lastVoice = Date.now();
      }));
      if (finished) { handles.forEach((h) => h.remove()); return; }   // otkazano pre početka
      await startSeg();
      if (finished) { SpeechRecognition.stop().catch(() => {}); return; }
      lastVoice = Date.now();
      timer = setInterval(tick, 250);
    })();
  });
}

async function voiceSearch() {
  const variants = await listen('Recite ime ili auto, ili „ubaci novi auto…"');
  if (!variants || !variants.length) return;
  if (variants.some(isAddCommand)) return openAdd(bestParse(variants));
  const best = searchBest(S.vehicles, variants);
  S.query = best.text;
  S.heard = best.text;
  S.results = best.results;
  render();
  if (best.results.length === 1 && best.command) {
    const v = best.results[0];
    if (best.command === 'call') openUrl(urls.call(v.phone), 'Poziv');
    else openVehicle(v.id);
  } else if (best.results.length === 1) {
    openVehicle(best.results[0].id);
  }
}

// ---------- kamera ----------
function shrink(src, maxSide = 1280, quality = 0.6) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, maxSide / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      res({ dataUrl: c.toDataURL('image/jpeg', quality), w: c.width, h: c.height });
    };
    img.onerror = () => rej(new Error('slika ne može da se učita'));
    img.src = src;
  });
}
const kb = (n) => Math.round(n / 1024) + ' KB';
const dataUrlBytes = (d) => Math.round((d.length - d.indexOf(',') - 1) * 3 / 4);

async function capturePhoto() {
  let src;
  if (isNative) {
    const r = typeof Camera.takePhoto === 'function'
      ? await Camera.takePhoto({ quality: 85, correctOrientation: true })
      : await Camera.getPhoto({ quality: 85, resultType: 'uri', source: 'CAMERA', correctOrientation: true });
    src = r.webPath;
  } else {
    src = await new Promise((res) => {
      const i = document.createElement('input');
      i.type = 'file'; i.accept = 'image/*'; i.capture = 'environment';
      i.onchange = () => res(i.files[0] ? URL.createObjectURL(i.files[0]) : null);
      i.click();
    });
  }
  if (!src) return null;
  let origBytes = 0;
  try { origBytes = (await (await fetch(src)).blob()).size; } catch (e) { /* nije bitno */ }
  const s = await shrink(src, 1280, 0.6);
  return { ...s, origBytes, bytes: dataUrlBytes(s.dataUrl) };
}

// ---------- izvoz / uvoz ----------
async function exportAll() {
  const photos = {};
  for (const k of await keys()) if (String(k).startsWith('photos:')) photos[String(k).slice(7)] = await get(k);
  const data = { app: 'radionica', format: 1, exportedAt: new Date().toISOString(), vehicles: S.vehicles, photos, settings: S.settings };
  const json = JSON.stringify(data);
  const name = `radionica-kopija-${new Date().toISOString().slice(0, 10)}.json`;
  try {
    if (isNative) {
      const w = await Filesystem.writeFile({ path: name, data: json, directory: Directory.Cache, encoding: Encoding.UTF8 });
      await Share.share({ title: 'Rezervna kopija radionice', text: 'Rezervna kopija podataka radionice', files: [w.uri], dialogTitle: 'Pošalji kopiju' });
    } else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
      a.download = name; a.click();
    }
    logTest(`Izvoz: ${S.vehicles.length} vozila, ${kb(json.length)}`);
    render();
  } catch (e) {
    if (!/cancel/i.test(String(e.message || e))) toast('Izvoz: ' + (e.message || e));
  }
}

function importAll() {
  const i = document.createElement('input');
  i.type = 'file';
  i.onchange = async () => {
    const f = i.files[0];
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (data.app !== 'radionica' || !Array.isArray(data.vehicles)) throw new Error('ovo nije kopija radionice');
      if (!confirm(`Uvesti ${data.vehicles.length} vozila? Trenutni podaci na ovom telefonu biće zamenjeni.`)) return;
      for (const k of await keys()) if (String(k).startsWith('photos:')) await del(k);
      S.vehicles = data.vehicles;
      await saveVehicles();
      for (const [id, list] of Object.entries(data.photos || {})) await setPhotos(id, list);
      logTest(`Uvoz: ${data.vehicles.length} vozila`);
      toast('Podaci su uvezeni');
      S.results = null;
      render();
    } catch (e) {
      toast('Uvoz nije uspeo: ' + (e.message || e), 4000);
    }
  };
  i.click();
}

// ---------- prikaz ----------
function vehicleCard(v) {
  return `<button class="card" data-open="${esc(v.id)}">
    <div class="row"><span class="owner">${esc(v.owner)}</span></div>
    <div class="row"><span class="car">${esc(v.car)}${v.year ? ' · ' + esc(v.year) : ''}</span>${v.plate ? `<span class="plate"><span>${esc(v.plate)}</span></span>` : ''}</div>
    ${v.work ? `<div class="row"><span class="work">${esc(v.work)}</span></div>` : ''}
  </button>`;
}

function viewPretraga() {
  const res = S.results ?? (S.query ? search(S.vehicles, S.query).results : null);
  return `
    <div class="titlerow"><h1>Pretraga</h1><button class="gear" data-tab="testovi" aria-label="Podešavanja i testovi">${ICON.gear}</button></div>
    <div class="sub">Pritisni mikrofon i reci, npr. „nađi Opel Astru od Dragana Stefanovića", „pozovi Marka" ili „ubaci novi auto, vlasnik …, auto …, godište …, treba …".</div>
    <div class="searchrow">
      <label class="searchbox">${ICON.search}
        <input id="q" placeholder="Ime ili auto…" value="${esc(S.query)}" autocomplete="off">
      </label>
      <button class="mic" id="mic" aria-label="Pretraga glasom">${ICON.mic}</button>
    </div>
    ${S.heard ? `<div class="heard">Čuo sam: <b>${esc(S.heard)}</b></div>` : ''}
    <div class="list" id="results">
      ${res === null ? S.vehicles.slice(0, 5).map(vehicleCard).join('') :
        res.length ? res.map(vehicleCard).join('') : '<div class="empty">Ništa nije pronađeno. Probaj samo ime ili samo marku auta.</div>'}
    </div>`;
}

function viewVozila() {
  const list = [...S.vehicles].sort((a, b) => a.owner.localeCompare(b.owner, 'sr'));
  return `
    <div class="titlerow"><h1>Vozila</h1><button class="gear" data-tab="testovi" aria-label="Podešavanja i testovi">${ICON.gear}</button></div>
    <div class="sub">${S.vehicles.length} vozila · sve je sačuvano samo na ovom telefonu</div>
    <button class="btn" id="add">${ICON.plus} Dodaj vozilo</button>
    <div class="list">${list.map(vehicleCard).join('')}</div>`;
}

function viewTestovi() {
  const s = S.settings;
  return `
    <button class="back" data-tab="${S.prevTab || 'pretraga'}">← Nazad</button>
    <h1>Podešavanja i testovi</h1>
    <div class="sub">Glas, rezervna kopija podataka i provera da li sve radi na telefonu.</div>

    <h2>1. Glas</h2>
    <label class="label">Jezik prepoznavanja</label>
    <div class="grid3">
      ${['sr-RS', 'hr-HR', 'bs-BA'].map((l) => `<button class="btn small ${s.lang === l ? 'dark' : 'light'}" data-lang="${l}">${l}</button>`).join('')}
    </div>
    <label class="label">Slušanje</label>
    <div class="grid2">
      <button class="btn small ${s.voiceMode !== 'popup' ? 'dark' : 'light'}" data-vmode="long">Duže (čeka pauzu)</button>
      <button class="btn small ${s.voiceMode === 'popup' ? 'dark' : 'light'}" data-vmode="popup">Google prozor</button>
    </div>
    ${s.voiceMode !== 'popup' ? `
    <label class="label">Koliko tišine pre kraja</label>
    <div class="grid3">
      ${[2, 3, 5].map((n) => `<button class="btn small ${s.pause === n ? 'dark' : 'light'}" data-pause="${n}">${n} s</button>`).join('')}
    </div>` : ''}
    <div class="box" id="voiceinfo"><div class="kv"><span>Stanje</span><span>pritisni „Proveri glas"</span></div></div>
    <div class="grid2" style="margin-top:8px">
      <button class="btn light small" id="vcheck">Proveri glas</button>
      <button class="btn small" id="vtry">${ICON.mic} Probaj</button>
    </div>

    <h2>2. Poziv, SMS, Viber</h2>
    <label class="label" for="tp">Tvoj broj za test</label>
    <input class="field" id="tp" inputmode="tel" placeholder="06x xxx xxxx" value="${esc(s.testPhone)}">
    <div class="stack" style="margin-top:8px">
      <div class="grid2">
        <button class="btn ok small" data-t="call">${ICON.call} Poziv</button>
        <button class="btn small" data-t="sms">${ICON.msg} SMS</button>
      </div>
      <div class="grid2">
        <button class="btn viber small" data-t="viber1">Viber (+381)</button>
        <button class="btn viber small" data-t="viber2">Viber (381)</button>
      </div>
      <button class="btn light small" data-t="forward">${ICON.cart} Viber – izaberi kontakt</button>
    </div>
    <div class="sub" style="margin-top:8px">Ako jedno od dva Viber dugmeta otvori pravi razgovor sa tekstom, to dugme koristimo dalje.</div>
    <label class="label">Viber u kartonu vozila koristi</label>
    <div class="grid2">
      <button class="btn small ${s.viberPlus ? 'dark' : 'light'}" data-vplus="1">+381</button>
      <button class="btn small ${!s.viberPlus ? 'dark' : 'light'}" data-vplus="0">381</button>
    </div>

    <h2>3. Kamera</h2>
    <button class="btn dark" id="camtest">${ICON.cam} Slikaj i smanji</button>
    <div id="caminfo"></div>

    <h2>4. Rezervna kopija</h2>
    <div class="grid2">
      <button class="btn small" id="exp">Izvezi sve</button>
      <button class="btn light small" id="imp">Uvezi kopiju</button>
    </div>
    <button class="btn light small" id="reset" style="margin-top:8px">Vrati probne podatke</button>

    <h2>Dnevnik testova</h2>
    <div class="box">${S.log.length ? S.log.map((l) => `<div class="kv"><span>${esc(l)}</span></div>`).join('') : '<div class="sub" style="margin:0">Još nema testova.</div>'}</div>
    <div class="sub" style="margin-top:14px">Radionica probna v0.1 · ${isNative ? 'Android aplikacija' : 'pregledač'}</div>`;
}

function render() {
  const views = { pretraga: viewPretraga, vozila: viewVozila, testovi: viewTestovi };
  $('#screen').innerHTML = views[S.tab]();
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === S.tab));
}

// ---------- karton vozila ----------
async function openVehicle(id) {
  const v = S.vehicles.find((x) => x.id === id);
  if (!v) return;
  const photos = await getPhotos(id);
  const hist = sortedHistory(v);
  $('#sheet').innerHTML = `<div class="sheet">
    <button class="close" data-close>Zatvori</button>
    <div class="owner" style="font-size:26px">${esc(v.owner)}</div>
    <div class="car" style="margin:4px 0 2px">${esc(v.car)}${v.year ? ' · ' + esc(v.year) : ''} ${v.plate ? `<span class="plate" style="vertical-align:middle;margin-left:4px"><span>${esc(v.plate)}</span></span>` : ''}</div>
    <div class="sub">${esc(v.phone || 'nema broja')}</div>
    ${v.work || v.km ? `<div class="box" style="margin:0 0 12px">
      ${v.km ? `<div class="kv"><span>Kilometraža</span><span><b>${esc(fmtKm(v.km))}</b></span></div>` : ''}
      ${v.work ? `<div class="kv"><span>Posao / kvar</span><span><b>${esc(v.work)}</b></span></div>
        <button class="btn ok small" data-a="hdone" style="margin-top:8px">✓ Završeno – upiši u istoriju</button>` : ''}
    </div>` : ''}
    <div class="grid2" style="margin-bottom:8px">
      <button class="btn light small" data-a="edit">Izmeni podatke</button>
      <button class="btn dark small" data-a="voice">${ICON.mic} Izmeni glasom</button>
    </div>
    <div id="v-heard"></div>

    <button class="btn light hbtn" data-a="hlist">${ICON.hist}<span>Istorija radova (${hist.length})${hist.length
      ? `<small>poslednje: ${esc(fmtDate(hist[0].date))} – ${esc(hist[0].text)}</small>` : '<small>još nema upisa</small>'}</span></button>

    <button class="btn ok" data-a="call">${ICON.call} Pozovi ${esc(firstName(v.owner))}</button>

    <label class="label" for="done">Poruka vlasniku – šta je urađeno</label>
    <textarea class="field" id="done" rows="4">${esc(doneMsg(v))}</textarea>
    <div class="grid2" style="margin-top:8px">
      <button class="btn" data-a="sms">${ICON.msg} SMS</button>
      <button class="btn viber" data-a="viber">Viber</button>
    </div>

    <label class="label" for="parts">Naruči delove (izaberi firmu u Viberu)</label>
    <textarea class="field" id="parts" rows="3">${esc(partsMsg(v))}</textarea>
    <div class="grid2" style="margin-top:8px">
      <button class="btn viber small" data-a="forward">${ICON.cart} Viber</button>
      <button class="btn light small" data-a="share">Druga aplikacija</button>
    </div>

    <label class="label">Slike (${photos.length})</label>
    <button class="btn dark small" data-a="photo">${ICON.cam} Slikaj</button>
    <div class="photos">${photos.map((p) => `<img src="${p.dataUrl}" alt="Slika vozila">`).join('')}</div>

    <button class="btn light small" data-a="delete" style="margin-top:18px;color:#991B1B">Obriši vozilo</button>
  </div>`;
  $('#sheet').hidden = false;
  $('#sheet').dataset.id = id;
  delete $('#sheet').dataset.edit;
}

// Glasovna izmena iz kartona: poruka vlasniku, delovi, ili bilo koje polje.
async function voiceEdit(v) {
  const variants = await listen('Npr. „poruka za vlasnika …", „tablice SD 123 AB", „telefon …", „kilometraža …"');
  if (!variants || !variants.length || $('#sheet').dataset.id !== v.id) return;
  if (isHistoryCommand(variants[0])) return openHistory(v, { ...parseHistory(variants[0]), heard: variants[0] });
  const first = parseEdit(variants[0]);
  if (first.type === 'message' || first.type === 'parts') {
    const el = $(first.type === 'message' ? '#done' : '#parts');
    el.value = first.type === 'message' ? first.text : partsMsg(v) + first.text;
    el.classList.add('voiced');
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    $('#v-heard').innerHTML = `<div class="heard" style="margin:0 2px 10px">Čuo sam: <b>${esc(variants[0])}</b></div>`;
    toast(first.type === 'message' ? 'Poruka upisana – proveri pa pošalji SMS ili Viber' : 'Delovi upisani – proveri pa pošalji');
    return;
  }
  const p = bestParse(variants, true);
  if (!ADD_FIELDS.some((k) => p[k])) {
    $('#v-heard').innerHTML = `<div class="heard" style="margin:0 2px 10px">Čuo sam: <b>${esc(variants[0])}</b></div>`;
    toast('Nisam razumeo šta da promenim. Reci npr. „tablice …", „telefon …", „poruka za vlasnika …"', 4500);
    return;
  }
  openAdd(p, v);   // forma za izmenu sa označenim promenama – čuva se tek na „Sačuvaj"
}

// ---------- istorija radova ----------
const HIST_CHIPS = ['Mali servis', 'Veliki servis', 'Zamena ulja i filtera', 'Kočnice', 'Zupčasti kaiš', 'Kvačilo', 'Trap', 'Akumulator', 'Gume', 'Klima', 'Dijagnostika'];
const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

function sortedHistory(v) {
  return [...(v.history || [])].sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')) || String(b.id).localeCompare(String(a.id)));
}

// "pre 3 meseca", "pre godinu dana", "pre 2 godine"
function ago(d) {
  const m = String(d || '').match(/^(\d{4})-(\d{2})(?:-(\d{2}))?$/);
  if (!m) return '';
  const then = new Date(+m[1], +m[2] - 1, m[3] ? +m[3] : 15);
  const now = new Date();
  let months = (now.getFullYear() - then.getFullYear()) * 12 + now.getMonth() - then.getMonth();
  if (m[3] && now.getDate() < then.getDate()) months--;
  if (months < 0) return '';
  if (months < 1) return 'pre manje od mesec dana';
  const pl = (n, one, few, many) => (n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? few : many);
  if (months < 12) return months === 1 ? 'pre mesec dana' : `pre ${months} ${pl(months, 'mesec', 'meseca', 'meseci')}`;
  const y = Math.floor(months / 12);
  return y === 1 ? 'pre godinu dana' : `pre ${y} ${pl(y, 'godinu', 'godine', 'godina')}`;
}

// Odmah vidljivo: kad je bio poslednji mali i veliki servis.
function serviceSummary(hist) {
  const rows = ['Mali servis', 'Veliki servis'].map((kind) => {
    const h = hist.find((x) => normalize(x.text).includes(normalize(kind)));
    if (!h) return '';
    const a = ago(h.date);
    return `<div class="kv"><span>Poslednji ${kind.toLowerCase()}</span><span><b>${esc(fmtDate(h.date))}</b>${h.km ? ' · ' + esc(fmtKm(h.km)) : ''}${a ? `<br><small>${a}</small>` : ''}</span></div>`;
  }).join('');
  return rows ? `<div class="box" style="margin:0 0 8px">${rows}</div>` : '';
}

// Poseban prozor sa celom istorijom vozila.
function openHistoryList(v) {
  const hist = sortedHistory(v);
  $('#sheet').innerHTML = `<div class="sheet">
    <button class="close" data-open="${esc(v.id)}">Nazad</button>
    <h1 style="font-size:28px">Istorija radova</h1>
    <div class="sub">${esc(v.owner)} · ${esc(v.car)}${v.km ? ' · ' + esc(fmtKm(v.km)) : ''}</div>
    ${serviceSummary(hist)}
    <div class="grid2" style="margin:8px 0 12px">
      <button class="btn small" id="hl-add">${ICON.plus} Dodaj upis</button>
      <button class="btn dark small" id="hl-voice">${ICON.mic} Dodaj glasom</button>
    </div>
    <div class="hist">${hist.length ? hist.map((h) => `<button class="hrow" data-h="${esc(h.id)}">
        <span class="hmeta"><b>${esc(fmtDate(h.date))}</b>${h.km ? ' · ' + esc(fmtKm(h.km)) : ''}</span>
        <span class="htext">${esc(h.text)}</span></button>`).join('')
      : '<div class="sub" style="margin:0">Još nema upisa. Dodaj šta je ranije rađeno na ovom autu.</div>'}</div>
  </div>`;
  const sh = $('#sheet');
  sh.hidden = false;
  delete sh.dataset.id;
  delete sh.dataset.edit;
  sh.dataset.hveh = v.id;
  sh.scrollTop = 0;
}

// Forma za upis u istoriju (nov upis, izmena upisa, ili "Završeno" za trenutni posao).
function openHistory(v, pre = null, entryId = null, clearWork = false) {
  const e = entryId ? (v.history || []).find((x) => x.id === entryId) : null;
  const init = e || { text: pre?.text || '', km: pre?.km || v.km || '', date: pre?.date || todayIso() };
  $('#sheet').innerHTML = `<div class="sheet">
    <button class="close" id="h-back">Nazad</button>
    <h1 style="font-size:28px">${e ? 'Izmeni upis' : 'Upis u istoriju'}</h1>
    <div class="sub">${esc(v.owner)} · ${esc(v.car)}</div>
    <button class="btn dark small" id="h-voice">${ICON.mic} Izdiktiraj</button>
    <div class="sub" style="margin:6px 0 0">Npr. „mali servis na 180 hiljada, 15. marta 2024" ili „zamena kvačila pre dve godine".</div>
    <div id="h-heard"></div>
    <label class="label" for="h-text">Šta je urađeno</label>
    <div class="chips">${HIST_CHIPS.map((c) => `<button class="chip" data-chip="${esc(c)}">${esc(c)}</button>`).join('')}</div>
    <textarea class="field" id="h-text" rows="3" style="margin-top:8px">${esc(init.text)}</textarea>
    <div class="grid2">
      <div><label class="label" for="h-date">Datum</label><input class="field" id="h-date" placeholder="15.03.2024 ili 2023" value="${esc(fmtDate(init.date))}"></div>
      <div><label class="label" for="h-km">Kilometraža</label><input class="field" id="h-km" inputmode="numeric" placeholder="npr. 180000" value="${esc(init.km || '')}"></div>
    </div>
    <button class="btn" id="h-save" style="margin-top:16px">Sačuvaj</button>
    ${e ? '<button class="btn light small" id="h-del" style="margin-top:10px;color:#991B1B">Obriši upis</button>' : ''}
  </div>`;
  const sh = $('#sheet');
  sh.hidden = false;
  delete sh.dataset.id;
  delete sh.dataset.edit;
  sh.dataset.hveh = v.id;
  sh.dataset.hentry = e ? e.id : '';
  sh.dataset.hclear = clearWork ? '1' : '';
  if (pre && pre.heard) fillHistory(pre);
}

function fillHistory(p) {
  const set = (id, val) => { const el = $(id); el.value = val; el.classList.add('voiced'); };
  if (p.text) set('#h-text', p.text);
  if (p.km) set('#h-km', p.km);
  if (p.dated) set('#h-date', fmtDate(p.date));
  $('#h-heard').innerHTML = `<div class="heard">Čuo sam: <b>${esc(p.heard)}</b></div><div class="sub" style="margin:4px 2px 0">Proveri pa pritisni „Sačuvaj".</div>`;
}

async function voiceHistory(v) {
  const variants = await listen('Npr. „mali servis na 180 hiljada, 15. marta 2024"');
  if (!variants || !variants.length) return;
  const p = { ...parseHistory(variants[0]), heard: variants[0] };
  if ($('#sheet').dataset.hveh === v.id && $('#h-text')) fillHistory(p);
  else openHistory(v, p);
}

async function saveHistory() {
  const sh = $('#sheet');
  const v = S.vehicles.find((x) => x.id === sh.dataset.hveh);
  if (!v) return;
  const text = $('#h-text').value.trim();
  if (!text) { toast('Upiši šta je urađeno'); return; }
  const dateIn = $('#h-date').value.trim();
  const date = dateIn ? parseDateText(dateIn) : todayIso();
  if (!date) { toast('Datum nije jasan – upiši npr. 15.03.2024, 03.2024 ili samo 2023', 4000); return; }
  const km = $('#h-km').value.replace(/\D/g, '');
  v.history = v.history || [];
  const e = v.history.find((x) => x.id === sh.dataset.hentry);
  if (e) Object.assign(e, { text, date, km });
  else v.history.push({ id: 'h' + Date.now(), text, date, km });
  if (km && Number(km) > Number(v.km || 0)) v.km = km;   // istorija pomera kilometražu napred
  if (sh.dataset.hclear) v.work = '';
  await saveVehicles();
  render();
  toast(e ? 'Upis izmenjen' : 'Upisano u istoriju');
  historyBack(v);
}

// "Završeno" se vraća u karton, sve ostalo u prozor istorije.
function historyBack(v) {
  if ($('#sheet').dataset.hclear) openVehicle(v.id);
  else openHistoryList(v);
}

async function deleteHistory() {
  const sh = $('#sheet');
  const v = S.vehicles.find((x) => x.id === sh.dataset.hveh);
  if (!v || !confirm('Obrisati ovaj upis iz istorije?')) return;
  v.history = (v.history || []).filter((x) => x.id !== sh.dataset.hentry);
  await saveVehicles();
  toast('Upis obrisan');
  historyBack(v);
}

async function vehicleAction(a) {
  const id = $('#sheet').dataset.id;
  const v = S.vehicles.find((x) => x.id === id);
  if (!v) return;
  if (a === 'edit') return openAdd(null, v);
  if (a === 'voice') return voiceEdit(v);
  if (a === 'hdone') return openHistory(v, { text: v.work, km: v.km || '' }, null, true);
  if (a === 'hlist') return openHistoryList(v);
  const done = $('#done')?.value || '';
  const parts = $('#parts')?.value || '';
  if (a === 'call') return openUrl(urls.call(v.phone), 'Poziv');
  if (a === 'sms') return openUrl(urls.sms(v.phone, done), 'SMS');
  if (a === 'viber') return openUrl(urls.viber(v.phone, done), 'Viber vlasniku');
  if (a === 'forward') return openUrl(urls.forward(parts), 'Viber delovi');
  if (a === 'share') { try { await Share.share({ text: parts }); } catch (e) { /* otkazano */ } return; }
  if (a === 'photo') {
    try {
      const p = await capturePhoto();
      if (!p) return;
      const list = await getPhotos(id);
      list.push({ dataUrl: p.dataUrl, at: Date.now() });
      await setPhotos(id, list);
      toast(`Slika sačuvana: ${kb(p.bytes)}${p.origBytes ? ' (bila ' + kb(p.origBytes) + ')' : ''}`);
      openVehicle(id);
    } catch (e) { if (!/cancel/i.test(String(e.message || e))) toast('Kamera: ' + (e.message || e)); }
    return;
  }
  if (a === 'delete') {
    if (!confirm(`Obrisati ${v.owner} – ${v.car}?`)) return;
    S.vehicles = S.vehicles.filter((x) => x.id !== id);
    await saveVehicles();
    await del('photos:' + id);
    closeSheet();
    S.results = null;
    render();
  }
}

function closeSheet() { $('#sheet').hidden = true; $('#sheet').innerHTML = ''; delete $('#sheet').dataset.edit; }

const ADD_FIELDS = ['owner', 'phone', 'car', 'year', 'plate', 'km', 'work'];

// Od više varijanti prepoznatog govora uzmi onu iz koje se popuni najviše polja.
// editing=true: bez pogađanja polja ("tablice SD 123 AB", "telefon …").
function bestParse(variants, editing = false) {
  let best = null;
  for (const t of variants) {
    const r = editing ? parseEdit(t) : null;
    const p = editing ? (r.type === 'fields' ? r.fields : {}) : parseVehicle(t);
    const n = ADD_FIELDS.filter((k) => p[k]).length;
    if (!best || n > best.n) best = { n, p, text: t };
  }
  return { ...best.p, heard: best.text };
}

const fmtKm = (km) => (km ? Number(String(km).replace(/\D/g, '')).toLocaleString('sr-RS') + ' km' : '');

// Forma za novo vozilo, ili za izmenu postojećeg (edit = vozilo).
function openAdd(pre = null, edit = null) {
  const v = edit || {};
  const val = (k) => esc(v[k] ?? '');
  $('#sheet').innerHTML = `<div class="sheet">
    <button class="close" ${edit ? `data-open="${esc(edit.id)}"` : 'data-close'}>${edit ? 'Nazad' : 'Zatvori'}</button>
    <h1 style="font-size:28px">${edit ? 'Izmeni vozilo' : 'Novo vozilo'}</h1>
    <button class="btn dark small" id="f-voice" style="margin-top:12px">${ICON.mic} ${edit ? 'Izmeni glasom' : 'Popuni glasom'}</button>
    <div class="sub" style="margin:6px 0 0">${edit
      ? 'Reci npr. „tablice SD 123 AB", „telefon 064 …", „kilometraža 245 hiljada" ili „ime Marko Petrović".'
      : 'Reci npr. „vlasnik Marko Marković, auto Pežo 206 1.6 HDi, godište 2005, prešao 245 hiljada, treba popravka alternatora". Možeš dodati i „telefon …" i „tablice …".'}</div>
    <div id="f-heard"></div>
    <label class="label" for="f-owner">Ime i prezime vlasnika</label><input class="field" id="f-owner" autocomplete="off" value="${val('owner')}">
    <label class="label" for="f-phone">Telefon</label><input class="field" id="f-phone" inputmode="tel" value="${val('phone')}">
    <label class="label" for="f-car">Auto (marka i model)</label><input class="field" id="f-car" placeholder="npr. Opel Astra J 1.7 CDTI" autocomplete="off" value="${val('car')}">
    <div class="grid2">
      <div><label class="label" for="f-year">Godište</label><input class="field" id="f-year" inputmode="numeric" value="${val('year')}"></div>
      <div><label class="label" for="f-plate">Tablica</label><input class="field" id="f-plate" autocomplete="off" style="text-transform:uppercase" value="${val('plate')}"></div>
    </div>
    <label class="label" for="f-km">Kilometraža (km)</label><input class="field" id="f-km" inputmode="numeric" placeholder="npr. 245000" value="${val('km')}">
    <label class="label" for="f-work">Posao / kvar</label><textarea class="field" id="f-work" rows="2" style="min-height:70px" placeholder="npr. popravka alternatora">${val('work')}</textarea>
    <button class="btn" id="f-save" style="margin-top:16px">Sačuvaj</button>
  </div>`;
  $('#sheet').hidden = false;
  delete $('#sheet').dataset.id;
  if (edit) $('#sheet').dataset.edit = edit.id; else delete $('#sheet').dataset.edit;
  if (pre) fillAdd(pre);
}

// Upiši ono što je prepoznato; polja koja glas nije našao ostaju kakva su.
function fillAdd(p) {
  const filled = [];
  for (const k of ADD_FIELDS) {
    const el = $('#f-' + k);
    el.classList.remove('voiced');
    if (p[k]) { el.value = p[k]; el.classList.add('voiced'); filled.push(k); }
  }
  $('#f-heard').innerHTML = `<div class="heard">Čuo sam: <b>${esc(p.heard)}</b></div>` +
    (filled.length ? '<div class="sub" style="margin:4px 2px 0">Proveri označena polja pa pritisni „Sačuvaj".</div>'
      : '<div class="sub" style="margin:4px 2px 0">Nisam prepoznao polja. Koristi reči „vlasnik", „auto", „godište", „prešao", „tablice", „telefon", „treba".</div>');
}

async function voiceFillAdd() {
  const editing = !!$('#sheet').dataset.edit;
  const variants = await listen(editing ? 'Npr. „tablice …", „telefon …", „kilometraža …"' : 'Vlasnik …, auto …, godište …, treba …');
  if (!variants || !variants.length || $('#sheet').hidden || !$('#f-owner')) return;
  fillAdd(bestParse(variants, editing));
}

async function saveAdd() {
  const val = (id) => $(id).value.trim();
  const data = {
    owner: val('#f-owner'), phone: val('#f-phone'), car: val('#f-car'), year: val('#f-year'),
    plate: val('#f-plate').toUpperCase(), km: val('#f-km').replace(/\D/g, ''), work: val('#f-work')
  };
  if (!data.owner || !data.car) { toast('Upiši bar ime vlasnika i auto'); return; }
  const editId = $('#sheet').dataset.edit;
  if (editId) {
    const v = S.vehicles.find((x) => x.id === editId);
    if (v) Object.assign(v, data);
    await saveVehicles();
    S.results = null;
    render();
    toast('Izmene sačuvane');
    return openVehicle(editId);
  }
  S.vehicles.push({ id: 'v' + Date.now(), ...data });
  await saveVehicles();
  closeSheet();
  toast('Vozilo sačuvano');
  render();
}

async function voiceCheck() {
  const box = $('#voiceinfo');
  if (!isNative) { box.innerHTML = '<div class="kv"><span>Stanje</span><span class="bad">radi samo u aplikaciji</span></div>'; return; }
  const rows = [];
  try {
    const av = await SpeechRecognition.available();
    rows.push(['Prepoznavanje', av.available ? '<span class="good">dostupno</span>' : '<span class="bad">nije dostupno</span>']);
    const p = await SpeechRecognition.checkPermissions();
    rows.push(['Mikrofon', p.speechRecognition === 'granted' ? '<span class="good">dozvoljen</span>' : esc(p.speechRecognition)]);
    try {
      const l = await SpeechRecognition.getSupportedLanguages();
      const langs = l.languages || [];
      const has = (x) => langs.some((y) => String(y).toLowerCase() === x.toLowerCase());
      rows.push(['Jezika na listi', String(langs.length)]);
      for (const x of ['sr-RS', 'hr-HR', 'bs-BA']) rows.push([x, has(x) ? '<span class="good">ima</span>' : (langs.length ? '<span class="bad">nema na listi</span>' : '?')]);
    } catch (e) {
      rows.push(['Lista jezika', 'telefon je ne daje (to je OK, probaj „Probaj")']);
    }
  } catch (e) {
    rows.push(['Greška', esc(e.message || e)]);
  }
  box.innerHTML = rows.map(([k, v]) => `<div class="kv"><span>${k}</span><span>${v}</span></div>`).join('');
}

async function voiceTry() {
  const m = await listen();
  if (!m) return;
  logTest(`Glas (${S.settings.lang}): ${m[0] || '—'}`);
  render();
  $('#voiceinfo').innerHTML = m.map((t, i) => `<div class="kv"><span>${i + 1}.</span><span>${esc(t)}</span></div>`).join('');
}

async function camTest() {
  try {
    const p = await capturePhoto();
    if (!p) return;
    logTest(`Kamera: ${p.origBytes ? kb(p.origBytes) + ' → ' : ''}${kb(p.bytes)} (${p.w}×${p.h})`);
    render();
    $('#caminfo').innerHTML = `<div class="box">
      <div class="kv"><span>Originalna slika</span><span>${p.origBytes ? kb(p.origBytes) : '?'}</span></div>
      <div class="kv"><span>Posle smanjivanja</span><span class="good">${kb(p.bytes)}</span></div>
      <div class="kv"><span>Dimenzije</span><span>${p.w} × ${p.h}</span></div>
      <div class="photos"><img src="${p.dataUrl}" alt="Probna slika" style="width:100%;height:auto"></div></div>`;
  } catch (e) { if (!/cancel/i.test(String(e.message || e))) toast('Kamera: ' + (e.message || e)); }
}

// ---------- događaji ----------
document.addEventListener('click', (e) => {
  const t = e.target.closest('button');
  if (!t) { if (e.target.id === 'sheet') closeSheet(); return; }
  if (t.dataset.tab) { if (t.dataset.tab === 'testovi' && S.tab !== 'testovi') S.prevTab = S.tab; S.tab = t.dataset.tab; closeSheet(); render(); $('#screen').scrollTop = 0; return; }
  if (t.dataset.open) return openVehicle(t.dataset.open);
  if (t.dataset.close !== undefined) return closeSheet();
  if (t.dataset.a) return vehicleAction(t.dataset.a);
  const hv = S.vehicles.find((x) => x.id === $('#sheet').dataset.hveh);
  if (t.dataset.h) return hv && openHistory(hv, null, t.dataset.h);
  if (t.id === 'hl-add') return hv && openHistory(hv);
  if (t.id === 'hl-voice') return hv && voiceHistory(hv);
  if (t.id === 'h-back') return hv && historyBack(hv);
  if (t.dataset.chip) {
    const el = $('#h-text');
    const c = t.dataset.chip;
    if (!el.value.trim()) el.value = c;
    else if (!normalize(el.value).includes(normalize(c))) el.value = el.value.trim().replace(/[,.]$/, '') + ', ' + c.toLowerCase();
    return;
  }
  if (t.id === 'h-save') return saveHistory();
  if (t.id === 'h-del') return deleteHistory();
  if (t.id === 'h-voice') return hv && voiceHistory(hv);
  if (t.id === 'mic') return voiceSearch();
  if (t.id === 'add') return openAdd();
  if (t.id === 'f-save') return saveAdd();
  if (t.id === 'f-voice') return voiceFillAdd();
  if (t.dataset.lang) { S.settings.lang = t.dataset.lang; saveSettings(); return render(); }
  if (t.dataset.vmode) { S.settings.voiceMode = t.dataset.vmode; saveSettings(); return render(); }
  if (t.dataset.pause) { S.settings.pause = Number(t.dataset.pause); saveSettings(); return render(); }
  if (t.dataset.vplus) { S.settings.viberPlus = t.dataset.vplus === '1'; saveSettings(); return render(); }
  if (t.id === 'vcheck') return voiceCheck();
  if (t.id === 'vtry') return voiceTry();
  if (t.id === 'camtest') return camTest();
  if (t.id === 'exp') return exportAll();
  if (t.id === 'imp') return importAll();
  if (t.id === 'reset') {
    if (!confirm('Obrisati sve i vratiti probne podatke?')) return;
    (async () => { for (const k of await keys()) if (String(k).startsWith('photos:')) await del(k); S.vehicles = SEED; await saveVehicles(); S.results = null; render(); })();
    return;
  }
  if (t.dataset.t) {
    const p = S.settings.testPhone;
    if (!p) { toast('Upiši svoj broj za test'); return; }
    const txt = 'Probna poruka iz aplikacije Radionica. Urađeno: mali servis. Ukupno: 9.000 din';
    if (t.dataset.t === 'call') return openUrl(urls.call(p), 'Poziv');
    if (t.dataset.t === 'sms') return openUrl(urls.sms(p, txt), 'SMS');
    if (t.dataset.t === 'viber1') return openUrl(urls.viber(p, txt, true), 'Viber +381');
    if (t.dataset.t === 'viber2') return openUrl(urls.viber(p, txt, false), 'Viber 381');
    if (t.dataset.t === 'forward') return openUrl(urls.forward('BMW X1 2.0d, 2010\nPotrebni delovi:\n- set kvačila\n- zamajac'), 'Viber izaberi kontakt');
  }
});

document.addEventListener('input', (e) => {
  if (e.target.id === 'q') {
    S.query = e.target.value;
    S.heard = '';
    S.results = null;
    const res = S.query ? search(S.vehicles, S.query).results : null;
    $('#results').innerHTML = res === null ? S.vehicles.slice(0, 5).map(vehicleCard).join('')
      : res.length ? res.map(vehicleCard).join('') : '<div class="empty">Ništa nije pronađeno.</div>';
  }
  if (e.target.id === 'tp') { S.settings.testPhone = e.target.value; saveSettings(); }
});

load().then(render);
