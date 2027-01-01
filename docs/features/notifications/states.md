---
title: Notificaciones — states
owner: TBD
sources:
  - domain.blood
  - main.blood
  - main_tests.blood
  - web/assets/js/app.js
verified: 74c49c4
status: current
---

# States — Notificaciones

El único campo de estado en una entidad de notificaciones es `Notification.read` (`domain.blood:Notification`, 127-135). Además, las claves de `AppData.sent` tienen su propio ciclo (ausente → emitida → recortada) que controla si un recordatorio puede volver a generarse.

## Notification

```mermaid
stateDiagram-v2
    [*] --> no_leida: push_notification (read=false)
    no_leida --> leida: POST /api/notifications/read [id igual o id=0]
    leida --> [*]: POST /api/notifications/clear
    no_leida --> [*]: clear o recorte a 60
    leida --> [*]: recorte a 60
```

| From | To | Trigger | Guard | Code |
|---|---|---|---|---|
| (alta) | no_leida | `push_notification` desde `check_due`, `habit_toggle`, `milestone_toggle` o `POST /api/notifications/test` | — | `domain.blood:push_notification` (336-345) |
| no_leida | leida | `POST /api/notifications/read` con `{"id": N}` | `n.id == N` | `domain.blood:notification_read` (700-704); `main.blood:handle` `ROUTE_NOTIF_READ` (639-645) |
| no_leida | leida | `POST /api/notifications/read` con `{"id": 0}` | `id == 0` marca todas | `domain.blood:702`; `main.blood:639-645` |
| no_leida | leida | clic en un ítem de la bandeja | — | `web/assets/js/app.js:actions['notif-open']` (302-309) |
| no_leida | leida | botón "Marcar todas leídas" | hay al menos una no leída | `web/assets/js/app.js:actions['notif-read-all']` (310-315); botón solo si `unread` (291) |
| no_leida / leida | (baja) | `POST /api/notifications/clear` | — | `domain.blood:notification_clear` (706-708); `main.blood:646-652` |
| no_leida / leida | (baja) | recorte al superar 60: se elimina la más vieja | `notifications.len() > 60` | `domain.blood:push_notification` (341-343) |

Condiciones que generan altas (`push_notification`):

| Origen | Condición | Guard | Código |
|---|---|---|---|
| Recordatorio diario | `notify.daily_enabled` | `target >= 0`, `now_min >= daily_time` y clave `daily:<today>` no emitida | `domain.blood:395-415` |
| Aviso de evento | `notify.events_enabled` y evento con `date == today` y `time.len() >= 5` | `ev_min >= 0`, `now_min <= ev_min`, `ev_min - now_min <= events_lead` y clave `event:<id>:<today>` no emitida | `domain.blood:417-441` |
| Cierre de mes | `notify.reset_enabled` | `now_min >= 1080` (18:00), `is_last_day_of_month(today)` y clave `reset:<YYYY-MM>` no emitida | `domain.blood:443-451` |
| Logro día completo | `notify.achievements_enabled` al marcar (no desmarcar) un hábito | `now_done`, `done == total`, `total > 0`, clave `allhabits:<today>` no emitida | `domain.blood:506-519` |
| Logro primer paso | `notify.achievements_enabled` al marcar un hábito | `now_done`, `done == 1`, clave `firsthabit:<today>` no emitida | `domain.blood:506-526` |
| Logro hito | `notify.achievements_enabled` al completar un hito | `now_done` true (hito pasa a `done`) | `domain.blood:583-586` |
| Prueba | `POST /api/notifications/test` | — | `main.blood:653-668` |

## Clave de deduplicación (`AppData.sent`)

```mermaid
stateDiagram-v2
    [*] --> ausente
    ausente --> emitida: check_due o habit_toggle agrega la clave
    emitida --> emitida: tick posterior (already_sent = true)
    emitida --> recortada: sent.len() > 200 [drop_front(1) al final de check_due]
    recortada --> [*]
```

| From | To | Trigger | Guard | Code |
|---|---|---|---|---|
| ausente | emitida | `check_due` (daily / event / reset) o `habit_toggle` (allhabits / firsthabit) | `!already_sent(d, key)` | `domain.blood:already_sent` (347-352); `domain.blood:398-399,426-427,446-447,516-517,522-523` |
| emitida | recortada | fin de `check_due` en cualquier tick | `d.sent.len() > 200` | `domain.blood:453-455` |
| ausente | (sin cambio) | `check_due` con `now_min < 0` (hora local inválida) | retorno temprano | `domain.blood:392-393` |

## Findings

- **El logro de hito no está deduplicado.** `milestone_toggle` llama a `push_notification` sin consultar ni agregar una clave en `sent` (`domain.blood:583-586`), mientras que los logros de hábitos sí lo hacen (`domain.blood:516-525`). Desmarcar y volver a marcar el mismo hito crea una notificación nueva cada vez. El diagrama de intención (avisos de logro únicos) no se cumple para hitos.
- **El logro de hábito se emite con la fecha del payload, no con la fecha de hoy.** El comentario dice "only for today to avoid noise" (`domain.blood:505`) pero el código usa `today = p.date` (`domain.blood:507`), así que marcar un hábito de otro día emite una notificación con clave `allhabits:<p.date>` y texto "de hoy" (`domain.blood:518`).
- **`read` es irreversible por API.** No hay transición leída → no leída: `notification_read` solo asigna `true` (`domain.blood:701-703`). El diagrama refleja lo que el código hace, pero no permite "marcar como no leída".
- **El recorte a 60 descarta notificaciones no leídas sin aviso** (`domain.blood:341-343`); la campanita pierde el contador sin que el usuario las haya visto. La intención de "no perder avisos no leídos" no está garantizada por el código.
- **El recorte de `sent` puede rearmar claves de logro de hábitos.** Como el tope es 200 claves sin prioridad (`domain.blood:453-455`), un día viejo puede salir de `sent` y, si el hábito se desmarca y vuelve a marcar, `firsthabit:<fecha>` se vuelve a emitir.
- **El recordatorio diario es "catch-up"**: si el servidor arranca después de `daily_time`, el primer tick con `now_min >= target` emite el aviso (`domain.blood:398`). No es un estado "vencido"; el diagrama lo representa con el guard de hora.

## Open questions

- ¿Debe el logro de hito comportarse como los de hábitos (dedupe por `sent`)?: `TBD (owner: TBD)`.
- ¿Debe poderse marcar una notificación como no leída?: `TBD (owner: TBD)`.
- ¿Debe protegerse la bandeja de recorte cuando hay no leídas?: `TBD (owner: TBD)`.
- ¿El logro de hábito debe emitirse solo cuando `p.date` es la fecha local actual?: `TBD (owner: TBD)`.
