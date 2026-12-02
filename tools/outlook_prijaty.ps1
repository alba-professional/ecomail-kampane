# Přečte z klasického Outlooku (Windows) nejnovější doručenou zprávu, jejíž předmět obsahuje
# -Predmet, a uloží její HTML. Jen čte: v poště nic nemění, nepřesouvá, neodesílá, nemaže.
#
# Použití: powershell -NoProfile -File outlook_prijaty.ps1 -Predmet "TEST" -Cil <slozka kampaně>\prijaty.html
# Pak: python -X utf8 check_received.py <slozka kampaně>\prijaty.html
param(
  [Parameter(Mandatory)] [string]$Predmet,
  [Parameter(Mandatory)] [string]$Cil
)
$ErrorActionPreference = 'Stop'
$ol = New-Object -ComObject Outlook.Application
$inbox = $ol.Session.GetDefaultFolder(6)
$safe = $Predmet.Replace("'", "''")
$items = $inbox.Items.Restrict("@SQL=""urn:schemas:httpmail:subject"" LIKE '%$safe%'")
$items.Sort('[ReceivedTime]', $true)
$item = $items.GetFirst()
if (-not $item) { Write-Output "V doručené poště není zpráva s předmětem obsahujícím '$Predmet'."; exit 1 }
Write-Output ("Nalezeno: doručeno {0}, od {1}, předmět: {2}" -f $item.ReceivedTime, $item.SenderEmailAddress, $item.Subject)
[IO.File]::WriteAllText($Cil, $item.HTMLBody, [Text.Encoding]::UTF8)
Write-Output "HTML: $Cil"
