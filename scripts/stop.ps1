# Stops Goals (goals.exe) if running.
Get-Process goals -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.Id -Force; Write-Output "Detenido PID $($_.Id)" }
