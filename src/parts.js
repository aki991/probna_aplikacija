// Katalog delova (HC-Cargo, AS-PL) sa Belcar cenama.
// Podaci se NE nalaze u kodu: učitavaju se iz JSON fajla na telefonu,
// jer su Belcar cene vezane za nalog i ne smeju u javni repozitorijum.

// Grupe delova, redom kao u HC-Cargo katalogu (Alternator Parts).
export const GROUPS = [
  { k: 'reg', label: 'Regulatori', cats: ['Alternator regulators', 'EL Field Regulator'] },
  { k: 'isp', label: 'Diodne ploče i diode', cats: ['Alternator rectifiers', 'Rectifier', 'Alternator rectifier positive diodes', 'Zener Diode'] },
  { k: 'cet', label: 'Četkice', cats: ['Alternator brush sets', 'Carbon-Brush Set', 'Carbon Brush', 'Brush-Spring Set'] },
  { k: 'lez', label: 'Ležajevi', cats: ['Bearings', 'Ball Bearing', 'Bearing covers', 'Bearing Cap', 'Alternator bearing retainer plates'] },
  { k: 'rem', label: 'Remenice', cats: ['Alternator freewheel pulleys', 'Alternator pulleys', 'Pulley', 'Alternator covers for freewheel pulleys'] },
  { k: 'rot', label: 'Rotori i klizni prstenovi', cats: ['Alternator rotors', 'Rotor', 'Alternator slip rings', 'Slip-Ring'] },
  { k: 'sta', label: 'Statori', cats: ['Alternator stators', 'Stator'] },
  { k: 'kuc', label: 'Kućišta i nosači', cats: ['Alternator d.e. brackets', 'Alternator s.r.e. brackets', 'drive end shield', 'Chassis'] },
  { k: 'pok', label: 'Poklopci i izolatori', cats: ['Alternator plastic covers (pvc covers)', 'Protective Cap', 'Cover', 'Alternator insulators', 'Insulator'] },
  { k: 'ven', label: 'Ventilatori', cats: ['Alternator fans', 'Fan Wheel'] },
  { k: 'set', label: 'Setovi za popravku', cats: ['Parts Set', 'Repair Kit'] },
  { k: 'sit', label: 'Šrafovi, podloške, zaptivke', cats: ['Screws', 'Screw', 'Washers', 'Nuts', 'Nut', 'Self-locking nut', 'Spring Lock Washer', 'Spacer', 'Ring', 'Fitting Ring', 'Tolerance Ring', 'Expansion Bushing', 'Alternator mounting bushings', 'Wedge', 'O-rings', 'O-Ring', 'Seal', 'Gaskets', 'Sealing Frame', 'Rubber Plug'] },
  { k: 'ost', label: 'Ostalo', cats: [] },
  { k: 'alt', label: 'Kompletan alternator (zamena)', cats: ['Alternators', 'Alternator'] }
];
const CAT_GROUP = Object.fromEntries(GROUPS.flatMap((g) => g.cats.map((c) => [c.toLowerCase(), g.k])));
export const groupOf = (item) => (item.kind === 'replacement_alternator' ? 'alt' : CAT_GROUP[String(item.cat || '').toLowerCase()] || 'ost');

export const normCode = (s) => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const SRC_LABEL = { 'HC-CARGO': 'HC-Cargo', 'AS-PL': 'AS-PL' };
export const srcLabel = (s) => SRC_LABEL[s] || s;

// "36462" para -> "364,62 din"
export function fmtRsd(minor) {
  if (minor == null || !isFinite(minor)) return '';
  const neg = minor < 0;
  const v = Math.abs(Math.round(minor));
  const din = String(Math.floor(v / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${neg ? '-' : ''}${din},${String(v % 100).padStart(2, '0')} din`;
}

export function fmtDay(iso) {
  const d = new Date(iso);
  if (isNaN(d)) return '';
  return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}.`;
}

// Pretvara JSON fajl u skraćen oblik koji aplikacija čuva.
export function importCatalog(raw) {
  if (!raw || !Array.isArray(raw.alternators) || !Array.isArray(raw.catalogue_items)) {
    throw new Error('fajl nema alternatore i delove (alternators / catalogue_items)');
  }
  const items = {};
  for (const c of raw.catalogue_items) {
    items[c.id] = {
      id: c.id,
      src: c.source_catalogue,
      code: c.catalogue_code,
      trade: c.trade_number || '',
      kind: c.kind,
      cat: c.category || '',
      name: c.name_sr || c.catalogue_code,
      url: c.source_url || '',
      img: c.image_url || '',
      props: (c.technical_properties || []).map((p) => [p.label, p.value]),
      details: c.technical_details_text || '',
      oe: (c.listed_oe_references || []).map((r) => r.code).filter(Boolean),
      bulk: !!c.is_bulk_variant
    };
  }
  const offers = {};
  for (const p of raw.supplier_products || []) {
    const pr = p.price || null;
    offers[p.id] = {
      id: p.id,
      supplier: p.supplier || 'BELCAR',
      sku: p.sku,
      brand: p.brand_as_listed || '',
      name: p.name || '',
      url: p.source_url || '',
      avail: p.availability || '',
      xrefs: p.cross_references || [],
      price: pr && pr.purchase_gross_minor != null ? {
        mp: pr.retail_gross_minor ?? null,
        vp: pr.wholesale_base_net_minor ?? null,
        disc: pr.discount_percent ?? null,
        net: pr.purchase_net_minor ?? null,
        gross: pr.purchase_gross_minor,
        at: pr.captured_at || p.availability_checked_at || ''
      } : null
    };
  }
  const itemOffers = {};
  for (const l of raw.supplier_product_links || []) {
    if (!items[l.catalogue_item_id] || !offers[l.supplier_product_id]) continue;
    const list = (itemOffers[l.catalogue_item_id] ||= []);
    if (!list.some((x) => x.offer === l.supplier_product_id)) {
      list.push({ offer: l.supplier_product_id, exact: !l.requires_variant_confirmation && /exact/.test(l.match_method || ''), ref: l.matched_reference || '' });
    }
  }
  const linksBy = {};
  for (const l of raw.model_item_links || []) {
    if (!items[l.catalogue_item_id]) continue;
    const list = (linksBy[l.alternator_id] ||= []);
    if (!list.some((x) => x.id === l.catalogue_item_id)) list.push({ id: l.catalogue_item_id, rel: l.relation_type });
  }
  const models = raw.alternators.map((a) => ({
    id: a.id,
    maker: a.manufacturer,
    ref: a.manufacturer_reference,
    name: a.display_name || `${a.manufacturer} ${a.manufacturer_reference}`,
    bom: a.hccargo_status || '',
    parts: linksBy[a.id] || []
  }));
  const dates = Object.values(offers).map((o) => o.price && o.price.at).filter(Boolean).sort();
  return {
    v: 1,
    importedAt: new Date().toISOString(),
    capturedAt: dates[dates.length - 1] || raw.capture_date || '',
    models,
    items,
    offers,
    itemOffers
  };
}

// Belcar ponude za deo: prvo tačne šifre, pa moguće zamene; jeftinije prvo.
export function offersFor(cat, itemId) {
  return (cat.itemOffers[itemId] || [])
    .map((x) => ({ ...x, o: cat.offers[x.offer] }))
    .filter((x) => x.o)
    .sort((a, b) => (b.exact - a.exact) || ((a.o.price ? a.o.price.gross : 1e15) - (b.o.price ? b.o.price.gross : 1e15)));
}

// Cena za prikaz u listi: najjeftinija tačna ponuda, inače najjeftinija moguća zamena.
export function priceOf(cat, itemId) {
  const list = offersFor(cat, itemId).filter((x) => x.o.price);
  const exact = list.find((x) => x.exact);
  if (exact) return { type: 'exact', gross: exact.o.price.gross, mp: exact.o.price.mp };
  if (list.length) return { type: 'cand', gross: list[0].o.price.gross, mp: list[0].o.price.mp };
  return null;
}

export function modelStats(cat, m) {
  let parts = 0, priced = 0, alts = 0;
  for (const p of m.parts) {
    const it = cat.items[p.id];
    if (!it) continue;
    if (it.kind === 'replacement_alternator') { alts++; continue; }
    parts++;
    if (priceOf(cat, p.id)) priced++;
  }
  return { parts, priced, alts };
}

const rank = (cat, id) => { const p = priceOf(cat, id); return p ? (p.type === 'exact' ? 2 : 1) : 0; };

// Delovi jednog alternatora, grupisani po GROUPS.
export function groupedParts(cat, m, filter = 'all') {
  const by = {};
  for (const p of m.parts) {
    const it = cat.items[p.id];
    if (!it) continue;
    if (filter === 'priced' && !priceOf(cat, it.id)) continue;
    if ((filter === 'HC-CARGO' || filter === 'AS-PL') && it.src !== filter) continue;
    (by[groupOf(it)] ||= []).push(it);
  }
  return GROUPS.filter((g) => by[g.k]).map((g) => ({
    ...g,
    items: by[g.k].sort((a, b) => (rank(cat, b.id) - rank(cat, a.id)) || (a.bulk - b.bulk) || a.code.localeCompare(b.code))
  }));
}

// Pretraga po broju alternatora, broju dela (HC-Cargo, AS-PL, OE), Belcar šifri ili nazivu.
export function searchCatalog(cat, q) {
  const n = normCode(q);
  const words = String(q).toLowerCase().split(/\s+/).filter((w) => w.length > 1);
  if (!n) return { models: [], items: [] };
  const models = cat.models.filter((m) => normCode(m.ref).includes(n) || normCode(m.name).includes(n));
  const hit = new Set();
  const byOffer = {};
  for (const [itemId, list] of Object.entries(cat.itemOffers)) for (const x of list) (byOffer[x.offer] ||= []).push(itemId);
  for (const o of Object.values(cat.offers)) {
    if (n.length >= 3 && (normCode(o.sku) === n || o.xrefs.some((r) => normCode(r) === n))) (byOffer[o.id] || []).forEach((id) => hit.add(id));
  }
  for (const it of Object.values(cat.items)) {
    const codes = [it.code, it.trade, ...it.oe].map(normCode);
    if (n.length >= 3 && codes.some((c) => c && c.includes(n))) hit.add(it.id);
    else if (words.length && words.every((w) => (it.name + ' ' + it.cat).toLowerCase().includes(w))) hit.add(it.id);
  }
  const items = [...hit].map((id) => cat.items[id]).filter(Boolean)
    .sort((a, b) => (rank(cat, b.id) - rank(cat, a.id)) || a.code.localeCompare(b.code))
    .slice(0, 60);
  return { models, items };
}

// Kojim alternatorima pripada deo.
export const modelsOfItem = (cat, itemId) => cat.models.filter((m) => m.parts.some((p) => p.id === itemId));
