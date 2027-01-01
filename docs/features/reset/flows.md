---
title: Reset — flujos
owner: TBD
sources:
  - domain.blood
  - main.blood
  - app/main.blood
verified: 74c49c4
status: current
---

# Flows

## Abrir el Reset del mes

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant APP as GoalsApp.exe (main → draw_reset)
    participant DOM as domain.blood
    participant DB as data/goals.json

    U->>APP: abre Reset (sidebar → Msg.Nav(.Reset))
    APP->>DOM: month_of(today) → rst_month; reset_for(data, rst_month)
    DOM-->>APP: ResetEntry del mes o plantilla vacía
    APP->>DOM: month_habit_marks, month_event_count, month_name_of
    APP->>U: encabezado "Reset de {mes}" + chip, 3 tarjetas, ánimo, diario y mini stats
```

- `rst_month` se fija al abrir la app con el mes de hoy; no hay navegación a otros meses en la pantalla.
- Si el mes no tiene Reset guardado, los campos aparecen vacíos y el ánimo sin selección.

## Guardar el Reset

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant APP as GoalsApp.exe (draw_reset → on)
    participant DOM as domain.blood reset_save
    participant DB as data/goals.json

    U->>APP: escribe lo que funcionó / lo que suelta / la intención / el diario
    U->>APP: elige un ánimo (Msg.ResetMood)
    U->>APP: "Guardar reset" (Msg.ResetSave)
    APP->>DOM: reset_save(month = rst_month, worked, letting_go, intention, mood, diary)
    alt ya existía un Reset del mes
        DOM->>DOM: reemplaza los seis campos
    else no existía
        DOM->>DOM: agrega el ResetEntry
    end
    APP->>DB: save_data() con write_atomic
    APP->>U: re-render (los campos quedan como se guardaron)
```

- El botón "Guardar reset" está en el encabezado de la pantalla; no hay mensaje de confirmación tras guardar.
- Por HTTP: `POST /api/reset/save` con `{"month","worked","letting_go","intention","mood","diary"}`; ver [la API HTTP](../../api/http-api.md).

## Aviso de cierre de mes

```mermaid
sequenceDiagram
    autonumber
    participant APP as GoalsApp.exe / goals.exe (cada 15 s)
    participant DOM as domain.blood check_due
    participant DB as data/goals.json
    participant WIN as Toast nativo (opcional)

    APP->>DOM: check_due(data, today, hm)
    alt reset_enabled, último día del mes y hora >= 18:00
        DOM->>DOM: clave reset:<YYYY-MM> en sent (si no estaba)
        DOM-->>APP: notificación kind=reset
        APP->>DB: persistir
        APP->>WIN: show_windows_toast si system_toasts
    else no corresponde
        DOM-->>APP: nada
    end
```

- La clave `reset:<YYYY-MM>` evita repetir el aviso dentro del mismo mes aunque se limpie la bandeja (`notification_clear` no toca `sent`).

## Open questions

- ¿Debe la app confirmar el guardado con un mensaje visible? `TBD (owner: TBD)`
- ¿Debe poder editarse el Reset de un mes anterior? `TBD (owner: TBD)`
