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
  - scripts/start.ps1
  - scripts/stop.ps1
  - scripts/toast.ps1
  - scripts/build-release.ps1
  - desktop/goals_launcher.blood
  - web/index.html
  - .gitignore
verified: 74c49c4
status: current
---

# Correr Goals en local

Objetivo: de un clone limpio a la app respondiendo en `http://127.0.0.1:8787` (Windows 10/11 x86-64; el proyecto es Windows-only: usa `powershell.exe`, `curl.exe` y `tar.exe` desde `main.blood:341`, `main.blood:92`, `main.blood:209`).

## Prerrequisitos

| Herramienta | Versión / origen | Evidencia |
|---|---|---|
| Blood + LLVM | `blood` en `%LOCALAPPDATA%\Programs\Blood\bin`; LLVM en `%LOCALAPPDATA%\Programs\LLVM\bin`. El repo fija `http` en Blood `v0.0.28` (`"ref: \"refs/tags/v0.0.28\""`) y `poraui*` en `v0.4.0` en `package.lock` | `AGENTS.md:8`, `scripts/build-release.ps1:21`, `package.lock:37-40`, `package.lock:57-80` |
| Windows | 10/11 x86-64; requiere `curl.exe`, `tar.exe` (bsdtar), `powershell.exe` y PowerShell para los scripts | `README.md:74`, `main.blood:92`, `main.blood:209` |
| Navegador | Microsoft Edge o Google Chrome (el lanzador los busca en `find_browser`) | `desktop/goals_launcher.blood:49-64`, `README.md:74` |
| Dependencias del paquete | `http` (Blood, con `html`, `schedule`, `tls`, `tls.io`), más `ui`, `ui.app`, `poraui.core`, `poraui.theme` y `poraui` (PoraUI v0.4.0) para la app nativa; 21 deps en `package.lock` | `package.blood:6-11`, `package.lock:37-45`, `package.lock:57-80`, `package.lock:125-140` |
| Opcional: Tailscale | `tailscale serve --bg --https=8444 http://127.0.0.1:8787` para acceso desde el celular | `README.md:104`, `AGENTS.md:20` |

No hay `node_modules`, bundler ni runtime adicional: el frontend es estático (`web/`) y se sirve desde el mismo binario (`main.blood:405-426`).

## Pasos

```powershell
# 1. Toolchain en el PATH de la sesión
$env:Path = "$env:LOCALAPPDATA\Programs\LLVM\bin;$env:LOCALAPPDATA\Programs\Blood\bin;$env:Path"

# 2. Verificar el código
blood check    # typecheck/ownership
blood lint     # 0 findings esperado
blood test     # 8 tests en main_tests.blood + 3 en app/app_tests.blood

# 3. Compilar (con goals.exe detenido; ver Problemas comunes)
blood build pumpum.main -o .\goals.exe
blood build pumpum.launcher.main -o .\GoalsDesktop.exe

# 4. Arrancar en segundo plano (oculto) con health check
powershell -ExecutionPolicy Bypass -File .\scripts\start.ps1

# 5. Detener
powershell -ExecutionPolicy Bypass -File .\scripts\stop.ps1
```

Notas de los scripts:

- `start.ps1` falla si no existe `goals.exe` (`scripts/start.ps1:5`), no hace nada si ya hay un proceso `goals` (`scripts/start.ps1:8-9`), fija `GOALS_HOME` a la raíz del repo y `GOALS_EXE` al `goals.exe` del repo (`scripts/start.ps1:11-12`), crea `data/` (`scripts/start.ps1:14`), lanza el proceso oculto con stdout/stderr a `data/goals.out.log` y `data/goals.err.log` (`scripts/start.ps1:15`), espera 900 ms y consulta `http://127.0.0.1:8787/api/health` con timeout de 4 s (`scripts/start.ps1:16-22`).
- `stop.ps1` mata con `Stop-Process -Force` todos los procesos llamados `goals` (`scripts/stop.ps1:2`).
- No pipear `start.ps1` a `Out-Null` (`AGENTS.md:15`).

## Verificar

- `GET http://127.0.0.1:8787/api/health` devuelve `{"ok":true}` con status 200 (`main.blood:508`).
- Abrir `http://127.0.0.1:8787/` en el navegador; la UI carga estado desde `/api/state` y `/api/system` (`web/assets/js/store.js:31-35`).
- `GET http://127.0.0.1:8787/api/system` devuelve `version`, `data_path`, `port`, `public_url`, `pin_required` (`main.blood:SystemInfo`, líneas 69-77; `main.blood:system_info`, 400-403).
- Datos: en el primer arranque, si no existe `<home>/data/goals.json`, se usa `default_data()` (`domain.blood:default_data`, líneas 248-333) y se persiste en la primera mutación (`main.blood:271-274`, `main.blood:307-316`).
- Si `data/goals.json` existe pero no decodifica como `AppData`, se renombra a `data/goals.old.json` (si el rename funciona) y se arranca con la semilla; se loguea por stderr (`main.blood:288-297`).
- Logs: `data/goals.err.log` (stderr) y `data/goals.out.log` (stdout) (`scripts/start.ps1:15`, `AGENTS.md:21`).

## App nativa Blood (no empaquetada)

`app/main.blood` (namespace `pumpum.app`, `main` en 893-918) es un entry más del mismo paquete `pumpum`: usa `pumpum.domain` para structs y mutaciones y lee/escribe el mismo `data/goals.json` (`app/main.blood:13-49`, `domain.blood:220-222`). Toma dos variables de entorno para la pantalla inicial (`GOALS_PORA_SCREEN` en `app/main.blood:897-898` y `GOALS_PORA_DARK` en `:899`; ver [config.md](config.md)) y corre una ventana nativa 1440×988 con `ui.app` (`app/main.blood:871-877`). `scripts/build-release.ps1:31-36` sólo compila `pumpum.main` y `pumpum.launcher.main` y su staging no copia `app/` (`:47-55`), así que ni el zip ni `install.ps1` la incluyen; el binario local `GoalsApp.exe` no se versiona (`.gitignore:2`).

## Lanzador de escritorio (opcional)

`GoalsDesktop.exe` (`desktop/goals_launcher.blood`) hace, en orden (`main:66-99`):

1. Resuelve `dir` con `GOALS_HOME` o la carpeta del ejecutable (`app_dir`, líneas 21-32).
2. Si el puerto `8787` no responde (`is_server_up`, líneas 10-19), arranca `dir/goals.exe` en modo detached y espera hasta 40 intentos de 250 ms (líneas 70-81).
3. Busca Edge/Chrome (`find_browser`, líneas 49-64) y lanza una ventana app con `--app=http://127.0.0.1:8787/`, tamaño 1280x860, perfil en `<dir>/data/app-profile`, `--no-first-run`, `--no-default-browser-check`, `--disable-features=Translate` (líneas 82-91).
4. Con `GOALS_LAUNCHER_DRY` definida, imprime `Goals launcher (dry): …` por stderr y sale con 0 sin abrir el navegador (líneas 92-95). Ejemplo: `$env:GOALS_LAUNCHER_DRY='1'; .\GoalsDesktop.exe` (`README.md:105`).

## Problemas comunes

| Síntoma | Causa | Solución |
|---|---|---|
| `blood build …` no puede sobrescribir `goals.exe` | El proceso `goals` está corriendo y Windows bloquea el archivo | `stop.ps1` → `blood build` → `start.ps1` (`AGENTS.md:22`) |
| `No existe …\goals.exe. Compilá con: blood build pumpum.main -o .\goals.exe` | Falta compilar | Correr el paso 3 (`scripts/start.ps1:5`) |
| `No respondió el health check: …` | El proceso no levantó o tardó más de 900 ms + 4 s | Revisar `data/goals.err.log`; el script muestra las últimas 5 líneas de `data/goals.log` (que no es el archivo que redirige `start.ps1`; ver contradicciones abajo) (`scripts/start.ps1:21-22`) |
| Arranca con datos vacíos y aparece `data/goals.old.json` | `data/goals.json` no decodificó como `AppData` (esquema viejo o inválido) | Restaurar desde el respaldo exportado (`/api/export`) o corregir el JSON; el original quedó en `data/goals.old.json` (`main.blood:288-297`) |
| `blood` no se reconoce | Falta el PATH de la sesión | Correr el paso 1 (`AGENTS.md:8`) |
| El lanzador no abre ventana nueva | No se encontró Edge/Chrome en las rutas esperadas; cae a `msedge.exe` del PATH | Verificar instalación de Edge/Chrome (`desktop/goals_launcher.blood:49-64`) |

## Archivos generados e ignorados por git

`.gitignore` excluye `.blood/`, `*.exe`, binarios y objetos, `/pumpum`, `/data/`, `/dist/` y `/.refs/` (`.gitignore:1-12`). Por lo tanto `goals.exe`, `GoalsDesktop.exe`, `GoalsApp.exe`, `data/` y `dist/` no se versionan.

## Open questions

- No hay una versión mínima documentada de Windows, Edge/Chrome ni de `curl.exe`/`tar.exe`: `TBD (owner: TBD)`.
- No hay tiempo objetivo de puesta en marcha ni política de soporte de versiones de Blood más allá del pin en `package.lock`: `TBD (owner: TBD)`.
- ¿Cuál es el comando oficial para compilar y abrir la app nativa (`app/main.blood`)? Hoy no está en `AGENTS.md`, `README.md` ni `scripts/build-release.ps1`: `TBD (owner: TBD)`.
