# Uloží API klíč Ecomailu do proměnné prostředí uživatele ECOMAIL_API_KEY.
#
# Spouští UŽIVATEL ve svém terminálu (ne Claude): klíč vloží ze schránky a stiskne Enter.
# Klíč se při vkládání nezobrazuje, nikam se nevypisuje a neukládá se do žádného souboru.
#
#   powershell -NoProfile -ExecutionPolicy Bypass -File nastav_klic.ps1
$ErrorActionPreference = 'Stop'
Write-Host ''
Write-Host 'API klíč Ecomailu' -ForegroundColor Cyan
Write-Host 'Najdete ho v Ecomailu: Nastavení účtu -> Integrace -> Pro vývojáře.'
Write-Host 'Zkopírujte ho, sem ho vložte (Ctrl+V nebo pravé tlačítko myši) a stiskněte Enter.'
Write-Host 'Při vkládání se nic nezobrazí - to je v pořádku.'
Write-Host ''
$secure = Read-Host 'Klíč' -AsSecureString
$ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try { $key = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
$key = ($key -replace '\s', '')
if ($key.Length -lt 20) {
  Write-Host 'To nevypadá jako klíč (je příliš krátký). Nic se neuložilo, zkuste to znovu.' -ForegroundColor Yellow
  exit 1
}
[Environment]::SetEnvironmentVariable('ECOMAIL_API_KEY', $key, 'User')
try {
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
  $lists = Invoke-RestMethod -Uri 'https://api2.ecomailapp.cz/lists' -Headers @{ key = $key } -TimeoutSec 30
  Write-Host ("Hotovo. Klíč je uložen a funguje: účet má {0} seznamů kontaktů." -f @($lists).Count) -ForegroundColor Green
} catch {
  Write-Host 'Klíč je uložen, ale Ecomail ho nepřijal (nebo není připojení). Zkontrolujte, že jste zkopírovali celý klíč, a spusťte to znovu.' -ForegroundColor Yellow
}
$key = $null
Write-Host 'Toto okno můžete zavřít a vrátit se do Claude.'
