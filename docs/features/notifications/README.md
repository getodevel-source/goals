---
title: Notificaciones
owner: TBD
sources:
  - domain.blood
  - main.blood
  - app/main.blood
  - main_tests.blood
  - app/app_tests.blood
verified: 74c49c4
status: current
---

# Notificaciones

Goals avisa por dos canales: la **bandeja** dentro de la app (pantalla Notificaciones, con contador en la campana) y los **toasts nativos de Windows** (opcionales, `notify.system_toasts`). Los avisos los genera `pumpum.domain.check_due` (recordatorio diario, evento próximo, cierre de mes) y las mutaciones de logro (`habit_toggle`, `milestone_toggle`); el motor es el mismo para la app y para la API.

Casos de uso (uno por línea):

- Ver la bandeja y marcar avisos como leídos (`Msg.NotifRead`, `Msg.NotifReadAll` → `notification_read`).
- Limpiar la bandeja (`Msg.NotifClear` → `notification_clear`) y probar un aviso (`Msg.NotifTest` → `push_notification` + toast).
- Prender o apagar cada tipo de recordatorio y los toasts del sistema (switches de `NotifySettings`).
- Recibir avisos automáticos cada 15 s (`Ticker` de la API y `Shell.every` de la app).

## Components (C4 level 3)

```mermaid
flowchart TB
    subgraph app["App nativa (app/main.blood)"]
        bell["campana del header<br/>unread_count"]
        view["draw_notifs<br/>bandeja + panel Recordatorios"]
        tick["app_shell: Shell.every 15 s<br/>run_reminders"]
        load["main: run_reminders al cargar"]
    end
    subgraph dom["Dominio Blood (domain.blood)"]
        due["check_due (diario, evento, cierre de mes)"]
        push["push_notification / already_sent"]
        ach["habit_toggle / milestone_toggle (logros)"]
        toast["show_windows_toast (PowerShell WinRT inline)"]
    end
    subgraph api["API JSON (main.blood)"]
        srv["Ticker.tick cada 15 s<br/>POST /api/notifications/*, /api/notify/settings"]
    end
    store[("AppData.notifications, sent, notify")]
    bell --> view
    view --> push --> store
    load --> due
    tick --> due
    srv --> due
    due --> push
    ach --> push
    due --> toast
    tick --> toast
    srv --> toast
    view --> toast
```

| Component | Responsibility | Code |
|---|---|---|
| Campana | Muestra `unread_count(data)` y abre la pantalla Notificaciones | `app/main.blood:header` |
| `draw_notifs` | Bandeja real (`notifications_newest`, `notif_time_label`) con marcar todas / limpiar / probar, y panel Recordatorios con los switches de `NotifySettings` | `app/main.blood:draw_notifs`, `notif_row`, `notif_kind_tone`, `notif_kind_icon` |
| `run_reminders` | Corre `check_due` con la fecha/hora local, persiste si agregó avisos y dispara toasts si `system_toasts`; no corre en headless | `app/main.blood:run_reminders` |
| `App.Goals.tick` | Lo mismo del lado de la API, en el `Ticker` de 15 s | `main.blood:tick` |
| `check_due` | Crea los avisos debidos (diario desde `daily_time`, evento dentro de `events_lead`, cierre de mes el último día desde las 18:00) con dedupe en `sent` | `domain.blood:check_due`, `hhmm_minutes`, `is_last_day_of_month`, `local_today_hm` |
| `push_notification` / `already_sent` | Alta de avisos con `id = next_id`, `read: false` y recorte a 60; consulta de claves de dedupe (recorte a 200) | `domain.blood:push_notification`, `already_sent` |
| Logros | `habit_toggle` emite «¡Día completo!» / «Primer paso del día»; `milestone_toggle` emite «Hito completado» | `domain.blood:habit_toggle`, `milestone_toggle` |
| `show_windows_toast` | Toast WinRT vía `powershell.exe -Command` con script inline (timeout 15 s) | `domain.blood:show_windows_toast`, `toast_script` |

## Depends on / used by

- Escribe `AppData.notifications`, `AppData.sent` y `AppData.notify` en `data/goals.json`.
- Las rutas HTTP del módulo (`/api/notify/settings`, `/api/notifications/{read,clear,test}`) están en [la API HTTP](../../api/http-api.md).
- Configuración de los campos de `NotifySettings`: [Configuración — datos](../settings/data.md) y [../../operations/config.md](../../operations/config.md).
- Formato y retención de los avisos: [Datos](data.md).

## Findings

- **La bandeja se recorta a 60 y `sent` a 200**: un aviso viejo desaparece sin aviso.
- **Los toasts no se pueden verificar desde el código**: `show_windows_toast` devuelve si `powershell.exe` terminó con 0; si el toast se mostró o no depende de Windows.
- **Doble motor de recordatorios**: la app y la API corren `check_due` cada 15 s sobre el mismo `data/goals.json`; el dedupe en `sent` evita avisos duplicados mientras ambos lean el archivo actualizado.
- **El recordatorio de logro de hito no usa clave de dedupe**: se emite una sola vez porque el hito pasa a `done: true`.
- **En render headless no se dispara nada**: `--headless-render` desactiva `run_reminders` y el `Shell.every` para no ensuciar los datos de las capturas.

## See also

[Datos](data.md) · [Estados](states.md) · [Flujos](flows.md) · [API HTTP](../../api/http-api.md) · [Configuración](../settings/README.md)

## Open questions

- ¿Debe haber un tope configurable de avisos en la bandeja? `TBD (owner: TBD)`
- ¿Debe la app pedir confirmación antes de limpiar la bandeja? `TBD (owner: TBD)`
- ¿Cómo se evita que dos procesos (`goals.exe` y `GoalsApp.exe`) generen el mismo aviso si escriben a la vez? `TBD (owner: TBD)`
