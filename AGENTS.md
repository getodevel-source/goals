# Goals — notas para agentes

App de planner personal en `C:\PROYECTOS\pumpum`, **100% Blood**. Paquete `pumpum` con tres ejecutables: app nativa de escritorio (`app/main.blood`, `pumpum.app.main`, PoraUI v0.4.0 sobre `pkg/ui`), API JSON local (`main.blood`, `pumpum.main`) y lanzador (`desktop/goals_launcher.blood`, `pumpum.launcher.main`). El dominio (structs, semilla, mutaciones, derivados, recordatorios, actualizador, toast) vive en `domain.blood` (`pumpum.domain`) y lo comparten los tres. No hay SPA web, scripts `.ps1` ni prototipos: nada de `.js`/`.css`/`.html`/`.ps1` de aplicación.

## Comandos

```powershell
$env:Path = "$env:LOCALAPPDATA\Programs\LLVM\bin;$env:LOCALAPPDATA\Programs\Blood\bin;$env:Path"
blood check                                              # typecheck/ownership
blood lint                                               # 0 findings esperado
$env:BLOOD_NO_VERDICT_CACHE = '1'; blood test             # 28 tests (10 root + 18 app)
blood build pumpum.main -o .\goals.exe                    # API JSON
blood build pumpum.app.main -o .\GoalsApp.exe             # app nativa
blood build pumpum.launcher.main -o .\GoalsDesktop.exe    # lanzador
blood build pumpum.release.main -o .\release.exe          # herramienta de release

.\release.exe                # checks + builds + dist/Goals-<ver>/ + zip + SHA256SUMS.txt
.\release.exe --skip-build   # usa los exes ya compilados en la raíz
.\release.exe --no-zip       # stage sin zip ni checksums
```

- Puerto `8787` (tailnet: `https://geto-1.taile47ce8.ts.net:8444` vía `tailscale serve`). La API atiende en `http.ANY_ADDR`; la app nativa es la única UI.
- Datos: `<home>/data/goals.json` (si falta, API y app arrancan con `empty_data()`), donde `<home>` = `GOALS_HOME` o la carpeta del ejecutable (`domain.blood:data_home`). Respaldo: `<home>/data/goals.export.json`. Preferencia de tema oscuro: `<home>/data/ui_dark` (`1`/`0`). Logs: `data/goals.err.log` / `data/goals.out.log`.
- Si `goals.exe` está corriendo, Windows no deja sobrescribirlo: cerrarlo antes de rebuildear. `Goals.exe` colisiona case-insensitive con `goals.exe`: el lanzador siempre se llama `GoalsDesktop.exe`.
- Renders headless: con `GOALS_HOME` en una carpeta temporal sin `data/goals.json` (usa `seed_data()`), `GOALS_PORA_SCREEN=<hoy|metas|calendario|habitos|reset|vision|money|health|config|notifs>` (y `GOALS_PORA_DARK=1` opcional) + `.\GoalsApp.exe --headless-render <ruta.png> --frames 2` → PNG 1440×988@2x (los de `app/screenshots/` se llaman `<pantalla>.png` y `<pantalla>-oscuro.png`; `config` → `configuracion`, `notifs` → `notificaciones`). En headless no corre recordatorios ni persiste.
- **Releases**: repo GitHub `getodevel-source/goals` (público). Actualizar `APP_VERSION` en `domain.blood` y `version` en `package.blood`; correr `release.exe`; commit + tag `vX.Y.Z` + `gh release create vX.Y.Z dist/Goals-X.Y.Z-windows-x86_64.zip dist/SHA256SUMS.txt --title "Goals vX.Y.Z" --notes "..."`. La app se actualiza desde Configuración → Actualizaciones (`GET /api/update/check`, `POST /api/update/install`).
- Codificación: los archivos son UTF-8 sin BOM; no usar `Get-Content`/`Set-Content` de PowerShell 5.1 sobre ellos (rompe acentos): usar `edit` o `[IO.File]::ReadAllText/WriteAllText` con `UTF8Encoding($false)`.

## Mapa del código

- `domain.blood`: structs `@derive(std.Json)` (`Settings`…`AppData`), `empty_data()` (estado inicial) y `seed_data()` (fixture de tests/demos), `data_home/data_file`, mutaciones puras (`habit_add`, `goal_add`, `focus_set`, …), derivados (racha, puntos, nivel, mes, money, health, calendario), notificaciones (`push_notification`, `check_due`), `show_windows_toast` (PowerShell/WinRT inline, sin archivos en disco), `autostart_apply`, `export_backup`/`import_backup`, `ACCENTS`/`accent_key`, `APP_VERSION` y el actualizador (`check_update`, `install_update_restarting`, `update_apply_script` con copia por archivo y reintentos, `api_migration_script`/`migrate_api_layout`).
- `main.blood`: sólo HTTP — `layer App.Goals: http.App, Ticker` con 35 rutas `/api/*`, gate de PIN (`x-goals-pin`), `load_data`/`persist_encoded`, `not_found_response` (todo lo que no es `/api/*` da 404 JSON), `Ticker.tick` cada 15 s y `main`. No sirve estáticos.
- `main_tests.blood`: 10 tests de dominio/API (mutaciones, logros, recordatorios con dedupe, edición/historiales, round-trip JSON).
- `app/main.blood`: app nativa `pumpum.app` — `enum Screen { Hoy, Calendario, Metas, Habitos, Reset, Vision, Money, Health, Config, Notifs }`, `Msg`, `Model`, paleta Doop (`pal`/`pal_acc`/`make_theme`), `draw_*` por pantalla (CRUD, validaciones, empty states, toasts con Deshacer, diálogo de confirmación, scroll en Hoy/Metas), `on()` (update), `persist`/`persist_undo`/`toast_after`/`ask_confirm`, `run_reminders`, `app_shell` (`Shell.every` 15 s, ventana `Goals`), `register_fonts` (Fraunces TTF en `assets/fonts/` con fallback a Georgia) y `main` con `GOALS_PORA_SCREEN`/`GOALS_PORA_DARK`/`--headless-render`.
- `app/app_tests.blood`: 18 tests de la app (dominio aplicado, `on` con validaciones/undo/confirmación, respaldo, autostart, actualizador, toast inline, tema/acentos, helpers).
- `app/screenshots/`: 20 renders headless (10 pantallas claro/oscuro): `hoy`, `metas`, `calendario`, `habitos`, `reset`, `vision`, `money`, `health`, `configuracion`, `notificaciones` + `-oscuro`.
- `desktop/goals_launcher.blood`: `GoalsDesktop.exe`; valida que exista `GoalsApp.exe`, prueba `/api/health` (curl con fallback TCP), arranca `goals.exe` detached y espera hasta 15 s, y lanza `GoalsApp.exe` detached. `GOALS_LAUNCHER_DRY=1` imprime el plan. Sin navegador.
- `tools/release.blood`: `release.exe`; corre check/lint/test, compila `goals.exe` en `dist/Goals-<ver>/api/` y `GoalsApp.exe`/`GoalsDesktop.exe` en la raíz, copia `README.md`, `assets/fonts/` (Fraunces + OFL), escribe `VERSION`, zipea con `tar.exe` (incluye `api/` y `assets/`) y genera `dist/SHA256SUMS.txt`.
- `assets/fonts/`: Fraunces TTF + itálica + `OFL.txt` (la app las registra desde `assets/fonts/` junto al exe; fallback Georgia).
- `package.blood`: paquete `pumpum` 0.5.1 (deps `http`, `ui`, `ui.app`, `poraui*`, `motion`; ícono `assets/goals.ico` y metadatos de Windows).
- `design/` y `brand/`: todo lo exportado de Bleed (no editar a mano el JSON del diseño). `docs/`: arquitectura, features, operaciones y seguridad. `README.md`: documentación funcional y de arquitectura.

## Convenciones

- Nombres de campos JSON en snake_case (`letting_go`, `flow`, `habit_id`); IDs numéricos (`next_id`).
- Cada mutación devuelve el `AppData` completo; la app reemplaza su `Model.data` y re-renderiza. Las mutaciones y derivados van siempre en `domain.blood` (única fuente, compartida con la API y los tests).
- La app escribe `data/goals.json` directo (misma ruta que la API); la API es para integraciones y Tailscale, no para la UI.
- El render headless (`--headless-render`) nunca debe persistir ni disparar toasts.
- Colores y tipografías salen de la paleta Doop (`pal`/`pal_acc`), no de valores sueltos en las pantallas.
- Todo lo que sea comportamiento nuevo va con test en `main_tests.blood` (dominio/API) o `app/app_tests.blood` (app).
