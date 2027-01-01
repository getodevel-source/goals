---
title: Hoy — pantalla principal
owner: TBD
sources:
  - domain.blood
  - main.blood
  - main_tests.blood
  - app/main.blood
  - app/app_tests.blood
verified: 74c49c4
status: current
---

# Hoy

Pantalla de inicio de Goals (`Screen.Hoy`, la pantalla por defecto de la app nativa cuando `GOALS_PORA_SCREEN` no reconoce otro valor). Reúne en una vista el saludo, la fecha, la palabra del año, la racha / puntos / nivel, el camino del mes, la prioridad y las tareas del día, el alta rápida y los hábitos de hoy.

La usa el dueño de la app como planner personal (`README.md`; datos 100 % locales). Casos de uso:

- Ver saludo según la hora, fecha y palabra del año (`app/main.blood:header_hoy`, `domain.blood:eyebrow`).
- Ver los chips de racha, puntos y nivel, y el porcentaje del camino del mes (`domain.blood:habit_streak`, `user_points`, `user_level`, `milestone_totals`).
- Definir la prioridad única del día (`Msg.SetPriority` → `focus_set`) y agregar tareas rápidas (`Msg.QuickInput` / `Msg.QuickAdd` → `focus_add`).
- Marcar los hábitos de hoy sin salir de la pantalla (`Msg.HabitToggle` → `habit_toggle`); el módulo completo vive en [Hábitos](../habits/README.md).

El modelo `AppData`/`FocusTask`, las mutaciones y los derivados viven en `domain.blood` (namespace `pumpum.domain`), compartidos por la app nativa, la API (`main.blood`) y los tests; la API sólo enruta y persiste.

## Components (C4 level 3)

```mermaid
flowchart TB
    subgraph app["App nativa (app/main.blood)"]
        view["draw_hoy<br/>stats, hero Camino del mes, prioridad, alta rápida, hábitos, chart de metas"]
        head["header_hoy<br/>saludo, racha, puntos, nivel, campana, tema"]
        msgs["Msg: QuickInput, QuickAdd, SetPriority, HabitToggle"]
    end
    subgraph dom["Dominio Blood (domain.blood)"]
        der["derivados: habit_streak, user_points, user_level, milestone_totals, habits_done_count, habit_done, focus_priority, goal_progress"]
        mut["mutaciones: focus_add, focus_set, focus_toggle, focus_delete, habit_toggle"]
    end
    subgraph api["API JSON (main.blood)"]
        routes["POST /api/focus/* · POST /api/habits/toggle"]
    end
    store[("AppData<br/>focus, habit_logs, habits, goals, resets, settings")]
    view --> head
    msgs --> mut --> store
    msgs --> der --> store
    routes --> mut
```

| Component | Responsibility | Code |
|---|---|---|
| `draw_hoy` | Dibuja las stat cards, el hero "TU CAMINO ESTE MES" (`progress_bar`), la tarjeta "Prioridad de hoy", "Agregar rápido" (input + botón), "Hábitos de hoy" (progress + checkboxes) y "Avance de tus metas" (`bar_chart`) | `app/main.blood:draw_hoy` |
| `header_hoy` | Encabezado: `eyebrow` de la fecha, saludo con `settings.name`, chips de racha / puntos / nivel, campana con no leídas y toggle de tema | `app/main.blood:header_hoy` |
| Derivados de Hoy | Racha (`habit_streak`), puntos (`user_points`), nivel (`user_level`), camino del mes (`milestone_totals`), hábitos completados (`habits_done_count`, `habit_done`), prioridad (`focus_priority`) y avance por meta (`goal_progress`) | `domain.blood:habit_streak`, `user_points`, `user_level`, `milestone_totals`, `habits_done_count`, `habit_done`, `focus_priority`, `goal_progress` |
| `Msg.SetPriority` | Crea la prioridad del día con `focus_set(date = hoy, text = quick)` | `app/main.blood:on`, `domain.blood:focus_set` |
| `Msg.QuickInput` / `Msg.QuickAdd` | Alta rápida: `focus_add(date = hoy, text, priority: false)` y limpia el input | `app/main.blood:on`, `domain.blood:focus_add` |
| `Msg.HabitToggle(id)` | Marca/desmarca un hábito de hoy con `habit_toggle` (puede emitir logros) y guarda | `app/main.blood:on`, `domain.blood:habit_toggle`; ver [Hábitos](../habits/README.md) |
| `Msg.ChartRead` | Guarda el estado de hover/click del `bar_chart` de metas | `app/main.blood:on`, `poraui.ChartState` |
| `App.Goals` rutas `/api/focus/*` | Gate de PIN, decodifica `FocusAdd` / `FocusToggle` / `IdPayload` / `FocusSet`, llama a la mutación del dominio y persiste con `saved_response` | `main.blood:App.Goals.routes`, `App.Goals.handle`; detalle en [API HTTP](../../api/http-api.md) |

## Depends on / used by

- Usa `AppData.focus` (`domain.blood:FocusTask`) y, como solo lectura para derivados, `habit_logs`, `habits`, `goals` (hitos), `resets` y `settings` (`domain.blood:AppData`).
- Usa `settings.name`, `settings.word` y `settings.year` para el saludo y la línea de la palabra del año; se editan en Configuración.
- Es la pantalla por defecto: sin `GOALS_PORA_SCREEN` (o con un valor desconocido) la app abre Hoy (`app/main.blood:main`).
- Recibe notificaciones con `route: "hoy"`: el recordatorio diario y los logros de hábitos (`domain.blood:check_due`, `domain.blood:habit_toggle`).
- Los hábitos, las metas y el reset se documentan en [Hábitos](../habits/README.md), [Metas](../goals/README.md) y [Reset](../reset/README.md).

## See also

[Datos](data.md) · [Estados](states.md) · [Flujos](flows.md) · [API HTTP](../../api/http-api.md) · [Hábitos](../habits/README.md) · [Metas](../goals/README.md) · [Reset](../reset/README.md) · [NFR](../../architecture/nfr.md) · [Clasificación de datos](../../security/data-classification.md)

## Open questions

- ¿Los pesos de puntos (10 por hábito hecho, 10 por hito, 4 por día de racha) y el umbral de 200 puntos por nivel son definitivos? `TBD (owner: TBD)`
- ¿Las tareas de foco de días anteriores deben purgarse o archivarse? Hoy `AppData.focus` conserva todo el histórico sin purga (`domain.blood:focus_add`, `focus_delete`); ver [nfr](../../architecture/nfr.md). `TBD (owner: TBD)`
- Al cambiar el texto de la prioridad, `focus_set` pone `done = false` (`domain.blood:focus_set`): ¿es el comportamiento deseado o debería conservar el estado completado? `TBD (owner: TBD)`
- ¿La prioridad del día debe arrastrarse automáticamente al día siguiente si no se completó? El código no lo hace (`focus_priority` filtra por fecha exacta). `TBD (owner: TBD)`
- La pantalla no permite borrar ni completar tareas de foco desde la UI (sólo crear y marcar hábitos): ¿se quiere una lista de tareas con toggle/borrado como en la versión anterior? `TBD (owner: TBD)`
