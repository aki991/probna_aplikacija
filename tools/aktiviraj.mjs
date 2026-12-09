// Alat za aktivacione kodove (pokreće se samo na tvom računaru).
//
//   Napravi aktivacioni kod:   node tools/aktiviraj.mjs 7F3K-92QD "Mika, Kragujevac"
//   Novi par ključeva (samo prvi put):  node tools/aktiviraj.mjs --novi-kljuc
//
// Privatni ključ NIJE u projektu: čuva se u %USERPROFILE%\radionica-licenca\privatni-kljuc.json
// (ili u putanji iz promenljive RADIONICA_KLJUC). Bez njega ne mogu da se prave kodovi,
// zato ga sačuvaj i na USB ili drugo sigurno mesto. Nikome ga ne šalji.

import { webcrypto as crypto } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const DIR = path.join(os.homedir(), 'radionica-licenca');
const KEY = process.env.RADIONICA_KLJUC || path.join(DIR, 'privatni-kljuc.json');
const LOG = path.join(path.dirname(KEY), 'izdate-licence.csv');
const ALG = { name: 'ECDSA', namedCurve: 'P-256' };

const b64url = (buf) => Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const normDevice = (s) => String(s).toUpperCase().replace(/[^0-9A-Z]/g, '');

async function newKey() {
  if (fs.existsSync(KEY)) {
    console.error('Ključ već postoji: ' + KEY + '\nNe pravim novi (stari kodovi bi prestali da važe u novoj verziji aplikacije).');
    process.exit(1);
  }
  const kp = await crypto.subtle.generateKey(ALG, true, ['sign', 'verify']);
  const priv = await crypto.subtle.exportKey('jwk', kp.privateKey);
  const pub = await crypto.subtle.exportKey('jwk', kp.publicKey);
  fs.mkdirSync(path.dirname(KEY), { recursive: true });
  fs.writeFileSync(KEY, JSON.stringify(priv, null, 2), { mode: 0o600 });
  console.log('Privatni ključ sačuvan: ' + KEY);
  console.log('Javni ključ (ide u src/license.js):');
  console.log(JSON.stringify({ kty: pub.kty, crv: pub.crv, x: pub.x, y: pub.y }));
}

async function activate(device, note = '') {
  const dev = normDevice(device);
  if (dev.length !== 8) {
    console.error('Kod telefona ima 8 znakova, npr. 7F3K-92QD. Dobio sam: ' + device);
    process.exit(1);
  }
  if (!fs.existsSync(KEY)) {
    console.error('Nema privatnog ključa na ' + KEY);
    process.exit(1);
  }
  const jwk = JSON.parse(fs.readFileSync(KEY, 'utf8'));
  const key = await crypto.subtle.importKey('jwk', jwk, ALG, false, ['sign']);
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode('radionica|1|' + dev));
  const code = 'R1-' + b64url(sig);
  const pretty = dev.slice(0, 4) + '-' + dev.slice(4);
  fs.appendFileSync(LOG, `${new Date().toISOString()};${pretty};${String(note).replace(/[;\r\n]/g, ' ')}\n`);
  console.log(`\nTelefon: ${pretty}${note ? '  (' + note + ')' : ''}\nAktivacioni kod (pošalji ga majstoru, on ga nalepi u aplikaciju):\n\n${code}\n`);
}

const [arg, ...rest] = process.argv.slice(2);
if (arg === '--novi-kljuc') await newKey();
else if (arg) await activate(arg, rest.join(' '));
else console.log('Upotreba:\n  node tools/aktiviraj.mjs KOD-TELEFONA "ime majstora"\n  node tools/aktiviraj.mjs --novi-kljuc');
