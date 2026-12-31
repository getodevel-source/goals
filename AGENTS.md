# Goals — notas para agentes

App de planner personal en `C:\PROYECTOS\pumpum`. **Backend en Blood** (`main.blood`, paquete `pumpum`, entry `pumpum.main`) + **frontend estático** en `web/` (vanilla ES modules + CSS, sin bundler).

## Comandos

```powershell
$env:Path = "$env:LOCALAPPDATA\Programs\LLVM\bin;$env:LOCALAPPDATA\Programs\Blood\bin;$env:Path"
blood check                          # typecheck/ownership
blood lint                           # 0 findings esperado
blood test                           # 8 tests en main_tests.blood
blood build pumpum.main -o .\goals.exe
blood build pumpum.launcher.main -o .\GoalsDesktop.exe   # lanzador de escritorio (desktop/goals_launcher.blood)

powershell -ExecutionPolicy Bypass -File .\scripts\start.ps1   # oculto + health check (no pipear a Out-Null: cuelga la consola)
powershell -ExecutionPolicy Bypass -File .\scripts\stop.ps1
powershell -ExecutionPolicy Bypass -File .\scripts\build-release.ps1 [-SkipBuild] [-NoZip] [-Version X.Y.Z]  # checks + build + dist zip + SHA256SUMS
```

- Puerto `8787` (tailnet: `https://geto-1.taile47ce8.ts.net:8444` vía `tailscale serve`).
- Datos: `<home>/data/goals.json` (se crea con semilla si falta), donde `<home>` = `GOALS_HOME` o la carpeta del ejecutable (`exe_dir()`). Logs: `data/goals.err.log`.
- Si `goals.exe` está corriendo, Windows no deja sobrescribirlo: `stop.ps1` → `blood build` → `start.ps1`.
- **Releases**: repo GitHub `getodevel-source/goals` (público). Actualizar `version` en `package.blood`, `VERSION` en `main.blood`, `?v=` en `web/index.html` y `CACHE` en `web/sw.js`; correr `build-release.ps1`; commit + tag `vX.Y.Z` + `gh release create vX.Y.Z dist/Goals-X.Y.Z-windows-x86_64.zip dist/SHA256SUMS.txt --title "Goals vX.Y.Z" --notes "..."`. La app se actualiza desde Configuración → Actualizaciones (`GET /api/update/check`, `POST /api/update/install`).
- Windows: `Goals.exe` colisiona case-insensitive con `goals.exe`; el lanzador siempre se llama `GoalsDesktop.exe`.
- Codificación: los archivos son UTF-8 sin BOM; no usar `Get-Content`/`Set-Content` de PowerShell 5.1 sobre ellos (rompe acentos): usar `edit` o `[IO.File]::ReadAllText/WriteAllText` con `UTF8Encoding($false)`.

## Mapa del código

- `main.blood`: structs `@derive(std.Json)`, `default_data()` (semilla), `load_data/persist_encoded`, funciones de mutación puras (`habit_add`, `goal_add`, `focus_set`, …), notificaciones (`push_notification`, `check_due`, `show_windows_toast`), `set_autostart`, `static_response`, servicio `Ticker` + `layer App.Goals: http.App, Ticker` (rutas, `handle`, `tick`) y `main`.
- `main_tests.blood`: 8 tests de Blood (mutaciones, logros, recordatorios diarios/eventos/reset con dedupe, round-trip JSON).
- `scripts/toast.ps1`: toast nativo de Windows (WinRT) que llama el servidor para las notificaciones del sistema.
- `scripts/build-release.ps1`: corre check/lint/test, compila ambos exes, arma `dist/Goals-<ver>/` (incluye `install.ps1`), zip y `SHA256SUMS.txt`.
- `desktop/goals_launcher.blood`: `GoalsDesktop.exe`; si el 8787 no responde arranca `goals.exe` detached y abre Edge/Chrome con `--app=http://127.0.0.1:8787/` y `--user-data-dir=<dir>/data/app-profile` (soporta `GOALS_LAUNCHER_DRY=1`).
- `main.blood` actualizaciones: `check_update()` (curl a GitHub API), `install_update()` (curl zip + SHA256SUMS, verifica `std.crypto.sha256`, extrae con `tar.exe`, escribe y lanza `data/updates/apply-update.ps1` que mata `goals`, copia y reinicia).
- `web/assets/js/app.js`: router hash, shell (sidebar/tabbar/campanita), layout `html[data-layout]`, acciones `data-action`, forms `data-form`, cambios `data-change`, modales, notificaciones (polling 20 s, Notification API, modal de bandeja), pantalla PIN.
- `web/assets/js/views.js`: una función `xxxView(state)` por pantalla que devuelve HTML (incluye las tarjetas de Notificaciones, Actualizaciones y el selector de Vista en Configuración).
- `web/assets/js/store.js`: `api()`, estado global, derivados (racha, puntos, nivel, progreso del mes, resúmenes).
- `web/assets/js/util.js`: iconos, fechas es-AR, `money`, toast, modal.
- `web/assets/css/tokens.css` + `app.css`: tokens de Bleed + sistema visual glass.
- `design/` y `brand/`: todo lo exportado de Bleed (no editar a mano el JSON del diseño).
- `README.md`: documentación funcional y de arquitectura.

## Convenciones

- Nombres de campos JSON en snake_case (`letting_go`, `flow`, `habit_id`); IDs numéricos (`next_id`).
- Cada mutación devuelve el `AppData` completo; el frontend reemplaza `state.data` y re-renderiza.
- El frontend habla solo con `/api/*`; no hay build step ni dependencias npm en runtime.
- El servidor atiende en `http.ANY_ADDR` (IPv4) con `http.serve_with`; el acceso remoto es por Tailscale.
