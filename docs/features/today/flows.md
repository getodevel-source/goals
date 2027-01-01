---
title: Hoy — flujos
owner: TBD
sources:
  - domain.blood
  - main.blood
  - main_tests.blood
  - app/main.blood
verified: 74c49c4
status: current
---

# Flows

## Cargar la pantalla Hoy

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant APP as GoalsApp.exe (main → draw_hoy)
    participant DOM as domain.blood (derivados)
    participant DB as data/goals.json

    U->>APP: abre la app (pantalla por defecto: Hoy)
    APP->>DB: load_data() (empty_data si falta o no decodifica)
    APP->>DOM: run_reminders → check_due (sólo si no es headless)
    DOM-->>APP: notificaciones nuevas (y toast si system_toasts)
    APP->>DOM: habit_streak, user_points, user_level, milestone_totals, habits_done_count, focus_priority, goal_progress
    DOM-->>APP: valores derivados
    APP->>U: draw_hoy (stat cards, hero Camino del mes, prioridad, alta rápida, hábitos, chart de metas)
    loop cada 15 s (Shell.every)
        APP->>DOM: check_due(today, hm)
        DOM-->>APP: notificaciones nuevas → save_data + toast
    end
```

- La pantalla no tiene endpoint propio ni habla con la API: la app lee `data/goals.json` (`app/main.blood:load_data`) y recalcula los derivados en cada `draw` (`app/main.blood:draw`, `draw_hoy`).
- Al cargar, `run_reminders` corre `check_due` una vez y persiste si agregó notificaciones (`app/main.blood:run_reminders`); en render headless (`--headless-render`) no corre ni persiste.
- La API (`main.blood`) mantiene su propio `Ticker` de 15 s con el mismo `check_due` sobre el mismo archivo; ver [API HTTP](../../api/http-api.md).

## Definir o cambiar la prioridad del día

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant APP as GoalsApp.exe (draw_hoy → on)
    participant DOM as domain.blood focus_set
    participant DB as data/goals.json

    U->>APP: escribe el texto en Agregar rápido y pulsa Definir prioridad
    APP->>APP: Msg.SetPriority
    alt texto vacío (trim)
        APP->>APP: no hace nada
    else texto válido
        APP->>DOM: focus_set(date = s.today, text)
        alt existe prioridad para esa fecha
            DOM->>DOM: reemplaza text y pone done=false
        else no existía prioridad
            DOM->>DOM: crea FocusTask con priority=true y done=false
        end
        APP->>DB: save_data() con write_atomic
        alt no se pudo escribir
            APP->>APP: log por stderr (goals_app: no se pudo guardar ...)
        else persistió
            APP->>U: re-render con la prioridad nueva
        end
    end
```

Idempotencia y fallos, según el código:

- Reemplazar la prioridad es un upsert por fecha con guarda `priority: true` (`domain.blood:focus_set`); el test `la prioridad del día se reemplaza y no se duplica` cubre dos llamadas seguidas y el último texto gana (`main_tests.blood`).
- `focus_set` pone `done = false` al reemplazar el texto: si la prioridad estaba completada, vuelve a pendiente; ver [Estados](states.md).
- La misma operación está disponible por HTTP en `POST /api/focus/set`; el payload y los códigos comunes están en [la API HTTP](../../api/http-api.md) y el catálogo de errores en [errors.md](../../operations/errors.md).

## Agregar rápido y marcar hábitos de hoy

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant APP as GoalsApp.exe (draw_hoy → on)
    participant DOM as domain.blood
    participant DB as data/goals.json

    U->>APP: escribe una tarea en Agregar rápido y pulsa Agregar
    APP->>DOM: focus_add(date = hoy, text, priority = false)
    DOM-->>APP: AppData con la tarea nueva (id = next_id)
    APP->>DB: save_data()
    APP->>U: re-render (la tarea queda en el día)

    U->>APP: toca el checkbox de un hábito de hoy
    APP->>DOM: habit_toggle(habit_id, date = hoy)
    DOM-->>APP: AppData (log invertido) + posible logro (Día completo / Primer paso)
    APP->>DB: save_data()
    APP->>U: re-render y campana actualizada
```

- La app no expone en Hoy botones para completar ni borrar tareas de foco: `focus_toggle` y `focus_delete` existen en el dominio y en la API, pero sólo se pueden invocar por HTTP (`main.blood:App.Goals.handle`).
- `habit_toggle` es una inversión, no idempotente: dos toggles seguidos vuelven al estado original (`domain.blood:habit_toggle`). El flujo completo de hábitos y sus notificaciones de logro están en [Hábitos — flujos](../habits/flows.md).
- Los errores `400`, `401`, `500` de la API y sus mensajes exactos están en [la API HTTP](../../api/http-api.md) y [errors.md](../../operations/errors.md).
