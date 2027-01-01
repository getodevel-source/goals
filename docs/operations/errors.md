---
title: Catálogo de errores
owner: TBD
sources:
  - main.blood
  - domain.blood
  - app/main.blood
  - tools/release.blood
  - desktop/goals_launcher.blood
verified: 74c49c4
status: current
---

# Catálogo de errores

Convenciones del servidor:

- Los errores de la API usan `ErrorBody { error: str }` (`main.blood:ErrorBody`) serializado por `err_json(status, message)` (`main.blood:err_json`).
- La app nativa no consume la API: llama a `pumpum.domain` directo y muestra el resultado en sus propios mensajes (tarjeta de Configuración, `s.model.cfg_msg` / `upd_msg`).
- Un cliente externo de la API recibe `{"error": "<mensaje>"}` con el status correspondiente; `401 {"error": "pin"}` indica que falta o no coincide el header `x-goals-pin`.

## Errores HTTP

| Código / cuerpo | HTTP | Causa | Qué ve el usuario | Reintentable | Dónde se emite |
|---|---|---|---|---|---|
| `{"error":"pin"}` | 401 | PIN activo (`settings.pin_enabled && settings.pin.len() > 0`) y el header `x-goals-pin` falta o no coincide | En la app no aplica (escribe el archivo directo); un cliente de la API debe reenviar el PIN | sí | `main.blood:handle` |
| `{"error":"json inválido"}` | 400 | El body no decodifica como el struct esperado (`decode_body`) o JSON malformado | Mensaje `json inválido` | no (corregir payload) | `main.blood:decode_body`; propagado en cada `.Err(m) => err_json(400, m)` de `handle` |
| `{"error":"hora diaria inválida, usá HH:MM"}` | 400 | `POST /api/notify/settings` con `daily_time` que `hhmm_minutes` no acepta (`<5` caracteres, hora >23 o minuto >59; `domain.blood:hhmm_minutes`) | Texto del error | no | `main.blood:handle` |
| `{"error":"la anticipación máxima es de 240 minutos"}` | 400 | `POST /api/notify/settings` con `events_lead > 240` | Texto del error | no | `main.blood:handle` |
| `{"error":"no se pudo guardar"}` | 500 | `persist_encoded` no pudo crear `data/` o escribir `data/goals.json` con `write_atomic` | Texto del error | sí (si se resuelve el problema de disco/permisos) | `main.blood:saved_response` |
| `{"error":"no se pudo cambiar el inicio automático"}` | 500 | `pumpum.domain.autostart_apply` no pudo escribir o renombrar `Goals.vbs` | Texto del error | sí | `main.blood:handle` |
| `{"error":"no existe"}` | 404 | Ruta `/api/...` sin match de router | Texto del error | no | `main.blood:not_found_response` |
| `{"error":"not found"}` | 404 | Cualquier ruta fuera de `/api/*` (el servidor no sirve estáticos) | No aplica | no | `main.blood:not_found_response` |

## Errores del actualizador

Todos viajan en `UpdateInfo.error` (`domain.blood:UpdateInfo`) con HTTP 200 en la API, y la app los muestra en la tarjeta de Actualizaciones (`app/main.blood`, `upd_msg`).

| Mensaje exacto (`UpdateInfo.error`) | Causa | Reintentable | Dónde se emite |
|---|---|---|---|
| `No se pudo consultar GitHub (revisá la conexión).` | `gh_latest_tag` falló: `curl.exe` no disponible/exit != 0, o el redirect no termina en `/releases/tag/…` | sí | `domain.blood:1797` (desde `gh_latest_tag`) |
| `No se pudo preparar la carpeta de la actualización.` | `make_dir_all("data/updates/<ver>")` falló | sí | `domain.blood:1818` |
| `No se pudo descargar la actualización.` | `curl.exe` del zip falló o timeout | sí | `domain.blood:1836` |
| `No se pudo verificar la actualización (falta SHA256SUMS).` | `curl.exe` de `SHA256SUMS.txt` falló | sí | `domain.blood:1856` |
| `No se pudo verificar la actualización (no se pudo leer SHA256SUMS).` | No se pudo leer el archivo descargado | sí | `domain.blood:1861` |
| `La verificación SHA-256 falló; no se instaló.` | El hash calculado no coincide o `expected_sha_for` no encontró el asset en `SHA256SUMS.txt` | no (mismo zip) | `domain.blood:1866` |
| `No se pudo descomprimir la actualización.` | `tar.exe -xf` falló o timeout | sí | `domain.blood:1884` |
| `No se pudo iniciar la instalación.` | `spawn_io`/`detach` de PowerShell falló | sí | `domain.blood:1914` |

> Inferred: si la instalación tiene éxito devuelve `available: false` y `error: ""` (`domain.blood:1916`); la app lo interpreta como "lista: la app se reinicia sola" y se cierra (`app/main.blood`, `CfgUpdateInstall`).

## Salud, PIN e importación

| Situación | Respuesta / comportamiento | Dónde |
|---|---|---|
| Health check | `GET /api/health` → 200 `{"ok":true}`; es la única ruta que no pasa por el gate de PIN | `main.blood:handle` |
| PIN activo en la app | El campo de PIN aparece en Configuración sólo si `pin_enabled`; el switch se puede activar con PIN vacío (la API no pide header hasta que haya un PIN cargado) | `app/main.blood:draw_config`, `on` |
| Respaldo exportado | La app escribe `<home>/data/goals.export.json`; si falla muestra `No se pudo exportar el respaldo` | `domain.blood:export_backup`, `app/main.blood` |
| Respaldo importado inválido | Si el archivo no existe o no decodifica como `AppData`, la app muestra `No hay un respaldo válido en data/goals.export.json` y no toca los datos | `domain.blood:import_backup`, `app/main.blood` |
| Importación por HTTP | `POST /api/import` → 400 `{"error":"json inválido"}` si el cuerpo no decodifica como `AppData` | `main.blood:handle` |
| API por Tailscale | Copiar link / Probar API (`/api/health`) muestra `No se pudo copiar el link` / `No se pudo abrir el link` si el portapapeles o el navegador fallan | `app/main.blood` |
| Inicio automático | Si `autostart_apply` falla, la app muestra `No se pudo cambiar el inicio automático` | `app/main.blood` |

## Errores de arranque y logs (stderr)

| Mensaje | Causa | Dónde |
|---|---|---|
| `Goals: no se pudo leer data/goals.json; se usa el estado inicial` | Error de E/S al leer el archivo | `main.blood:load_data` |
| `Goals: data/goals.json no es UTF-8 válido; se usa el estado inicial` | Contenido no UTF-8 | `main.blood:load_data` |
| `Goals: data/goals.json tenía un formato viejo o inválido; se guardó como data/goals.old.json y se arranca con el estado inicial` | Decode de `AppData` falló y el rename a `goals.old.json` funcionó | `main.blood:load_data` |
| `Goals: data/goals.json tenía un formato viejo o inválido; se arranca con el estado inicial` | Decode falló y el rename no se pudo hacer | `main.blood:load_data` |
| `Goals escuchando en http://127.0.0.1:8787 (y en la IP de Tailscale)` | Línea informativa al iniciar la API | `main.blood:main` |
| `Goals: no se pudo mostrar la notificación de Windows` | `powershell.exe` con el toast inline falló o hizo timeout | `domain.blood:show_windows_toast` |
| `goals: no se pudo crear la carpeta de actualización` | `make_dir_all` de `data/updates/<ver>` falló | `domain.blood:install_update_restarting` |
| `goals: no se pudo leer SHA256SUMS.txt` | Lectura del archivo falló | `domain.blood:install_update_restarting` |
| `goals_app: no se pudo leer data/goals.json; se usa estado vacío` | La app nativa no pudo decodificar el archivo (lo renombra a `data/goals.old.json` si puede) y arranca con `empty_data()` | `app/main.blood:load_data` |
| `goals_app: no se pudo crear <dir>` | La app nativa no pudo crear `data/` al guardar | `app/main.blood:save_data` |
| `goals_app: no se pudo guardar data/goals.json` | `write_atomic` de la app nativa falló | `app/main.blood:save_data` |
| `Goals release: <mensaje>` | Falla de la herramienta de release (paso de blood, copia, zip, SHA-256) | `tools/release.blood` |

## Errores del lanzador (`GoalsDesktop.exe`)

Todos salen por stderr con código de salida 1 (`desktop/goals_launcher.blood:fail_exit`):

| Mensaje | Causa |
|---|---|
| `Goals: no se encontró <dir>/GoalsApp.exe. Compilá con: blood build pumpum.app.main -o .\GoalsApp.exe` | Falta compilar la app nativa |
| `Goals: la API no responde en http://127.0.0.1:8787/api/health y no se encontró <dir>/goals.exe. Compilá con: blood build pumpum.main -o .\goals.exe` | Falta compilar la API y no hay nada escuchando en 8787 |
| `Goals: no se pudo iniciar <dir>/goals.exe` | Falló el `spawn` detached |
| `Goals: el servidor no respondió en http://127.0.0.1:8787/api/health tras 15 s` | La API arrancó pero no respondió el health check |
| `Goals: no se pudo iniciar GoalsApp.exe` | Falló el `spawn` detached de la app |

Con `GOALS_LAUNCHER_DRY` definida, el lanzador imprime por stdout el plan (`Goals launcher (dry): …`) y sale con 0.

## Open questions

- No hay códigos de error estructurados ni catálogo de códigos por dominio: los mensajes son texto libre y `TBD (owner: TBD)` si se quiere estabilizar un contrato.
- No se define política de reintentos del actualizador ni de los toasts: `TBD (owner: TBD)`.
- No hay niveles de log ni archivo de log propio: la API, la app y el lanzador escriben por stderr (`TBD (owner: TBD)`).
