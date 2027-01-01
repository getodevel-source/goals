---
title: Hábitos — flujos
owner: TBD
sources:
  - domain.blood
  - main.blood
  - app/main.blood
verified: 74c49c4
status: current
---

# Flows

## Ver la matriz de la semana

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant APP as GoalsApp.exe (draw_habitos → on)
    participant DOM as domain.blood
    participant DB as data/goals.json

    U->>APP: abre Hábitos (sidebar → Msg.Nav(.Habitos))
    APP->>DOM: week_dates(today), week_label(today), habits_done_count(data, today)
    APP->>DOM: habit_done(h.id, día) y habit_streak_for(h.id, today) por hábito
    DOM-->>APP: marcas, completados y rachas
    APP->>U: chips (N de M completados hoy, semana) + matriz L–D con racha por fila
    U->>APP: alterna Hoy / Semana (Msg.HabModePick)
    APP->>U: re-render (hab_mode vive sólo en el Model)
```

- El día de hoy (`s.today`) se lee al abrir la app con `local_today`; la semana se calcula con `week_start_date` / `week_dates`.
- Las celdas de hoy se resaltan en `habit_cell`; el resto sólo se pinta si `habit_done` es verdadero.

## Marcar o desmarcar un día

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant APP as GoalsApp.exe (habit_cell → on)
    participant DOM as domain.blood habit_toggle
    participant DB as data/goals.json
    participant WIN as Toast nativo (opcional)

    U->>APP: toca una celda (Msg.HabitDayToggle { habit, date })
    APP->>DOM: habit_toggle(habit_id, date)
    alt log nuevo done=true y achievements_enabled
        DOM-->>APP: logro «¡Día completo!» o «Primer paso del día» (clave en sent)
        APP->>WIN: show_windows_toast si system_toasts
    end
    DOM-->>APP: AppData con el log invertido o creado
    APP->>DB: save_data() con write_atomic
    APP->>U: re-render de la celda, chips y racha
```

- La misma operación está disponible por HTTP: `POST /api/habits/toggle` con `{"habit_id","date"}`; ver [la API HTTP](../../api/http-api.md).
- Si `save_data()` falla, la app sólo escribe por stderr (`goals_app: no se pudo guardar data/goals.json`).
- El toggle no es idempotente: dos toques seguidos vuelven al estado original.

## Crear un hábito

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant APP as GoalsApp.exe (draw_habitos → on)
    participant DOM as domain.blood habit_add
    participant DB as data/goals.json

    U->>APP: "Nuevo hábito" (Msg.HabFormToggle)
    U->>APP: escribe título y categoría (Msg.HabNewTitle, HabNewCat)
    U->>APP: "Agregar" (Msg.HabNewAdd)
    APP->>APP: título vacío (trim) → no hace nada
    APP->>APP: color = palette[habits.len() % 5], categoría por defecto "Personal"
    APP->>DOM: habit_add(title, category, color)
    APP->>DB: save_data()
    APP->>U: re-render con la fila nueva en la matriz
```

- Por HTTP: `POST /api/habits/add` con `{"title","category","color"}`.
- Borrar un hábito (con todos sus logs) sólo es posible por API: `POST /api/habits/delete` con `{"id": <u64>}` (`domain.blood:habit_delete`).

## Open questions

- ¿Debe la app ofrecer borrado de hábitos con confirmación? `TBD (owner: TBD)`
- ¿Debe el formulario de alta dejar elegir el color en vez de derivarlo del índice? `TBD (owner: TBD)`
