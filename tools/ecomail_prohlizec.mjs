// Dělá v Ecomailu to, co API neumí: nahraje obrázky do správce souborů a ověří, že šablona
// jde otevřít v editoru. Ovládá Edge nebo Chrome, který v počítači už je (nic nestahuje),
// ve vlastním profilu jen pro tento skill – uživatel se v něm do Ecomailu přihlásí jednou.
//
// Použití:
//   node ecomail_prohlizec.mjs prihlasit --ucet <ucet>
//       otevře okno Ecomailu; uživatel se přihlásí; přihlášení zůstane pro příště
//   node ecomail_prohlizec.mjs nahrat <slozka nahrat/> --ucet <ucet> --sablona <id> [--image-base <url/>]
//       nahraje všechny obrázky ze složky do správce souborů (přes editor šablony <id>, kterou NEULOŽÍ)
//       a s --image-base ověří, že jsou na veřejné adrese
//   node ecomail_prohlizec.mjs overit <id šablony> --ucet <ucet> [--snimek <soubor.png>]
//       otevře šablonu v editoru a zjistí, jestli ji editor načetl celou
//
// <ucet> = začátek adresy aplikace https://<ucet>.ecomailapp.cz (nastaveni.json → ucet).
// Heslo skript nezná a nezadává. Šablonu nikdy neukládá. Poslední řádek výpisu je VYSLEDEK: …
//   VYSLEDEK: OK | VYSLEDEK: PRIHLASENI (uživatel se nepřihlásil včas) | VYSLEDEK: CHYBA <co>
import { existsSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const args = process.argv.slice(2);
const cmd = args[0];
const opt = (name) => (args.indexOf(name) > -1 ? args[args.indexOf(name) + 1] : null);
const ucet = opt('--ucet');
if (!['prihlasit', 'nahrat', 'overit'].includes(cmd) || !ucet) {
  console.log('Použití: node ecomail_prohlizec.mjs prihlasit|nahrat <slozka>|overit <id> --ucet <ucet> [--sablona <id>] [--image-base <url/>] [--snimek <png>]');
  process.exit(2);
}
const base = `https://${ucet}.ecomailapp.cz`;
const profile = path.join(process.env.LOCALAPPDATA ?? path.join(os.homedir(), '.local', 'share'), 'ecomail-kampane', 'prohlizec');
mkdirSync(profile, { recursive: true });
const LOGIN_WAIT_MS = (Number(opt('--cekat')) || 300) * 1000;

let chromium;
try {
  ({ chromium } = await import('playwright-core'));
} catch {
  console.log('Chybí knihovna playwright-core: spusť kontrolu počítače (priprava.ps1 -Instalovat) nebo npm install ve složce tools.');
  console.log('VYSLEDEK: CHYBA chybí playwright-core');
  process.exit(1);
}

async function launch() {
  // Výchozí pořadí: Edge (je v každých Windows, nic se nestahuje), Chrome, Chromium od Playwrightu
  // (jen když ho někdo nainstaloval: npx playwright install chromium). Volba --prohlizec edge|chrome|chromium.
  const want = { edge: ['msedge'], chrome: ['chrome'], chromium: [undefined] }[opt('--prohlizec') ?? ''] ?? ['msedge', 'chrome', undefined];
  let last;
  for (const channel of want) {
    try {
      return await chromium.launchPersistentContext(profile, { ...(channel ? { channel } : {}), headless: false, viewport: { width: 1400, height: 900 }, args: ['--no-first-run', '--no-default-browser-check'] });
    } catch (e) {
      last = e;
    }
  }
  console.log(`Nepodařilo se spustit Edge, Chrome ani Chromium: ${String(last?.message ?? last).split('\n')[0]}`);
  console.log('Je-li okno prohlížeče skillu už otevřené, zavři ho a spusť příkaz znovu.');
  console.log('VYSLEDEK: CHYBA prohlížeč nejde spustit');
  process.exit(1);
}

const onLogin = (page) => /\/(auth|login|prihlaseni)/i.test(new URL(page.url()).pathname) || !page.url().startsWith(base);

async function openSignedIn(page, url) {
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(2500);
  if (!onLogin(page)) return true;
  console.log(`PRIHLASENI: v otevřeném okně prohlížeče se přihlaste do Ecomailu (${base}). Čekám ${LOGIN_WAIT_MS / 60000} minut.`);
  const end = Date.now() + LOGIN_WAIT_MS;
  while (Date.now() < end) {
    await page.waitForTimeout(2000);
    if (!onLogin(page)) {
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {});
      await page.waitForTimeout(2500);
      if (!onLogin(page)) return true;
    }
  }
  return false;
}

// Editor (Topol) běží ve vnořeném rámu z jiné domény – hledáme ve všech rámech.
async function inFrames(page, fn, timeoutMs = 45000) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    for (const frame of page.frames()) {
      try {
        const r = await fn(frame);
        if (r) return r;
      } catch { /* rám se mezitím změnil */ }
    }
    await page.waitForTimeout(700);
  }
  return null;
}
const visible = async (loc) => ((await loc.count()) && (await loc.first().isVisible()) ? loc.first() : null);

async function editorState(page) {
  let best = { images: 0, textLen: 0, removed: false };
  for (const frame of page.frames()) {
    try {
      const s = await frame.evaluate(() => ({
        images: [...document.querySelectorAll('img')].filter((i) => i.naturalWidth > 40).length,
        textLen: (document.body?.innerText ?? '').length,
        removed: /byla odstraněna|was removed|has been removed/i.test(document.body?.innerText ?? ''),
      }));
      best = { images: Math.max(best.images, s.images), textLen: Math.max(best.textLen, s.textLen), removed: best.removed || s.removed };
    } catch { /* nepřístupný rám */ }
  }
  return best;
}

const ctx = await launch();
const page = ctx.pages()[0] ?? (await ctx.newPage());
let result = 'CHYBA neznámá';
try {
  if (cmd === 'prihlasit') {
    result = (await openSignedIn(page, `${base}/`)) ? 'OK' : 'PRIHLASENI';
    if (result === 'OK') console.log('Přihlášení je uložené v profilu prohlížeče skillu.');
  } else if (cmd === 'overit') {
    const id = args[1];
    if (!(await openSignedIn(page, `${base}/templates/${id}/editor-new`))) result = 'PRIHLASENI';
    else {
      await inFrames(page, async (f) => visible(f.locator('img')), 40000);
      await page.waitForTimeout(4000);
      const s = await editorState(page);
      const shot = opt('--snimek');
      if (shot) await page.screenshot({ path: path.resolve(shot) }).catch(() => {});
      console.log(`Editor: obrázků ${s.images}, znaků textu ${s.textLen}${s.removed ? ', hlášení „Část obsahu byla odstraněna“' : ''}`);
      if (s.removed) result = 'CHYBA editor část obsahu odstranil – šablona má špatný tvar (kořen musí být mj-body; převeď přes prevod.mjs). NEUKLÁDAT.';
      else if (s.textLen < 40 && s.images === 0) result = 'CHYBA editor ukázal prázdnou šablonu';
      else result = 'OK';
    }
  } else {
    const dir = path.resolve(args[1] ?? '');
    const sablona = opt('--sablona');
    if (!existsSync(dir) || !sablona) throw new Error('zadej složku s obrázky a --sablona <id pomocné šablony>');
    const files = readdirSync(dir).filter((f) => /\.(jpe?g|png|gif)$/i.test(f) && statSync(path.join(dir, f)).isFile()).map((f) => path.join(dir, f));
    if (!files.length) throw new Error(`ve složce ${dir} nejsou obrázky`);
    if (!(await openSignedIn(page, `${base}/templates/${sablona}/editor-new`))) result = 'PRIHLASENI';
    else {
      const img = await inFrames(page, async (f) => visible(f.locator('img')), 60000);
      if (!img) throw new Error('v editoru se nenačetl žádný obrázek (šablona musí obsahovat aspoň jeden blok s obrázkem)');
      await img.click();
      const zmenit = await inFrames(page, async (f) => visible(f.getByRole('button', { name: /^(Změnit|Change)$/ })), 20000);
      if (!zmenit) throw new Error('nenašlo se tlačítko „Změnit“ u obrázku (Ecomail mohl změnit editor)');
      await zmenit.click();
      const pridat = await inFrames(page, async (f) => visible(f.getByRole('button', { name: /Přidat soubor|Add file|Upload/ })), 30000);
      if (!pridat) throw new Error('neotevřel se správce souborů (tlačítko „Přidat soubor“)');
      const [chooser] = await Promise.all([page.waitForEvent('filechooser', { timeout: 30000 }), pridat.click()]);
      await chooser.setFiles(files);
      console.log(`Nahrávám ${files.length} souborů…`);
      await page.waitForTimeout(Math.min(60000, 6000 + files.length * 1500));
      result = 'OK';
      const imageBase = opt('--image-base');
      if (imageBase) {
        const baseUrl = imageBase.endsWith('/') ? imageBase : imageBase + '/';
        let missing = files.map((f) => path.basename(f));
        for (let attempt = 0; attempt < 6 && missing.length; attempt++) {
          const still = [];
          for (const f of missing) {
            const r = await fetch(baseUrl + encodeURIComponent(f), { method: 'HEAD' }).catch(() => null);
            if (!r || r.status !== 200) still.push(f);
          }
          missing = still;
          if (missing.length) await page.waitForTimeout(5000);
        }
        console.log(`Na veřejné adrese: ${files.length - missing.length} z ${files.length}`);
        if (missing.length) result = `CHYBA nenahrálo se: ${missing.join(', ')}`;
      } else console.log('Bez --image-base nejde ověřit, že obrázky jsou na veřejné adrese.');
    }
  }
} catch (e) {
  result = `CHYBA ${String(e.message ?? e).split('\n')[0]}`;
}
await ctx.close().catch(() => {});
console.log(`VYSLEDEK: ${result}`);
process.exit(result === 'OK' ? 0 : 1);
