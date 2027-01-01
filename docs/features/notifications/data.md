---
title: Notificaciones — data model
owner: TBD
sources:
  - domain.blood
  - main.blood
  - main_tests.blood
  - web/assets/js/app.js
  - web/assets/js/views.js
  - web/assets/js/util.js
verified: 74c49c4
status: current
---

# Data model — Notificaciones

Tres estructuras dentro de `AppData` (`domain.blood:AppData`, 138-154): la bandeja `notifications` (`Vec<Notification>`), la configuración `notify` (`NotifySettings`) y las claves de deduplicación `sent` (`Vec<str>`). Todo se persiste en `data/goals.json` con la escritura atómica de `saved_response` (`main.blood:saved_response`, 391-398; `main.blood:persist_encoded`, 307-316).

```mermaid
erDiagram
    APPDATA ||--|| NOTIFY_SETTINGS : notify
    APPDATA ||--o{ NOTIFICATION : notifications
    APPDATA ||--o{ SENT_KEY : sent
    NOTIFICATION {
        u64 id PK
        string kind
        string title
        string body
        string at
        string route
        bool read
    }
    NOTIFY_SETTINGS {
        bool daily_enabled
        string daily_time
        bool events_enabled
        u64 events_lead
        bool reset_enabled
        bool achievements_enabled
        bool system_toasts
    }
    SENT_KEY {
        string key PK
    }
```

## Data dictionary

| Entity.field | Type | Meaning | Valid values | Units / precision | Written by |
|---|---|---|---|---|---|
| notification.id | `u64` | ID de la notificación en la bandeja | único; sale de `AppData.next_id` (semilla 600, `domain.blood:default_data`, 331) | entero | `push_notification` (`domain.blood:337-339`) |
| notification.kind | `str` | Tipo de aviso; `openNotifications` elige el ícono con este campo (`web/assets/js/app.js:278`) | `daily`, `event`, `reset`, `achievement`, `test` (`domain.blood:413,435,449,518,524,585`; `main.blood:660`) | — | `check_due`, `habit_toggle`, `milestone_toggle`, handler de `test` |
| notification.title | `str` | Título mostrado en bandeja, toast del navegador y toast de Windows | texto libre: "Buen día", título del evento, "Cierre de mes", "¡Día completo!", "Primer paso del día", "Hito completado", "Notificación de prueba" | — | igual que `kind` |
| notification.body | `str` | Cuerpo del aviso; el recordatorio diario varía según hábitos pendientes (`domain.blood:404-412`) y el de evento según los minutos restantes (`domain.blood:428-434`) | texto libre | — | igual que `kind` |
| notification.at | `str` | Momento del aviso que la UI formatea con `fmtNotifTime` (`web/assets/js/util.js:79-89`) | `YYYY-MM-DD HH:MM`; `"ahora"` solo si el reloj local no formatea en `test` (`main.blood:655-656`) | minuto | `check_due` (`"${today} ${hm}"`, `domain.blood:391`), `habit_toggle` (`domain.blood:513`), `milestone_toggle` (`domain.blood:584`), `test` |
| notification.route | `str` | Pantalla que abre la notificación al tocarla (`web/assets/js/app.js:302-309`) | `hoy`, `calendario`, `reset`, `metas` (`domain.blood:413,435,449,518,524,585`; `main.blood:660`) | — | igual que `kind` |
| notification.read | `bool` | Leída (no cuenta para la campanita) | `false` al crear (`domain.blood:339`); `true` por `POST /api/notifications/read` vía `notification_read` (`domain.blood:700-704`) | — | `push_notification`; `notification_read` |
| notify.daily_enabled | `bool` | Habilita el recordatorio diario | `true` default (`domain.blood:325`); `false` en `empty_data` (`domain.blood:243`) | — | `POST /api/notify/settings`, desde `notifyCard` (`web/assets/js/views.js:704`) |
| notify.daily_time | `str` | Hora local del recordatorio diario | el handler exige `hhmm_minutes(daily_time) >= 0` (`main.blood:631-632`): largo ≥ 5 y `hh ≤ 23`, `mm ≤ 59` ([0..2] y [3..5]); el rechazo es `400 "hora diaria inválida, usá HH:MM"` (`main.blood:632`) | 24 h | igual (`views.js:706`) |
| notify.events_enabled | `bool` | Habilita avisos de eventos | `true` default | — | igual (`views.js:709`) |
| notify.events_lead | `u64` | Minutos de anticipación del aviso de evento | `0..240`; > 240 → `400 "la anticipación máxima es de 240 minutos"` (`main.blood:633`); la UI ofrece 15/30/60/120 (`views.js:711`) | minutos | igual |
| notify.reset_enabled | `bool` | Habilita el aviso de cierre de mes | `true` default | — | igual (`views.js:714`) |
| notify.achievements_enabled | `bool` | Habilita avisos de logros (hábitos e hitos) | `true` default | — | igual (`views.js:725`) |
| notify.system_toasts | `bool` | Dispara toasts de Windows desde `App.Goals.tick` y desde `POST /api/notifications/test` | `true` default | — | igual (`views.js:721`) |
| sent[i] | `str` | Clave de deduplicación ya emitida | ver formatos abajo | — | `check_due` (`domain.blood:399,427,447`), `habit_toggle` (`domain.blood:517,523`) |

### Formatos de las claves en `sent`

| Clave | Significado | Se agrega en | Se consulta en |
|---|---|---|---|
| `daily:YYYY-MM-DD` | Recordatorio diario ya emitido para ese día local | `domain.blood:396,399` | `domain.blood:398` |
| `event:<event.id>:YYYY-MM-DD` | Aviso del evento ya emitido ese día | `domain.blood:425,427` | `domain.blood:426` |
| `reset:YYYY-MM` | Aviso de cierre de mes ya emitido para ese mes | `domain.blood:445,447` | `domain.blood:446` |
| `allhabits:YYYY-MM-DD` | Logro "¡Día completo!" ya emitido para ese día | `domain.blood:515,517` | `domain.blood:516` |
| `firsthabit:YYYY-MM-DD` | Logro "Primer paso del día" ya emitido para ese día | `domain.blood:521,523` | `domain.blood:522` |

### Topes observados

| Estructura | Tope | Comportamiento al superarlo | Código |
|---|---|---|---|
| `notifications` | 60 | Se descarta el elemento más viejo (`drop_front(1)`) al agregar uno nuevo | `domain.blood:341-343` |
| `sent` | 200 | Se descarta la clave más vieja; el recorte ocurre al final de cada `check_due` (cada tick) | `domain.blood:453-455` |
| `goals.seen` (cliente) | 300 IDs | Se guardan solo los últimos 300 | `web/assets/js/app.js:30` |

> Inferred: como `sent` se recorta por antigüedad sin distinguir tipo de clave, un logro de un día ya recortado podría volver a emitirse si sus condiciones se repiten (por ejemplo `firsthabit:<fecha>` con el hábito desmarcado y vuelto a marcar); el código no lo impide.

## Estado en el cliente (no persistido en el servidor)

| Clave | Tipo | Significado | Valores | Escrito por |
|---|---|---|---|---|
| `goals.seen` | JSON array de `id` numéricos | IDs ya anunciados al usuario para no repetir el aviso del navegador/toast interno | IDs de `notifications`; se recortan los últimos 300 | `saveSeen` (`web/assets/js/app.js:30`) desde `deliverNew` (50) y `afterLoad` (598-599) |

- Al arrancar, `afterLoad` agrega a `goals.seen` todos los IDs que ya están en la bandeja para que lo previo no se dispare como aviso nuevo (`web/assets/js/app.js:594-601`).
- `state.ui.update` no tiene relación con notificaciones; vive en [updates](../updates/data.md).

## Retention

Sin política declarada en el código ni en el repo: la bandeja se recorta a 60 (`domain.blood:341-343`), `sent` a 200 (`domain.blood:453-455`) y `goals.seen` a 300 (`web/assets/js/app.js:30`), pero no hay purga por tiempo, export selectivo ni borrado de `data/goals.old.json`. `TBD (owner: TBD)`.

## Open questions

- ¿Cuánto tiempo deben conservarse las notificaciones leídas y las claves de `sent`?: `TBD (owner: TBD)`.
- ¿Debe la bandeja guardar el texto ya renderizado o un payload tipado por `kind`? Hoy guarda `title`/`body` ya formateados (`domain.blood:406-413,428-435,448-449`): `TBD (owner: TBD)`.
- ¿El tope de 60 notificaciones debe contar solo las leídas o ser configurable?: `TBD (owner: TBD)`.
- ¿Debe `goals.seen` ser por dispositivo o compartirse entre navegador de escritorio y móvil? Hoy es `localStorage` por navegador (`web/assets/js/app.js:28-30`): `TBD (owner: TBD)`.
