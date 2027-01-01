---
title: Calendario — flujos
owner: TBD
sources:
  - domain.blood
  - main.blood
  - app/main.blood
verified: 74c49c4
status: current
---

# Flows

## Navegar el mes y ver el día

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant APP as GoalsApp.exe (draw_calendario → on)
    participant DOM as domain.blood
    participant DB as data/goals.json

    U->>APP: abre Calendario (sidebar → Msg.Nav(.Calendario))
    APP->>DOM: month_of(today) / month_lead / month_days / events_on_day / upcoming_events
    DOM-->>APP: celdas, puntos por color y próximos
    APP->>U: grilla del mes + panel del día + PRÓXIMOS
    U->>APP: "Mes siguiente" (Msg.CalNext)
    APP->>DOM: month_add(s.cal_month, +1)
    APP->>U: re-render del mes nuevo
    U->>APP: toca un día (Msg.CalSelect { date })
    APP->>DOM: events_on_day(data, date) + day_name_upper + long_date
    APP->>U: panel derecho con los eventos de ese día
```

- El mes visible y el día seleccionado viven en el `Model` (`cal_month`, `cal_sel`); no se persisten.
- "Hoy" (`Msg.CalToday`) vuelve al mes y al día actuales con `month_of(today)`.

## Agregar un evento

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant APP as GoalsApp.exe (draw_calendario → on)
    participant DOM as domain.blood event_add
    participant DB as data/goals.json

    U->>APP: "Nuevo evento" (Msg.CalFormToggle)
    U->>APP: escribe título, hora y color (Msg.CalTitle, CalTime, CalColor)
    U->>APP: "Agregar" (Msg.CalAdd)
    APP->>APP: valida título no vacío
    alt título vacío
        APP->>APP: no hace nada
    else título válido
        APP->>DOM: event_add(date = cal_sel, time, title, color)
        APP->>DB: save_data() con write_atomic
        APP->>U: re-render: el evento aparece en el día y en la grilla
    end
```

- La fecha del evento es siempre el día seleccionado en la grilla (`Se guarda el <fecha larga>` bajo el formulario).
- La misma alta existe por HTTP: `POST /api/events/add` con `{"date","time","title","color"}`; ver [la API HTTP](../../api/http-api.md).

## Borrar un evento

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant APP as GoalsApp.exe (event_row → on)
    participant DOM as domain.blood event_delete
    participant DB as data/goals.json

    U->>APP: toca la basura de un evento (Msg.CalDel(id))
    APP->>DOM: event_delete(id)
    APP->>DB: save_data()
    APP->>U: re-render sin el evento (sin confirmación)
```

- Por HTTP: `POST /api/events/delete` con `{"id": <u64>}`.
- Si el `id` no existe, `event_delete` no cambia nada y la respuesta es igual `200`.

## Recordatorio de evento

```mermaid
sequenceDiagram
    autonumber
    participant APP as GoalsApp.exe / goals.exe (cada 15 s)
    participant DOM as domain.blood check_due
    participant DB as data/goals.json
    participant WIN as Toast nativo (opcional)

    APP->>DOM: check_due(data, today, hm)
    alt events_enabled y evento de hoy con hora válida y faltan <= events_lead minutos
        DOM->>DOM: clave event:<id>:<fecha> en sent (si no estaba)
        DOM-->>APP: notificación kind=event, route=calendario
        APP->>DB: persistir
        APP->>WIN: show_windows_toast si system_toasts
    else sin eventos próximos
        DOM-->>APP: nada
    end
```

- `notify.events_lead` (minutos, máximo 240) y `events_enabled` se editan por la API (`POST /api/notify/settings`) o con los switches de la pantalla Notificaciones; ver [Notificaciones](../notifications/README.md).

## Open questions

- ¿Debe el formulario de evento permitir cambiar la fecha en lugar de usar siempre el día seleccionado? `TBD (owner: TBD)`
- ¿Debe pedirse confirmación al borrar? `TBD (owner: TBD)`
