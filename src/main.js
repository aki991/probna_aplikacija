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
import { App } from '@capacitor/app';
import { Device } from '@capacitor/device';
import { get, set, del, keys } from 'idb-keyval';
import { search, searchBest, intlPhone, toLatin, normalize } from './search.js';
import { parseVehicle, parseEdit, isAddCommand, parseHistory, isHistoryCommand, parseDateText, fmtDate } from './voiceAdd.js';
import { STATUSES, statusLabel, inShop, statusOrder, billOf, billTotals, itemSum, fmtMoney, owes, parseItem,
  DEFAULT_INTERVALS, serviceStatus, reminderText, VIA, supplierUrl } from './shop.js';
import { deviceCode, verifyActivation } from './license.js';
import { workItems, wantsNext, nextService, drawSticker, parseStickerVoice, applyStickerVoice } from './sticker.js';
import { importCatalog, offersFor, priceOf, modelStats, groupedParts, searchCatalog, modelsOfItem, fmtRsd, fmtDay, srcLabel } from './parts.js';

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
  pen: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4"/></svg>',
  ret: '<svg viewBox="0 0 24 24"><path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg>',
  money: '<svg viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M7 9v.01M17 15v.01"/></svg>',
  tag: '<svg viewBox="0 0 24 24"><path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.5"/></svg>',
  share: '<svg viewBox="0 0 24 24"><circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="m8.2 10.8 7.6-4.4M8.2 13.2l7.6 4.4"/></svg>',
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
  catalog: null,
  debts: [],
  dquery: '',
  lic: { dev: '', ok: false, active: false },
  pquery: '',
  pick: null,
  pickFrom: 'veh',
  pkquery: '',
  settings: { lang: 'sr-RS', viberPlus: true, testPhone: '', voiceMode: 'long', pause: 3, hints: true, fabSide: 'right', partPrice: 'mp', markup: 20, shopName: '', suppliers: [], intervals: { ...DEFAULT_INTERVALS }, ownerTpls: null, partsTpls: null },
  log: []
};

// ---------- podaci (samo na telefonu) ----------
async function load() {
  S.vehicles = (await get('vehicles')) || SEED;
  const saved = (await get('settings')) || {};
  S.settings = { ...S.settings, ...saved, intervals: { ...DEFAULT_INTERVALS, ...(saved.intervals || {}) }, suppliers: saved.suppliers || [] };
  if (!Array.isArray(S.settings.ownerTpls) || !S.settings.ownerTpls.length) S.settings.ownerTpls = DEFAULT_OWNER_TPLS.map((x) => ({ ...x }));
  if (!Array.isArray(S.settings.partsTpls) || !S.settings.partsTpls.length) S.settings.partsTpls = DEFAULT_PARTS_TPLS.map((x) => ({ ...x }));
  if (!(await get('vehicles'))) await set('vehicles', S.vehicles);
  S.catalog = (await get('catalog')) || null;
  S.debts = (await get('debts')) || [];
  await initLicense();
}

// ---------- licenca (aktivacioni kod vezan za telefon) ----------
async function rawDeviceId() {
  if (isNative) return (await Device.getId()).identifier;
  let id = localStorage.getItem('radionica-web-id');
  if (!id) { id = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, '0')).join(''); localStorage.setItem('radionica-web-id', id); }
  return id;
}
async function initLicense() {
  // u pregledaču (lokalni pregled) aktivacija se ne traži, osim za probu
  const required = isNative || localStorage.getItem('forceLicense') === '1';
  try {
    const dev = await deviceCode(await rawDeviceId());
    const saved = await get('license');
    const active = !!(saved && saved.dev === dev && (await verifyActivation(dev, saved.code)));
    S.lic = { dev, active, ok: active || !required };
  } catch (e) {
    // npr. pregledač bez šifrovanja (http preko mreže): tada nema provere
    S.lic = { dev: '—', active: false, ok: !required };
  }
}
function viewAktivacija() {
  return `
    <div class="brand"><img src="/logo.svg" alt=""><span>Majstor Canko</span></div>
    <h1>Aktivacija</h1>
    <div class="sub">Aplikacija radi samo na telefonu za koji je aktivirana. Pošalji kod ovog telefona prodavcu, a on ti vraća aktivacioni kod.</div>
    <div class="box">
      <div class="label" style="margin-top:0">Kod ovog telefona</div>
      <div class="devcode">${esc(S.lic.dev)}</div>
      <div class="grid2" style="margin-top:10px">
        <button class="btn viber small" id="lic-share">${ICON.share} Pošalji kod</button>
        <button class="btn light small" id="lic-copy">Kopiraj</button>
      </div>
    </div>
    <label class="label" for="lic-code">Aktivacioni kod (nalepi ceo kod koji si dobio)</label>
    <textarea class="field" id="lic-code" rows="3" placeholder="R1-…" autocomplete="off" spellcheck="false"></textarea>
    <button class="btn" id="lic-go" style="margin-top:10px">Aktiviraj</button>`;
}
async function activateLicense() {
  const code = ($('#lic-code').value || '').trim();
  if (!code) { toast('Nalepi aktivacioni kod'); return; }
  if (!(await verifyActivation(S.lic.dev, code))) { toast('Kod ne odgovara ovom telefonu. Proveri da si nalepio ceo kod.', 4500); return; }
  await set('license', { dev: S.lic.dev, code: code.replace(/\s+/g, ''), at: new Date().toISOString() });
  S.lic = { ...S.lic, active: true, ok: true };
  toast('Aplikacija je aktivirana');
  render();
}
async function shareDeviceCode() {
  const text = `Kod mog telefona za aplikaciju Majstor Canko: ${S.lic.dev}`;
  try {
    if (isNative) await Share.share({ text, dialogTitle: 'Pošalji kod telefona' });
    else { await navigator.clipboard.writeText(S.lic.dev); toast('Kod je kopiran'); }
  } catch (e) {
    if (!/cancel/i.test(String(e.message || e))) toast('Slanje nije uspelo – prepiši kod ručno');
  }
}
async function copyDeviceCode() {
  try { await navigator.clipboard.writeText(S.lic.dev); toast('Kod je kopiran: ' + S.lic.dev); }
  catch { toast('Kopiranje nije uspelo – prepiši kod: ' + S.lic.dev, 4000); }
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
// Šabloni poruka. Polja u {zagradama} se zamene podacima vozila; red u kome su sva polja prazna se izostavi.
const DEFAULT_OWNER_TPLS = [
  { id: 'o1', name: 'Auto je gotov', text: 'Poštovani, vaš {auto} ({tablice}) je gotov.\nUrađeno: {urađeno}\n{stavke}\nUkupno: {ukupno}\nMožete doći po auto.\n{potpis}' },
  { id: 'o2', name: 'Čekamo delove', text: 'Poštovani, za vaš {auto} ({tablice}) čekamo delove. Javićemo vam čim auto bude gotov.\n{potpis}' },
  { id: 'o3', name: 'Ponuda', text: 'Poštovani, za vaš {auto} potrebno je: {urađeno}\n{stavke}\nUkupno: {ukupno}\nDa li da krenemo sa popravkom?\n{potpis}' }
];
const DEFAULT_PARTS_TPLS = [
  { id: 'p1', name: 'Narudžbina', text: '{auto}, {godište}\nPotrebni delovi:\n{delovi}\n- ' },
  { id: 'p2', name: 'Upit za cenu', text: 'Pozdrav, da li imate i po kojoj ceni, za {auto} {godište}:\n{delovi}\n- \nHvala!\n{potpis}' }
];
const TPL_VARS = [
  { k: 'vlasnik', d: 'ime i prezime', kinds: ['owner', 'parts'] },
  { k: 'ime', d: 'samo ime', kinds: ['owner'] },
  { k: 'auto', d: 'marka i model', kinds: ['owner', 'parts'] },
  { k: 'godište', d: 'godište', kinds: ['owner', 'parts'] },
  { k: 'tablice', d: 'registracija', kinds: ['owner', 'parts'] },
  { k: 'urađeno', d: 'posao / kvar', kinds: ['owner', 'parts'] },
  { k: 'stavke', d: 'obračun sa cenama', kinds: ['owner'] },
  { k: 'ukupno', d: 'ukupan iznos', kinds: ['owner'] },
  { k: 'delovi', d: 'delovi iz kataloga', kinds: ['parts', 'owner'] },
  { k: 'potpis', d: 'naziv radionice', kinds: ['owner', 'parts'] }
];
const tplKey = (k) => normalize(k).replace(/[^a-z]/g, '').replace(/^uradjeno$/, 'uradeno');

function tplValues(v) {
  const last = sortedHistory(v)[0];
  const t = billTotals(v);
  const items = billOf(v).items;
  const parts = items.filter((i) => i.kind !== 'rad' && (i.sku || i.code));
  const vals = {
    vlasnik: v.owner || '', ime: firstName(v.owner), auto: v.car || '', godiste: v.year || '', tablice: v.plate || '',
    uradeno: v.work || (v.status === 'gotovo' && last ? last.text : ''),
    stavke: items.map((i) => `- ${i.name}${Number(i.qty) !== 1 ? ' ' + i.qty + ' x ' + fmtMoney(i.price) : ''}: ${fmtMoney(itemSum(i))}`).join('\n'),
    ukupno: t.total ? fmtMoney(t.total) : ' din',
    delovi: parts.map((i) => `- ${i.name}${i.sku && !String(i.name).includes(i.sku) ? ` (šifra ${i.sku})` : ''}${Number(i.qty) > 1 ? ` – ${i.qty} kom` : ''}`).join('\n'),
    potpis: S.settings.shopName || '',
    telefon: v.phone || ''
  };
  return vals;
}

function fillTpl(text, v) {
  const vals = tplValues(v);
  const out = [];
  for (const line of String(text).split('\n')) {
    const hasVar = /\{[^}]+\}/.test(line);
    let empty = true;
    const filled = line.replace(/\{([^}]+)\}/g, (m, k) => {
      const key = tplKey(k);
      if (!(key in vals)) return m;
      if (String(vals[key]).trim()) empty = false;
      return vals[key];
    });
    const stripped = line.replace(/\{[^}]+\}/g, '').replace(/[\s(),.:–-]/g, '');
    if (hasVar && empty && !stripped) continue; // red sa samo praznim poljima
    out.push(filled.replace(/\s*\(\s*\)/g, '').replace(/,\s*$/, '').replace(/ {2,}/g, ' '));
  }
  return out.join('\n');
}

const tplOf = (list, id) => list.find((x) => x.id === id) || list[0];
const doneMsg = (v, id) => fillTpl(tplOf(S.settings.ownerTpls, id).text, v);
const partsMsg = (v, id) => fillTpl(tplOf(S.settings.partsTpls, id).text, v);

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
  const data = { app: 'radionica', format: 1, exportedAt: new Date().toISOString(), vehicles: S.vehicles, photos, settings: S.settings, debts: S.debts };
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
      if (Array.isArray(data.debts)) { S.debts = data.debts; await set('debts', S.debts); }
      await saveVehicles();
      for (const [id, list] of Object.entries(data.photos || {})) await setPhotos(id, list);
      if (data.settings) { S.settings = { ...S.settings, ...data.settings, intervals: { ...DEFAULT_INTERVALS, ...(data.settings.intervals || {}) }, suppliers: data.settings.suppliers || [] }; await saveSettings(); }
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
  const due = serviceStatus(v, S.settings.intervals).some((x) => x.due);
  const badges = [
    v.status && v.status !== 'preuzeto' ? `<span class="badge st-${esc(v.status)}">${esc(statusLabel(v.status))}</span>` : '',
    owes(v) && ['gotovo', 'preuzeto'].includes(v.status) ? `<span class="badge debt">Duguje ${esc(fmtMoney(billTotals(v).total))}</span>` : '',
    due ? '<span class="badge due">Servis</span>' : ''
  ].join('');
  return `<button class="card" data-open="${esc(v.id)}">
    <div class="row"><span class="owner">${esc(v.owner)}</span>${badges ? `<span class="badges">${badges}</span>` : ''}</div>
    <div class="row"><span class="car">${esc(v.car)}${v.year ? ' · ' + esc(v.year) : ''}</span>${v.plate ? `<span class="plate"><span>${esc(v.plate)}</span></span>` : ''}</div>
    ${v.work ? `<div class="row"><span class="work">${esc(v.work)}</span></div>` : ''}
  </button>`;
}

function viewPretraga() {
  const res = S.results ?? (S.query ? search(S.vehicles, S.query).results : null);
  return `
    <div class="titlerow"><h1>Radionica</h1><button class="gear" data-tab="testovi" aria-label="Podešavanja i testovi">${ICON.gear}</button></div>
    <div class="sub hint">Pritisni mikrofon i reci, npr. „nađi Opel Astru od Dragana Stefanovića", „pozovi Marka" ili „ubaci novi auto, vlasnik …, auto …, godište …, treba …".</div>
    <div class="searchrow">
      <label class="searchbox">${ICON.search}
        <input id="q" placeholder="Ime ili auto…" value="${esc(S.query)}" autocomplete="off">
      </label>
    </div>
    ${S.heard ? `<div class="heard">Čuo sam: <b>${esc(S.heard)}</b></div>` : ''}
    <div class="list" id="results">
      ${res === null ? debtsCard() + homeLists() :
        res.length ? res.map(vehicleCard).join('') : '<div class="empty">Ništa nije pronađeno. Probaj samo ime ili samo marku auta.</div>'}
    </div>`;
}

// Početna bez pretrage: šta je u radionici, ko duguje i kome je vreme za servis.
function debtsCard() {
  const n = openDebts().length + unpaidBills().length;
  return `<button class="btn light hbtn debtsbtn" data-tab="dugovanja">${ICON.money}<span>Dugovanja${openDebts().length ? ': <b class="bad">' + esc(fmtMoney(debtTotal())) + '</b>' : ''}
    <small>${n ? `${openDebts().length} upisano${unpaidBills().length ? ` · ${unpaidBills().length} nenaplaćen obračun` : ''}` : 'niko ne duguje'}</small></span></button>`;
}

function homeLists() {
  const shop = S.vehicles.filter(inShop).sort((a, b) => statusOrder(a.status) - statusOrder(b.status));
  const due = S.vehicles.filter((v) => !inShop(v) && serviceStatus(v, S.settings.intervals).some((x) => x.due));
  let h = `<h2 class="lh">U radionici (${shop.length})</h2>` + (shop.length ? shop.map(vehicleCard).join('')
    : '<div class="sub">Nema vozila u radionici. Kad auto stigne, otvori ga i izaberi status „Čeka" ili „U radu".</div>');
  if (due.length) h += `<h2 class="lh">Vreme za servis (${due.length})</h2>` + due.map(vehicleCard).join('');
  return h;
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
    <div class="brand"><img src="/logo.svg" alt=""><span>Majstor Canko</span></div>
    <h1>Podešavanja i testovi</h1>
    <div class="sub hint">Glas, rezervna kopija podataka i provera da li sve radi na telefonu.</div>

    <h2>Prikaz</h2>
    <label class="label">Opisi i uputstva (npr. „Pritisni mikrofon i reci…")</label>
    <div class="grid2">
      <button class="btn small ${s.hints ? 'dark' : 'light'}" data-hints="1">Prikaži</button>
      <button class="btn small ${s.hints ? 'light' : 'dark'}" data-hints="0">Sakrij</button>
    </div>

    <label class="label">Dugme za govor (dole)</label>
    <div class="grid2">
      <button class="btn small ${s.fabSide === 'left' ? 'dark' : 'light'}" data-fabside="left">Levo</button>
      <button class="btn small ${s.fabSide !== 'left' ? 'dark' : 'light'}" data-fabside="right">Desno</button>
    </div>

    <h2>Radionica</h2>
    <label class="label" for="set-shop">Potpis u porukama (naziv i telefon)</label>
    <input class="field" id="set-shop" placeholder="npr. Auto servis Mika, 064 123 4567" value="${esc(s.shopName)}" autocomplete="off">

    <label class="label">Cena dela iz kataloga u obračunu</label>
    <div class="grid3">${PRICE_MODES.map(([k, l]) => `<button class="btn small ${s.partPrice === k ? 'dark' : 'light'}" data-pmode="${k}">${l}</button>`).join('')}</div>
    ${s.partPrice === 'markup' ? `<label class="label" for="set-markup">Tvoj dodatak na nabavnu cenu (%)</label>
      <input class="field" id="set-markup" inputmode="numeric" value="${esc(s.markup)}">` : ''}
    <div class="sub hint" style="margin-top:8px">Važi za delove koje dodaš od sada. Cenu svakog dela možeš promeniti i ručno u obračunu.</div>

    <h2>Šabloni poruka</h2>
    <label class="label">Poruka vlasniku</label>
    <div class="list" style="margin-top:0">${s.ownerTpls.map((t) => `<button class="card" data-tpledit="owner:${esc(t.id)}"><div class="row"><span class="owner" style="font-size:17px">${esc(t.name)}</span></div><div class="row"><span class="car tplprev">${esc(t.text.split('\n')[0])}</span></div></button>`).join('')}</div>
    <button class="btn light small" data-tpladd="owner" style="margin-top:8px">${ICON.plus} Novi šablon za vlasnika</button>
    <label class="label">Naručivanje delova</label>
    <div class="list" style="margin-top:0">${s.partsTpls.map((t) => `<button class="card" data-tpledit="parts:${esc(t.id)}"><div class="row"><span class="owner" style="font-size:17px">${esc(t.name)}</span></div><div class="row"><span class="car tplprev">${esc(t.text.split('\n')[0])}</span></div></button>`).join('')}</div>
    <button class="btn light small" data-tpladd="parts" style="margin-top:8px">${ICON.plus} Novi šablon za delove</button>
    <button class="btn light small" id="tpl-reset" style="margin-top:8px">Vrati početne šablone</button>

    <h2>Firme za delove</h2>
    <div class="list" style="margin-top:0">${s.suppliers.map((f) => `<button class="card" data-supedit="${esc(f.id)}">
      <div class="row"><span class="owner" style="font-size:18px">${esc(f.name)}</span><span class="badge via-${esc(f.via)}">${esc((VIA.find((x) => x.k === f.via) || VIA[0]).label)}</span></div>
      <div class="row"><span class="car">${esc(f.phone)}</span></div></button>`).join('')}</div>
    <button class="btn light small" id="sup-add" style="margin-top:8px">${ICON.plus} Dodaj firmu</button>

    <h2>Podsetnik za servis</h2>
    <div class="grid2">
      <div><label class="label" for="set-mali-km">Mali servis (km)</label><input class="field" id="set-mali-km" inputmode="numeric" value="${esc(s.intervals.maliKm)}"></div>
      <div><label class="label" for="set-mali-m">ili svakih (meseci)</label><input class="field" id="set-mali-m" inputmode="numeric" value="${esc(s.intervals.maliMonths)}"></div>
      <div><label class="label" for="set-vel-km">Veliki servis (km)</label><input class="field" id="set-vel-km" inputmode="numeric" value="${esc(s.intervals.velikiKm)}"></div>
      <div><label class="label" for="set-vel-m">ili svakih (meseci)</label><input class="field" id="set-vel-m" inputmode="numeric" value="${esc(s.intervals.velikiMonths)}"></div>
    </div>
    <div class="sub hint" style="margin-top:8px">Računa se od poslednjeg malog/velikog servisa upisanog u istoriju vozila.</div>

    <h2>Glas</h2>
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

    <h2>Test: poziv, SMS, Viber</h2>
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
    <div class="sub hint" style="margin-top:8px">Ako jedno od dva Viber dugmeta otvori pravi razgovor sa tekstom, to dugme koristimo dalje.</div>
    <label class="label">Viber u kartonu vozila koristi</label>
    <div class="grid2">
      <button class="btn small ${s.viberPlus ? 'dark' : 'light'}" data-vplus="1">+381</button>
      <button class="btn small ${!s.viberPlus ? 'dark' : 'light'}" data-vplus="0">381</button>
    </div>

    <h2>Test: kamera</h2>
    <button class="btn dark" id="camtest">${ICON.cam} Slikaj i smanji</button>
    <div id="caminfo"></div>

    <h2>Rezervna kopija</h2>
    <div class="grid2">
      <button class="btn small" id="exp">Izvezi sve</button>
      <button class="btn light small" id="imp">Uvezi kopiju</button>
    </div>
    <button class="btn light small" id="reset" style="margin-top:8px">Vrati probne podatke</button>

    <h2>Dnevnik testova</h2>
    <div class="box">${S.log.length ? S.log.map((l) => `<div class="kv"><span>${esc(l)}</span></div>`).join('') : '<div class="sub" style="margin:0">Još nema testova.</div>'}</div>
    <div class="sub" style="margin-top:14px">Majstor Canko · probna verzija · ${isNative ? 'Android aplikacija' : 'pregledač'}<br>
      Licenca: ${S.lic.active ? 'aktivirana' : isNative ? 'nije aktivirana' : 'pregledač – bez aktivacije'} · kod telefona ${esc(S.lic.dev)}</div>`;
}

function render() {
  document.body.classList.toggle('nohints', S.settings.hints === false);
  document.body.classList.toggle('fab-left', S.settings.fabSide === 'left');
  $('#tabs').hidden = !S.lic.ok;
  if (!S.lic.ok) { $('#screen').innerHTML = viewAktivacija(); return; }
  const views = { pretraga: viewPretraga, vozila: viewVozila, delovi: viewDelovi, testovi: viewTestovi, dugovanja: viewDugovanja };
  $('#screen').innerHTML = views[S.tab]();
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === S.tab));
}

// ---------- karton vozila ----------
async function openVehicle(id) {
  const v = S.vehicles.find((x) => x.id === id);
  if (!v) return;
  S.pick = null;
  const photos = await getPhotos(id);
  const hist = sortedHistory(v);
  const bt = billTotals(v);
  const sups = S.settings.suppliers;
  $('#sheet').innerHTML = `<div class="sheet">
    <button class="close" data-close>Zatvori</button>
    <div class="owner" style="font-size:26px">${esc(v.owner)}</div>
    <div class="car" style="margin:4px 0 2px">${esc(v.car)}${v.year ? ' · ' + esc(v.year) : ''} ${v.plate ? `<span class="plate" style="vertical-align:middle;margin-left:4px"><span>${esc(v.plate)}</span></span>` : ''}</div>
    <div class="sub" style="margin-bottom:10px">${esc(v.phone || 'nema broja')}</div>
    <div class="vtools">
      <button class="iconbtn" data-a="edit">${ICON.pen}<span>Izmeni</span></button>
    </div>
    <div id="v-heard"></div>
    <div class="stchips">${STATUSES.map((x) => `<button class="stchip ${v.status === x.k ? 'on st-' + x.k : ''}" data-st="${x.k}">${x.label}</button>`).join('')}</div>
    ${serviceBox(v)}
    ${v.work ? `<div class="box" style="margin:0 0 12px">
      <div class="kv"><span>Posao / kvar</span><span><b>${esc(v.work)}</b></span></div>
      <button class="btn ok small" data-a="hdone" style="margin-top:8px">✓ Završeno – upiši u istoriju</button>
    </div>` : ''}

    <button class="btn light hbtn" data-a="pick">${ICON.cart}<span>Dodaj delove iz kataloga<small>${esc(pickSummary(v))}</small></span></button>
    <button class="btn light hbtn" data-a="bill">${ICON.money}<span>Obračun${bt.total ? ': ' + esc(fmtMoney(bt.total)) : ''}${bt.total
      ? `<small class="${billOf(v).paid ? 'good' : 'bad'}">${billOf(v).paid ? 'plaćeno' : 'nije plaćeno'}</small>` : '<small>dodaj delove i rad</small>'}</span></button>

    <button class="btn light hbtn" data-a="debt">${ICON.money}<span>Dugovanje${vehicleDebt(v) ? ': <b class="bad">' + esc(fmtMoney(vehicleDebt(v).amount)) + '</b>' : ''}
      <small>${vehicleDebt(v) ? 'duguje od ' + esc(fmtDate(vehicleDebt(v).date)) : 'upiši da duguje'}</small></span></button>

    <button class="btn ok" data-a="call">${ICON.call} Pozovi ${esc(firstName(v.owner))}</button>

    <label class="label" for="done">Poruka vlasniku – šta je urađeno</label>
    ${S.settings.ownerTpls.length > 1 ? `<div class="stchips tplchips">${S.settings.ownerTpls.map((t, i) => `<button class="stchip ${i === 0 ? 'on' : ''}" data-otpl="${esc(t.id)}">${esc(t.name)}</button>`).join('')}</div>` : ''}
    <textarea class="field" id="done" rows="5">${esc(doneMsg(v))}</textarea>
    <div class="grid2" style="margin-top:8px">
      <button class="btn" data-a="sms">${ICON.msg} SMS</button>
      <button class="btn viber" data-a="viber">Viber</button>
    </div>
    <button class="btn light hbtn" data-a="sticker" style="margin-top:8px">${ICON.tag}<span>Servisna nalepnica<small>slika za vlasnika – Viber ili druga aplikacija</small></span></button>

    <label class="label" for="parts">Naruči delove</label>
    ${S.settings.partsTpls.length > 1 ? `<div class="stchips tplchips">${S.settings.partsTpls.map((t, i) => `<button class="stchip ${i === 0 ? 'on' : ''}" data-ptpl="${esc(t.id)}">${esc(t.name)}</button>`).join('')}</div>` : ''}
    <textarea class="field" id="parts" rows="4">${esc(partsMsg(v))}</textarea>
    ${sups.length ? `<div class="grid2" style="margin-top:8px">${sups.map((f) => `<button class="btn small via-${esc(f.via)}" data-sup="${esc(f.id)}">${ICON.cart} ${esc(f.name)}</button>`).join('')}</div>`
      : `<div class="sub hint" style="margin:8px 0 6px">Dodaj firme za delove (npr. Demax, Belcar) pa ćeš im slati poruku jednim klikom.</div>
         <button class="btn light small" id="sup-add">${ICON.plus} Dodaj firmu</button>`}
    <div class="grid2" style="margin-top:8px">
      <button class="btn light small" data-a="forward">Viber – drugi kontakt</button>
      <button class="btn light small" data-a="share">Druga aplikacija</button>
    </div>

    <label class="label">Slike (${photos.length})</label>
    <div class="grid2">
      <button class="btn dark small" data-a="photo">${ICON.cam} Slikaj</button>
      <button class="btn light small" data-a="sendphotos" ${photos.length ? '' : 'disabled'}>${ICON.share} Pošalji ${photos.length > 1 ? 'sve (' + photos.length + ')' : 'sliku'}</button>
    </div>
    <div class="sub hint" style="margin:6px 0 0">Npr. slikaj saobraćajnu pa je pošalji prodavnici delova. Dodirni sliku da je otvoriš.</div>
    <div class="photos">${photos.map((p, i) => `<button class="ph" data-photo="${i}"><img src="${p.dataUrl}" alt="Slika vozila"></button>`).join('')}</div>

    <button class="btn light hbtn" data-a="hlist" style="margin-top:18px">${ICON.hist}<span>Istorija radova (${hist.length})${hist.length
      ? `<small>poslednje: ${esc(fmtDate(hist[0].date))} – ${esc(hist[0].text)}</small>` : '<small>još nema upisa</small>'}</span></button>
    <button class="btn light small" data-a="delete" style="margin-top:6px;color:#991B1B">Obriši vozilo</button>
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
        <span class="hmeta"><b>${esc(fmtDate(h.date))}</b>${h.km ? ' · ' + esc(fmtKm(h.km)) : ''}${h.total ? ' · ' + esc(fmtMoney(h.total)) : ''}</span>
        <span class="htext">${esc(h.text)}</span></button>`).join('')
      : '<div class="sub hint" style="margin:0">Još nema upisa. Dodaj šta je ranije rađeno na ovom autu.</div>'}</div>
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
    <div class="sub hint" style="margin:6px 0 0">Npr. „mali servis na 180 hiljada, 15. marta 2024" ili „zamena kvačila pre dve godine".</div>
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
  $('#h-heard').innerHTML = `<div class="heard">Čuo sam: <b>${esc(p.heard)}</b></div><div class="sub hint" style="margin:4px 2px 0">Proveri pa pritisni „Sačuvaj".</div>`;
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
  const total = sh.dataset.hclear ? billTotals(v).total : 0;
  if (e) Object.assign(e, { text, date, km });
  else v.history.push({ id: 'h' + Date.now(), text, date, km, ...(total ? { total } : {}) });
  if (km && Number(km) > Number(v.km || 0)) v.km = km;   // istorija pomera kilometražu napred
  if (sh.dataset.hclear) { v.work = ''; v.status = 'gotovo'; }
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
  if (a === 'bill') return openBill(v);
  if (a === 'debt') return debtFromVehicle(v);
  if (a === 'pick') { S.pkquery = ''; return openPicker(v.id, 'veh'); }
  if (a === 'rsms' || a === 'rviber') {
    const s = serviceStatus(v, S.settings.intervals).find((x) => x.due);
    if (!s) return;
    const txt = reminderText(v, s, S.settings.shopName);
    return openUrl(a === 'rsms' ? urls.sms(v.phone, txt) : urls.viber(v.phone, txt), 'Podsetnik');
  }
  if (a === 'sendphotos') return sharePhotos(await getPhotos(id), '');
  if (a === 'sticker') return openSticker(v);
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

function closeSheet() { S.pick = null; $('#sheet').hidden = true; $('#sheet').innerHTML = ''; delete $('#sheet').dataset.edit; }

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
    <div class="sub hint" style="margin:6px 0 0">${edit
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
    (filled.length ? '<div class="sub hint" style="margin:4px 2px 0">Proveri označena polja pa pritisni „Sačuvaj".</div>'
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
  S.vehicles.push({ id: 'v' + Date.now(), status: 'ceka', ...data });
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

// ---------- status vozila ----------
async function setStatus(k) {
  const v = S.vehicles.find((x) => x.id === $('#sheet').dataset.id);
  if (!v) return;
  v.status = k;
  await saveVehicles();
  if (k === 'preuzeto' && owes(v)) toast(`Pažnja: obračun nije plaćen (${fmtMoney(billTotals(v).total)})`, 4000);
  else toast('Status: ' + statusLabel(k));
  render();
  openVehicle(v.id);
}

// ---------- podsetnik za servis (u kartonu) ----------
const fmtMonth = (d) => `${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}.`;
function serviceBox(v) {
  const st = serviceStatus(v, S.settings.intervals);
  if (!st.length) return '';
  const anyDue = st.some((x) => x.due);
  return `<div class="box ${anyDue ? 'duebox' : ''}" style="margin:0 0 12px">
    ${st.map((x) => `<div class="kv"><span>${x.due ? '<b class="bad">Vreme za ' + esc(x.label.toLowerCase()) + '</b>' : 'Sledeći ' + esc(x.label.toLowerCase())}</span>
      <span>${[x.nextDate ? fmtMonth(x.nextDate) : '', x.nextKm ? fmtKm(x.nextKm) : ''].filter(Boolean).join(' ili ')}</span></div>`).join('')}
    ${anyDue && v.phone ? `<div class="grid2" style="margin-top:8px">
      <button class="btn small" data-a="rsms">${ICON.msg} SMS podsetnik</button>
      <button class="btn viber small" data-a="rviber">Viber podsetnik</button></div>` : ''}
  </div>`;
}

// ---------- obračun ----------
const billVehicle = () => S.vehicles.find((x) => x.id === $('#sheet').dataset.bveh);

function openBill(v, editItemId = null) {
  S.pick = null;
  const b = billOf(v);
  const t = billTotals(v);
  const e = editItemId ? b.items.find((i) => i.id === editItemId) : null;
  const kind = e ? e.kind || 'deo' : 'deo';
  $('#sheet').innerHTML = `<div class="sheet">
    <button class="close" data-open="${esc(v.id)}">Nazad</button>
    <h1 style="font-size:28px">Obračun</h1>
    <div class="sub">${esc(v.owner)} · ${esc(v.car)}</div>
    <div class="box" style="margin:0 0 10px">
      ${b.items.length ? b.items.map((i) => `<div class="bi">
        <button class="bitem" data-bitem="${esc(i.id)}"><span class="bname">${esc(i.name)}${i.kind === 'rad' ? ' <small>(rad)</small>' : ''}${i.sku ? `<small class="bsrc">Belcar ${esc(i.sku)}${i.cost != null ? ' · nabavna ' + esc(fmtMoney(i.cost)) : ''}</small>` : ''}</span>
          <span class="bsum">${Number(i.qty) !== 1 ? esc(i.qty) + ' × ' + esc(fmtMoney(i.price)) + ' = ' : ''}<b>${esc(fmtMoney(itemSum(i)))}</b></span></button>
        <button class="bdel" data-bdel="${esc(i.id)}" aria-label="Obriši stavku">×</button></div>`).join('')
      : '<div class="sub" style="margin:0">Još nema stavki. Dodaj delove i rad ispod.</div>'}
      <div class="btot">
        <div class="kv"><span>Delovi</span><span>${esc(fmtMoney(t.parts))}</span></div>
        <div class="kv"><span>Rad</span><span>${esc(fmtMoney(t.labor))}</span></div>
        <div class="kv total"><span>Ukupno</span><span><b>${esc(fmtMoney(t.total))}</b></span></div>
      </div>
      ${profitBox(v)}
    </div>
    <div class="grid2">
      <button class="btn small ${b.paid ? 'light' : 'dark'}" data-paid="0">Nije plaćeno</button>
      <button class="btn small ${b.paid ? 'ok' : 'light'}" data-paid="1">✓ Plaćeno</button>
    </div>

    <button class="btn light small" id="b-pick" style="margin-top:10px">${ICON.cart} Dodaj delove iz kataloga</button>

    <h2>${e ? 'Izmeni stavku' : 'Dodaj stavku'}</h2>
    <button class="btn dark small" id="b-voice">${ICON.mic} Izdiktiraj stavku</button>
    <div class="sub hint" style="margin:6px 0 0">Npr. „alternator 8500", „ulje 4 litra po 1200", „rad 3000".</div>
    <div id="b-heard"></div>
    <label class="label" for="b-name">Naziv</label><input class="field" id="b-name" autocomplete="off" placeholder="npr. filter ulja" value="${esc(e ? e.name : '')}">
    <div class="grid2">
      <div><label class="label" for="b-qty">Količina</label><input class="field" id="b-qty" inputmode="decimal" value="${esc(e ? e.qty : 1)}"></div>
      <div><label class="label" for="b-price">Cena (din)</label><input class="field" id="b-price" inputmode="numeric" placeholder="za 1 komad" value="${esc(e ? e.price : '')}"></div>
    </div>
    <div class="grid2" style="margin-top:10px">
      <button class="btn small ${kind === 'deo' ? 'dark' : 'light'}" data-bkind="deo">Deo</button>
      <button class="btn small ${kind === 'rad' ? 'dark' : 'light'}" data-bkind="rad">Rad / usluga</button>
    </div>
    <button class="btn" id="b-save" style="margin-top:14px">${e ? 'Sačuvaj izmenu' : ICON.plus + ' Dodaj stavku'}</button>
    ${b.items.length ? '<button class="btn light small" id="b-clear" style="margin-top:18px">Očisti obračun za novi posao</button>' : ''}
  </div>`;
  const sh = $('#sheet');
  sh.hidden = false;
  delete sh.dataset.id;
  delete sh.dataset.edit;
  sh.dataset.bveh = v.id;
  sh.dataset.curitem = e ? e.id : '';
  sh.dataset.curkind = kind;
}

// Zarada: samo za delove sa poznatom nabavnom cenom (iz kataloga) + rad. Vidi samo majstor.
function profitBox(v) {
  const items = billOf(v).items;
  const withCost = items.filter((i) => i.kind !== 'rad' && i.cost != null);
  if (!withCost.length) return '';
  const buy = withCost.reduce((s, i) => s + (Number(i.qty) || 0) * i.cost, 0);
  const sell = withCost.reduce((s, i) => s + itemSum(i), 0);
  const labor = billTotals(v).labor;
  const other = items.filter((i) => i.kind !== 'rad' && i.cost == null).length;
  return `<div class="profit">
    <div class="kv"><span>Nabavka delova (Belcar)</span><span>${esc(fmtMoney(buy))}</span></div>
    <div class="kv"><span>Zarada na delovima</span><span>${esc(fmtMoney(sell - buy))}</span></div>
    ${labor ? `<div class="kv"><span>Rad</span><span>${esc(fmtMoney(labor))}</span></div>` : ''}
    <div class="kv total"><span>Tvoja zarada</span><span><b>${esc(fmtMoney(sell - buy + labor))}</b></span></div>
    <div class="sub" style="margin:4px 0 0">Ovo vidiš samo ti, ne ide u poruku vlasniku.${other ? ` Ne računa ${other} ${other === 1 ? 'deo' : 'dela'} bez nabavne cene.` : ''}</div>
  </div>`;
}

async function saveBillItem() {
  const v = billVehicle();
  if (!v) return;
  const sh = $('#sheet');
  const name = $('#b-name').value.trim();
  const qty = Number($('#b-qty').value.replace(',', '.')) || 1;
  const price = Number($('#b-price').value.replace(/[^\d]/g, '')) || 0;
  if (!name) { toast('Upiši naziv stavke'); return; }
  if (!price) { toast('Upiši cenu'); return; }
  const bill = { ...billOf(v), items: [...billOf(v).items] };
  const idx = bill.items.findIndex((i) => i.id === sh.dataset.curitem);
  const item = { id: idx >= 0 ? bill.items[idx].id : 'i' + Date.now(), name, qty, price, kind: sh.dataset.curkind || 'deo' };
  if (idx >= 0) bill.items[idx] = item; else bill.items.push(item);
  v.bill = bill;
  await saveVehicles();
  toast(idx >= 0 ? 'Stavka izmenjena' : 'Stavka dodata');
  openBill(v);
}

async function deleteBillItem(itemId) {
  const v = billVehicle();
  if (!v) return;
  v.bill = { ...billOf(v), items: billOf(v).items.filter((i) => i.id !== itemId) };
  await saveVehicles();
  openBill(v);
}

async function setPaid(paid) {
  const v = billVehicle();
  if (!v) return;
  v.bill = { ...billOf(v), paid };
  await saveVehicles();
  render();
  openBill(v);
}

async function clearBill() {
  const v = billVehicle();
  if (!v || !confirm('Obrisati sve stavke obračuna? (Ukupan iznos ostaje u istoriji ako je posao upisan kao završen.)')) return;
  v.bill = { items: [], paid: false };
  await saveVehicles();
  render();
  openBill(v);
}

async function voiceBillItem() {
  const variants = await listen('Npr. „alternator 8500" ili „ulje 4 litra po 1200"');
  if (!variants || !variants.length || !$('#b-name')) return;
  const it = parseItem(variants[0]);
  const setv = (id, val) => { const el = $(id); el.value = val; el.classList.add('voiced'); };
  if (it.name) setv('#b-name', it.name);
  setv('#b-qty', it.qty);
  if (it.price) setv('#b-price', it.price);
  $('#sheet').dataset.curkind = it.kind;
  document.querySelectorAll('[data-bkind]').forEach((b) => { b.classList.toggle('dark', b.dataset.bkind === it.kind); b.classList.toggle('light', b.dataset.bkind !== it.kind); });
  $('#b-heard').innerHTML = `<div class="heard">Čuo sam: <b>${esc(variants[0])}</b></div><div class="sub hint" style="margin:4px 2px 0">Proveri pa pritisni „Dodaj stavku".</div>`;
}

// ---------- firme za delove ----------
function openSupplier(id = null, backVehicle = null) {
  const f = id ? S.settings.suppliers.find((x) => x.id === id) : null;
  const via = f ? f.via : 'viber';
  $('#sheet').innerHTML = `<div class="sheet">
    <button class="close" ${backVehicle ? `data-open="${esc(backVehicle)}"` : 'data-close'}>Nazad</button>
    <h1 style="font-size:28px">${f ? 'Izmeni firmu' : 'Nova firma za delove'}</h1>
    <div class="sub hint">Kad u kartonu vozila pritisneš ime firme, otvara se razgovor sa njom i već upisanom porukom.</div>
    <label class="label" for="sup-name">Naziv firme</label><input class="field" id="sup-name" autocomplete="off" placeholder="npr. Demax Kragujevac" value="${esc(f ? f.name : '')}">
    <label class="label" for="sup-phone">Telefon (Viber / SMS / WhatsApp)</label><input class="field" id="sup-phone" inputmode="tel" placeholder="06x xxx xxxx" value="${esc(f ? f.phone : '')}">
    <label class="label">Šalji preko</label>
    <div class="grid3">${VIA.map((x) => `<button class="btn small ${via === x.k ? 'dark' : 'light'}" data-via="${x.k}">${x.label}</button>`).join('')}</div>
    <button class="btn" id="sup-save" style="margin-top:16px">Sačuvaj</button>
    ${f ? '<button class="btn light small" id="sup-del" style="margin-top:10px;color:#991B1B">Obriši firmu</button>' : ''}
  </div>`;
  const sh = $('#sheet');
  sh.hidden = false;
  delete sh.dataset.id;
  delete sh.dataset.edit;
  sh.dataset.supid = f ? f.id : '';
  sh.dataset.supback = backVehicle || '';
  sh.dataset.curvia = via;
}

async function saveSupplier() {
  const sh = $('#sheet');
  const name = $('#sup-name').value.trim();
  const phone = $('#sup-phone').value.trim();
  if (!name || !phone) { toast('Upiši naziv i telefon firme'); return; }
  const list = [...S.settings.suppliers];
  const idx = list.findIndex((x) => x.id === sh.dataset.supid);
  const f = { id: idx >= 0 ? list[idx].id : 's' + Date.now(), name, phone, via: sh.dataset.curvia || 'viber' };
  if (idx >= 0) list[idx] = f; else list.push(f);
  S.settings.suppliers = list;
  await saveSettings();
  toast('Firma sačuvana');
  const back = sh.dataset.supback;
  render();
  if (back) openVehicle(back); else closeSheet();
}

async function deleteSupplier() {
  const sh = $('#sheet');
  if (!confirm('Obrisati ovu firmu?')) return;
  S.settings.suppliers = S.settings.suppliers.filter((x) => x.id !== sh.dataset.supid);
  await saveSettings();
  closeSheet();
  render();
}

function sendToSupplier(supId) {
  const f = S.settings.suppliers.find((x) => x.id === supId);
  if (!f) return;
  const text = $('#parts')?.value || '';
  openUrl(supplierUrl(f, text, S.settings.viberPlus), f.name);
}

// ---------- slike: pregled i slanje ----------
async function sharePhotos(list, text = '', base = 'slika') {
  if (!list.length) return;
  const ext = (p) => (/^data:image\/png/.test(p.dataUrl) ? 'png' : 'jpg');
  try {
    if (isNative) {
      const files = [];
      for (let i = 0; i < list.length; i++) {
        const w = await Filesystem.writeFile({ path: `${base}-${Date.now()}-${i + 1}.${ext(list[i])}`, data: list[i].dataUrl.split(',')[1], directory: Directory.Cache });
        files.push(w.uri);
      }
      await Share.share({ files, ...(text ? { text } : {}), dialogTitle: 'Pošalji sliku' });
    } else {
      list.forEach((p, i) => { const a = document.createElement('a'); a.href = p.dataUrl; a.download = `${base}-${i + 1}.${ext(p)}`; a.click(); });
    }
  } catch (e) {
    if (!/cancel/i.test(String(e.message || e))) toast('Slanje: ' + (e.message || e));
  }
}

async function openPhoto(vehicleId, idx) {
  const v = S.vehicles.find((x) => x.id === vehicleId);
  const photos = await getPhotos(vehicleId);
  const p = photos[idx];
  if (!v || !p) return;
  $('#sheet').innerHTML = `<div class="sheet">
    <button class="close" data-open="${esc(v.id)}">Nazad</button>
    <h1 style="font-size:28px">Slika ${idx + 1} od ${photos.length}</h1>
    <div class="sub">${esc(v.owner)} · ${esc(v.car)}${p.at ? ' · ' + esc(new Date(p.at).toLocaleDateString('sr-RS')) : ''}</div>
    <img class="bigphoto" src="${p.dataUrl}" alt="Slika vozila">
    <button class="btn" id="ph-share" style="margin-top:12px">${ICON.share} Pošalji sliku</button>
    <button class="btn light small" id="ph-share-parts" style="margin-top:8px">Pošalji sliku + poruku za delove</button>
    <div class="sub hint" style="margin-top:8px">Otvoriće se meni za deljenje: izaberi Viber (ili drugu aplikaciju), pa firmu ili osobu.</div>
    <button class="btn light small" id="ph-del" style="margin-top:14px;color:#991B1B">Obriši sliku</button>
  </div>`;
  const sh = $('#sheet');
  sh.hidden = false;
  delete sh.dataset.id;
  sh.dataset.phveh = v.id;
  sh.dataset.phidx = String(idx);
}

async function sharePhotoFromViewer(withParts) {
  const sh = $('#sheet');
  const v = S.vehicles.find((x) => x.id === sh.dataset.phveh);
  const photos = await getPhotos(sh.dataset.phveh);
  const p = photos[Number(sh.dataset.phidx)];
  if (!v || !p) return;
  sharePhotos([p], withParts ? partsMsg(v) : '');
}

async function deletePhoto() {
  const sh = $('#sheet');
  if (!confirm('Obrisati ovu sliku?')) return;
  const id = sh.dataset.phveh;
  const photos = await getPhotos(id);
  photos.splice(Number(sh.dataset.phidx), 1);
  await setPhotos(id, photos);
  toast('Slika obrisana');
  openVehicle(id);
}

// ---------- servisna nalepnica ----------
// Popuni se sama iz posla / poslednjeg upisa u istoriju i delova iz obračuna; majstor ispravi pa pošalje sliku.
let STK = null;
let stkTimer = 0;

async function openSticker(v) {
  const last = sortedHistory(v)[0];
  const fromWork = !!String(v.work || '').trim();
  const useLast = !fromWork && last;
  const items = workItems(fromWork ? v.work : useLast ? last.text : '', billOf(v).items);
  const date = useLast ? fmtDate(last.date) : fmtDate(todayIso());
  const km = String((useLast ? last.km || v.km : v.km) || '').replace(/\D/g, '');
  const nx = nextService(km, date, S.settings.intervals);
  STK = { vid: v.id, items: items.join('\n'), note: '', date, km, showNext: wantsNext(items), nextKm: nx.km, nextDate: nx.date, nextTouched: false, nextChosen: false, dataUrl: '' };
  const field = (id, label, val, attrs = '') => `<div><label class="label" for="${id}">${label}</label><input class="field" id="${id}" value="${esc(val)}" autocomplete="off" ${attrs}></div>`;
  $('#sheet').innerHTML = `<div class="sheet">
    <button class="close" data-open="${esc(v.id)}">Nazad</button>
    <h1 style="font-size:28px">Servisna nalepnica</h1>
    <div class="sub">${esc(v.owner)} · ${esc(v.car)}</div>
    <img class="bigphoto stkimg" id="stk-img" alt="Servisna nalepnica">
    <button class="btn" id="stk-share" style="margin-top:12px">${ICON.share} Pošalji nalepnicu</button>
    <div class="sub hint" style="margin-top:8px">Otvoriće se meni za deljenje: izaberi Viber (ili drugu aplikaciju), pa vlasnika. Ispod možeš da ispraviš šta piše – slika se odmah menja.</div>

    <button class="btn dark" id="stk-voice" style="margin-top:14px">${ICON.mic} Popuni glasom</button>
    <div class="sub hint" style="margin:6px 0 0">Reci npr. „mali servis, filter vazduha, pločice", „kilometraža 180 hiljada", „napomena …", „sledeći servis" ili „obriši poslednje".</div>
    <div id="stk-heard"></div>

    <label class="label" for="stk-items">Urađeno (svaki red je jedna stavka)</label>
    <textarea class="field" id="stk-items" rows="${Math.max(4, items.length + 1)}" placeholder="npr. Mali servis&#10;Filter ulja&#10;Filter vazduha">${esc(STK.items)}</textarea>
    <label class="label" for="stk-note">Napomena</label>
    <textarea class="field" id="stk-note" rows="2" placeholder="npr. Prednje pločice na 30%, menjati uskoro"></textarea>
    <div class="grid2">
      ${field('stk-date', 'Datum', STK.date)}
      ${field('stk-km', 'Kilometraža', STK.km, 'inputmode="numeric" placeholder="npr. 182450"')}
    </div>

    <label class="chkrow" for="stk-next"><input type="checkbox" id="stk-next" ${STK.showNext ? 'checked' : ''}>
      <span>Sledeći servis na nalepnici<small>štikliraj posle malog ili velikog servisa</small></span></label>
    <div id="stk-nextf" ${STK.showNext ? '' : 'hidden'}>
      <div class="grid2">
        ${field('stk-nkm', 'Na kilometraži', STK.nextKm, 'inputmode="numeric"')}
        ${field('stk-ndate', 'ili do (mesec)', STK.nextDate, 'placeholder="npr. 12.2027."')}
      </div>
      <div class="sub hint" style="margin-top:8px">Računa se iz podešavanja (mali servis: ${esc(fmtKm(S.settings.intervals.maliKm))} ili ${esc(S.settings.intervals.maliMonths)} meseci). Obriši polje koje ne treba.</div>
    </div>
  </div>`;
  const sh = $('#sheet');
  sh.hidden = false;
  delete sh.dataset.id;
  delete sh.dataset.edit;
  sh.dataset.stk = v.id;
  await refreshSticker();
}

function stickerData() {
  const v = S.vehicles.find((x) => x.id === STK.vid) || {};
  return {
    title: 'Majstor Canko',
    subtitle: String(S.settings.shopName || '').replace(/^\s*majstor\s+[cčć]anko[\s,.;:–-]*/i, '').trim(),
    car: v.car || '',
    plate: v.plate || '',
    date: STK.date.trim(),
    km: STK.km ? fmtKm(STK.km) : '',
    items: STK.items.split('\n').map((x) => x.replace(/^[\s\-–•*✓✔]+/, '').trim()).filter(Boolean),
    note: STK.note.trim(),
    showNext: STK.showNext,
    nextKm: STK.nextKm ? fmtKm(STK.nextKm) : '',
    nextDate: STK.nextDate.trim()
  };
}

async function refreshSticker() {
  clearTimeout(stkTimer);
  if (!STK) return;
  const c = await drawSticker(stickerData());
  STK.dataUrl = c.toDataURL('image/png');
  const img = $('#stk-img');
  if (img) img.src = STK.dataUrl;
}
const scheduleSticker = () => { clearTimeout(stkTimer); stkTimer = setTimeout(refreshSticker, 250); };

function stickerInput(el) {
  if (el.id === 'stk-next') { STK.nextChosen = true; return stickerNext(el.checked); }
  const k = { 'stk-items': 'items', 'stk-note': 'note', 'stk-date': 'date', 'stk-km': 'km', 'stk-nkm': 'nextKm', 'stk-ndate': 'nextDate' }[el.id];
  if (!k) return;
  STK[k] = ['km', 'nextKm'].includes(k) ? el.value.replace(/\D/g, '') : el.value;
  if (k === 'nextKm' || k === 'nextDate') STK.nextTouched = true;
  if (k === 'items' && !STK.nextChosen && !STK.showNext && wantsNext(el.value.split('\n'))) stickerNext(true);   // upisan mali servis -> štikliraj
  if ((k === 'km' || k === 'date') && !STK.nextTouched) {
    const nx = nextService(STK.km, STK.date, S.settings.intervals);
    STK.nextKm = nx.km; STK.nextDate = nx.date;
    if ($('#stk-nkm')) $('#stk-nkm').value = nx.km;
    if ($('#stk-ndate')) $('#stk-ndate').value = nx.date;
  }
  scheduleSticker();
}

function stickerNext(show) {
  STK.showNext = show;
  if ($('#stk-next')) $('#stk-next').checked = show;
  if ($('#stk-nextf')) $('#stk-nextf').hidden = !show;
  scheduleSticker();
}

// Glasom: stavke se dodaju na spisak, a „kilometraža …", „napomena …", „sledeći servis …" idu u svoja polja.
async function voiceSticker() {
  const variants = await listen('Npr. „mali servis, filter vazduha, pločice" ili „kilometraža 180 hiljada"');
  if (!variants || !variants.length || !STK || !$('#stk-items')) return;
  const said = variants[0];
  const changed = applyStickerVoice(STK, parseStickerVoice(said), S.settings.intervals);
  const ids = { items: ['stk-items'], note: ['stk-note'], date: ['stk-date'], km: ['stk-km'], next: ['stk-nkm', 'stk-ndate'] };
  const val = { 'stk-items': STK.items, 'stk-note': STK.note, 'stk-date': STK.date, 'stk-km': STK.km, 'stk-nkm': STK.nextKm, 'stk-ndate': STK.nextDate };
  document.querySelectorAll('#sheet .field.voiced').forEach((el) => el.classList.remove('voiced'));
  for (const c of changed) for (const id of ids[c] || []) { const el = $('#' + id); if (el) { el.value = val[id]; el.classList.add('voiced'); } }
  if ($('#stk-items')) $('#stk-items').rows = Math.max(4, STK.items.split('\n').length + 1);
  if (changed.includes('show') || changed.includes('next')) stickerNext(STK.showNext);
  $('#stk-heard').innerHTML = `<div class="heard" style="margin:8px 2px 0">Čuo sam: <b>${esc(said)}</b></div>`;
  if (!changed.length) toast('Nisam razumeo šta da upišem. Reci npr. „mali servis" ili „kilometraža 180 hiljada"', 4500);
  await refreshSticker();
}

async function shareSticker() {
  if (!STK) return;
  await refreshSticker();
  const v = S.vehicles.find((x) => x.id === STK.vid);
  return sharePhotos([{ dataUrl: STK.dataUrl }], '', 'nalepnica-' + normalize(v?.plate || v?.owner || '').replace(/\s+/g, '-'));
}

// ---------- delovi (katalog HC-Cargo / AS-PL sa Belcar cenama) ----------
function openWeb(url, what) {
  if (!url) return;
  if (isNative) return openUrl(url, what);
  window.open(url, '_blank', 'noopener');
}

function importCatalogFile() {
  const i = document.createElement('input');
  i.type = 'file';
  i.accept = '.json,application/json';
  i.onchange = async () => {
    const f = i.files[0];
    if (!f) return;
    try {
      const cat = importCatalog(JSON.parse(await f.text()));
      await set('catalog', cat);
      S.catalog = cat;
      S.pquery = '';
      toast(`Katalog učitan: ${cat.models.length} alternatora, ${Object.keys(cat.items).length} delova`);
      render();
      if (S.pick) openPicker(S.pick);
    } catch (e) {
      toast('Katalog nije učitan: ' + (e.message || e), 4500);
    }
  };
  i.click();
}

async function deleteCatalog() {
  if (!confirm('Obrisati katalog delova sa ovog telefona? Možeš ga ponovo učitati iz fajla.')) return;
  await del('catalog');
  S.catalog = null;
  render();
}

function priceTag(id) {
  const p = priceOf(S.catalog, id);
  if (!p) return '<span class="pprice none">nema cene</span>';
  if (p.type === 'exact') return `<span class="pprice"><b>${esc(fmtRsd(p.gross))}</b><small>Belcar, s PDV</small></span>`;
  return `<span class="pprice cand"><small>zamena od</small><b>${esc(fmtRsd(p.gross))}</b></span>`;
}

function partRow(it, back = '') {
  const row = `<button class="prow" data-part="${esc(it.id)}" ${back ? `data-pback="${esc(back)}"` : ''}>
    <span class="pmain"><span class="pname">${esc(it.name)}</span>
      <small>${esc(srcLabel(it.src))} ${esc(it.code)}${it.bulk ? ' · <b>BULK</b>' : ''}</small></span>
    ${priceTag(it.id)}</button>`;
  const v = pickVehicle();
  if (!v) return row;
  const q = addedQty(v, it.id);
  return `<div class="prw">${row}<button class="padd ${q ? 'on' : ''}" data-padd="${esc(it.id)}" aria-label="Dodaj deo i ostani ovde">${q ? (q > 1 ? '✓' + q : '✓') : '+'}</button>` +
    `<button class="pret" data-padd="${esc(it.id)}" data-pret="1" aria-label="Dodaj deo i vrati se na vozilo">${ICON.ret}</button></div>`;
}

const ALL_ID = '__all';
function allModel(cat) {
  return { id: ALL_ID, name: 'Svi delovi', ref: '', bom: '', parts: Object.values(cat.items).filter((i) => i.kind !== 'replacement_alternator').map((i) => ({ id: i.id })) };
}
const findModel = (cat, id) => (id === ALL_ID ? allModel(cat) : cat.models.find((x) => x.id === id));

function modelCard(m) {
  const st = modelStats(S.catalog, m);
  return `<button class="card" data-model="${esc(m.id)}">
    <div class="row"><span class="owner" style="font-size:19px">${esc(m.name)}</span></div>
    <div class="row"><span class="car">${st.parts} delova · ${st.priced} sa Belcar cenom${st.alts ? ' · ' + st.alts + ' zamenska alternatora' : ''}</span></div>
  </button>`;
}

function partsResults(query = S.pquery) {
  const cat = S.catalog;
  if (!query.trim()) {
    const n = Object.values(cat.items).filter((i) => i.kind !== 'replacement_alternator').length;
    return `<button class="card" data-model="${ALL_ID}"><div class="row"><span class="owner" style="font-size:19px">Svi delovi</span></div>
      <div class="row"><span class="car">${n} delova iz svih alternatora, po grupama</span></div></button>` +
      `<h2 class="lh">Alternatori (${cat.models.length})</h2>` + cat.models.map(modelCard).join('');
  }
  const r = searchCatalog(cat, query);
  if (!r.models.length && !r.items.length) return '<div class="empty">Ništa nije pronađeno. Probaj broj alternatora (npr. TG15C020), broj dela ili Belcar šifru.</div>';
  return (r.models.length ? `<h2 class="lh">Alternatori (${r.models.length})</h2>` + r.models.map(modelCard).join('') : '') +
    (r.items.length ? `<h2 class="lh">Delovi (${r.items.length})</h2><div class="box plist">${r.items.map((it) => partRow(it)).join('')}</div>` : '');
}

function viewDelovi() {
  const cat = S.catalog;
  const head = `<div class="titlerow"><h1>Delovi</h1><button class="gear" data-tab="testovi" aria-label="Podešavanja i testovi">${ICON.gear}</button></div>`;
  if (!cat) {
    return head + `<div class="sub hint">Ovde se biraju alternator i njegovi delovi (HC-Cargo, AS-PL), uz cenu sa Belcara.</div>
      <div class="box"><b>Katalog još nije učitan.</b><div class="sub" style="margin:6px 0 12px">Učitaj JSON fajl sa katalogom (npr. „Alternatori_10_modela…json"). Ostaje sačuvan samo na ovom telefonu.</div>
      <button class="btn" id="cat-imp">Učitaj katalog delova</button></div>`;
  }
  return head + `<div class="sub">${cat.models.length} alternatora · ${Object.keys(cat.items).length} delova · Belcar cene od ${esc(fmtDay(cat.capturedAt))}</div>
    <div class="searchrow">
      <label class="searchbox">${ICON.search}
        <input id="pq" placeholder="Broj alternatora, dela ili naziv…" value="${esc(S.pquery)}" autocomplete="off">
      </label>
    </div>
    <div class="list" id="presults">${partsResults()}</div>
    <div class="grid2" style="margin-top:20px">
      <button class="btn light small" id="cat-imp">Učitaj noviji katalog</button>
      <button class="btn light small" id="cat-del">Obriši katalog</button>
    </div>`;
}

const PFILTERS = [['all', 'Sve'], ['priced', 'Sa cenom'], ['HC-CARGO', 'HC-Cargo'], ['AS-PL', 'AS-PL']];
const BOM_NOTE = {
  search_related_results: 'HC-Cargo nema sastavnicu baš za ovaj broj; prikazani su delovi iz pretrage i AS-PL kataloga.',
  no_bom_results_for_exact_reference: 'HC-Cargo nema delove za ovaj broj; prikazani su delovi iz AS-PL kataloga.'
};

function openModel(id, filter = 'all') {
  const cat = S.catalog;
  const m = cat && findModel(cat, id);
  if (!m) return;
  const st = modelStats(cat, m);
  const pv = pickVehicle();
  const groups = groupedParts(cat, m, filter);
  const sh = $('#sheet');
  sh.innerHTML = `<div class="sheet">
    <button class="close" ${pv ? 'data-picker' : 'data-close'}>${pv ? 'Nazad' : 'Zatvori'}</button>
    <h1 style="font-size:28px">${esc(m.name)}</h1>
    <div class="sub">${st.parts} delova · ${st.priced} sa Belcar cenom</div>
    ${pv ? `<div class="sub pickfor">Dodaješ za: <b>${esc(pv.owner)}</b> · ${esc(pv.car)}<br><span id="pkcount">${esc(pickSummary(pv))}</span></div>` : ''}
    ${BOM_NOTE[m.bom] ? `<div class="sub warnline">${esc(BOM_NOTE[m.bom])}</div>` : ''}
    <div class="stchips">${PFILTERS.map(([k, l]) => `<button class="stchip ${filter === k ? 'on st-radi' : ''}" data-pf="${k}">${l}</button>`).join('')}</div>
    ${groups.length ? groups.map((g) => `<h2 class="ph2">${esc(g.label)} <small>(${g.items.length})</small></h2>
      <div class="box plist">${g.items.map((it) => partRow(it, m.id)).join('')}</div>`).join('')
      : '<div class="empty">Nema delova za ovaj filter.</div>'}
    <div class="sub hint" style="margin-top:14px">Cene su snimak sa Belcara (${esc(fmtDay(cat.capturedAt))}), nisu uživo. „Zamena od" znači da Belcar ima deo pod drugim brojem: proveri da li odgovara.</div>
  </div>`;
  sh.hidden = false;
  delete sh.dataset.id;
  delete sh.dataset.part;
  sh.dataset.model = m.id;
  sh.dataset.pf = filter;
  const sc = sh.querySelector('.sheet'); if (sc) sc.scrollTop = 0;
}

function openPart(id, back = '') {
  const cat = S.catalog;
  const it = cat && cat.items[id];
  if (!it) return;
  const offers = offersFor(cat, id);
  const inModels = modelsOfItem(cat, id);
  const pv = pickVehicle();
  const pq = pv ? addedQty(pv, id) : 0;
  const offerBox = (x) => {
    const o = x.o, p = o.price;
    return `<div class="box offer">
      <div class="row"><b>Belcar šifra ${esc(o.sku)}</b><span class="badge ${x.exact ? 'st-gotovo' : 'st-delovi'}">${x.exact ? 'tačna šifra' : 'moguća zamena – proveri'}</span></div>
      <div class="oname">${esc(o.brand ? o.brand + ' · ' : '')}${esc(o.name)}</div>
      ${o.avail ? `<div class="sub" style="margin:2px 0 6px">${esc(o.avail)}</div>` : ''}
      ${p ? `<div class="kv total"><span>Tvoja cena (s PDV)</span><span><b>${esc(fmtRsd(p.gross))}</b></span></div>
        ${p.mp != null ? `<div class="kv"><span>MP cena</span><span>${esc(fmtRsd(p.mp))}</span></div>` : ''}
        ${p.vp != null ? `<div class="kv"><span>VP cena</span><span>${esc(fmtRsd(p.vp))}</span></div>` : ''}
        ${p.disc != null ? `<div class="kv"><span>Rabat</span><span>${esc(p.disc)}%</span></div>` : ''}
        ${p.net != null ? `<div class="kv"><span>Nabavna bez PDV</span><span>${esc(fmtRsd(p.net))}</span></div>` : ''}
        <div class="sub" style="margin:4px 0 0">Cena od ${esc(fmtDay(p.at))}</div>` : '<div class="sub">Cena nije zabeležena.</div>'}
      ${pv && offers.length > 1 && p ? `<button class="btn small" data-padd="${esc(id)}" data-poffer="${esc(o.id)}" style="margin-top:8px">${ICON.plus} Dodaj baš ovu šifru</button>` : ''}
      ${o.url ? `<button class="btn light small" data-web="${esc(o.url)}" style="margin-top:8px">Otvori na Belcaru</button>` : ''}
    </div>`;
  };
  const sh = $('#sheet');
  sh.innerHTML = `<div class="sheet">
    <button class="close" ${back ? `data-model="${esc(back)}"` : pv ? 'data-picker' : 'data-close'}>Nazad</button>
    <h1 style="font-size:26px">${esc(it.name)}</h1>
    <div class="sub">${esc(srcLabel(it.src))} <b>${esc(it.code)}</b>${it.trade && it.trade !== it.code ? ' · ' + esc(it.trade) : ''} · ${esc(it.cat)}${it.bulk ? ' · BULK pakovanje' : ''}</div>
    ${pv ? `<div class="grid2" style="margin-top:10px">
        <button class="btn light paddbig" data-padd="${esc(id)}">${pq ? `✓ Dodato (${pq}) – još` : `${ICON.plus} Dodaj`}</button>
        <button class="btn" data-padd="${esc(id)}" data-pret="1">${ICON.ret} Dodaj i nazad</button>
      </div>
      <div class="sub hint" style="margin:4px 0 0">„Dodaj i nazad" vraća na ${S.pickFrom === 'bill' ? 'obračun' : 'vozilo'} (${esc(firstName(pv.owner))}). U obračun ide ${esc(priceModeText())}.</div>` : ''}
    ${it.img ? `<img class="pimg" src="${esc(it.img)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}
    <h2>Cena na Belcaru</h2>
    ${offers.length ? offers.map(offerBox).join('') : '<div class="box"><div class="sub" style="margin:0">Belcar cena za ovaj deo nije pronađena u ovom katalogu.</div></div>'}
    ${it.props.length || it.details ? `<h2>Tehnički podaci</h2><div class="box">
      ${it.props.map(([l, v]) => `<div class="kv"><span>${esc(l)}</span><span>${esc(v)}</span></div>`).join('')}
      ${it.details ? `<div class="pdetails">${esc(it.details)}</div>` : ''}</div>` : ''}
    ${it.oe.length ? `<h2>Uporedni brojevi</h2><div class="oe">${it.oe.slice(0, 40).map((c) => `<span>${esc(c)}</span>`).join('')}${it.oe.length > 40 ? `<span>+${it.oe.length - 40}</span>` : ''}</div>` : ''}
    ${inModels.length ? `<h2>Ide u alternatore</h2><div class="list" style="margin-top:0">${inModels.map((m) => `<button class="card" data-model="${esc(m.id)}"><div class="row"><span class="owner" style="font-size:17px">${esc(m.name)}</span></div></button>`).join('')}</div>` : ''}
    ${it.url ? `<button class="btn light small" data-web="${esc(it.url)}" style="margin-top:14px">Otvori u katalogu ${esc(srcLabel(it.src))}</button>` : ''}
  </div>`;
  sh.hidden = false;
  delete sh.dataset.id;
  sh.dataset.part = it.id;
  const sc = sh.querySelector('.sheet'); if (sc) sc.scrollTop = 0;
}

// ---------- dodavanje delova iz kataloga u vozilo ----------
const pickVehicle = () => (S.pick ? S.vehicles.find((x) => x.id === S.pick) : null);
const addedQty = (v, itemId) => billOf(v).items.filter((i) => i.cat === itemId).reduce((s, i) => s + (Number(i.qty) || 0), 0);

function pickSummary(v) {
  const parts = billOf(v).items.filter((i) => i.kind !== 'rad');
  const n = parts.length, d = n % 10, dd = n % 100;
  const word = d === 1 && dd !== 11 ? 'deo' : d >= 2 && d <= 4 && (dd < 12 || dd > 14) ? 'dela' : 'delova';
  return n ? `u obračunu: ${n} ${word} · ${fmtMoney(billTotals(v).parts)}` : 'još nema delova u obračunu';
}

function openPicker(vid, from = S.pickFrom || 'veh') {
  const v = S.vehicles.find((x) => x.id === vid);
  if (!v) return;
  S.pick = v.id;
  S.pickFrom = from;
  const sh = $('#sheet');
  sh.innerHTML = `<div class="sheet">
    <button class="close" ${from === 'bill' ? `data-billof="${esc(v.id)}"` : `data-open="${esc(v.id)}"`}>Nazad</button>
    <h1 style="font-size:28px">Dodaj delove</h1>
    <div class="sub">${esc(v.owner)} · ${esc(v.car)}<br><span id="pkcount">${esc(pickSummary(v))}</span></div>
    ${S.catalog ? `<div class="searchrow">
        <label class="searchbox">${ICON.search}
          <input id="pkq" placeholder="Broj alternatora, dela ili naziv…" value="${esc(S.pkquery)}" autocomplete="off">
        </label>
      </div>
      <div class="sub hint" style="margin:0 0 6px">Pored dela: <b>+</b> dodaje i ostaješ ovde, <b>↩</b> dodaje i vraća na vozilo.</div>
      <div class="list" id="pkresults">${partsResults(S.pkquery)}</div>`
    : `<div class="box"><b>Katalog još nije učitan.</b><div class="sub" style="margin:6px 0 12px">Učitaj JSON fajl sa katalogom delova.</div>
        <button class="btn" id="cat-imp">Učitaj katalog delova</button></div>`}
  </div>`;
  sh.hidden = false;
  for (const k of ['id', 'edit', 'part', 'model', 'pf', 'bveh']) delete sh.dataset[k];
  const sc = sh.querySelector('.sheet'); if (sc) sc.scrollTop = 0;
}

const PRICE_MODES = [['mp', 'MP cena'], ['cost', 'Nabavna'], ['markup', 'Nabavna + %']];
function partPriceMinor(p) {
  const mode = S.settings.partPrice;
  if (mode === 'cost') return p.gross;
  if (mode === 'markup') return p.gross * (1 + (Number(S.settings.markup) || 0) / 100);
  return p.mp ?? p.gross;
}
const priceModeText = () => S.settings.partPrice === 'cost' ? 'nabavna cena' : S.settings.partPrice === 'markup' ? `nabavna + ${Number(S.settings.markup) || 0}%` : 'MP cena sa Belcara';

async function addPartToVehicle(itemId, offerId = '') {
  const v = pickVehicle();
  const it = S.catalog && S.catalog.items[itemId];
  if (!v || !it) return;
  const list = offersFor(S.catalog, itemId);
  const chosen = offerId ? list.find((x) => x.offer === offerId)
    : list.find((x) => x.exact && x.o.price) || list.find((x) => x.o.price) || list[0];
  const p = chosen && chosen.o.price;
  const price = p ? Math.round(partPriceMinor(p) / 100) : 0;
  const sku = chosen ? chosen.o.sku : '';
  const bill = { ...billOf(v), items: [...billOf(v).items] };
  const same = bill.items.find((i) => i.cat === itemId && (i.sku || '') === sku);
  if (same) same.qty = (Number(same.qty) || 0) + 1;
  else bill.items.push({ id: 'i' + Date.now(), name: it.name, qty: 1, price, kind: 'deo', cat: it.id, code: it.code, src: it.src, sku, cost: p ? Math.round(p.gross / 100) : null });
  v.bill = bill;
  await saveVehicles();
  toast(price ? `Dodato: ${it.name} · ${fmtMoney(price)}` : `Dodato: ${it.name} – nema cene, upiši je u obračunu`, 3000);
  // osveži samo dugmad, bez ponovnog crtanja (da lista ostane gde je bila)
  const q = addedQty(v, itemId);
  const btns = [...document.querySelectorAll('[data-padd]')].filter((b) => b.dataset.padd === itemId && !b.dataset.poffer && !b.dataset.pret);
  btns.filter((b) => b.classList.contains('padd')).forEach((b) => { b.classList.add('on'); b.textContent = q > 1 ? '✓' + q : '✓'; });
  btns.filter((b) => b.classList.contains('paddbig')).forEach((b) => { b.textContent = `✓ Dodato (${q}) – još`; });
  const c = $('#pkcount'); if (c) c.textContent = pickSummary(v);
}

// ---------- dugovanja ----------
// Dug može biti vezan za vozilo iz aplikacije (vehicleId) ili samo upisan (osoba koja nema vozilo u aplikaciji).
const saveDebts = () => set('debts', S.debts);
const openDebts = () => S.debts.filter((d) => !d.paid);
const debtTotal = () => openDebts().reduce((s, d) => s + (Number(d.amount) || 0), 0);
const vehicleDebt = (v) => S.debts.find((d) => !d.paid && d.vehicleId === v.id);

function daysAgo(iso) {
  const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return iso ? ago(iso) : '';
  const then = new Date(+m[1], +m[2] - 1, +m[3]);
  const t = new Date(); const today = new Date(t.getFullYear(), t.getMonth(), t.getDate());
  const n = Math.round((today - then) / 86400000);
  if (n <= 0) return 'danas';
  if (n === 1) return 'juče';
  if (n < 31) return `pre ${n} dana`;
  return ago(iso);
}

// Obračuni preuzetih vozila koji nisu plaćeni, a još nisu upisani kao dugovanje.
const unpaidBills = () => S.vehicles.filter((v) => v.status === 'preuzeto' && owes(v) && !vehicleDebt(v));

function debtCard(d) {
  return `<button class="card" data-debt="${esc(d.id)}">
    <div class="row"><span class="owner">${esc(d.owner || 'Bez imena')}</span><span class="debtamt ${d.paid ? 'paid' : ''}">${esc(fmtMoney(Number(d.amount) || 0))}</span></div>
    <div class="row"><span class="car">${esc([d.car, d.plate].filter(Boolean).join(' · ') || (d.phone || ''))}</span><span class="sub" style="margin:0">${esc(d.paid ? 'plaćeno ' + daysAgo(d.paidAt) : daysAgo(d.date))}</span></div>
    ${d.note ? `<div class="row"><span class="work">${esc(d.note)}</span></div>` : ''}
  </button>`;
}

function viewDugovanja() {
  const q = normalize(S.dquery || '');
  const match = (d) => !q || normalize([d.owner, d.car, d.plate, d.phone, d.note].join(' ')).includes(q);
  const open = openDebts().filter(match).sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const paid = S.debts.filter((d) => d.paid).filter(match).sort((a, b) => String(b.paidAt).localeCompare(String(a.paidAt))).slice(0, 30);
  const bills = unpaidBills();
  return `
    <button class="back" data-tab="${S.prevTab || 'pretraga'}">← Nazad</button>
    <h1>Dugovanja</h1>
    <div class="sub">${openDebts().length ? `Ukupno duguju: <b class="bad">${esc(fmtMoney(debtTotal()))}</b> · ${openDebts().length} ${openDebts().length === 1 ? 'osoba' : 'upisa'}` : 'Niko ne duguje.'}</div>
    <button class="btn" id="debt-add">${ICON.plus} Novo dugovanje</button>
    ${S.debts.length > 5 ? `<div class="searchrow" style="margin-top:12px"><label class="searchbox">${ICON.search}<input id="dq" placeholder="Ime, auto ili tablice…" value="${esc(S.dquery || '')}" autocomplete="off"></label></div>` : ''}
    <div class="list" id="dresults">
      ${open.length ? open.map(debtCard).join('') : (q ? '<div class="empty">Ništa nije pronađeno.</div>' : '')}
      ${bills.length && !q ? `<h2 class="lh">Nenaplaćeni obračuni (${bills.length})</h2>
        <div class="sub hint" style="margin:0">Preuzeta vozila čiji obračun nije plaćen. Otvori vozilo i pritisni „Dugovanje" da ga upišeš.</div>
        ${bills.map(vehicleCard).join('')}` : ''}
      ${paid.length ? `<h2 class="lh">Plaćeno (${paid.length})</h2>` + paid.map(debtCard).join('') : ''}
    </div>`;
}

// Forma: ista polja kao za vozilo + iznos, za šta, datum.
function openDebt(id = null, pre = {}) {
  const d = id ? S.debts.find((x) => x.id === id) : null;
  const f = d || pre;
  const v = f.vehicleId ? S.vehicles.find((x) => x.id === f.vehicleId) : null;
  const sh = $('#sheet');
  sh.innerHTML = `<div class="sheet">
    <button class="close" ${pre.back ? `data-open="${esc(pre.back)}"` : 'data-close'}>${pre.back ? 'Nazad' : 'Zatvori'}</button>
    <h1 style="font-size:28px">${d ? (d.paid ? 'Plaćen dug' : 'Dugovanje') : 'Novo dugovanje'}</h1>
    ${v ? `<div class="sub">Vezano za vozilo: <b>${esc(v.owner)}</b> · ${esc(v.car)}</div>` : '<div class="sub hint">Može i za nekoga ko nema vozilo u aplikaciji.</div>'}
    <label class="label" for="d-owner">Ime i prezime</label><input class="field" id="d-owner" autocomplete="off" value="${esc(f.owner || '')}" placeholder="npr. Marko Marković">
    <label class="label" for="d-phone">Telefon</label><input class="field" id="d-phone" inputmode="tel" autocomplete="off" value="${esc(f.phone || '')}" placeholder="06x xxx xxxx">
    <div class="grid2">
      <div><label class="label" for="d-car">Auto</label><input class="field" id="d-car" autocomplete="off" value="${esc(f.car || '')}" placeholder="npr. Golf 5"></div>
      <div><label class="label" for="d-plate">Tablice</label><input class="field" id="d-plate" autocomplete="off" value="${esc(f.plate || '')}" placeholder="npr. KG 123-AB"></div>
    </div>
    <div class="grid2">
      <div><label class="label" for="d-amount">Duguje (din)</label><input class="field" id="d-amount" inputmode="numeric" autocomplete="off" value="${esc(f.amount || '')}" placeholder="npr. 12000"></div>
      <div><label class="label" for="d-date">Od kada</label><input class="field" id="d-date" autocomplete="off" value="${esc(fmtDate(f.date || todayIso()))}" placeholder="15.03.2026"></div>
    </div>
    <label class="label" for="d-note">Za šta</label><textarea class="field" id="d-note" rows="2" placeholder="npr. zamena alternatora, ostao dužan pola">${esc(f.note || '')}</textarea>
    <button class="btn" id="d-save" style="margin-top:14px">Sačuvaj</button>
    ${d ? `
      ${d.phone ? `<button class="btn ok" data-dcall style="margin-top:10px">${ICON.call} Pozovi ${esc(firstName(d.owner))}</button>
        <div class="grid2" style="margin-top:8px">
          <button class="btn small" data-dmsg="sms">${ICON.msg} SMS podsetnik</button>
          <button class="btn viber small" data-dmsg="viber">Viber podsetnik</button>
        </div>` : ''}
      ${d.paid ? '<button class="btn light small" id="d-unpaid" style="margin-top:10px">Vrati kao neplaćeno</button>'
        : '<button class="btn dark" id="d-paid" style="margin-top:10px">✓ Plaćeno</button>'}
      ${v ? `<button class="btn light small" data-open="${esc(v.id)}" style="margin-top:10px">Otvori vozilo</button>` : ''}
      <button class="btn light small" id="d-del" style="margin-top:10px;color:#991B1B">Obriši dugovanje</button>` : ''}
  </div>`;
  sh.hidden = false;
  for (const k of ['id', 'edit', 'part', 'model', 'pf', 'bveh']) delete sh.dataset[k];
  sh.dataset.debt = d ? d.id : '';
  sh.dataset.dveh = f.vehicleId || '';
  sh.dataset.dback = pre.back || '';
  const sc = sh.querySelector('.sheet'); if (sc) sc.scrollTop = 0;
}

async function saveDebt() {
  const sh = $('#sheet');
  const val = (id) => ($(id).value || '').trim();
  const owner = val('#d-owner');
  const amount = Number(val('#d-amount').replace(/[^\d]/g, '')) || 0;
  if (!owner) { toast('Upiši ime'); return; }
  if (!amount) { toast('Upiši koliko duguje'); return; }
  const date = parseDateText(val('#d-date')) || todayIso();
  const data = { owner, phone: val('#d-phone'), car: val('#d-car'), plate: val('#d-plate'), amount, note: val('#d-note'), date, vehicleId: sh.dataset.dveh || '' };
  const old = S.debts.find((x) => x.id === sh.dataset.debt);
  if (old) Object.assign(old, data);
  else S.debts.push({ id: 'd' + Date.now(), paid: false, ...data });
  await saveDebts();
  toast(old ? 'Dugovanje izmenjeno' : `Upisano: ${owner} duguje ${fmtMoney(amount)}`);
  const back = sh.dataset.dback;
  if (back) { openVehicle(back); render(); return; }
  closeSheet();
  render();
}

async function setDebtPaid(paid) {
  const d = S.debts.find((x) => x.id === $('#sheet').dataset.debt);
  if (!d) return;
  d.paid = paid;
  d.paidAt = paid ? todayIso() : '';
  // ako je dug iz obračuna vozila, označi i obračun kao plaćen
  const v = d.vehicleId && S.vehicles.find((x) => x.id === d.vehicleId);
  if (paid && v && owes(v)) { v.bill = { ...billOf(v), paid: true }; await saveVehicles(); }
  await saveDebts();
  toast(paid ? `${d.owner} je platio ${fmtMoney(d.amount)}` : 'Vraćeno kao neplaćeno');
  closeSheet();
  render();
}

async function deleteDebt() {
  const d = S.debts.find((x) => x.id === $('#sheet').dataset.debt);
  if (!d || !confirm(`Obrisati dugovanje (${d.owner}, ${fmtMoney(d.amount)})?`)) return;
  S.debts = S.debts.filter((x) => x !== d);
  await saveDebts();
  closeSheet();
  render();
}

function debtReminder(kind) {
  const d = S.debts.find((x) => x.id === $('#sheet').dataset.debt);
  if (!d || !d.phone) return;
  const txt = `Poštovani, podsećamo vas na dug od ${fmtMoney(d.amount)}${d.note ? ' (' + d.note + ')' : ''}${d.car ? ' za ' + d.car : ''}. Hvala!${S.settings.shopName ? '\n' + S.settings.shopName : ''}`;
  openUrl(kind === 'sms' ? urls.sms(d.phone, txt) : urls.viber(d.phone, txt), 'Podsetnik');
}

// Iz kartona vozila: otvori postojeći dug ili napravi novi sa podacima vozila.
function debtFromVehicle(v) {
  const ex = vehicleDebt(v);
  if (ex) return openDebt(ex.id);
  const unpaid = owes(v) ? billTotals(v).total : 0;
  const items = billOf(v).items.map((i) => i.name.split(' — ')[0]).slice(0, 3).join(', ');
  openDebt(null, {
    owner: v.owner, phone: v.phone, car: [v.car, v.year].filter(Boolean).join(' '), plate: v.plate,
    amount: unpaid || '', note: v.work || items || '', vehicleId: v.id, back: v.id
  });
}

// ---------- šabloni poruka (podešavanja) ----------
function openTpl(kind, id = null) {
  const list = kind === 'parts' ? S.settings.partsTpls : S.settings.ownerTpls;
  const t = id ? list.find((x) => x.id === id) : null;
  const sh = $('#sheet');
  sh.innerHTML = `<div class="sheet">
    <button class="close" data-close>Nazad</button>
    <h1 style="font-size:28px">${t ? 'Izmeni šablon' : 'Novi šablon'}</h1>
    <div class="sub">${kind === 'parts' ? 'Poruka za naručivanje delova' : 'Poruka vlasniku'}</div>
    <label class="label" for="tpl-name">Naziv (vidi se kao dugme u kartonu)</label>
    <input class="field" id="tpl-name" autocomplete="off" placeholder="${kind === 'parts' ? 'npr. Upit za cenu' : 'npr. Auto je gotov'}" value="${esc(t ? t.name : '')}">
    <label class="label" for="tpl-text">Tekst poruke</label>
    <textarea class="field" id="tpl-text" rows="7">${esc(t ? t.text : '')}</textarea>
    <div class="sub hint" style="margin:8px 0 4px">Dodirni polje da ga ubaciš u tekst. Pri slanju se zameni podacima vozila; prazna polja se izostave.</div>
    <div class="tplvars">${TPL_VARS.filter((x) => x.kinds.includes(kind)).map((x) => `<button class="stchip" data-tplvar="{${x.k}}">{${x.k}}<small>${esc(x.d)}</small></button>`).join('')}</div>
    <button class="btn" id="tpl-save" style="margin-top:14px">Sačuvaj</button>
    ${t && list.length > 1 ? '<button class="btn light small" id="tpl-del" style="margin-top:10px;color:#991B1B">Obriši šablon</button>' : ''}
  </div>`;
  sh.hidden = false;
  for (const k of ['id', 'edit', 'part', 'model', 'pf', 'bveh', 'debt']) delete sh.dataset[k];
  sh.dataset.tplkind = kind;
  sh.dataset.tplid = t ? t.id : '';
}

async function saveTpl() {
  const sh = $('#sheet');
  const kind = sh.dataset.tplkind;
  const name = $('#tpl-name').value.trim();
  const text = $('#tpl-text').value;
  if (!name || !text.trim()) { toast('Upiši naziv i tekst šablona'); return; }
  const key = kind === 'parts' ? 'partsTpls' : 'ownerTpls';
  const list = [...S.settings[key]];
  const i = list.findIndex((x) => x.id === sh.dataset.tplid);
  if (i >= 0) list[i] = { ...list[i], name, text };
  else list.push({ id: 't' + Date.now(), name, text });
  S.settings[key] = list;
  await saveSettings();
  toast('Šablon sačuvan');
  closeSheet();
  render();
}

async function deleteTpl() {
  const sh = $('#sheet');
  const key = sh.dataset.tplkind === 'parts' ? 'partsTpls' : 'ownerTpls';
  if (!confirm('Obrisati ovaj šablon?')) return;
  S.settings[key] = S.settings[key].filter((x) => x.id !== sh.dataset.tplid);
  await saveSettings();
  closeSheet();
  render();
}

function insertTplVar(v) {
  const ta = $('#tpl-text');
  if (!ta) return;
  const a = ta.selectionStart ?? ta.value.length, b = ta.selectionEnd ?? a;
  ta.value = ta.value.slice(0, a) + v + ta.value.slice(b);
  ta.focus();
  ta.setSelectionRange(a + v.length, a + v.length);
}

async function resetTpls() {
  if (!confirm('Vratiti početne šablone? Tvoji šabloni biće zamenjeni.')) return;
  S.settings.ownerTpls = DEFAULT_OWNER_TPLS.map((x) => ({ ...x }));
  S.settings.partsTpls = DEFAULT_PARTS_TPLS.map((x) => ({ ...x }));
  await saveSettings();
  render();
}

// karton: izbor šablona iznad poruke
function useTpl(kind, id) {
  const v = S.vehicles.find((x) => x.id === $('#sheet').dataset.id);
  if (!v) return;
  const el = $(kind === 'parts' ? '#parts' : '#done');
  el.value = kind === 'parts' ? partsMsg(v, id) : doneMsg(v, id);
  el.classList.remove('voiced');
  document.querySelectorAll(kind === 'parts' ? '[data-ptpl]' : '[data-otpl]').forEach((b) => b.classList.toggle('on', (b.dataset.ptpl || b.dataset.otpl) === id));
}

// ---------- dugme za govor dole (za palac) ----------
function fabAction() {
  if (!S.lic.ok) return null;
  const sh = $('#sheet');
  if (!sh.hidden) {
    for (const sel of ['#f-voice', '#b-voice', '#h-voice', '#hl-voice', '#stk-voice']) {
      const b = $(sel);
      if (b) return () => b.click();
    }
    if ($('#pkq')) return () => voiceInto('#pkq', 'Reci broj alternatora, dela ili naziv');
    const v = sh.dataset.id && $('#done') && S.vehicles.find((x) => x.id === sh.dataset.id);
    if (v) return () => voiceEdit(v);
    return null;
  }
  if (S.tab === 'pretraga') return () => voiceSearch();
  if (S.tab === 'vozila') return () => { S.tab = 'pretraga'; render(); voiceSearch(); };
  if (S.tab === 'delovi' && $('#pq')) return () => voiceInto('#pq', 'Reci broj alternatora, dela ili naziv');
  return null;
}
function updateFab() {
  const hide = !fabAction() || !$('#listen').hidden;
  if ($('#fab').hidden !== hide) $('#fab').hidden = hide; // menja se samo kad treba (inače bi posmatrač vrteo u krug)
}
async function voiceInto(sel, prompt) {
  const variants = await listen(prompt);
  const el = $(sel);
  if (!variants || !variants.length || !el) return;
  el.value = variants[0];
  el.dispatchEvent(new Event('input', { bubbles: true }));
}
new MutationObserver((list) => { if (list.some((m) => m.target.id !== 'fab')) updateFab(); })
  .observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });

// ---------- događaji ----------
document.addEventListener('click', (e) => {
  const t = e.target.closest('button');
  if (!t) { if (e.target.id === 'sheet') closeSheet(); return; }
  if (t.id === 'lic-go') return activateLicense();
  if (t.id === 'lic-share') return shareDeviceCode();
  if (t.id === 'lic-copy') return copyDeviceCode();
  if (!S.lic.ok) return;
  if (t.dataset.tab) { if (['testovi', 'dugovanja'].includes(t.dataset.tab) && !['testovi', 'dugovanja'].includes(S.tab)) S.prevTab = S.tab; S.tab = t.dataset.tab; closeSheet(); render(); $('#screen').scrollTop = 0; return; }
  if (t.dataset.open) return openVehicle(t.dataset.open);
  if (t.dataset.close !== undefined) return closeSheet();
  if (t.dataset.a) return vehicleAction(t.dataset.a);
  if (t.id === 'debt-add') return openDebt(null, {});
  if (t.dataset.debt) return openDebt(t.dataset.debt);
  if (t.id === 'd-save') return saveDebt();
  if (t.id === 'd-paid') return setDebtPaid(true);
  if (t.id === 'd-unpaid') return setDebtPaid(false);
  if (t.id === 'd-del') return deleteDebt();
  if (t.dataset.dmsg) return debtReminder(t.dataset.dmsg);
  if (t.dataset.dcall !== undefined) { const d = S.debts.find((x) => x.id === $('#sheet').dataset.debt); return d && openUrl(urls.call(d.phone), 'Poziv'); }
  if (t.dataset.tpledit) { const [k, id] = t.dataset.tpledit.split(':'); return openTpl(k, id); }
  if (t.dataset.tpladd) return openTpl(t.dataset.tpladd);
  if (t.dataset.tplvar) return insertTplVar(t.dataset.tplvar);
  if (t.id === 'tpl-save') return saveTpl();
  if (t.id === 'tpl-del') return deleteTpl();
  if (t.id === 'tpl-reset') return resetTpls();
  if (t.dataset.otpl) return useTpl('owner', t.dataset.otpl);
  if (t.dataset.ptpl) return useTpl('parts', t.dataset.ptpl);
  if (t.id === 'fab') { const f = fabAction(); return f && f(); }
  if (t.dataset.fabside) { S.settings.fabSide = t.dataset.fabside; saveSettings(); render(); return; }
  if (t.dataset.hints) { S.settings.hints = t.dataset.hints === '1'; saveSettings(); render(); return; }
  if (t.dataset.pmode) { S.settings.partPrice = t.dataset.pmode; saveSettings(); render(); return; }
  if (t.dataset.padd) {
    const back = t.dataset.pret ? pickVehicle() : null;
    const from = S.pickFrom;
    return addPartToVehicle(t.dataset.padd, t.dataset.poffer || '').then(() => { if (back) (from === 'bill' ? openBill(back) : openVehicle(back.id)); });
  }
  if (t.dataset.picker !== undefined) return openPicker(S.pick);
  if (t.dataset.billof) { const bv = S.vehicles.find((x) => x.id === t.dataset.billof); return bv && openBill(bv); }
  if (t.id === 'b-pick') { const bv = billVehicle(); S.pkquery = ''; return bv && openPicker(bv.id, 'bill'); }
  if (t.dataset.model) { const sh = $('#sheet'); const keep = !sh.hidden && sh.dataset.model === t.dataset.model; return openModel(t.dataset.model, keep ? sh.dataset.pf || 'all' : 'all'); }
  if (t.dataset.part) { const sh = $('#sheet'); const f = sh.dataset.pf; openPart(t.dataset.part, t.dataset.pback || ''); sh.dataset.pf = f || 'all'; sh.dataset.model = t.dataset.pback || ''; return; }
  if (t.dataset.pf) return openModel($('#sheet').dataset.model, t.dataset.pf);
  if (t.dataset.web) return openWeb(t.dataset.web, 'Stranica');
  if (t.id === 'cat-imp') return importCatalogFile();
  if (t.id === 'cat-del') return deleteCatalog();
  if (t.dataset.st) return setStatus(t.dataset.st);
  if (t.dataset.photo !== undefined) return openPhoto($('#sheet').dataset.id, Number(t.dataset.photo));
  if (t.dataset.sup) return sendToSupplier(t.dataset.sup);
  if (t.dataset.supedit) return openSupplier(t.dataset.supedit);
  if (t.id === 'sup-add') return openSupplier(null, $('#sheet').hidden ? null : $('#sheet').dataset.id);
  if (t.dataset.via) { $('#sheet').dataset.curvia = t.dataset.via; document.querySelectorAll('[data-via]').forEach((b) => { b.classList.toggle('dark', b === t); b.classList.toggle('light', b !== t); }); return; }
  if (t.id === 'sup-save') return saveSupplier();
  if (t.id === 'sup-del') return deleteSupplier();
  if (t.id === 'ph-share' || t.id === 'ph-share-parts') return sharePhotoFromViewer(t.id === 'ph-share-parts');
  if (t.id === 'ph-del') return deletePhoto();
  if (t.id === 'stk-voice') return voiceSticker();
  if (t.id === 'stk-share') return shareSticker();
  if (t.dataset.bitem) return openBill(billVehicle(), t.dataset.bitem);
  if (t.dataset.bdel) return deleteBillItem(t.dataset.bdel);
  if (t.dataset.bkind) { $('#sheet').dataset.curkind = t.dataset.bkind; document.querySelectorAll('[data-bkind]').forEach((b) => { b.classList.toggle('dark', b === t); b.classList.toggle('light', b !== t); }); return; }
  if (t.dataset.paid !== undefined) return setPaid(t.dataset.paid === '1');
  if (t.id === 'b-save') return saveBillItem();
  if (t.id === 'b-voice') return voiceBillItem();
  if (t.id === 'b-clear') return clearBill();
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
  if (STK && String(e.target.id).startsWith('stk-')) return stickerInput(e.target);
  if (e.target.id === 'dq') { S.dquery = e.target.value; const pos = e.target.selectionStart; render(); const el = $('#dq'); if (el) { el.focus(); el.setSelectionRange(pos, pos); } return; }
  if (e.target.id === 'pkq') { S.pkquery = e.target.value; $('#pkresults').innerHTML = partsResults(S.pkquery); return; }
  if (e.target.id === 'pq') { S.pquery = e.target.value; $('#presults').innerHTML = partsResults(); return; }
  if (e.target.id === 'q') {
    S.query = e.target.value;
    S.heard = '';
    S.results = null;
    const res = S.query ? search(S.vehicles, S.query).results : null;
    $('#results').innerHTML = res === null ? debtsCard() + homeLists()
      : res.length ? res.map(vehicleCard).join('') : '<div class="empty">Ništa nije pronađeno.</div>';
  }
  if (e.target.id === 'tp') { S.settings.testPhone = e.target.value; saveSettings(); }
  if (e.target.id === 'set-markup') { S.settings.markup = Number(e.target.value.replace(/\D/g, '')) || 0; saveSettings(); }
  if (e.target.id === 'set-shop') { S.settings.shopName = e.target.value.trim(); saveSettings(); }
  const iv = { 'set-mali-km': 'maliKm', 'set-mali-m': 'maliMonths', 'set-vel-km': 'velikiKm', 'set-vel-m': 'velikiMonths' }[e.target.id];
  if (iv) { S.settings.intervals[iv] = Number(e.target.value.replace(/\D/g, '')) || 0; saveSettings(); }
});

// ---------- dugme "nazad" (Android) i Esc (računar) ----------
function goBack() {
  if (!$('#listen').hidden) { $('#lcancel')?.click(); return true; }
  if (!$('#sheet').hidden) { const b = $('#sheet .close'); if (b) b.click(); else closeSheet(); return true; }
  if (S.tab === 'testovi' || S.tab === 'dugovanja') { S.tab = S.prevTab || 'pretraga'; render(); return true; }
  if (S.tab !== 'pretraga') { S.tab = 'pretraga'; render(); return true; }
  return false;
}
if (isNative) App.addListener('backButton', () => { if (!goBack()) App.minimizeApp(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') goBack(); });

load().then(render);
