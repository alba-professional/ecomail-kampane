// Zkontroluje a převede HOTOVOU šablonu do tvaru, který Ecomail přes API přijme a editor otevře.
//
// Použití:
//   node prevod.mjs <sablona.json | sablona.mjml> --vystup <slozka kampaně>/email.ecomail.json
//        [--nazev "Název šablony v Ecomailu"]
//        [--obrazky <slozka s obrázky>] [--image-base https://verejna.adresa/slozka/] [--prefix 2026-12-05_nazev_]
//        [--ponechat-odsazeni]
//
// Co umí přijmout:
//   - export z editoru Ecomailu (Šablony → stáhnout JSON): kořen mj-global-style → mj-container
//   - tělo pro API { name, mjml } nebo čistý strom s kořenem mj-body
//   - zdroj MJML (.mjml) – ten ale raději sestav přes build.mjs
//
// Co udělá:
//   1. kořen převede na mj-body (API přijme i jiný kořen bez chyby, ale editor pak šablonu
//      neotevře: "Část obsahu byla odstraněna" a po uložení by obsah zmizel)
//   2. odsazení zapíše čtyřmi hodnotami v px a boční odsazení sekcí/sloupců přesune na prvky
//      (--ponechat-odsazeni to vypne); prvek bez zadaného odsazení dostane 10px 25px, tedy to,
//      co mu Ecomail dával dosud – vzhled se nemění
//   3. vypíše obrázky: které jsou místní a je třeba je nahrát; s --image-base a --prefix přepíše
//      jejich adresy a připraví kopie do složky nahrat/ vedle výstupu
//   4. zkusí strom sestavit místním MJML a vypíše, co by mohl editor odmítnout
// Původní soubor nemění. Poslední řádek: PREVOD: OK / PREVOD: POZOR / PREVOD: CHYBA.
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { findBody, normalizeTree } from './ecomail_tree.mjs';

const require = createRequire(import.meta.url);
const args = process.argv.slice(2);
const opt = (name) => (args.indexOf(name) > -1 ? args[args.indexOf(name) + 1] : null);
if (!args[0] || !opt('--vystup')) {
  console.log('Použití: node prevod.mjs <sablona.json|.mjml> --vystup <email.ecomail.json> [--nazev "…"] [--obrazky <slozka>] [--image-base <url/>] [--prefix <predpona_>] [--ponechat-odsazeni]');
  process.exit(2);
}
const src = path.resolve(args[0]);
const out = path.resolve(opt('--vystup'));
let imageBase = opt('--image-base');
if (imageBase && !imageBase.endsWith('/')) imageBase += '/';
const prefix = opt('--prefix') ?? '';
const imgDir = opt('--obrazky') ? path.resolve(opt('--obrazky')) : path.join(path.dirname(src), 'obrazky');

let json;
let name = opt('--nazev');
const raw = readFileSync(src, 'utf8').replace(/^﻿/, '');
if (src.toLowerCase().endsWith('.mjml')) {
  const core = require('mjml-core');
  const parse = require('mjml-parser-xml');
  json = (parse.default ?? parse)(raw, { components: core.components, filePath: src });
  console.log('POZOR: zdroj MJML – výchozí hodnoty z <mj-attributes> umí rozepsat jen build.mjs. Použij raději ten.');
} else {
  try {
    json = JSON.parse(raw);
  } catch (e) {
    console.error(`Soubor není platný JSON: ${e.message}`);
    console.log('PREVOD: CHYBA');
    process.exit(1);
  }
}
name ??= json.name ?? path.basename(src).replace(/\.(ecomail\.)?(json|mjml)$/i, '');

const found = findBody(json);
if (!found.node) {
  console.error(`V souboru není obsah e-mailu (hledám mj-body nebo mj-container). Nalezené značky: ${[...new Set(found.seen)].slice(0, 12).join(', ') || 'žádné'}`);
  console.log('PREVOD: CHYBA');
  process.exit(1);
}
console.log(`Původní kořen: ${found.trail.join(' → ')}`);
if (found.node.tagName !== 'mj-body' || found.trail.length > 1) console.log('Převedeno na kořen mj-body (jinak by editor šablonu neotevřel).');
const body = { tagName: 'mj-body', attributes: { ...(found.node.attributes ?? {}) }, children: found.node.children ?? [] };

const { tree, notes, stats } = normalizeTree(body, { fixGutters: !args.includes('--ponechat-odsazeni'), defaultPad: 'mjml' });

// Obrázky
const local = [];
const remote = [];
const rewrite = (node) => {
  if (node.tagName === 'mj-image' && node.attributes?.src) {
    const s = node.attributes.src;
    if (/^https?:\/\//i.test(s)) remote.push(s);
    else {
      const file = path.basename(s.replace(/\\/g, '/'));
      local.push(file);
      if (imageBase) node.attributes.src = imageBase + prefix + file;
    }
  }
  for (const c of node.children ?? []) rewrite(c);
};
rewrite(tree);
const missing = [...new Set(local)].filter((f) => !existsSync(path.join(imgDir, f)));
if (imageBase && local.length) {
  const up = path.join(path.dirname(out), 'nahrat');
  mkdirSync(up, { recursive: true });
  for (const f of new Set(local)) if (existsSync(path.join(imgDir, f))) copyFileSync(path.join(imgDir, f), path.join(up, prefix + f));
}

mkdirSync(path.dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify({ name, mjml: tree }, null, 2), 'utf8');

// Zkouška sestavení místním MJML (mírná: Ecomail zná i vlastní atributy)
let buildProblems = [];
try {
  const mjmlModule = require('mjml');
  const mjml2html = mjmlModule.default ?? mjmlModule;
  const res = await mjml2html({ tagName: 'mjml', attributes: {}, children: [tree] }, { validationLevel: 'soft' });
  buildProblems = (res.errors ?? []).map((e) => e.message ?? String(e));
  writeFileSync(out.replace(/\.ecomail\.json$|\.json$/i, '') + '.nahled.html', res.html, 'utf8');
} catch (e) {
  buildProblems = [`sestavení selhalo: ${e.message}`];
}

console.log(`Šablona: „${name}“, sekcí ${stats.sections}, obrázků ${stats.images.length} (už na veřejné adrese ${remote.length}, místních ${new Set(local).size})`);
if (stats.movedGutters) console.log(`Odsazení: ${stats.movedGutters}× přesunuto ze sekce/sloupce na prvky (Ecomail by ho ignoroval).`);
if (stats.explicitPads) console.log(`Odsazení: ${stats.explicitPads} prvků ho nemělo zadané – zapsáno 10px 25px, jak je Ecomail vykresloval dosud.`);
for (const s of remote.filter((u) => u.startsWith('http://'))) console.log(`POZOR: obrázek přes http (ne https): ${s}`);
if (new Set(local).size) {
  console.log(imageBase
    ? `Obrázky k nahrání do Ecomailu: ${new Set(local).size} ve složce nahrat/ (předpona ${prefix || '—'})`
    : `Místní obrázky (${new Set(local).size}): ${[...new Set(local)].join(', ')} → spusť znovu s --image-base a --prefix`);
}
if (missing.length) console.log(`CHYBA: obrázky nejsou ve složce ${imgDir}: ${missing.join(', ')}`);
const text = JSON.stringify(tree);
if (!/\*\|UNSUB\|\*/.test(text)) console.log('POZOR: v šabloně chybí odkaz na odhlášení *|UNSUB|*.');
for (const n of notes) console.log('POZOR: ' + n);
for (const p of buildProblems.slice(0, 12)) console.log('POZOR (MJML): ' + p);
console.log(`Výstup: ${out}`);
console.log('Dál: ecomail_push.mjs template <výstup> a pak VŽDY ecomail_prohlizec.mjs overit <id> – jen editor ukáže, že šablona jde upravovat.');
console.log(missing.length ? 'PREVOD: CHYBA' : (notes.length || buildProblems.length || (new Set(local).size && !imageBase)) ? 'PREVOD: POZOR' : 'PREVOD: OK');
