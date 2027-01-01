---
title: Clasificación de datos
owner: TBD
sources:
  - main.blood
  - domain.blood
  - app/main.blood
  - web/assets/js/app.js
  - web/assets/js/store.js
  - desktop/goals_launcher.blood
  - scripts/start.ps1
  - .gitignore
verified: 74c49c4
status: current
---

# Clasificación de datos

Goals guarda todo el estado del usuario en un único archivo JSON local: `data/goals.json` (`domain.blood:data_file`, líneas 220-222), cuya ruta base es `GOALS_HOME` o la carpeta del ejecutable (`domain.blood:data_home`, líneas 216-218; `exe_dir`, 206-214). El archivo se escribe completo y de forma atómica en cada mutación (`main.blood:persist_encoded`, líneas 307-316; `saved_response`, 391-398; en la app nativa, `app/main.blood:save_data`, líneas 31-49). No hay base de datos, ni cifrado en reposo, ni servicio externo.

Clases usadas (definición del template): **public** · **internal** · **personal** (PII) · **restricted** (financiero, credenciales, salud).

## Inventario de datos

| Dato | Clase | Dónde vive | Quién puede leerlo | Cifrado en reposo / en tránsito | Retención |
|---|---|---|---|---|---|
| PIN de acceso (`settings.pin`, `settings.pin_enabled`) | restricted (credencial) | `data/goals.json` en claro; `localStorage["goals.pin"]` en el perfil del navegador | usuario local; cualquier proceso con acceso al perfil de Windows; cualquier cliente que pase el gate PIN (se devuelve en `GET /api/state` y `GET /api/export`) | no / no (HTTP local; TLS solo en el tramo Tailscale) | TBD (persiste hasta desactivar el PIN o borrar `goals.json`) |
| Perfil (`settings`: `name`, `word`, `year`, `accent`, `language`) | personal | `data/goals.json` | usuario local; clientes con PIN | no / no | TBD |
| Metas e hitos (`goals`: `title`, `category`, `progress`, `due`, `note`, `milestones`) | personal | `data/goals.json` | usuario local; clientes con PIN | no / no | TBD |
| Hábitos y marcas (`habits`, `habit_logs`: `habit_id`, `date`, `done`) | personal | `data/goals.json` | usuario local; clientes con PIN | no / no | TBD |
| Calendario (`events`: `date`, `time`, `title`, `color`) | personal | `data/goals.json` | usuario local; clientes con PIN | no / no | TBD |
| Finanzas (`transactions`: `date`, `title`, `category`, `flow`, `amount`; `savings`: `name`, `target`) | restricted (financiero) | `data/goals.json` | usuario local; clientes con PIN | no / no | TBD |
| Salud (`health`: `date`, `water`, `sleep`, `mood`, `weight`, `note`) | restricted (salud) | `data/goals.json` | usuario local; clientes con PIN | no / no | TBD |
| Reset mensual (`resets`: `worked`, `letting_go`, `intention`, `mood`, `diary`) | personal (diario íntimo) | `data/goals.json` | usuario local; clientes con PIN | no / no | TBD |
| Vision board (`vision`: `title`, `tag`, `theme`) | personal | `data/goals.json` | usuario local; clientes con PIN | no / no | TBD |
| Foco del día (`focus`: `date`, `text`, `done`, `priority`) | personal | `data/goals.json` | usuario local; clientes con PIN | no / no | TBD |
| Bandeja de notificaciones (`notifications`: `kind`, `title`, `body`, `at`, `route`, `read`) | personal (derivado de eventos, metas y logros) | `data/goals.json` | usuario local; clientes con PIN | no / no | el código recorta a las 60 más recientes (`domain.blood:push_notification`, líneas 341-343); sin retención temporal definida |
| Claves de deduplicación (`sent`) y contador (`next_id`) | internal | `data/goals.json` | usuario local; clientes con PIN | no / no | `sent` se recorta a 200 (`domain.blood:check_due`, líneas 453-455) |
| Respaldo exportado (`goals-backup.json` o `goals-backup-<fecha>.json`) | restricted (copia completa de todo lo anterior) | descarga del navegador (`web/assets/js/app.js:actions['export']`; `main.blood:ROUTE_EXPORT`, ruta en 481, handler 513-516) | quien tenga el archivo descargado | no / no | TBD (el usuario decide) |
| Copia de esquema viejo (`data/goals.old.json`) | restricted (copia completa) | junto a `goals.json` (`main.blood:load_data`, línea 288) | usuario local; procesos locales | no / no | TBD (el código la conserva; no la borra) |
| Perfil del navegador (`data/app-profile`: `localStorage` con `goals.pin`, `goals.seen`, `goals.view`, caché y cookies) | restricted (contiene el PIN) / personal | `${dir}/data/app-profile` (`desktop/goals_launcher.blood`, línea 87) | usuario local; procesos locales | no / no | TBD |
| Logs del servidor (`data/goals.err.log`, `data/goals.out.log`) | internal | `scripts/start.ps1`, línea 15 | usuario local | no / no | TBD (sin rotación en el código) |
| Artefactos de actualización (`data/updates/<ver>/Goals.zip`, `SHA256SUMS.txt`, `apply-update.ps1`) | internal | `main.blood:install_update`, líneas 153 y 227 | usuario local | no / no (integridad SHA-256, no cifrado) | TBD (el código no los borra) |
| Script de inicio automático (`Goals.vbs`) | internal | `%APPDATA%/Microsoft/Windows/Start Menu/Programs/Startup/Goals.vbs` (`main.blood:startup_vbs_path`, línea 365) | usuario local | no / no | TBD (se renombra a `.off` al desactivar) |
| Archivos estáticos de la UI (`web/**`) | public | carpeta `web/` servida por `static_response` (`main.blood:405-426`) | cualquiera que alcance el puerto | no / no | n/a |
| Código y documentación del repo (`main.blood`, `web/`, `docs/`, `scripts/`, …) | public | repo público `getodevel-source/goals` (`README.md`) | cualquiera | n/a | n/a |

## Dónde vive y quién lo alcanza

- **Disco local**: `data/goals.json` está bajo `<GOALS_HOME>/data/` o la carpeta del ejecutable (`domain.blood:data_home`, `data_file`). `data/` está ignorado por git (`.gitignore`, línea `/data/`), así que los datos del usuario no se versionan. El servidor escribe con `std.sys.Fs.write_atomic` (`main.blood:312`) y tolera archivo ausente (semilla `default_data()`, `domain.blood:default_data` 248-333) o JSON inválido (lo renombra a `data/goals.old.json` y vuelve a la semilla; `main.blood:271-301`). La app nativa lee el mismo archivo al abrir (`app/main.blood:13-29`), con respaldo a `empty_data()` (`domain.blood:238-246`) si no decodifica, y lo reescribe con `write_atomic` (`app/main.blood:42`).
- **Red**: el servidor escucha en `http.ANY_ADDR` (todas las IPv4) en el puerto `8787` (`main.blood:main`, línea 682), en HTTP sin TLS. Por `127.0.0.1` lo alcanza la misma máquina; por la IP de red, cualquier equipo que pueda conectarse al puerto. El acceso remoto documentado es Tailscale (`tailscale serve --bg --https=8444 http://127.0.0.1:8787`, `README.md` y `AGENTS.md`), que aporta HTTPS y la membresía de la tailnet; el servidor no lo verifica por sí mismo.
- **Navegador**: el frontend consume `/api/state` y guarda PIN y estado de UI en `localStorage` (`web/assets/js/store.js:state`, `web/assets/js/app.js`); el lanzador usa un perfil propio en `data/app-profile` (`desktop/goals_launcher.blood:87`), de modo que ese `localStorage` no se comparte con el navegador normal.
- **Service worker**: `web/sw.js` cachea solo GET de la UI y excluye `/api/*` (`if (url.pathname.startsWith('/api/')) return;`), por lo que no almacena datos del usuario.
- **Backups**: `GET /api/export` devuelve el `AppData` completo como JSON descargable (`main.blood:513-516`); `POST /api/import` reemplaza el estado completo por el JSON recibido (`main.blood:613-619`). Ambos pasan por el gate de PIN cuando está activo.

## Riesgos observados en el código

- **Sin cifrado en reposo**: ni `goals.json` ni el `localStorage` cifran nada; la protección es la del sistema de archivos y la sesión de Windows.
- **PIN en claro**: el PIN se serializa en `GET /api/state` y `GET /api/export` y se incrusta en el HTML de Configuración (`web/assets/js/views.js:configView`, línea 586).
- **Respaldo completo**: el archivo exportado contiene salud, finanzas, diario y PIN sin cifrar.
- **Canal HTTP**: en la red local el JSON completo (incluido el header `x-goals-pin`) viaja en claro si no se usa Tailscale u otro túnel.
- **Dos escritores sobre el mismo archivo**: `goals.exe` (`main.blood:391-398`) y `GoalsApp.exe` (`app/main.blood:31-49`) escriben `data/goals.json` completo sin coordinarse entre sí; el último que escribe pisa el estado del otro.

## Open questions

- ¿Qué retención se espera para `goals.json`, `goals.old.json`, logs y `data/updates/`? (owner: TBD)
- ¿Debe cifrarse en reposo el archivo de datos o al menos el PIN? (owner: TBD)
- ¿Debe excluirse `settings.pin` de `/api/state` y de los respaldos exportados? (owner: TBD)
- ¿Qué política aplica a los respaldos exportados por el usuario (almacenamiento, borrado)? (owner: TBD)
- ¿El acceso por `http.ANY_ADDR` en LAN está previsto o debe restringirse a loopback? (owner: TBD)
