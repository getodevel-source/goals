---
title: Setup local
owner: TBD
sources:
  - AGENTS.md
  - README.md
  - package.blood
  - package.lock
  - main.blood
  - domain.blood
  - app/main.blood
  - main_tests.blood
  - app/app_tests.blood
  - tools/release.blood
  - desktop/goals_launcher.blood
  - .gitignore
verified: 74c49c4
status: current
---

# Correr Goals en local

Objetivo: de un clone limpio a la app nativa abierta y la API respondiendo en `http://127.0.0.1:8787` (Windows 10/11 x86-64; el proyecto es Windows-only: usa `powershell.exe`, `curl.exe` y `tar.exe` desde `domain.blood:show_windows_toast`, `domain.blood:check_update`, `domain.blood:install_update_restarting`).

## Prerrequisitos

| Herramienta | Versión / origen | Evidencia |
|---|---|---|
| Blood + LLVM | `blood` en `%LOCALAPPDATA%\Programs\Blood\bin`; LLVM en `%LOCALAPPDATA%\Programs\LLVM\bin`. El repo fija `http` en Blood `v0.0.28` y `poraui*` en `v0.4.0` en `package.lock` | `AGENTS.md`, `package.lock`, `tools/release.blood:path_prefix` |
| Windows | 10/11 x86-64; requiere `curl.exe`, `tar.exe` (bsdtar) y `powershell.exe` | `README.md`, `domain.blood` |
| Dependencias del paquete | `http` (Blood), más `ui`, `ui.app`, `poraui.core`, `poraui.theme` y `poraui` (PoraUI v0.4.0); 21 deps en `package.lock` | `package.blood`, `package.lock` |
| Opcional: Tailscale | `tailscale serve --bg --https=8444 http://127.0.0.1:8787` para consultar la API desde el celular | `README.md`, `AGENTS.md` |

No hay `node_modules`, bundler, navegador ni runtime adicional: la UI es la app nativa Blood y la API es un binario Blood.

## Pasos

```powershell
# 1. Toolchain en el PATH de la sesión
$env:Path = "$env:LOCALAPPDATA\Programs\LLVM\bin;$env:LOCALAPPDATA\Programs\Blood\bin;$env:Path"

# 2. Verificar el código
blood check    # typecheck/ownership
blood lint     # 0 findings esperado
$env:BLOOD_NO_VERDICT_CACHE = '1'; blood test   # 28 tests (10 root + 18 app)

# 3. Compilar (con goals.exe detenido; ver Problemas comunes)
blood build pumpum.main -o .\goals.exe
blood build pumpum.app.main -o .\GoalsApp.exe
blood build pumpum.launcher.main -o .\GoalsDesktop.exe

# 4. Abrir la app (arranca la API si hace falta y espera el health check)
.\GoalsDesktop.exe

# 5. O por separado
.\goals.exe
.\GoalsApp.exe
```

## Verificar

- `GET http://127.0.0.1:8787/api/health` devuelve `{"ok":true}` con status 200 (`main.blood:handle`).
- La app nativa abre en 1440×988 con la pantalla Hoy y lee `data/goals.json` (`app/main.blood:load_data`).
- `GET http://127.0.0.1:8787/api/system` devuelve `version`, `data_path`, `port`, `public_url`, `pin_required` (`main.blood:SystemInfo`, `main.blood:system_info`).
- Datos: en el primer arranque, si no existe `<home>/data/goals.json`, tanto la API como la app usan `empty_data()` (`domain.blood:empty_data`) y se persiste en la primera mutación (`main.blood:persist_encoded` / `app/main.blood:save_data`).
- Si `data/goals.json` existe pero no decodifica como `AppData`, la API y la app lo renombran a `data/goals.old.json` (si el rename funciona) y arrancan con `empty_data()`; se loguea por stderr (`main.blood:load_data`, `app/main.blood:load_data`).
- Renders headless de la app (no persisten ni corren recordatorios):

```powershell
$env:GOALS_HOME = "$PWD"
$env:GOALS_PORA_SCREEN = 'hoy'      # hoy|metas|calendario|habitos|reset|vision|money|health|config|notifs
$env:GOALS_PORA_DARK = '1'          # opcional
.\GoalsApp.exe --headless-render
```

- Logs: la API y el lanzador escriben por stderr (en la consola o en el log que redirija quien los lance).

## Lanzador de escritorio

`GoalsDesktop.exe` (`desktop/goals_launcher.blood`) hace, en orden (`main`):

1. Resuelve `dir` con `GOALS_HOME` o la carpeta del ejecutable (`app_dir`).
2. Verifica que exista `${dir}/GoalsApp.exe`; si falta, error con exit 1.
3. Prueba `http://127.0.0.1:8787/api/health` (`api_up`: connect TCP + `curl.exe -fsS`).
4. Si la API no responde, arranca `${dir}/goals.exe` detached y espera hasta 60 intentos de 250 ms (`wait_api_up`); si no responde, error con exit 1.
5. Lanza `${dir}/GoalsApp.exe` detached.
6. Con `GOALS_LAUNCHER_DRY` definida (distinta de `0`), imprime el plan por stdout (`Goals launcher (dry): …`) y sale con 0 sin lanzar procesos. Ejemplo: `$env:GOALS_LAUNCHER_DRY='1'; .\GoalsDesktop.exe`.

## Problemas comunes

| Síntoma | Causa | Solución |
|---|---|---|
| `blood build …` no puede sobrescribir `goals.exe` | El proceso `goals` está corriendo y Windows bloquea el archivo | Cerrar el proceso `goals.exe` (Administrador de tareas) → `blood build` |
| `no se encontró …\GoalsApp.exe` | Falta compilar la app nativa | `blood build pumpum.app.main -o .\GoalsApp.exe` |
| `la API no responde … y no se encontró …\goals.exe` | Falta compilar la API | `blood build pumpum.main -o .\goals.exe` |
| `el servidor no respondió en http://127.0.0.1:8787/api/health tras 15 s` | El proceso no levantó o tardó demasiado | Ejecutar `.\goals.exe` en consola y leer el stderr |
| Arranca con datos vacíos y aparece `data/goals.old.json` | `data/goals.json` no decodificó como `AppData` (esquema viejo o inválido) | Restaurar desde el respaldo exportado (`data/goals.export.json` o `/api/export`) o corregir el JSON; el original quedó en `data/goals.old.json` |
| `blood` no se reconoce | Falta el PATH de la sesión | Correr el paso 1 (`AGENTS.md`) |

## Archivos generados e ignorados por git

`.gitignore` excluye `.blood/`, `*.exe`, `*.dll`, `*.pdb`, `*.lib`, `*.exp`, `*.o`, `*.obj`, `/pumpum`, `/data/`, `/dist/`, `/release.exe` y `/.refs/`. Por lo tanto `goals.exe`, `GoalsApp.exe`, `GoalsDesktop.exe`, `release.exe`, `data/` y `dist/` no se versionan.

## Open questions

- No hay una versión mínima documentada de Windows ni de `curl.exe`/`tar.exe`: `TBD (owner: TBD)`.
- No hay tiempo objetivo de puesta en marcha ni política de soporte de versiones de Blood más allá del pin en `package.lock`: `TBD (owner: TBD)`.
