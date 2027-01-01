---
title: Notificaciones — estados
owner: TBD
sources:
  - domain.blood
  - main.blood
  - app/main.blood
verified: 74c49c4
status: current
---

# States

## Ciclo de vida de una notificación

```mermaid
stateDiagram-v2
    [*] --> no_leida: push_notification (read=false, id=next_id)
    no_leida --> leida: notification_read(id)
    no_leida --> eliminada: notification_clear
    leida --> eliminada: notification_clear
    no_leida --> recortada: push_notification supera 60 avisos
    leida --> recortada: push_notification supera 60 avisos
    eliminada --> [*]
    recortada --> [*]
```

| From | To | Trigger | Guard | Code |
|---|---|---|---|---|
| ausente | no_leída | `push_notification` | — | `domain.blood:push_notification` |
| no_leída | leída | `notification_read(id)` | existe el `id` | `domain.blood:notification_read` |
| no_leída / leída | leída | `notification_read(0)` | — | `domain.blood:notification_read` |
| cualquiera | eliminada | `notification_clear` | — | `domain.blood:notification_clear` |
| cualquiera | recortada | `push_notification` con más de 60 | descarta los más viejos | `domain.blood:push_notification` |

## Ciclo de un recordatorio (`check_due`)

```mermaid
stateDiagram-v2
    [*] --> pendiente: condición cumplida (daily/event/reset)
    pendiente --> emitido: check_due agrega la notificación
    pendiente --> omitido: already_sent (clave en sent)
    pendiente --> omitido: notify.<tipo>_enabled = false
    emitido --> en_sent: clave agregada (recorte a 200)
    en_sent --> [*]
    omitido --> [*]
```

| Estado | Evento | Guard | Code |
|---|---|---|---|
| `pendiente` | emite `daily:<fecha>` | `daily_enabled` y `hm >= daily_time` | `domain.blood:check_due` |
| `pendiente` | emite `event:<id>:<fecha>` | `events_enabled` y faltan `<= events_lead` minutos | `domain.blood:check_due` |
| `pendiente` | emite `reset:<mes>` | `reset_enabled`, último día del mes y `hm >= 18:00` | `domain.blood:check_due`, `is_last_day_of_month` |
| `pendiente` | no emite | la clave ya está en `sent` | `domain.blood:already_sent` |

## Toast nativo (opcional)

| Estado | Evento | Guard | Code |
|---|---|---|---|
| sin toast | recordatorio o logro nuevo con `system_toasts == false` | — | `domain.blood:check_due`, `app/main.blood:run_reminders` |
| toast pedido | `system_toasts == true` y hay avisos nuevos | — | `domain.blood:show_windows_toast` |
| toast ok | `powershell.exe -Command …` termina con 0 | timeout 15 s | `domain.blood:show_windows_toast` |
| toast fallido | `powershell.exe` falla o hace timeout → mensaje por stderr | — | `domain.blood:show_windows_toast` |

## Findings

- **`notification_clear` no toca `sent`**: los recordatorios ya emitidos no se repiten aunque se vacíe la bandeja.
- **Los recortes son silenciosos**: al superar 60 avisos o 200 claves se descartan los más viejos sin registro.
- **El estado de la UI es efímero**: los switches de `NotifySettings` y los botones de la bandeja escriben directo en `AppData` (`save_data`); no hay estado intermedio guardado.

## Open questions

- ¿Debe `notification_clear` limpiar `sent`? `TBD (owner: TBD)`
- ¿Debe registrarse el recorte de avisos/claves en algún log? `TBD (owner: TBD)`
