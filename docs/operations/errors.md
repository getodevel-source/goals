---
title: Catálogo de errores
owner: TBD
sources:
  - main.blood
  - domain.blood
  - app/main.blood
  - web/assets/js/app.js
  - web/assets/js/store.js
  - web/assets/js/views.js
  - scripts/start.ps1
  - scripts/toast.ps1
  - desktop/goals_launcher.blood
verified: 74c49c4
status: current
---

# Catálogo de errores

Convenciones del servidor:

- Los errores de la API usan `ErrorBody { error: str }` (`main.blood:63-64`) serializado por `err_json(status, message)` (`main.blood:318-320`).
- El frontend `api()` (`web/assets/js/store.js:20-29`) lanza `Error('pin')` con `code: 401` si el status es 401; para el resto lanza `Error(json.error || 'Error ' + status)`.
- La UI muestra `e.message` en un toast de error (`doMutate`, `web/assets/js/app.js:147-151`) o en el cartel de PIN (`app.js:581`).

## Errores HTTP

| Código / cuerpo | HTTP | Causa | Qué ve el usuario | Reintentable | Dónde se emite |
|---|---|---|---|---|---|
| `{"error":"pin"}` | 401 | PIN activo (`settings.pin_enabled && settings.pin.len() > 0`) y el header `x-goals-pin` falta o no coincide | Pantalla de PIN con `PIN incorrecto. Probá de nuevo.` (`app.js:581`); si el 401 llega en una mutación se limpia `goals.pin` y se vuelve a la pantalla de PIN (`app.js:149`) | sí | `main.blood:503` |
| `{"error":"json inválido"}` | 400 | El body no decodifica como el struct esperado (`decode_body`, `main.blood:326-331`) o JSON malformado | Toast con `json inválido` (`app.js:150`) | no (corregir payload) | `main.blood:329`; propagado en cada `.Err(m) => err_json(400, m)` (`main.blood:523` … `:672`) |
| `{"error":"hora diaria inválida, usá HH:MM"}` | 400 | `POST /api/notify/settings` con `daily_time` que `hhmm_minutes` no acepta (`<5` caracteres, hora >23 o minuto >59; `domain.blood:354-360`) | Toast con el texto del error | no | `main.blood:632` |
| `{"error":"la anticipación máxima es de 240 minutos"}` | 400 | `POST /api/notify/settings` con `events_lead > 240` | Toast con el texto del error | no | `main.blood:633` |
| `{"error":"no se pudo guardar"}` | 500 | `persist_encoded` no pudo crear `data/` o escribir `data/goals.json` con `write_atomic` (`main.blood:307-316`, `391-398`) | Toast con `no se pudo guardar` | sí (si se resuelve el problema de disco/permisos) | `main.blood:396` |
| `{"error":"no se pudo cambiar el inicio automático"}` | 500 | `set_autostart` no pudo escribir o renombrar `Goals.vbs` (`main.blood:372-388`, `622-623`) | Toast con el texto del error | sí | `main.blood:623` |
| `{"error":"no existe"}` | 404 | Ruta `/api/...` sin match de router, o fallback `_` del `match` de rutas | Toast con `no existe` | no | `main.blood:410` (estático con prefijo `/api/`), `main.blood:674` |
| texto plano `bad path` | 400 | El path del request no es UTF-8 válido | No aplica a la UI normal | no | `main.blood:408` |
| vacío | 405 | Método distinto de `GET`/`HEAD` sobre un archivo estático | No aplica a la UI normal | no | `main.blood:411-416` |

## Errores del actualizador

Todos viajan en `UpdateInfo.error` (`main.blood:79-87`) con HTTP 200, y el frontend los muestra en toast y en la tarjeta de Actualizaciones (`web/assets/js/app.js:358`, `361`, `380`; `views.js:675`).

| Mensaje exacto (`UpdateInfo.error`) | Causa | Reintentable | Dónde se emite |
|---|---|---|---|
| `No se pudo consultar GitHub (revisá la conexión).` | `gh_latest_tag` falló: `curl.exe` no disponible/exit != 0, o el redirect no termina en `/releases/tag/…` | sí | `main.blood:126` (desde `gh_latest_tag`, `:90-111`) |
| `No se pudo preparar la carpeta de la actualización.` | `make_dir_all("data/updates/<ver>")` falló | sí | `main.blood:156` |
| `No se pudo descargar la actualización.` | `curl.exe` del zip falló o timeout (180 s) | sí | `main.blood:174` |
| `No se pudo verificar la actualización (falta SHA256SUMS).` | `curl.exe` de `SHA256SUMS.txt` falló | sí | `main.blood:195` |
| `No se pudo verificar la actualización (no se pudo leer SHA256SUMS).` | No se pudo leer el archivo descargado | sí | `main.blood:200` |
| `La verificación SHA-256 falló; no se instaló.` | El hash calculado no coincide o `expected_sha_for` no encontró el asset en `SHA256SUMS.txt` | no (mismo zip) | `main.blood:205` |
| `No se pudo descomprimir la actualización.` | `tar.exe -xf` falló o timeout (60 s) | sí | `main.blood:223` |
| `No se pudo preparar el instalador de la actualización.` | `write_atomic` de `apply-update.ps1` falló | sí | `main.blood:237` |
| `No se pudo iniciar la instalación.` | `spawn_io`/`detach` de PowerShell falló | sí | `main.blood:265` |

> Inferred: si `install_update()` tiene éxito devuelve `available: false` y `error: ""` (`main.blood:267`); el frontend no lo interpreta como error y pasa a esperar el reinicio (`app.js:379-384`).

## Salud, PIN e importación

| Situación | Respuesta / comportamiento | Dónde |
|---|---|---|
| Health check | `GET /api/health` → 200 `{"ok":true}`; es la única ruta que no pasa por el gate de PIN (`main.blood:498`) | `main.blood:508` |
| PIN incorrecto al abrir | `loadAll()` falla con 401 → `renderPin()`; en el formulario, 401 muestra `PIN incorrecto. Probá de nuevo.` y otro error muestra `No se pudo conectar con el servidor.` | `web/assets/js/app.js:558-583`, `610-612` |
| PIN activado | El modal exige `pattern="[0-9]{4,6}"`, `maxlength="6"` | `web/assets/js/app.js:259-264` |
| Servidor caído al abrir | Pantalla `No se pudo conectar` con botón `Reintentar` | `web/assets/js/app.js:612` |
| Importación: archivo no es JSON | `JSON.parse` lanza; toast con el mensaje del parser | `web/assets/js/app.js:541-546` |
| Importación: JSON sin forma de respaldo | Se exige `data.settings` y `data.habits` array; si no, error `El archivo no parece un respaldo de Goals` | `web/assets/js/app.js:544` |
| Importación: JSON válido pero no decodifica como `AppData` | `POST /api/import` → 400 `{"error":"json inválido"}` | `main.blood:613-619`, `326-331` |
| Exportación fallida | `!res.ok` → `No se pudo exportar` | `web/assets/js/app.js:437-446` |

## Errores de arranque y logs (stderr)

| Mensaje | Causa | Dónde |
|---|---|---|
| `Goals: no se pudo leer data/goals.json; se usa el estado inicial` | Error de E/S al leer el archivo | `main.blood:277` |
| `Goals: data/goals.json no es UTF-8 válido; se usa el estado inicial` | Contenido no UTF-8 | `main.blood:281` |
| `Goals: data/goals.json tenía un formato viejo o inválido; se guardó como data/goals.old.json y se arranca con el estado inicial` | Decode de `AppData` falló y el rename a `goals.old.json` funcionó | `main.blood:294` |
| `Goals: data/goals.json tenía un formato viejo o inválido; se arranca con el estado inicial` | Decode falló y el rename no se pudo hacer | `main.blood:296` |
| `Goals: no se pudo mostrar la notificación de Windows` | `powershell.exe` + `scripts/toast.ps1` falló o timeout de 15 s | `main.blood:355` |
| `goals: no se pudo crear la carpeta de actualización` | `make_dir_all` de `data/updates/<ver>` falló | `main.blood:154` |
| `goals: no se pudo leer SHA256SUMS.txt` | Lectura del archivo falló | `main.blood:197` |
| `goals: no se pudo escribir apply-update.ps1` | `write_atomic` falló | `main.blood:235` |
| `Goals escuchando en http://127.0.0.1:8787 (y en la IP de Tailscale)` | Línea informativa al iniciar el servidor | `main.blood:681` |
| `goals_app: no se pudo leer data/goals.json; se usa estado vacío` | La app nativa no pudo decodificar el archivo y arranca con `empty_data()` | `app/main.blood:25` |
| `goals_app: no se pudo crear <dir>` | La app nativa no pudo crear `data/` al guardar | `app/main.blood:38` |
| `goals_app: no se pudo guardar data/goals.json` | `write_atomic` de la app nativa falló | `app/main.blood:45` |
| `Goals launcher (dry): servidor en http://127.0.0.1:8787; abriría <navegador>` | Modo dry del lanzador (`GOALS_LAUNCHER_DRY`) | `desktop/goals_launcher.blood:93` |
| `No existe <ruta>. Compilá con: blood build pumpum.main -o .\goals.exe` | `start.ps1` no encontró `goals.exe` | `scripts/start.ps1:5` |
| `No respondió el health check: <mensaje>` | El health check posterior al arranque falló | `scripts/start.ps1:21` |
| `toast.ps1` sale con código 1 | Excepción al crear el toast WinRT | `scripts/toast.ps1:12` |

## Errores mostrados solo en el frontend

| Mensaje | Causa | Dónde |
|---|---|---|
| `Algo salió mal` | Fallback de `doMutate` sin mensaje del servidor | `web/assets/js/app.js:150` |
| `Este navegador no soporta notificaciones` | `Notification` no existe | `web/assets/js/app.js:337` |
| `El navegador bloqueó los avisos` / `No se dio permiso` / `No se pudo pedir el permiso` | Resultado de `Notification.requestPermission()` | `web/assets/js/app.js:340-342` |
| `No se pudo marcar` / `No se pudo vaciar` / `No se pudo probar` | Fallbacks de las acciones de notificaciones | `web/assets/js/app.js:314`, `320`, `334` |
| `No se pudo buscar la actualización` | Fallback cuando `api('/api/update/check')` lanza sin mensaje | `web/assets/js/app.js:361` |

## Open questions

- No hay códigos de error estructurados ni catálogo de códigos por dominio: los mensajes son texto libre y `TBD (owner: TBD)` si se quiere estabilizar un contrato.
- No se define política de reintentos del actualizador ni de los toasts: `TBD (owner: TBD)`.
- No hay niveles de log ni rotación de `data/goals.err.log`: `TBD (owner: TBD)`.
