---
title: API HTTP de Goals
owner: TBD
sources:
  - main.blood
  - domain.blood
  - main_tests.blood
  - app/main.blood
verified: 74c49c4
status: current
---

# API HTTP de Goals

Referencia mantenida a mano derivada de `main.blood` (rutas, handlers, actualizador) y `domain.blood` (payloads, structs y mutaciones): no se genera desde una especificación, no hay `docs/api/` generado. Al cambiar rutas, payloads o respuestas en `main.blood` o `domain.blood`, actualizá este documento en el mismo cambio.

El servidor es un único binario Blood (`pumpum.main`) que atiende en loopback (`http.LOOPBACK`, o `http.ANY_ADDR` con `GOALS_BIND=any`) el puerto `PORT = 8787` (`main.blood:9`, `main.blood:main`). Expone sólo la API JSON bajo `/api/*`: no sirve archivos estáticos, cualquier otra ruta responde `404 {"error": "not found"}` (`main.blood:not_found_response`). La UI es la app nativa (`app/main.blood`), que lee y escribe `data/goals.json` directo; la API es para integraciones y para el acceso por Tailscale. Los structs y las mutaciones viven en `domain.blood` (namespace `pumpum.domain`), compartidos con la app nativa (`domain.blood:3-5`).

> **v0.6.0 — consistencia y seguridad**: la API recarga `data/goals.json` en cada request/tick y persiste bajo mutex (las mutaciones son atómicas sobre el archivo). `GET /api/state` y `GET /api/export` omiten `settings.pin`. `POST /api/import` sanea IDs, flujos y logs huérfanos, y escribe antes `data/goals.before-import.json`. Los cuerpos mayores a 2 MiB se rechazan; un PIN activo con menos de 4 dígitos numéricos se rechaza con `400`; las fechas inválidas o futuras en `POST /api/habits/toggle` se rechazan con `400`; `daily_time` debe ser `HH:MM` numérico real. Algunas referencias de línea de este documento son anteriores a 0.6.0; los nombres de funciones y rutas siguen siendo válidos.

## Convenciones de la API

| Convención | Regla | Código |
|---|---|---|
| Formato | JSON en cuerpo y respuesta; errores como `{"error": "<mensaje>"}` | `main.blood:ErrorBody` (64), `main.blood:err_json` (127-129) |
| Content-Type | Las respuestas JSON de estado usan `application/json` | `main.blood:saved_response` (150-157) |
| Mutaciones | Toda mutación persiste `data/goals.json` y responde `200` con el `AppData` completo | `main.blood:saved_response` (150-157) |
| IDs | Numéricos (`u64`); cada alta toma el valor de `next_id` y lo incrementa | `domain.blood:AppData.next_id` (153), `domain.blood:habit_add` (481), `goal_add` (535), … |
| Nombres de campos | `snake_case` (`letting_go`, `habit_id`, `events_lead`) | `domain.blood:AppData` (137-155) |
| JSON inválido | Cuerpo que no decodifica al struct esperado → `400 {"error": "json inválido"}` | `main.blood:decode_body` (135-140) |
| Falla de persistencia | Si no se puede escribir `data/goals.json` → `500 {"error": "no se pudo guardar"}` | `main.blood:saved_response` (155) |
| Fechas | `YYYY-MM-DD`; meses `YYYY-MM`; horas `HH:MM` | `domain.blood:seed_data` (248-333), `domain.blood:hhmm_minutes` (354-360) |
| Endpoints de mutación | Todos son `POST`; las lecturas son `GET` | `main.blood:App.Goals.routes` (202-238) |
| Cliente | El cliente sólo habla con `/api/*`; la app nativa no usa la API (comparte `domain.blood` y escribe el JSON) | `main.blood:not_found_response`, `app/main.blood:save_data` |

### Códigos de estado usados

| Código | Cuándo | Código fuente |
|---|---|---|
| `200` | Respuesta correcta (lectura o mutación guardada) | `main.blood:handle` (240-425) |
| `400` | Cuerpo JSON inválido, hora diaria inválida o anticipación fuera de rango | `main.blood:decode_body` (135-140), `main.blood:handle` (377-386) |
| `401` | PIN requerido y header `x-goals-pin` ausente o incorrecto | `main.blood:handle` (246-254) |
| `404` | Ruta `/api/*` desconocida (`{"error": "no existe"}`) o cualquier ruta fuera de `/api/*` (`{"error": "not found"}`) | `main.blood:not_found_response`, `main.blood:handle` (422) |
| `500` | No se pudo persistir el estado o no se pudo cambiar el autostart | `main.blood:saved_response` (155), `main.blood:handle` (371) |

## PIN

- El PIN es opcional y se guarda en `settings.pin_enabled` y `settings.pin` (`domain.blood:Settings`, 8-18).
- Se considera activo sólo si `pin_enabled` es verdadero **y** `pin` no está vacío (`main.blood:handle`, 247; `main.blood:system_info`, 160).
- Si está activo, toda ruta `/api/*` excepto `GET /api/health` exige el header `x-goals-pin` con el valor exacto del PIN; si falta o no coincide responde `401 {"error": "pin"}` (`main.blood:handle`, 246-254).
- `GET /api/health` queda siempre abierto (health check del lanzador y del polling de actualización de la app, exención en `main.blood:handle`).
- La app nativa no consume la API: escribe `data/goals.json` directo y comparte `pumpum.domain`. Un cliente externo (curl, Tailscale, futuro cliente móvil) manda el PIN en el header `x-goals-pin` en cada request y recibe `401 {"error": "pin"}` si no coincide.
- `GET /api/system` informa `pin_required` para que la UI sepa si hay PIN activo (`main.blood:SystemInfo`, 70-77).

## Resumen de rutas

35 rutas registradas en `main.blood:App.Goals.routes` (202-238). Todas responden `401` si el PIN está activo y el header no coincide, salvo `/api/health`.

| # | Método | Ruta | Grupo | Payload / query | Respuesta | PIN |
|---|---|---|---|---|---|---|
| 1 | GET | `/api/health` | salud | — | `{"ok": true}` | no |
| 2 | GET | `/api/state` | estado | — | `AppData` | sí |
| 3 | POST | `/api/settings` | settings | `Settings` | `AppData` | sí |
| 4 | POST | `/api/goals/add` | metas | `GoalAdd` | `AppData` | sí |
| 5 | POST | `/api/goals/update` | metas | `GoalUpdate` | `AppData` | sí |
| 6 | POST | `/api/goals/delete` | metas | `IdPayload` | `AppData` | sí |
| 7 | POST | `/api/goals/milestone/add` | metas | `MilestoneAdd` | `AppData` | sí |
| 8 | POST | `/api/goals/milestone/toggle` | metas | `MilestoneRef` | `AppData` | sí |
| 9 | POST | `/api/goals/milestone/delete` | metas | `MilestoneRef` | `AppData` | sí |
| 10 | POST | `/api/habits/add` | hábitos | `HabitAdd` | `AppData` | sí |
| 11 | POST | `/api/habits/toggle` | hábitos | `HabitToggle` | `AppData` | sí |
| 12 | POST | `/api/habits/delete` | hábitos | `IdPayload` | `AppData` | sí |
| 13 | POST | `/api/events/add` | eventos | `EventAdd` | `AppData` | sí |
| 14 | POST | `/api/events/delete` | eventos | `IdPayload` | `AppData` | sí |
| 15 | POST | `/api/money/add` | dinero | `TransactionAdd` | `AppData` | sí |
| 16 | POST | `/api/money/delete` | dinero | `IdPayload` | `AppData` | sí |
| 17 | POST | `/api/money/goal` | dinero | `SavingsPayload` | `AppData` | sí |
| 18 | POST | `/api/health/save` | salud | `HealthSave` | `AppData` | sí |
| 19 | POST | `/api/reset/save` | reset | `ResetSave` | `AppData` | sí |
| 20 | POST | `/api/vision/add` | visión | `VisionAdd` | `AppData` | sí |
| 21 | POST | `/api/vision/delete` | visión | `IdPayload` | `AppData` | sí |
| 22 | POST | `/api/focus/add` | foco | `FocusAdd` | `AppData` | sí |
| 23 | POST | `/api/focus/toggle` | foco | `FocusToggle` | `AppData` | sí |
| 24 | POST | `/api/focus/delete` | foco | `IdPayload` | `AppData` | sí |
| 25 | POST | `/api/focus/set` | foco | `FocusSet` | `AppData` | sí |
| 26 | POST | `/api/import` | import/export | `AppData` | `AppData` | sí |
| 27 | GET | `/api/export` | import/export | — | `AppData` + `content-disposition` | sí |
| 28 | GET | `/api/system` | sistema | — | `SystemInfo` | sí |
| 29 | POST | `/api/system/autostart` | sistema | `AutostartPayload` | `AppData` | sí |
| 30 | POST | `/api/notify/settings` | notificaciones | `NotifySettings` | `AppData` | sí |
| 31 | POST | `/api/notifications/read` | notificaciones | `NotificationRead` | `AppData` | sí |
| 32 | POST | `/api/notifications/clear` | notificaciones | `EmptyPayload` | `AppData` | sí |
| 33 | POST | `/api/notifications/test` | notificaciones | `EmptyPayload` | `AppData` | sí |
| 34 | GET | `/api/update/check` | actualizaciones | — | `UpdateInfo` | sí |
| 35 | POST | `/api/update/install` | actualizaciones | `EmptyPayload` | `UpdateInfo` | sí |

`IdPayload` es `{"id": <u64>}` (`domain.blood:157-158`); `EmptyPayload` es `{}` (`main.blood:61`).

## Flujo de una petición

```mermaid
flowchart TD
    A["Petición HTTP"] --> B{"¿Coincide una ruta /api/*?"}
    B -->|no| C["not_found_response: 404 JSON"]
    B -->|sí| D{"route == ROUTE_HEALTH"}
    D -->|sí| E["200 {ok: true}"]
    D -->|no| F{"PIN activo y x-goals-pin correcto"}
    F -->|no| G["401 {error: pin}"]
    F -->|sí| H["decode_body del payload"]
    H -->|inválido| I["400 {error: json inválido}"]
    H -->|válido| J["Mutación + saved_response"]
    J -->|persistió| K["200 AppData completo"]
    J -->|falló escribir| L["500 {error: no se pudo guardar}"]
```

## Detalle por grupo

### Salud

- `GET /api/health` → `200 {"ok": true}` (`main.blood:OkBody` 67, `main.blood:handle` 256). Exento de PIN. Lo usan `desktop/goals_launcher.blood:api_up` (curl con fallback TCP) y el polling de actualización de la app (`app/main.blood`, tras `install_update_restarting`).

### Estado

- `GET /api/state` → `200` con el `AppData` completo, sin persistir (`main.blood:handle` 257-260). La app nativa no lo consulta: lee `data/goals.json` al abrir (`app/main.blood:load_data`). Sirve para integraciones y para verificar el estado por Tailscale.

`AppData` (`domain.blood:137-155`) es la forma de todas las respuestas de mutación:

| Campo | Tipo | Notas |
|---|---|---|
| `settings` | `Settings` | `name`, `word`, `year`, `accent`, `autostart`, `pin_enabled`, `pin`, `language` |
| `goals` | `Goal[]` | cada `Goal` incluye `milestones: Milestone[]` |
| `habits` | `Habit[]` | `id`, `title`, `category`, `color` |
| `habit_logs` | `HabitLog[]` | `habit_id`, `date`, `done` |
| `events` | `Event[]` | `id`, `date`, `time`, `title`, `color` |
| `transactions` | `Transaction[]` | `id`, `date`, `title`, `category`, `flow`, `amount` (`i64`) |
| `health` | `HealthDay[]` | `date`, `water`, `sleep`, `mood`, `weight`, `note` |
| `resets` | `ResetEntry[]` | `month`, `worked`, `letting_go`, `intention`, `mood`, `diary` |
| `vision` | `VisionItem[]` | `id`, `title`, `tag`, `theme` |
| `focus` | `FocusTask[]` | `id`, `date`, `text`, `done`, `priority` |
| `savings` | `SavingsGoal` | `name`, `target` (`i64`) |
| `notify` | `NotifySettings` | `daily_enabled`, `daily_time`, `events_enabled`, `events_lead`, `reset_enabled`, `achievements_enabled`, `system_toasts` |
| `notifications` | `Notification[]` | `id`, `kind`, `title`, `body`, `at`, `route`, `read` |
| `sent` | `string[]` | claves de deduplicación de recordatorios (`domain.blood:check_due`, 453-455) |
| `next_id` | `u64` | próximo ID numérico |

> Inferred: `sent` y `next_id` son detalles internos; los clientes de la API los reciben pero no los usan.

### Settings

- `POST /api/settings` — payload `Settings` completo (`domain.blood:8-18`): `name`, `word`, `year`, `accent`, `autostart`, `pin_enabled`, `pin`, `language`. Reemplaza `d.settings` con los valores recibidos y responde `AppData` (`main.blood:handle` 518-524).
- Errores: `400 json inválido`, `500 no se pudo guardar`.
- Nota: esta ruta no ejecuta el autostart; el inicio automático real se cambia con `POST /api/system/autostart` (ver Sistema). La app nativa guarda el perfil por `pumpum.domain.settings_save` y aplica el autostart con `pumpum.domain.autostart_apply`.
- El PIN se activa/desactiva por esta misma ruta cambiando `pin_enabled` y `pin` (la app lo hace desde la tarjeta de PIN de Configuración).

### Metas e hitos

| Ruta | Payload | Mutación | Código |
|---|---|---|---|
| `POST /api/goals/add` | `{"title","category","due","note"}` (`GoalAdd`, `domain.blood:166-167`) | Crea meta con `id = next_id`, `progress: 0`, `milestones: []` | `domain.blood:goal_add` (535-539) |
| `POST /api/goals/update` | `{"id","title","category","due","note","progress"}` (`GoalUpdate`, `domain.blood:169-170`) | Sobrescribe los campos de la meta con ese `id` | `domain.blood:goal_update` (541-551) |
| `POST /api/goals/delete` | `{"id"}` (`IdPayload`, `domain.blood:157-158`) | Quita la meta con ese `id` | `domain.blood:goal_delete` (553-555) |
| `POST /api/goals/milestone/add` | `{"goal_id","title"}` (`MilestoneAdd`, `domain.blood:172-173`) | Agrega hito con `id = next_id`, `done: false` a la meta indicada | `domain.blood:milestone_add` (557-565) |
| `POST /api/goals/milestone/toggle` | `{"goal_id","milestone_id"}` (`MilestoneRef`, `domain.blood:175-176`) | Invierte `done`; si pasa a `done` y `notify.achievements_enabled`, agrega notificación `achievement` | `domain.blood:milestone_toggle` (567-587) |
| `POST /api/goals/milestone/delete` | `{"goal_id","milestone_id"}` (`MilestoneRef`) | Quita el hito de la meta indicada | `domain.blood:milestone_delete` (589-595) |

Todas responden `AppData`; si el `id`/`goal_id` no existe, la mutación no cambia nada y responde igual `200` con el estado actual.

### Hábitos

| Ruta | Payload | Mutación | Código |
|---|---|---|---|
| `POST /api/habits/add` | `{"title","category","color"}` (`HabitAdd`, `domain.blood:160-161`) | Crea hábito con `id = next_id` | `domain.blood:habit_add` (481-485) |
| `POST /api/habits/toggle` | `{"habit_id","date"}` (`HabitToggle`, `domain.blood:163-164`) | Invierte `done` del log de ese día o crea el log con `done: true`; si corresponde, agrega notificación `achievement` (día completo / primer paso) | `domain.blood:habit_toggle` (487-528) |
| `POST /api/habits/delete` | `{"id"}` (`IdPayload`) | Quita el hábito y todos sus `habit_logs` | `domain.blood:habit_delete` (530-533) |

Todas responden `AppData`.

### Eventos

| Ruta | Payload | Mutación | Código |
|---|---|---|---|
| `POST /api/events/add` | `{"date","time","title","color"}` (`EventAdd`, `domain.blood:178-179`) | Crea evento con `id = next_id` | `domain.blood:event_add` (597-601) |
| `POST /api/events/delete` | `{"id"}` (`IdPayload`) | Quita el evento | `domain.blood:event_delete` (603-605) |

Todas responden `AppData`.

### Dinero

| Ruta | Payload | Mutación | Código |
|---|---|---|---|
| `POST /api/money/add` | `{"date","title","category","flow","amount"}` (`TransactionAdd`, `domain.blood:181-182`) | Crea movimiento con `id = next_id`; `amount` es entero (`i64`) | `domain.blood:transaction_add` (607-611) |
| `POST /api/money/delete` | `{"id"}` (`IdPayload`) | Quita el movimiento | `domain.blood:transaction_delete` (613-615) |
| `POST /api/money/goal` | `{"name","target"}` (`SavingsPayload`, `domain.blood:184-185`) | Reemplaza `savings` completo | `domain.blood:savings_set` (617-619) |

Todas responden `AppData`.

- `flow` en el código: el fixture `seed_data()` usa `"income"` y `"expense"` (`domain.blood:seed_data` 289-298) y la app sólo ofrece esos dos valores. El backend no valida `flow`: cualquier string se acepta y se guarda tal cual (`domain.blood:transaction_add`, 607-611).
- `amount` y `target` son `i64`; la app redondea a entero antes de enviar (`app/main.blood:parse_amount`). No hay campo de moneda en `Transaction` ni en `SavingsGoal`.

### Salud (Health)

- `POST /api/health/save` — payload `HealthSave` (`domain.blood:187-188`): `date`, `water`, `sleep` (`f64`), `mood`, `weight` (`f64`), `note`. Upsert por `date`: si existe un `HealthDay` con esa fecha lo reemplaza, si no lo agrega (`domain.blood:health_save`, 621-636). Responde `AppData`.
- Errores: `400 json inválido`, `500 no se pudo guardar`.

### Reset

- `POST /api/reset/save` — payload `ResetSave` (`domain.blood:190-191`): `month`, `worked`, `letting_go`, `intention`, `mood`, `diary`. Upsert por `month` (`YYYY-MM`) (`domain.blood:reset_save`, 638-653). Responde `AppData`.

### Visión

| Ruta | Payload | Mutación | Código |
|---|---|---|---|
| `POST /api/vision/add` | `{"title","tag","theme"}` (`VisionAdd`, `domain.blood:193-194`) | Crea pieza con `id = next_id`; `theme` es índice numérico | `domain.blood:vision_add` (655-659) |
| `POST /api/vision/delete` | `{"id"}` (`IdPayload`) | Quita la pieza | `domain.blood:vision_delete` (661-663) |

Todas responden `AppData`.

### Foco (prioridad y tareas del día)

| Ruta | Payload | Mutación | Código |
|---|---|---|---|
| `POST /api/focus/add` | `{"date","text","priority"}` (`FocusAdd`, `domain.blood:196-197`) | Crea tarea con `id = next_id`, `done: false` | `domain.blood:focus_add` (665-669) |
| `POST /api/focus/toggle` | `{"id"}` (`FocusToggle`, `domain.blood:199-200`) | Invierte `done` de la tarea | `domain.blood:focus_toggle` (671-677) |
| `POST /api/focus/delete` | `{"id"}` (`IdPayload`) | Quita la tarea | `domain.blood:focus_delete` (679-681) |
| `POST /api/focus/set` | `{"date","text"}` (`FocusSet`, `domain.blood:202-203`) | Reemplaza el texto de la tarea prioritaria de ese día (o la crea con `priority: true`, `done: false`) sin duplicarla | `domain.blood:focus_set` (683-698) |

Todas responden `AppData`.

### Import / Export

- `POST /api/import` - payload `AppData` completo. Reemplaza todo el estado en memoria y persiste (`main.blood:handle` 361-367). Responde el `AppData` importado. Errores: `400 json inválido` si el cuerpo no decodifica como `AppData`; `500 no se pudo guardar`. La app nativa no usa esta ruta: exporta e importa con `pumpum.domain.export_backup` / `import_backup` sobre `data/goals.export.json`.
- `GET /api/export` - responde `200` con el `AppData` serializado y header `content-disposition: attachment; filename="goals-backup.json"` (`main.blood:handle` 261-264).

### Sistema y autostart

- `GET /api/system` → `200` con `SystemInfo` (`main.blood:70-77`, `main.blood:system_info` 159-162):

| Campo | Tipo | Origen |
|---|---|---|
| `autostart` | `bool` | `settings.autostart` |
| `version` | `str` | `pumpum.domain.APP_VERSION` (`domain.blood:1468`) |
| `data_path` | `str` | ruta de `data/goals.json` (`domain.blood:data_file`, 220-222) |
| `port` | `u16` | `const PORT` (`main.blood:9`) |
| `public_url` | `str` | `pumpum.domain.public_url()` (`GOALS_PUBLIC_URL` o `http://127.0.0.1:8787`) |
| `pin_required` | `bool` | `settings.pin_enabled && settings.pin.len() > 0` (`main.blood:handle`, 247-252) |

- `POST /api/system/autostart` - payload `{"enabled": <bool>}` (`AutostartPayload`, `main.blood:55`). Crea o deshabilita `Goals.vbs` en la carpeta Startup de Windows (`pumpum.domain.autostart_apply`, `domain.blood:1558`), actualiza `settings.autostart` y responde `AppData` (`main.blood:handle` 368-373).
- Errores: `400 json inválido`; `500 {"error": "no se pudo cambiar el inicio automático"}` si `autostart_apply` devuelve falso (`main.blood:371`).

### Notificaciones

| Ruta | Payload | Efecto | Código |
|---|---|---|---|
| `POST /api/notify/settings` | `NotifySettings` completo (`domain.blood:115-124`) | Reemplaza `d.notify` | `main.blood:handle` 377-386 |
| `POST /api/notifications/read` | `{"id": <u64>}` (`NotificationRead`, `main.blood:58`) | Marca `read: true` en esa notificación; `id: 0` marca todas (`domain.blood:notification_read`, 710-715) | `main.blood:handle` 387-393 |
| `POST /api/notifications/clear` | `{}` (`EmptyPayload`) | Vacía `d.notifications` (`domain.blood:notification_clear`, 716-718) | `main.blood:handle` 394-400 |
| `POST /api/notifications/test` | `{}` (`EmptyPayload`) | Agrega una notificación `kind: "test"` y, si `notify.system_toasts`, dispara un toast de Windows | `main.blood:handle` 401-416 |

- `POST /api/notify/settings` valida `daily_time` como `HH:MM` y `events_lead <= 240`. Errores: `400 {"error": "hora diaria inválida, usá HH:MM"}` y `400 {"error": "la anticipación máxima es de 240 minutos"}` (`main.blood:handle` 379-381).
- Las notificaciones se generan además de forma automática cada 15 s por el `Ticker` (`main.blood:tick`, 187-200; `http.serve_with` con `tick_ms: Some(15_000)`, `main.blood:main` 427-432): recordatorio diario, aviso de evento dentro de `events_lead`, cierre de mes el último día desde las 18:00 (`now_min >= 1080`) y logros (`domain.blood:check_due`, 389-457; `domain.blood:habit_toggle`, 506-527; `domain.blood:milestone_toggle`, 583-586). El historial se recorta a 60 notificaciones (`domain.blood:push_notification`, 341-343) y las claves de dedupe en `sent` a 200 (`domain.blood:check_due`, 453-455).
- Todas responden `AppData`.

### Actualizaciones

- `GET /api/update/check` → `200` con `UpdateInfo` (`domain.blood:UpdateInfo`): `current`, `latest`, `available`, `url`, `notes`, `error` (`pumpum.domain.check_update`, `domain.blood:1784`). Sigue el redirect de `github.com/getodevel-source/goals/releases/latest` con `curl.exe`; si falla devuelve `available: false` y `error: "No se pudo consultar GitHub (revisá la conexión)."`.
- `POST /api/update/install` — payload `{}` (`EmptyPayload`). Descarga el zip y `SHA256SUMS.txt` a `data/updates/<ver>/`, verifica SHA-256 con `std.crypto.sha256`, extrae con `tar.exe`, lanza un aplicador PowerShell inline en segundo plano (`pumpum.domain.update_apply_script`, sin archivos `.ps1` en disco) y responde `UpdateInfo` (`pumpum.domain.install_update`, `domain.blood:1920`; `main.blood:handle` 670-673). La respuesta llega antes de que el proceso se reinicie; errores de cada etapa se devuelven en el campo `error` con `200` (p. ej. `"No se pudo descargar la actualización."`, `"La verificación SHA-256 falló; no se instaló."`).
- Errores HTTP: `400 json inválido` en `install`.

## Rutas desconocidas

`not_found_response` (`main.blood:not_found_response`) atiende toda petición que no coincide con una ruta registrada (`route == http.NO_ROUTE || route == 0`):

| Caso | Respuesta | Código |
|---|---|---|
| Ruta `/api/*` sin match | `404 {"error": "no existe"}` | `main.blood:not_found_response` |
| Cualquier ruta fuera de `/api/*` (`/`, `/index.html`, `/assets/*`, …) | `404 {"error": "not found"}` | `main.blood:not_found_response` |

- El servidor no sirve archivos estáticos: la UI es la app nativa (`app/main.blood`).
- Las rutas no registradas no pasan por el gate de PIN; el chequeo de PIN sólo aplica a rutas registradas (`main.blood:handle`).

## Open questions

- Política de versionado y compatibilidad de payloads: `TBD (owner: TBD)`.
- Límites de tamaño de cuerpo aceptado por el servidor HTTP: `TBD (owner: TBD)`.
- Si `POST /api/settings` debería sincronizar el autostart real en vez de dejarlo sólo en `POST /api/system/autostart`: `TBD (owner: TBD)`.
- Si `flow` debe validarse en el servidor (`income`/`expense`) o permanece libre: `TBD (owner: TBD)`.
- Si se requiere autenticación más allá del PIN para el acceso por Tailscale: ver [security/auth.md](../security/auth.md) y `TBD (owner: TBD)`.

## See also

- [Configuración](../operations/config.md) — variables de entorno (`GOALS_HOME`, `GOALS_EXE`) y rutas de datos.
- [Errores](../operations/errors.md) — catálogo de errores.
- [Autenticación](../security/auth.md) — PIN y acceso por Tailscale.
- `README.md` — comandos de ejecución y arquitectura general.
