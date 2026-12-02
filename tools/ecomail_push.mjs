// Push prepared content to Ecomail. Deliberately limited: it can read lists and templates,
// create a template, create or update a DRAFT campaign and send a TEST e-mail.
// It has no command that sends a campaign to recipients and none that touches contacts.
//
// The API key is read from the environment variable ECOMAIL_API_KEY (process, or the Windows
// user-level variable). It is never printed and must never be written into a file.
//
// Usage:
//   node ecomail_push.mjs lists
//   node ecomail_push.mjs templates
//   node ecomail_push.mjs template <file.ecomail.json>           -> creates a template (editable in the drag & drop editor)
//   node ecomail_push.mjs draft <template_id> <list_id> "<title>" "<subject>" ["<preheader>"]
//   node ecomail_push.mjs test <campaign_id> <email> [<email> ...]   (max 5)
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const BASE = 'https://api2.ecomailapp.cz';

function apiKey() {
  if (process.env.ECOMAIL_API_KEY) return process.env.ECOMAIL_API_KEY.trim();
  if (process.platform === 'win32') {
    try {
      const out = execFileSync('reg', ['query', 'HKCU\\Environment', '/v', 'ECOMAIL_API_KEY'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
      const m = out.match(/ECOMAIL_API_KEY\s+REG_\w+\s+(\S+)/);
      if (m) return m[1].trim();
    } catch { /* not set */ }
  }
  console.error('ECOMAIL_API_KEY is not set.');
  process.exit(2);
}

async function call(method, path, body) {
  const res = await fetch(BASE + path, {
    method,
    headers: { key: apiKey(), 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch { data = text; }
  if (!res.ok) {
    console.error(`HTTP ${res.status}`, typeof data === 'string' ? data.slice(0, 500) : JSON.stringify(data).slice(0, 800));
    process.exit(1);
  }
  return data;
}

const [cmd, ...a] = process.argv.slice(2);
switch (cmd) {
  case 'lists': {
    const lists = await call('GET', '/lists');
    for (const l of lists) console.log(`${l.id}\t${l.name}\t${l.from_name ?? ''} <${l.from_email ?? ''}>`);
    break;
  }
  case 'templates': {
    const res = await call('GET', '/templates' + (a[0] ? `?page=${a[0]}` : ''));
    const t = Array.isArray(res) ? res : (res.templates ?? res.data ?? []);
    if (!Array.isArray(res)) console.log(`page ${res.current_page ?? '?'} of ${res.last_page ?? '?'}, total ${res.total ?? '?'} (keys: ${Object.keys(res).join(', ')})`);
    for (const x of t) console.log(`${x.id}\t${x.name}\t${x.updated_at}\t${(x.html ?? '').length} chars`);
    break;
  }
  case 'get': {
    // node ecomail_push.mjs get <template_id> [save_html_path]
    const t = await call('GET', `/templates/${a[0]}`);
    for (const [k, v] of Object.entries(t)) {
      const s = typeof v === 'string' ? v : JSON.stringify(v);
      console.log(`${k}: ${s === undefined ? '' : s.length > 120 ? `${s.slice(0, 120)}… (${s.length} chars)` : s}`);
    }
    if (a[1] && t.html) (await import('node:fs')).writeFileSync(a[1], t.html, 'utf8');
    break;
  }
  case 'template': {
    const body = JSON.parse(readFileSync(a[0], 'utf8'));
    const t = await call('POST', '/templates', body);
    console.log(`Template created: id ${t.id}, name "${t.name}", html ${(t.html ?? '').length} chars`);
    break;
  }
  case 'draft': {
    const [templateId, listId, title, subject, preheader] = a;
    const c = await call('POST', '/campaigns', { title, subject, recepient_lists: [Number(listId)] });
    const u = await call('PUT', `/campaigns/${c.id}`, { title, template_id: Number(templateId), ...(preheader ? { preheader } : {}) });
    console.log(`Draft campaign: id ${c.id}, status ${u.status ?? 'draft'}, preview ${u.archive_url ?? c.archive_url ?? '-'}`);
    break;
  }
  case 'retemplate': {
    // node ecomail_push.mjs retemplate <campaign_id> "<title>" <template_id>   (draft campaigns only)
    const [campaignId, title, templateId] = a;
    const u = await call('PUT', `/campaigns/${campaignId}`, { title, template_id: Number(templateId) });
    console.log(`Campaign ${u.id}: now uses a copy of template ${templateId} (campaign template ${u.template_id})`);
    break;
  }
  case 'sender': {
    // node ecomail_push.mjs sender <campaign_id> "<title>" "<from_name>" <from_email> [reply_to]
    const [campaignId, title, fromName, fromEmail, replyTo] = a;
    const u = await call('PUT', `/campaigns/${campaignId}`, { title, from_name: fromName, from_email: fromEmail, reply_to: replyTo ?? fromEmail });
    console.log(`Campaign ${u.id}: from "${u.from_name}" <${u.from_email}>, subject "${u.subject}", status ${u.status ?? '-'}`);
    break;
  }
  case 'test': {
    // node ecomail_push.mjs test <campaign_id> <email...> [TAG=value ...]   e.g. VOKATIV=Jaroslave
    const [campaignId, ...rest] = a;
    const emails = rest.filter((x) => !/^[A-Z_0-9]+=/.test(x));
    const merge = Object.fromEntries(rest.filter((x) => /^[A-Z_0-9]+=/.test(x)).map((x) => [x.slice(0, x.indexOf('=')), x.slice(x.indexOf('=') + 1)]));
    const r = await call('POST', `/campaigns/${campaignId}/send-test`, { emails, ...(Object.keys(merge).length ? { merge } : {}) });
    console.log(`Test sent to ${r.sent_emails_count} address(es).`);
    break;
  }
  default:
    console.log([
      'Příkazy (API klíč jen z proměnné prostředí ECOMAIL_API_KEY):',
      '  lists                                   seznamy kontaktů (id, název, odesílatel)',
      '  templates [strana]                      šablony v účtu',
      '  get <id_šablony> [soubor.html]          šablona; uloží HTML, jak ho sestavil Ecomail',
      '  template <soubor.ecomail.json>          vytvoří šablonu (upravitelnou v editoru)',
      '  draft <id_šablony> <id_seznamu> "<název>" "<předmět>" ["<preheader>"]   KONCEPT kampaně',
      '  sender <id_kampaně> "<název>" "<jméno odesílatele>" <e-mail> [odpovědět na]',
      '  retemplate <id_kampaně> "<název>" <id_šablony>      vymění šablonu v konceptu',
      '  test <id_kampaně> <e-mail...> [TAG=hodnota...]      testovací e-mail (max 5 adres), např. VOKATIV=Jano',
      'Záměrně chybí: odeslání kampaně příjemcům a práce s kontakty.',
    ].join('\n'));
}
