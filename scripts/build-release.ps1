#!/usr/bin/env pwsh
# Builds Goals (server + desktop launcher) and packages a release zip + SHA256SUMS.
param(
  [string]$Version = "",
  [switch]$SkipBuild,
  [switch]$NoZip
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

# version from package.blood unless given
if (-not $Version) {
  $m = Select-String -Path (Join-Path $root 'package.blood') -Pattern 'version:\s*"([^"]+)"' | Select-Object -First 1
  if (-not $m) { throw 'No se encontró version en package.blood' }
  $Version = $m.Matches[0].Groups[1].Value
}
Write-Output "== Goals release $Version =="

if (-not $SkipBuild) {
  $env:Path = "$env:LOCALAPPDATA\Programs\LLVM\bin;$env:LOCALAPPDATA\Programs\Blood\bin;$env:Path"
  Write-Output '-- blood check'
  blood check
  if ($LASTEXITCODE -ne 0) { throw 'blood check falló' }
  Write-Output '-- blood lint'
  blood lint
  if ($LASTEXITCODE -ne 0) { throw 'blood lint falló' }
  Write-Output '-- blood test'
  blood test
  if ($LASTEXITCODE -ne 0) { throw 'blood test falló' }
  Write-Output '-- build goals.exe'
  blood build pumpum.main -o (Join-Path $root 'goals.exe')
  if ($LASTEXITCODE -ne 0) { throw 'build goals.exe falló' }
  Write-Output '-- build GoalsDesktop.exe'
  blood build pumpum.launcher.main -o (Join-Path $root 'GoalsDesktop.exe')
  if ($LASTEXITCODE -ne 0) { throw 'build GoalsDesktop.exe falló' }
}

if ($NoZip) { Write-Output 'Listo (sin zip).'; exit 0 }

$dist = Join-Path $root 'dist'
$stage = Join-Path $dist "Goals-$Version"
if (Test-Path $stage) { Remove-Item -Recurse -Force $stage }
New-Item -ItemType Directory -Force -Path $stage | Out-Null

# binaries + runtime files
Copy-Item (Join-Path $root 'goals.exe') $stage
Copy-Item (Join-Path $root 'GoalsDesktop.exe') $stage
Copy-Item -Recurse (Join-Path $root 'web') (Join-Path $stage 'web')
New-Item -ItemType Directory -Force -Path (Join-Path $stage 'scripts') | Out-Null
Copy-Item (Join-Path $root 'scripts\toast.ps1') (Join-Path $stage 'scripts\toast.ps1')
Copy-Item (Join-Path $root 'scripts\start.ps1') (Join-Path $stage 'scripts\start.ps1')
Copy-Item (Join-Path $root 'scripts\stop.ps1') (Join-Path $stage 'scripts\stop.ps1')
Copy-Item (Join-Path $root 'README.md') $stage
Set-Content -Path (Join-Path $stage 'VERSION') -Value $Version -Encoding ASCII

# uninstaller / installer helper
@"
# Instala Goals en %LOCALAPPDATA%\Programs\Goals y crea accesos directos.
`$ErrorActionPreference = 'Stop'
`$src = `$PSScriptRoot
`$dest = Join-Path `$env:LOCALAPPDATA 'Programs\Goals'
New-Item -ItemType Directory -Force -Path `$dest | Out-Null
Copy-Item -Recurse -Force (Join-Path `$src '*') `$dest
`$desktop = [Environment]::GetFolderPath('Desktop')
`$start = Join-Path `$env:APPDATA 'Microsoft\Windows\Start Menu\Programs'
`$ws = New-Object -ComObject WScript.Shell
`$ico = Join-Path `$dest 'web\assets\icons\goals.ico'
foreach (`$dir in @(`$desktop, `$start)) {
  `$lnk = `$ws.CreateShortcut((Join-Path `$dir 'Goals.lnk'))
  `$lnk.TargetPath = Join-Path `$dest 'GoalsDesktop.exe'
  `$lnk.WorkingDirectory = `$dest
  `$lnk.IconLocation = `$ico
  `$lnk.Description = 'Goals — planner personal'
  `$lnk.Save()
}
Write-Output "Goals instalado en `$dest. Abrí Goals desde el acceso directo del escritorio."
"@ | Set-Content -Path (Join-Path $stage 'install.ps1') -Encoding UTF8

$zip = Join-Path $dist "Goals-$Version-windows-x86_64.zip"
if (Test-Path $zip) { Remove-Item -Force $zip }
Compress-Archive -Path (Join-Path $stage '*') -DestinationPath $zip -CompressionLevel Optimal

# checksums
$files = @("Goals-$Version-windows-x86_64.zip")
$lines = foreach ($f in $files) {
  $h = (Get-FileHash -Algorithm SHA256 (Join-Path $dist $f)).Hash.ToLower()
  "$h  $f"
}
Set-Content -Path (Join-Path $dist 'SHA256SUMS.txt') -Value $lines -Encoding ASCII
Write-Output "zip: $zip ($([math]::Round((Get-Item $zip).Length / 1MB, 2)) MB)"
Get-Content (Join-Path $dist 'SHA256SUMS.txt')
