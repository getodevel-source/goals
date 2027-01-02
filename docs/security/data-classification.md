---
title: Clasificación de datos
owner: TBD
sources:
  - main.blood
  - domain.blood
  - app/main.blood
  - desktop/goals_launcher.blood
  - .gitignore
verified: 74c49c4
status: current
---

# Clasificación de datos

Goals guarda todo el estado del usuario en un único archivo JSON local: `data/goals.json` (`domain.blood:data_file`), cuya ruta base es `GOALS_HOME` o la carpeta del ejecutable (`domain.blood:data_home`, `exe_dir`). El archivo se escribe completo y de forma atómica en cada mutación (`main.blood:persist_encoded`, `saved_response`; en la app nativa, `app/main.blood:save_data`). No hay base de datos, ni cifrado en reposo, ni servicio externo.

Clases usadas (definición del template): **public** · **internal** · **personal** (PII) · **restricted** (financiero, credenciales, salud).

## Inventario de datos

| Dato | Clase | Dónde vive | Quién puede leerlo | Cifrado en reposo / en tránsito | Retención |
|---|---|---|---|---|---|
| PIN de acceso (`settings.pin`, `settings.pin_enabled`) | restricted (credencial) | `data/goals.json` en claro | usuario local; cualquier proceso con acceso al perfil de Windows; cualquier cliente que pase el gate PIN (se devuelve en `GET /api/state` y `GET /api/export`) | no / no (HTTP local; TLS solo en el tramo Tailscale) | TBD (persiste hasta desactivar el PIN o borrar `goals.json`) |
| Perfil (`settings`: `name`, `word`, `year`, `accent`, `language`) | personal | `data/goals.json` | usuario local; clientes con PIN | no / no | TBD |
| Metas e hitos (`goals`: `title`, `category`, `progress`, `due`, `note`, `milestones`) | personal | `data/goals.json` | usuario local; clientes con PIN | no / no | TBD |
| Hábitos y marcas (`habits`, `habit_logs`: `habit_id`, `date`, `done`) | personal | `data/goals.json` | usuario local; clientes con PIN | no / no | TBD |
| Calendario (`events`: `date`, `time`, `title`, `color`) | personal | `data/goals.json` | usuario local; clientes con PIN | no / no | TBD |
| Finanzas (`transactions`: `date`, `title`, `category`, `flow`, `amount`; `savings`: `name`, `target`) | restricted (financiero) | `data/goals.json` | usuario local; clientes con PIN | no / no | TBD |
| Salud (`health`: `date`, `water`, `sleep`, `mood`, `weight`, `note`) | restricted (salud) | `data/goals.json` | usuario local; clientes con PIN | no / no | TBD |
| Reset mensual (`resets`: `worked`, `letting_go`, `intention`, `mood`, `diary`) | personal (diario íntimo) | `data/goals.json` | usuario local; clientes con PIN | no / no | TBD |
| Vision board (`vision`: `title`, `tag`, `theme`) | personal | `data/goals.json` | usuario local; clientes con PIN | no / no | TBD |
| Foco del día (`focus`: `date`, `text`, `done`, `priority`) | personal | `data/goals.json` | usuario local; clientes con PIN | no / no | TBD |
| Bandeja de notificaciones (`notifications`: `kind`, `title`, `body`, `at`, `route`, `read`) | personal (derivado de eventos, metas y logros) | `data/goals.json` | usuario local; clientes con PIN | no / no | el código recorta a las 60 más recientes (`domain.blood:push_notification`); sin retención temporal definida |
| Claves de deduplicación (`sent`) y contador (`next_id`) | internal | `data/goals.json` | usuario local; clientes con PIN | no / no | `sent` se recorta a 200 (`domain.blood:check_due`) |
| Respaldo exportado (`data/goals.export.json`) | restricted (copia completa de todo lo anterior) | `<home>/data/goals.export.json` (`domain.blood:backup_file`, `export_backup`; en la API, `GET /api/export`) | quien tenga acceso al archivo | no / no | TBD (el usuario decide) |
| Copia de esquema viejo (`data/goals.old.json`) | restricted (copia completa) | junto a `goals.json` (`main.blood:load_data`) | usuario local; procesos locales | no / no | TBD (el código la conserva; no la borra) |
| Artefactos de actualización (`data/updates/<ver>/Goals.zip`, `SHA256SUMS.txt`, carpeta extraída) | internal | `domain.blood:install_update_restarting` | usuario local | no / no (integridad SHA-256, no cifrado) | TBD (el código no los borra) |
| Script de inicio automático (`Goals.vbs`) | internal | `%APPDATA%/Microsoft/Windows/Start Menu/Programs/Startup/Goals.vbs` (`domain.blood:autostart_apply`) | usuario local | no / no | TBD (se renombra a `.off` al desactivar) |
| Código y documentación del repo (`main.blood`, `domain.blood`, `app/`, `docs/`, `tools/`, …) | public | repo público `getodevel-source/goals` (`README.md`) | cualquiera | n/a | n/a |

## Dónde vive y quién lo alcanza

- **Disco local**: `data/goals.json` está bajo `<GOALS_HOME>/data/` o la carpeta del ejecutable (`domain.blood:data_home`, `data_file`). `data/` está ignorado por git (`.gitignore`, `/data/`), así que los datos del usuario no se versionan. La API recarga el archivo en cada request/tick y escribe con `std.sys.Fs.write_atomic` bajo mutex (`main.blood:apply_state`, `persist_encoded`); si el JSON es inválido lo mueve a un backup con nombre libre (`data/goals.old.json`, `goals.old.1.json`…) y arranca con `empty_data()`. La app nativa lee el mismo archivo al abrir (`app/main.blood:load_data`) con el mismo criterio y lo reescribe con `write_atomic` (`app/main.blood:save_data`).
- **Red**: el servidor escucha en loopback (`127.0.0.1:8787`) por defecto, en HTTP sin TLS; con `GOALS_BIND=any` escucha en todas las IPv4 (`main.blood:main`). En loopback sólo lo alcanza la misma máquina; con `GOALS_BIND=any`, cualquier equipo que pueda conectarse al puerto. El acceso remoto documentado es Tailscale (`tailscale serve --bg --https=8444 http://127.0.0.1:8787`, `README.md` y `AGENTS.md`), que aporta HTTPS y la membresía de la tailnet; el servidor no lo verifica por sí mismo.
- **App nativa**: `GoalsApp.exe` muestra los datos en pantalla y los edita en `data/goals.json`; no usa la API ni guarda estado en otro lado.
- **Backups**: la app exporta el `AppData` completo a `<home>/data/goals.export.json` (`domain.blood:export_backup`) y lo reimporta con `import_backup`; por HTTP, `GET /api/export` devuelve el `AppData` completo como JSON descargable y `POST /api/import` reemplaza el estado completo por el JSON recibido. Ambos pasan por el gate de PIN cuando está activo.

## Riesgos observados en el código

- **Sin cifrado en reposo**: ni `goals.json` ni el respaldo exportado cifran nada; la protección es la del sistema de archivos y la sesión de Windows.
- **PIN en claro**: el PIN se guarda sin hash en `data/goals.json`, pero se omite en `GET /api/state` y `GET /api/export` (`main.blood:handle`); la app lo muestra en el campo de PIN de Configuración.
- **Respaldo completo**: el archivo exportado contiene salud, finanzas, diario y PIN sin cifrar.
- **Canal HTTP**: en la red local el JSON completo (incluido el header `x-goals-pin`) viaja en claro si no se usa Tailscale u otro túnel.
- **Dos escritores sobre el mismo archivo**: la API recarga antes de leer/mutar y persiste bajo mutex, así que ya no sirve ni pisa cambios de la app con una copia vieja. Si la app y la API mutan en el mismo instante, la app no relee el archivo y el último guardado gana; usar la API para integraciones y la app como UI principal.

## Open questions

- ¿Qué retención se espera para `goals.json`, `goals.old.json`, `goals.export.json` y `data/updates/`? (owner: TBD)
- ¿Debe cifrarse en reposo el archivo de datos o al menos el PIN? (owner: TBD)
- Decidido en 0.6.0: `settings.pin` se excluye de `/api/state` y `/api/export`.
- ¿Qué política aplica a los respaldos exportados por el usuario (almacenamiento, borrado)? (owner: TBD)
- Decidido en 0.6.0: loopback por defecto; `GOALS_BIND=any` habilita LAN/Tailscale directo.
