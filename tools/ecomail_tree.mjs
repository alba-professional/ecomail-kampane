// Společná úprava stromu MJML (JSON) pro Ecomail. Používá build.mjs i prevod.mjs.
//
// Ecomail sestavuje e-mail starší verzí MJML a liší se v těchto věcech:
//  - padding="0" čte jako "nezadáno" a doplní 10px 25px  → vždy čtyři hodnoty v px
//  - boční odsazení sekce a odsazení sloupce ignoruje při výpočtu šířky sloupců → Outlook blok
//    roztáhne  → přesunout na prvky uvnitř (volba fixGutters)
//  - text-transform se v editoru ztrácí
const ELEMENTS = new Set(['mj-text', 'mj-image', 'mj-button', 'mj-divider', 'mj-social', 'mj-table', 'mj-spacer', 'mj-navbar']);
const HAS_DEFAULT_PAD = new Set(['mj-text', 'mj-image', 'mj-button', 'mj-divider', 'mj-social', 'mj-table']);

export function pad4(v) {
  if (v === undefined || v === null || String(v).trim() === '') return null;
  const p = String(v).trim().split(/\s+/).map((x) => parseFloat(x) || 0);
  const [t, r = t, b = t, l = r] = p;
  return [t, r, b, l];
}
const fmt = (p) => p.map((x) => `${Math.round(x)}px`).join(' ');

/**
 * @param body  uzel mj-body (tagName, attributes, children, content)
 * @param opt   { fixGutters: přesunout boční odsazení sekcí/sloupců na prvky,
 *                defaultPad: odsazení prvku, který ho nemá zadané ('0' pro naše šablony,
 *                            'mjml' = 10px 25px, tedy to, co Ecomail doplní sám – zachová vzhled převáděné šablony) }
 * @returns { tree, notes: string[], stats }
 */
export function normalizeTree(body, opt = {}) {
  const notes = new Set();
  const stats = { sections: 0, images: [], movedGutters: 0, explicitPads: 0 };
  const width = parseInt(body.attributes?.width) || 600;
  const defPad = opt.defaultPad === 'mjml' ? [10, 25, 10, 25] : [0, 0, 0, 0];

  const element = (node, add, avail) => {
    const out = { tagName: node.tagName, attributes: { ...(node.attributes ?? {}) } };
    let p = pad4(out.attributes.padding);
    if (!p) {
      p = HAS_DEFAULT_PAD.has(node.tagName) ? [...defPad] : [0, 0, 0, 0];
      stats.explicitPads++;
    }
    p = [p[0] + add[0], p[1] + add[1], p[2] + add[2], p[3] + add[3]];
    out.attributes.padding = fmt(p);
    if (out.attributes['inner-padding'] !== undefined) out.attributes['inner-padding'] = fmt(pad4(out.attributes['inner-padding']));
    if (out.attributes['text-transform']) notes.add('text-transform se v editoru Ecomailu ztrácí – piš text rovnou velkými písmeny.');
    if (node.tagName === 'mj-image') {
      const src = out.attributes.src ?? '';
      stats.images.push(src);
      const w = parseInt(out.attributes.width);
      const room = Math.floor(avail - p[1] - p[3]);
      if (w && w > room && room > 0) {
        notes.add(`obrázek ${src.split('/').pop()} měl šířku ${w} px, do sloupce se vejde ${room} px – zmenšeno.`);
        out.attributes.width = `${room}px`;
      }
      if (!out.attributes.alt) notes.add(`obrázek ${src.split('/').pop()} nemá popis (alt).`);
      if (/\.png(\?|$)/i.test(src) && !/logo|icon|ikon/i.test(src)) notes.add(`obrázek ${src.split('/').pop()} je PNG – fotky ukládej jako JPG bez průhlednosti (tools/obrazky.py).`);
    }
    if (node.children?.length) out.children = node.children.map((c) => ({ ...c }));
    else if (node.content !== undefined) out.content = String(node.content).trim();
    return out;
  };

  const column = (node, left, right, colWidth) => {
    const out = { tagName: node.tagName, attributes: { ...(node.attributes ?? {}) } };
    const cp = pad4(out.attributes.padding) ?? [0, 0, 0, 0];
    let add = [0, 0, 0, 0];
    if (cp.some(Boolean)) {
      if (opt.fixGutters) {
        add = cp;
        delete out.attributes.padding;
        stats.movedGutters++;
      } else {
        out.attributes.padding = fmt(cp);
        notes.add('mj-column má odsazení – Ecomail ho zahodí. Dej ho na prvky uvnitř.');
      }
    } else if (out.attributes.padding !== undefined) delete out.attributes.padding;
    const kids = node.children ?? [];
    out.children = kids.map((k, i) => {
      if (!ELEMENTS.has(k.tagName)) {
        notes.add(`prvek ${k.tagName} editor Ecomailu nemusí umět – zkontroluj šablonu v editoru.`);
        return k;
      }
      const a = [i === 0 ? add[0] : 0, add[1] + right, i === kids.length - 1 ? add[2] : 0, add[3] + left];
      return element(k, a, colWidth);
    });
    return out;
  };

  const section = (node) => {
    stats.sections++;
    const out = { tagName: node.tagName, attributes: { ...(node.attributes ?? {}) } };
    const sp = pad4(out.attributes.padding) ?? (opt.defaultPad === 'mjml' ? [20, 0, 20, 0] : [0, 0, 0, 0]);
    let left = 0;
    let right = 0;
    if (sp[1] || sp[3]) {
      if (opt.fixGutters) {
        [right, left] = [sp[1], sp[3]];
        sp[1] = 0;
        sp[3] = 0;
        stats.movedGutters++;
      } else notes.add('mj-section má boční odsazení – Ecomail ho ignoruje při výpočtu sloupců, Outlook blok roztáhne. Dej ho na prvky uvnitř.');
    }
    out.attributes.padding = fmt(sp);
    const cols = (node.children ?? []).filter((c) => c.tagName === 'mj-column');
    const other = (node.children ?? []).filter((c) => c.tagName !== 'mj-column');
    for (const o of other) notes.add(`v sekci je ${o.tagName} místo sloupce – editor Ecomailu ho nemusí umět.`);
    const widths = cols.map((c) => {
      const w = c.attributes?.width;
      if (w && String(w).endsWith('%')) return (width * parseFloat(w)) / 100;
      if (w && parseFloat(w)) return parseFloat(w);
      return width / Math.max(1, cols.length);
    });
    let ci = 0;
    out.children = (node.children ?? []).map((c) => {
      if (c.tagName !== 'mj-column') return c;
      const i = ci++;
      return column(c, i === 0 ? left : 0, i === cols.length - 1 ? right : 0, widths[i]);
    });
    return out;
  };

  const tree = { tagName: 'mj-body', attributes: { ...(body.attributes ?? {}) } };
  // komentáře ze zdroje MJML (parser z nich dělá mj-raw) do Ecomailu neposíláme
  const isComment = (n) => n.tagName === 'mj-raw' && /^\s*<!--[\s\S]*-->\s*$/.test(n.content ?? '');
  tree.children = (body.children ?? []).filter((n) => !isComment(n)).map((n) => {
    if (n.tagName === 'mj-section') return section(n);
    if (n.tagName === 'mj-wrapper') {
      notes.add('mj-wrapper editor Ecomailu nemusí umět – zkontroluj šablonu v editoru.');
      return { ...n, children: (n.children ?? []).map((s) => (s.tagName === 'mj-section' ? section(s) : s)) };
    }
    notes.add(`prvek ${n.tagName} přímo v těle e-mailu – editor Ecomailu ho nemusí umět.`);
    return n;
  });
  return { tree, notes: [...notes], stats };
}

/** Najde v libovolném JSON (export z Ecomailu, tělo pro API, čistý strom) uzel s obsahem e-mailu. */
export function findBody(json) {
  const seen = [];
  const walk = (n, trail) => {
    if (!n || typeof n !== 'object') return null;
    if (Array.isArray(n)) {
      for (const x of n) {
        const r = walk(x, trail);
        if (r) return r;
      }
      return null;
    }
    if (n.tagName) seen.push(n.tagName);
    if (n.tagName === 'mj-body' || n.tagName === 'mj-container') return { node: n, trail: [...trail, n.tagName] };
    for (const key of ['mjml', 'children', 'body', 'template', 'data']) {
      if (n[key]) {
        const r = walk(n[key], n.tagName ? [...trail, n.tagName] : trail);
        if (r) return r;
      }
    }
    return null;
  };
  return { ...(walk(json, []) ?? { node: null, trail: [] }), seen };
}
