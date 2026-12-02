#!/usr/bin/env bash
# Kontrola počítače pro skill ecomail-kampane (macOS, Linux) a doinstalování toho, co chybí.
#
#   bash priprava.sh               jen kontrola, nic nemění
#   bash priprava.sh --instalovat  doinstaluje Pillow (pip, pro uživatele) a MJML (npm, do tools/);
#                                  Python a Node.js na macOS přes Homebrew, je-li k dispozici
# Poslední řádek: PRIPRAVA: OK / PRIPRAVA: CHYBI <co>
set -u
TOOLS="$(cd "$(dirname "$0")" && pwd)"
INSTALL=0; [ "${1:-}" = "--instalovat" ] && INSTALL=1
MISSING=()
row() { printf '%-8s %-22s %s\n' "$1" "$2" "$3"; }
brew_install() { command -v brew >/dev/null 2>&1 && [ "$INSTALL" = 1 ] && brew install "$1" >/dev/null 2>&1; }

echo "Kontrola počítače pro skill ecomail-kampane"
echo "------------------------------------------------------------"

pyok() { command -v python3 >/dev/null 2>&1 && python3 -c 'import sys; sys.exit(0 if sys.version_info >= (3, 10) else 1)'; }
pyok || brew_install python
if pyok; then row OK Python "$(python3 --version 2>&1)"; else row CHYBI Python "potřeba 3.10+ (python.org, brew install python, apt install python3)"; MISSING+=("Python"); fi

if pyok; then
  python3 -c 'import PIL' 2>/dev/null || { [ "$INSTALL" = 1 ] && python3 -m pip install --user --quiet pillow >/dev/null 2>&1; }
  if python3 -c 'import PIL' 2>/dev/null; then row OK Pillow "$(python3 -c 'import PIL; print(PIL.__version__)')"; else row CHYBI Pillow "python3 -m pip install --user pillow"; MISSING+=("Pillow"); fi
else row - Pillow "až po Pythonu"; MISSING+=("Pillow"); fi

nodeok() { command -v node >/dev/null 2>&1 && [ "$(node -p 'process.versions.node.split(".")[0]')" -ge 20 ]; }
nodeok || brew_install node
if nodeok; then row OK Node.js "$(node --version)"; else row CHYBI Node.js "potřeba 20+ (nodejs.org, brew install node)"; MISSING+=("Node.js"); fi

if { [ ! -f "$TOOLS/node_modules/mjml/package.json" ] || [ ! -f "$TOOLS/node_modules/playwright-core/package.json" ]; } && [ "$INSTALL" = 1 ] && nodeok; then
  (cd "$TOOLS" && npm install --no-audit --no-fund --loglevel=error >/dev/null 2>&1)
fi
if [ -f "$TOOLS/node_modules/mjml/package.json" ]; then row OK MJML "ve složce skillu"; else row CHYBI MJML "npm install ve složce tools"; MISSING+=("MJML"); fi
if [ -f "$TOOLS/node_modules/playwright-core/package.json" ]; then row OK "Ovládání prohlížeče" "playwright-core ve složce skillu"; else row CHYBI "Ovládání prohlížeče" "npm install ve složce tools"; MISSING+=("Ovládání prohlížeče"); fi

B=""
for c in "/Applications/Google Chrome.app" "/Applications/Microsoft Edge.app"; do [ -d "$c" ] && B="$c"; done
for c in google-chrome chromium chromium-browser msedge; do command -v "$c" >/dev/null 2>&1 && B="$c"; done
if [ -n "$B" ]; then row OK "Prohlížeč pro náhled" "$(basename "$B")"; else row POZOR "Prohlížeč pro náhled" "Chrome ani Edge nenalezen – náhled snímkem z jiného prohlížeče"; fi

if [ -n "${ECOMAIL_API_KEY:-}" ]; then row OK "API klíč Ecomailu" "proměnná ECOMAIL_API_KEY je nastavena"; else row CHYBI "API klíč Ecomailu" "nastaví uživatel sám (reference/instalace.md)"; MISSING+=("API klíč"); fi

echo "------------------------------------------------------------"
echo "Nahrávání obrázků používá Chrome nebo Edge, který v počítači je (nic se nestahuje)."
if [ "${#MISSING[@]}" -gt 0 ]; then IFS=,; echo "PRIPRAVA: CHYBI ${MISSING[*]}"; else echo "PRIPRAVA: OK"; fi
