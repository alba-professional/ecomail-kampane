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
import { normalizeTree } from './ecomail_tree.mjs';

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
  if (node.children?.length) out.children = node.children.map(clean);
  else if (node.content !== undefined) out.content = node.content.trim();
  return out;
};
const title = head?.children.find((n) => n.tagName === 'mj-title')?.content?.trim() ?? name;
// odsazení čtyřmi hodnotami, kontrola pastí Ecomailu (ecomail_tree.mjs)
const { tree: normalized, notes } = normalizeTree(clean(body), { fixGutters: false, defaultPad: '0' });
const ecomail = { name: title, mjml: normalized };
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
