---
title: Notificaciones — flujos
owner: TBD
sources:
  - domain.blood
  - main.blood
  - app/main.blood
verified: 74c49c4
status: current
---

# Flows

## Recordatorios automáticos (app y API)

```mermaid
sequenceDiagram
    autonumber
    participant APP as GoalsApp.exe (run_reminders)
    participant API as goals.exe (Ticker.tick)
    participant DOM as domain.blood check_due
    participant DB as data/goals.json
    participant WIN as Windows Toast (WinRT)

    Note over APP,API: cada 15 s (Shell.every en la app, tick_ms en la API) y una vez al cargar la app
    APP->>DOM: check_due(data, today, hm)
    DOM-->>APP: avisos nuevos (daily / event / reset)
    alt hay avisos nuevos
        APP->>DB: save_data() (write_atomic)
        alt notify.system_toasts
            APP->>WIN: show_windows_toast(titulo, cuerpo) por cada aviso
        end
    end
    API->>DOM: check_due(data, today, hm) bajo Mutex
    DOM-->>API: avisos nuevos
    alt hay avisos nuevos
        API->>DB: persist_encoded()
        alt notify.system_toasts
            API->>WIN: show_windows_toast(...)
        end
    end
```

- Ambos motores comparten `check_due` y el archivo: el dedupe en `sent` evita duplicados cuando uno lee lo que escribió el otro.
- En render headless (`--headless-render`) la app no corre `run_reminders` ni el `Shell.every`.
- Los logros no salen de `check_due`: los emiten `habit_toggle` y `milestone_toggle` al mutar (`domain.blood`), y la app/API sólo persisten y muestran el toast.

## Bandeja: marcar, limpiar y probar

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant APP as GoalsApp.exe (draw_notifs → on)
    participant DOM as domain.blood
    participant DB as data/goals.json
    participant WIN as Windows Toast

    U->>APP: toca la campana del header
    APP->>U: abre Screen.Notifs (bandeja + panel Recordatorios)
    U->>APP: "Marcar leídas" (Msg.NotifReadAll)
    APP->>DOM: notification_read(0)
    APP->>DB: save_data()
    APP->>U: campana sin contador, filas marcadas como leídas
    U->>APP: "Limpiar" (Msg.NotifClear)
    APP->>DOM: notification_clear()
    APP->>DB: save_data()
    APP->>U: bandeja vacía
    U->>APP: "Probar" (Msg.NotifTest)
    APP->>DOM: push_notification(kind: "test", title: "Notificación de prueba", at: hoy hm)
    APP->>DB: save_data()
    APP->>WIN: show_windows_toast(...)
    APP->>U: aviso nuevo en la bandeja
```

- Las mismas operaciones existen por HTTP: `POST /api/notifications/read` (`{"id": 0}` = todas), `POST /api/notifications/clear` y `POST /api/notifications/test`; ver [la API HTTP](../../api/http-api.md).
- Los switches del panel Recordatorios (`Msg.NotifyDaily`, `NotifyEvents`, `NotifyReset`, `NotifyAch`, `NotifyToasts`) invierten el campo correspondiente de `AppData.notify` y guardan; por HTTP lo hace `POST /api/notify/settings`, que además valida `daily_time` y `events_lead <= 240`.

## Open questions

- ¿Debe la app mostrar un error visible si `save_data()` falla al marcar o limpiar? Hoy sólo escribe por stderr. `TBD (owner: TBD)`
- ¿Debe el panel Recordatorios permitir editar `daily_time` y `events_lead`? Hoy la app sólo expone los switches. `TBD (owner: TBD)`
