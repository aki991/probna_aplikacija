// Licenca: aplikacija radi samo na telefonu za koji je izdat aktivacioni kod.
// Kod telefona = skraćeni otisak Android ID-a. Aktivacioni kod = ECDSA potpis
// koda telefona; pravi se alatom tools/aktiviraj.mjs sa privatnim ključem koji
// nije u projektu. Ovde je samo javni ključ, kojim se potpis proverava.

const PUBLIC_KEY = { kty: 'EC', crv: 'P-256', x: 'jOG3jVEOYQJ6M610zoVbhwf4VKCgM-HBNHPOBGgZa3I', y: 'jzHImvaGSe5CBb3HchK--1R5kltW6maLTa6d8c4juv4' };
const SALT = 'radionica-telefon-v1|';
const B32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // bez I, L, O, U

export const normDevice = (s) => String(s ?? '').toUpperCase().replace(/[^0-9A-Z]/g, '');
export const prettyDevice = (s) => { const d = normDevice(s); return d.length === 8 ? d.slice(0, 4) + '-' + d.slice(4) : d; };

export async function deviceCode(rawId) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(SALT + rawId)));
  let bits = 0, val = 0, out = '';
  for (const b of h) {
    val = (val << 8) | b; bits += 8;
    while (bits >= 5 && out.length < 8) { out += B32[(val >>> (bits - 5)) & 31]; bits -= 5; }
    if (out.length >= 8) break;
  }
  return prettyDevice(out);
}

function fromB64url(s) {
  const t = s.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(t + '='.repeat((4 - (t.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

export async function verifyActivation(device, activation) {
  try {
    const code = String(activation ?? '').replace(/\s+/g, '');
    if (!code.startsWith('R1-')) return false;
    const sig = fromB64url(code.slice(3));
    if (sig.length !== 64) return false;
    const key = await crypto.subtle.importKey('jwk', PUBLIC_KEY, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    return await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, sig, new TextEncoder().encode('radionica|1|' + normDevice(device)));
  } catch {
    return false;
  }
}
