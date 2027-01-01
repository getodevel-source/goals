---
title: Contenedores (C4 nivel 2)
owner: TBD
sources:
  - main.blood
  - domain.blood
  - app/main.blood
  - desktop/goals_launcher.blood
  - web/index.html
  - web/manifest.webmanifest
  - web/sw.js
  - web/assets/js/app.js
  - web/assets/js/store.js
  - web/assets/js/views.js
  - web/assets/css/tokens.css
  - web/assets/css/app.css
  - scripts/toast.ps1
  - scripts/start.ps1
  - scripts/build-release.ps1
  - package.blood
verified: 74c49c4
status: current
---

# Contenedores

Goals se compone de ejecutables/procesos en la máquina del usuario: el servidor `goals.exe`, el lanzador `GoalsDesktop.exe`, la ventana app de Edge/Chrome y la app nativa Blood en `app/`, más un almacén JSON local y los assets estáticos que sirve el propio servidor. No hay contenedores remotos ni base de datos (`README.md:109-125`).

```mermaid
flowchart LR
    dueno(["Dueño"])
    subgraph pc["Máquina Windows del usuario"]
        launcher["GoalsDesktop.exe<br/><i>Blood, desktop/goals_launcher.blood</i>"]
        server["goals.exe<br/><i>Blood http.App + Ticker, main.blood</i>"]
        app["GoalsApp.exe<br/><i>Blood + PoraUI, app/main.blood</i>"]
        web["SPA estática web/<br/><i>HTML + ES modules + CSS</i>"]
        store[("data/goals.json<br/><i>JSON, write_atomic</i>")]
        toast["scripts/toast.ps1<br/><i>PowerShell + WinRT</i>"]
        browser["Ventana app Edge/Chrome<br/><i>--app=http://127.0.0.1:8787/</i>"]
    end
    dueno -->|"abre"| launcher
    dueno -->|"abre"| app
    launcher -->|"si 8787 no responde, lanza detached"| server
    launcher -->|"abre --app"| browser
    browser -->|"HTTP /api/* y estáticos"| server
    server -->|"sirve"| web
    server -->|"lee al arrancar / escribe en cada mutación"| store
    app -->|"lee al abrir / escribe en cada mutación"| store
    server -->|"powershell.exe"| toast
```

| Contenedor | Tecnología | Responsabilidad | Código | Desplegado como |
|---|---|---|---|---|
| Servidor Goals | Blood (paquete `pumpum`, deps `http` y, para la app nativa, `ui`/`ui.app`/`poraui*`, versión 0.3.2) | HTTP en `ANY_ADDR:8787`: 35 rutas `/api/*`, estáticos de `web/`, gate PIN opcional, `Ticker` cada 15 s, actualizador y autostart; delega structs y mutaciones en `pumpum.domain` | `main.blood` (`layer App.Goals: http.App, Ticker`, líneas 435-677; `routes`, 454-490; `handle`, 492-676; `main`, 679-684); dominio en `domain.blood` (structs 8-203, rutas 206-222, semilla 248-333, notificaciones 336-457, mutaciones 481-708) | `goals.exe` (raíz de la app o `%LOCALAPPDATA%\Programs\Goals`, `scripts/build-release.ps1:47`, `:62-64`) |
| Lanzador de escritorio | Blood (paquete `pumpum.launcher`) | Comprueba el puerto 8787, arranca `goals.exe` oculto si falta y abre Edge/Chrome en modo app con perfil propio | `desktop/goals_launcher.blood` (`is_server_up` líneas 10-19, `app_dir` 21-32, `find_browser` 49-64, `main` 66-99) | `GoalsDesktop.exe` (`scripts/build-release.ps1:48`) |
| App nativa | Blood + `ui`, `ui.app` y PoraUI v0.4.0 (`package.blood:7-11`) | Ventana nativa 1440×988 con pantallas Hoy y Metas sobre `data/goals.json`; usa las mismas mutaciones de `pumpum.domain` | `app/main.blood` (`load_data` 13-29, `save_data` 31-49, `main` 893-918), tests en `app/app_tests.blood` | `GoalsApp.exe` local (no versionado, `.gitignore:2`); `scripts/build-release.ps1:31-36` no la compila ni `:47-55` la copia al zip |
| SPA web | HTML + ES modules vanilla + CSS, sin bundler | Render por estado, router hash, modales, polling de notificaciones, service worker network-first | `web/index.html`, `web/assets/js/app.js`, `views.js`, `store.js`, `util.js`, `icons.js`, `web/sw.js`, `web/assets/css/{tokens,app}.css` | Archivos estáticos en `<home>/web` servidos por `goals.exe` (`main.blood:static_response`, líneas 405-426; `scripts/build-release.ps1:49`) |
| Almacén de estado | Archivo JSON único (`AppData`) | Persistencia de todo el estado; escritura atómica; respaldo a `goals.old.json` si no decodifica | `domain.blood:AppData` (líneas 137-155), `domain.blood:default_data` (248-333); servidor: `main.blood:load_data` (271-301), `persist_encoded` (307-316), `saved_response` (391-398); app: `app/main.blood:load_data` (13-29), `save_data` (31-49) | `<home>/data/goals.json` (`domain.blood:data_file`, línea 220; `<home>` = `GOALS_HOME` o carpeta del ejecutable, `domain.blood:data_home`, líneas 216-218) |
| Toast nativo | PowerShell + WinRT | Muestra notificaciones del sistema disparadas por el `Ticker` o por `/api/notifications/test` | `scripts/toast.ps1:1-12`, `main.blood:show_windows_toast` (339-360) | `<home>/scripts/toast.ps1` (`main.blood:toast_script_path`, línea 335; `scripts/build-release.ps1:51`) |
| Ventana app | Edge o Chrome con `--app` | UI visible en escritorio; perfil aislado en `<dir>/data/app-profile` | `desktop/goals_launcher.blood:83-91` | No se empaqueta: usa el navegador instalado (`desktop/goals_launcher.blood:find_browser`) |

## Comunicación y estado

- El servidor mantiene un único estado en memoria `Shared<Mutex<AppData>>` creado por `new_state()` (`main.blood:436`, `:303-305`); cada mutación corre bajo el mutex, persiste el `AppData` completo con `write_atomic` y responde el JSON nuevo (`main.blood:saved_response`, líneas 391-398; `persist_encoded`, líneas 307-316).
- El frontend habla solo con `/api/*` usando `fetch` y manda el PIN en el header `x-goals-pin` si existe (`web/assets/js/store.js:api`, líneas 20-29); reemplaza `state.data` con la respuesta y re-renderiza (`web/assets/js/app.js:doMutate`, líneas 135-152).
- La UI hace polling de `/api/state` cada 20 s (`web/assets/js/app.js:608`) y el servidor revisa recordatorios en cada tick de 15 s (`main.blood:682`, `Ticker.tick` líneas 439-452 → `domain.blood:check_due`, líneas 389-457).
- La app nativa lee `data/goals.json` al arrancar (`app/main.blood:13-29`) y lo reescribe con `write_atomic` en cada mutación (`app/main.blood:31-49`); no habla HTTP con el servidor.
- Los estáticos se sirven desde `<home>/web` con `cache_control: no-cache, must-revalidate` (`main.blood:424-425`); el service worker usa estrategia network-first con caché de respaldo y excluye `/api/` (`web/sw.js:13-23`).
- El contrato HTTP y el detalle de cada ruta están en [../api/http-api.md](../api/http-api.md); el modelo de datos en `docs/features/` y la seguridad del canal en [../security/threat-model.md](../security/threat-model.md).

## Open questions

- ¿Se prevé separar el almacén JSON en una base de datos o mantener el archivo único? `TBD (owner: TBD)`
- ¿Debe `goals.exe` atender también TLS propio en vez de depender de `tailscale serve`? `TBD (owner: TBD)`
- ¿El service worker debe cachear también fuentes e íconos para uso offline completo? `TBD (owner: TBD)`
- ¿Qué contenedor queda como UI oficial cuando termine la migración a la app nativa (`app/`): la app nativa, la SPA web o ambos? `TBD (owner: TBD)`
- ¿Se impide ejecutar `goals.exe` y `GoalsApp.exe` a la vez sobre el mismo `data/goals.json`? `TBD (owner: TBD)`
