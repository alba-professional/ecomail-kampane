# Kontrola počítače pro skill ecomail-kampane (Windows) a doinstalování toho, co chybí.
#
#   powershell -NoProfile -ExecutionPolicy Bypass -File priprava.ps1               jen kontrola, nic nemění
#   powershell -NoProfile -ExecutionPolicy Bypass -File priprava.ps1 -Instalovat   doinstaluje chybějící
#
# Co instaluje (-Instalovat), vždy jen pro přihlášeného uživatele, bez práv správce:
#   Python 3.12 a Node.js LTS přes winget (oficiální balíčky), Pillow přes pip, MJML a playwright-core
#   přes npm do složky tools/ tohoto skillu. Nic jiného. Prohlížeč nestahuje (používá Edge nebo Chrome,
#   který v počítači je), Outlook ani API klíč neinstaluje a nenastavuje.
# Poslední řádek výpisu: PRIPRAVA: OK / PRIPRAVA: CHYBI <co> / PRIPRAVA: RESTART (zavřít a otevřít Claude).
param([switch]$Instalovat)
$ErrorActionPreference = 'Continue'
$tools = $PSScriptRoot
$chybi = New-Object System.Collections.Generic.List[string]
$restart = $false

function Write-Row([string]$stav, [string]$co, [string]$pozn) { Write-Output ("{0,-8} {1,-22} {2}" -f $stav, $co, $pozn) }
function Update-Path {
  $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')
}
function Get-PythonCmd {
  foreach ($c in @('python', 'py')) {
    $cmd = Get-Command $c -ErrorAction SilentlyContinue
    if (-not $cmd) { continue }
    if ($cmd.Source -like '*WindowsApps*' -and $c -eq 'python') {
      # zástupce Microsoft Store: existuje, ale Python nainstalovaný není
      $v = (& $c --version 2>$null | Out-String).Trim()
      if ($v -notmatch '^Python 3\.') { continue }
    }
    $v = (& $c --version 2>$null | Out-String).Trim()
    if ($v -match '^Python 3\.(\d+)') { return @{ cmd = $c; verze = $v; minor = [int]$Matches[1] } }
  }
  return $null
}
function Install-Winget([string]$id, [string]$nazev) {
  if (-not (Get-Command winget -ErrorAction SilentlyContinue)) {
    Write-Row 'NELZE' $nazev 'chybí winget – nainstaluj ručně z oficiálního webu'
    return $false
  }
  Write-Output "Instaluji $nazev ($id) ..."
  winget install --id $id -e --scope user --silent --accept-package-agreements --accept-source-agreements | Out-Null
  if ($LASTEXITCODE -ne 0) {
    winget install --id $id -e --silent --accept-package-agreements --accept-source-agreements | Out-Null
  }
  Update-Path
  return ($LASTEXITCODE -eq 0)
}

Write-Output "Kontrola počítače pro skill ecomail-kampane"
Write-Output ("-" * 60)

# 1. Python
$py = Get-PythonCmd
if (-not $py -or $py.minor -lt 10) {
  if ($Instalovat) {
    if (Install-Winget 'Python.Python.3.12' 'Python 3.12') { $restart = $true; $py = Get-PythonCmd }
  }
}
if ($py -and $py.minor -ge 10) { Write-Row 'OK' 'Python' $py.verze }
elseif ($py) { Write-Row 'STARY' 'Python' "$($py.verze) – potřeba 3.10 nebo novější"; $chybi.Add('Python') }
else { Write-Row 'CHYBI' 'Python' 'potřeba 3.10 nebo novější'; $chybi.Add('Python') }

# 2. Pillow
if ($py -and $py.minor -ge 10) {
  $pil = (& $py.cmd -c "import PIL; print(PIL.__version__)" 2>$null | Out-String).Trim()
  if (-not $pil -and $Instalovat) {
    Write-Output 'Instaluji Pillow ...'
    & $py.cmd -m pip install --user --quiet --disable-pip-version-check pillow | Out-Null
    $pil = (& $py.cmd -c "import PIL; print(PIL.__version__)" 2>$null | Out-String).Trim()
  }
  if ($pil) { Write-Row 'OK' 'Pillow' $pil } else { Write-Row 'CHYBI' 'Pillow' 'knihovna Pythonu pro obrázky'; $chybi.Add('Pillow') }
} else { Write-Row '-' 'Pillow' 'až po Pythonu'; $chybi.Add('Pillow') }

# 3. Node.js
function Get-NodeMajor {
  if (-not (Get-Command node -ErrorAction SilentlyContinue)) { return 0 }
  $v = (& node --version 2>$null | Out-String).Trim()
  if ($v -match '^v(\d+)') { return [int]$Matches[1] }
  return 0
}
$node = Get-NodeMajor
if ($node -lt 20 -and $Instalovat) {
  if (Install-Winget 'OpenJS.NodeJS.LTS' 'Node.js LTS') { $restart = $true; $node = Get-NodeMajor }
}
if ($node -ge 20) { Write-Row 'OK' 'Node.js' ("v" + $node) }
elseif ($node -gt 0) { Write-Row 'STARY' 'Node.js' "v$node – potřeba 20 nebo novější"; $chybi.Add('Node.js') }
else { Write-Row 'CHYBI' 'Node.js' 'potřeba 20 nebo novější'; $chybi.Add('Node.js') }

# 4. MJML ve složce skillu
$mjml = Test-Path (Join-Path $tools 'node_modules\mjml\package.json')
if (-not $mjml -and $Instalovat -and $node -ge 20) {
  Write-Output 'Instaluji MJML do složky skillu ...'
  Push-Location $tools
  npm install --no-audit --no-fund --loglevel=error | Out-Null
  Pop-Location
  $mjml = Test-Path (Join-Path $tools 'node_modules\mjml\package.json')
}
if ($mjml) { Write-Row 'OK' 'MJML' 've složce skillu' } else { Write-Row 'CHYBI' 'MJML' 'npm install ve složce tools'; $chybi.Add('MJML') }

# 4b. Knihovna pro ovládání prohlížeče (nahrávání obrázků do Ecomailu); prohlížeč sama nestahuje
$pw = Test-Path (Join-Path $tools 'node_modules\playwright-core\package.json')
if (-not $pw -and $Instalovat -and $node -ge 20) {
  Write-Output 'Instaluji knihovnu pro ovládání prohlížeče ...'
  Push-Location $tools
  npm install --no-audit --no-fund --loglevel=error | Out-Null
  Pop-Location
  $pw = Test-Path (Join-Path $tools 'node_modules\playwright-core\package.json')
}
if ($pw) { Write-Row 'OK' 'Ovládání prohlížeče' 'playwright-core ve složce skillu' } else { Write-Row 'CHYBI' 'Ovládání prohlížeče' 'npm install ve složce tools'; $chybi.Add('Ovládání prohlížeče') }

# 5. Prohlížeč pro náhled (neinstaluje se)
$browser = @(
  "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Google\Chrome\Application\chrome.exe", "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe"
) | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
if ($browser) { Write-Row 'OK' 'Prohlížeč' ((Split-Path $browser -Leaf) + ' – náhledy a nahrávání obrázků') }
else { Write-Row 'CHYBI' 'Prohlížeč' 'Edge ani Chrome nenalezen – potřeba pro nahrávání obrázků (Edge je součást Windows)'; $chybi.Add('Prohlížeč') }

# 6. API klíč (jen zda je nastaven; hodnota se nečte ani nevypisuje)
$key = [Environment]::GetEnvironmentVariable('ECOMAIL_API_KEY', 'User')
if (-not $key) { $key = $env:ECOMAIL_API_KEY }
if ($key) { Write-Row 'OK' 'API klíč Ecomailu' 'proměnná ECOMAIL_API_KEY je nastavena' }
else { Write-Row 'CHYBI' 'API klíč Ecomailu' 'uživatel ho vloží přes tools\nastav_klic.ps1 (SKILL.md, API klíč)'; $chybi.Add('API klíč') }
$key = $null

# 7. Klasický Outlook (volitelné)
$outlook = Test-Path 'Registry::HKEY_CLASSES_ROOT\Outlook.Application'
if ($outlook) { Write-Row 'OK' 'Outlook (volitelné)' 'doručený test půjde přečíst automaticky' }
else { Write-Row 'NENI' 'Outlook (volitelné)' 'doručený test zkontroluje uživatel snímkem obrazovky' }

Write-Output ("-" * 60)
if ($restart) { Write-Output 'PRIPRAVA: RESTART' }
elseif ($chybi.Count) { Write-Output ('PRIPRAVA: CHYBI ' + ($chybi -join ', ')) }
else { Write-Output 'PRIPRAVA: OK' }
