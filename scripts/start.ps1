# Starts Goals (goals.exe) in the background on Windows, hidden, with the right env.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$exe = Join-Path $root 'goals.exe'
if (-not (Test-Path $exe)) { throw "No existe $exe. Compilá con: blood build pumpum.main -o .\goals.exe" }

# already running?
$existing = Get-Process goals -ErrorAction SilentlyContinue
if ($existing) { Write-Output "Goals ya está corriendo (PID $($existing[0].Id))."; exit 0 }

$env:GOALS_HOME = $root
$env:GOALS_EXE = $exe
$log = Join-Path $root 'data\goals.log'
New-Item -ItemType Directory -Force -Path (Join-Path $root 'data') | Out-Null
$p = Start-Process -FilePath $exe -WorkingDirectory $root -WindowStyle Hidden -PassThru -RedirectStandardError (Join-Path $root 'data\goals.err.log') -RedirectStandardOutput (Join-Path $root 'data\goals.out.log')
Start-Sleep -Milliseconds 900
try {
  $r = Invoke-RestMethod -Uri 'http://127.0.0.1:8787/api/health' -TimeoutSec 4
  Write-Output "Goals iniciado (PID $($p.Id)) en http://127.0.0.1:8787"
} catch {
  Write-Output "No respondió el health check: $($_.Exception.Message)"
  Get-Content $log -ErrorAction SilentlyContinue | Select-Object -Last 5
}
