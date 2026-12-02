// Sestaví e-mail z MJML zdroje.
//
// Použití:
//   node build.mjs <cesta/email.mjml>
//       náhled: obrázky z místní složky obrazky/ vedle zdroje
//   node build.mjs <cesta/email.mjml> --image-base https://verejna.adresa/slozka/ --prefix 2026-12-05_nazev_
//       pro Ecomail: obrázky dostanou veřejnou adresu a předponu názvu; kopie s předponou
//       se připraví do složky nahrat/ vedle zdroje (ty se nahrají do správce souborů Ecomailu)
//
// Vedle zdroje zapíše:
//   <název>.html          hotové HTML (přísná kontrola; chyba sestavení zastaví)
//   <název>.ecomail.json  { name, mjml } – tělo pro POST https://api2.ecomailapp.cz/templates
//
// Pole "mjml" v Ecomailu bere jen strom mj-body, proto se sem výchozí hodnoty z <mj-attributes>
// (mj-all, výchozí hodnoty značek, mj-class) zapisují do každého prvku. Skript Ecomail nevolá.
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
const mjmlModule = require('mjml');
const mjml2html = mjmlModule.default ?? mjmlModule;
const coreModule = require('mjml-core');
const parserModule = require('mjml-parser-xml');
const parseXml = parserModule.default ?? parserModule;

const args = process.argv.slice(2);
if (!args[0]) {
  console.log('Použití: node build.mjs <email.mjml> [--image-base <https://.../>] [--prefix <predpona_>]');
  process.exit(2);
}
const opt = (name) => (args.indexOf(name) > -1 ? args[args.indexOf(name) + 1] : null);
const src = path.resolve(args[0]);
let imageBase = opt('--image-base');
const prefix = opt('--prefix') ?? '';
if (imageBase && !imageBase.endsWith('/')) imageBase += '/';
const dir = path.dirname(src);
const name = path.basename(src, '.mjml');
let source = readFileSync(src, 'utf8').replace(/^﻿/, '');

// Kontrola obrázků, na které zdroj odkazuje
const used = [...source.matchAll(/src="obrazky\/([^"]+)"/g)].map((m) => m[1]);
const missing = used.filter((f) => !existsSync(path.join(dir, 'obrazky', f)));
if (missing.length) {
  console.error('Chybí obrázky ve složce obrazky/: ' + [...new Set(missing)].join(', '));
  process.exit(1);
}
if (imageBase) {
  source = source.replaceAll('src="obrazky/', `src="${imageBase}${prefix}`);
  const up = path.join(dir, 'nahrat');
  mkdirSync(up, { recursive: true });
  for (const f of new Set(used)) copyFileSync(path.join(dir, 'obrazky', f), path.join(up, prefix + f));
}

// 1. HTML
const result = await mjml2html(source, { validationLevel: 'strict', minify: true, filePath: src });
if (result.errors?.length) {
  for (const e of result.errors) console.error(e.formattedMessage ?? e.message);
  process.exit(1);
}
writeFileSync(path.join(dir, `${name}.html`), result.html, 'utf8');
const kb = Buffer.byteLength(result.html, 'utf8') / 1024;

// 2. JSON pro Ecomail
const tree = parseXml(source, { components: coreModule.components, filePath: src });
const head = tree.children.find((n) => n.tagName === 'mj-head');
const body = tree.children.find((n) => n.tagName === 'mj-body');
const defaults = { all: {}, tags: {}, classes: {} };
for (const node of head?.children ?? []) {
  if (node.tagName !== 'mj-attributes') continue;
  for (const d of node.children ?? []) {
    if (d.tagName === 'mj-all') Object.assign(defaults.all, d.attributes);
    else if (d.tagName === 'mj-class') {
      const { name: cls, ...rest } = d.attributes;
      defaults.classes[cls] = rest;
    } else defaults.tags[d.tagName] = { ...defaults.tags[d.tagName], ...d.attributes };
  }
}
const allowed = (tag) => {
  const C = coreModule.components[tag];
  return C?.allowedAttributes ? new Set(Object.keys(C.allowedAttributes)) : null;
};
const notes = new Set();
const clean = (node) => {
  const own = { ...(node.attributes ?? {}) };
  const classNames = (own['mj-class'] ?? '').split(' ').filter(Boolean);
  delete own['mj-class'];
  const ok = allowed(node.tagName);
  const inherit = {};
  for (const [k, v] of Object.entries(defaults.all)) if (!ok || ok.has(k)) inherit[k] = v;
  Object.assign(inherit, defaults.tags[node.tagName]);
  for (const c of classNames) Object.assign(inherit, defaults.classes[c]);
  const out = { tagName: node.tagName, attributes: { ...inherit, ...own } };
  // Ecomail čte padding="0" jako "nezadáno" a doplní vlastních 10px 25px (v Outlooku pak mají
  // bloky různou šířku). Vždy čtyři hodnoty v px.
  for (const k of ['padding', 'inner-padding']) {
    const v = out.attributes[k];
    if (v === undefined) continue;
    const p = String(v).trim().split(/\s+/).map((x) => (x === '0' ? '0px' : x));
    const [t, r = t, b = t, l = r] = p;
    out.attributes[k] = `${t} ${r} ${b} ${l}`;
  }
  if (['mj-image', 'mj-text', 'mj-button', 'mj-divider'].includes(node.tagName) && out.attributes.padding === undefined) {
    out.attributes.padding = '0px 0px 0px 0px';
  }
  // Ecomail při výpočtu šířky sloupců ignoruje boční odsazení sekce a odsazení sloupce.
  const pad = (out.attributes.padding ?? '0px 0px 0px 0px').split(' ');
  if (node.tagName === 'mj-section' && (parseInt(pad[1]) || parseInt(pad[3]))) {
    notes.add('mj-section má boční odsazení – Ecomail ho ignoruje při výpočtu sloupců, Outlook blok roztáhne. Dej ho na prvky uvnitř.');
  }
  if (node.tagName === 'mj-column' && pad.some((x) => parseInt(x))) {
    notes.add('mj-column má odsazení – Ecomail ho zahodí. Dej ho na prvky uvnitř.');
  }
  if (out.attributes['text-transform']) notes.add('text-transform se v editoru Ecomailu ztrácí – piš text rovnou velkými písmeny.');
  if (node.tagName === 'mj-image' && /\.(png)$/i.test(out.attributes.src ?? '') && !/logo/i.test(out.attributes.src)) {
    notes.add(`obrázek ${path.basename(out.attributes.src)} je PNG – fotky ukládej jako JPG bez průhlednosti (tools/obrazky.py).`);
  }
  if (node.children?.length) out.children = node.children.map(clean);
  else if (node.content !== undefined) out.content = node.content.trim();
  return out;
};
const title = head?.children.find((n) => n.tagName === 'mj-title')?.content?.trim() ?? name;
const ecomail = { name: title, mjml: clean(body) };
writeFileSync(path.join(dir, `${name}.ecomail.json`), JSON.stringify(ecomail, null, 2), 'utf8');

// 3. Zpětná kontrola: samotný strom JSON se musí sestavit také
const check = await mjml2html({ tagName: 'mjml', attributes: {}, children: [ecomail.mjml] }, { validationLevel: 'strict' });
if (check.errors?.length) {
  console.error('Strom JSON nejde sestavit:', check.errors.map((e) => e.message));
  process.exit(1);
}

console.log(`HTML: ${kb.toFixed(1)} kB (Gmail zkracuje nad 102 kB)`);
console.log(`Šablona v Ecomailu se bude jmenovat: ${title}`);
console.log(imageBase
  ? `Obrázky: veřejné adresy ${imageBase}${prefix}…; k nahrání ${new Set(used).size} souborů ve složce nahrat/`
  : 'Obrázky: MÍSTNÍ cesty – jen náhled, ne pro Ecomail');
if (!/\*\|UNSUB\|\*/.test(source)) console.log('POZOR: v e-mailu chybí odkaz na odhlášení *|UNSUB|*.');
for (const n of notes) console.log('POZOR: ' + n);
console.log(`Varování MJML: ${result.warnings?.length ?? 0}`);
