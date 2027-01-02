---
title: Contenedores (C4 nivel 2)
owner: TBD
sources:
  - main.blood
  - domain.blood
  - app/main.blood
  - desktop/goals_launcher.blood
  - tools/release.blood
  - package.blood
verified: 74c49c4
status: current
---

# Contenedores

Goals se compone de tres ejecutables Blood que corren en la máquina del usuario: la app nativa `GoalsApp.exe`, el servidor de API JSON `goals.exe` y el lanzador `GoalsDesktop.exe`, más el almacén JSON local y una herramienta de release (`release.exe`) que no se distribuye. No hay contenedores remotos, navegador ni base de datos (`README.md`).

```mermaid
flowchart LR
    dueno(["Dueño"])
    subgraph pc["Máquina Windows del usuario"]
        launcher["GoalsDesktop.exe<br/><i>Blood, desktop/goals_launcher.blood</i>"]
        server["goals.exe<br/><i>Blood http.App + Ticker, main.blood</i>"]
        app["GoalsApp.exe<br/><i>Blood + PoraUI, app/main.blood</i>"]
        store[("data/goals.json<br/><i>JSON, write_atomic</i>")]
    end
    dueno -->|"abre"| launcher
    dueno -->|"abre"| app
    launcher -->|"si /api/health no responde, lanza detached"| server
    launcher -->|"abre detached"| app
    server -->|"lee al arrancar / escribe en cada mutación"| store
    app -->|"lee al abrir / escribe en cada mutación"| store
    server -->|"powershell.exe -Command (toast WinRT inline)"| toast["Windows Toast<br/><i>WinRT</i>"]
```

| Contenedor | Tecnología | Responsabilidad | Código | Desplegado como |
|---|---|---|---|---|
| App nativa | Blood + `ui`, `ui.app` y PoraUI v0.4.0 (`package.blood`) | Ventana nativa 1440×988 con las 9 pantallas (Hoy, Calendario, Metas, Hábitos, Reset, Visión, Money, Health, Configuración) + Notificaciones sobre `data/goals.json`; usa las mutaciones de `pumpum.domain`; recordatorios cada 15 s | `app/main.blood` (`load_data`, `save_data`, `draw_*`, `on`, `run_reminders`, `app_shell`, `main`), tests en `app/app_tests.blood` | `GoalsApp.exe` (`blood build pumpum.app.main`, incluido en el zip por `tools/release.blood`) |
| Servidor Goals | Blood (paquete `pumpum`, deps `http`, versión 0.7.0) | HTTP en loopback:8787 (`GOALS_BIND=any` para la red): 35 rutas `/api/*` (sólo JSON), gate PIN opcional, `Ticker` cada 15 s, actualizador y autostart; delega structs y mutaciones en `pumpum.domain` | `main.blood` (`layer App.Goals: http.App, Ticker`, `routes`, `handle`, `not_found_response`, `main`); dominio en `domain.blood` | `goals.exe` (`blood build pumpum.main`) |
| Lanzador de escritorio | Blood (paquete `pumpum.launcher`) | Valida que exista `GoalsApp.exe`, prueba `/api/health` (curl con fallback TCP), arranca `goals.exe` oculto si no responde, espera hasta 15 s y lanza `GoalsApp.exe` detached | `desktop/goals_launcher.blood` (`port_open`, `api_up`, `wait_api_up`, `app_dir`, `spawn_detached`, `main`) | `GoalsDesktop.exe` (`blood build pumpum.launcher.main`) |
| Almacén de estado | Archivo JSON único (`AppData`) | Persistencia de todo el estado; escritura atómica; respaldo a `goals.old.json` si no decodifica; arranque vacío (`empty_data()`) | `domain.blood:AppData`, `empty_data`, `seed_data`, `data_file`; API: `main.blood:load_data`, `persist_encoded`, `saved_response`; app: `app/main.blood:load_data`, `save_data` | `<home>/data/goals.json` (`<home>` = `GOALS_HOME` o carpeta del ejecutable, `domain.blood:data_home`) |
| Toast nativo | PowerShell + WinRT (inline) | Muestra notificaciones del sistema disparadas por el `Ticker` de la API, por `/api/notifications/test` o por la app | `domain.blood:toast_script`, `domain.blood:show_windows_toast` | Sin archivos en disco: script `-Command` generado en memoria |
| Herramienta de release | Blood (paquete `pumpum.release`) | Corre check/lint/test, compila los tres exes en `dist/Goals-<ver>/`, copia `README.md` y `assets/fonts/`, escribe `VERSION`, zipea (incluye `assets/`) y genera `SHA256SUMS.txt` | `tools/release.blood` | `release.exe` (local, no se distribuye) |

## Comunicación y estado

- El servidor mantiene un único estado en memoria `Shared<Mutex<AppData>>` creado por `new_state()` (`main.blood:new_state`); cada mutación corre bajo el mutex, persiste el `AppData` completo con `write_atomic` y responde el JSON nuevo (`main.blood:saved_response`, `persist_encoded`).
- La app nativa no habla HTTP con el servidor: lee `data/goals.json` al arrancar (`app/main.blood:load_data`) y lo reescribe con `write_atomic` en cada mutación (`app/main.blood:save_data`). Las mutaciones son las mismas de `pumpum.domain`.
- Los recordatorios corren en dos lugares con la misma función `pumpum.domain.check_due`: el `Ticker` de la API cada 15 s (`main.blood:tick`) y la app cada 15 s (`app/main.blood:app_shell` → `Shell.every`), más una pasada al cargar. En render headless (`--headless-render`) la app no corre recordatorios ni persiste.
- Un cliente externo de la API manda el PIN en el header `x-goals-pin` si existe; toda ruta fuera de `/api/*` responde `404 {"error": "not found"}` (`main.blood:not_found_response`).
- El contrato HTTP y el detalle de cada ruta están en [../api/http-api.md](../api/http-api.md); el modelo de datos en `docs/features/` y la seguridad del canal en [../security/threat-model.md](../security/threat-model.md).

## Open questions

- ¿Se prevé separar el almacén JSON en una base de datos o mantener el archivo único? `TBD (owner: TBD)`
- ¿Debe `goals.exe` atender también TLS propio en vez de depender de `tailscale serve`? `TBD (owner: TBD)`
- ¿Se impide ejecutar `goals.exe` y `GoalsApp.exe` a la vez sobre el mismo `data/goals.json`? `TBD (owner: TBD)`
- ¿La app nativa debería reflejar cambios hechos por la API mientras está abierta (hoy no relee el archivo)? `TBD (owner: TBD)`
