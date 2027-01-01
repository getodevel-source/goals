---
title: Metas
owner: TBD
sources:
  - domain.blood
  - main.blood
  - app/main.blood
  - main_tests.blood
verified: 74c49c4
status: current
---

# Metas

Pantalla `Screen.Metas` de la app (`app/main.blood:draw_metas`): lista las metas del año con su categoría, el porcentaje derivado de hitos completados y los hitos como checkboxes. El progreso no se persiste como número: lo calcula `pumpum.domain.goal_progress`.

Casos de uso (uno por línea):

- Ver las metas con su categoría, horizonte (`due`), cantidad de hitos y porcentaje completado.
- Marcar o desmarcar un hito (`Msg.MilestoneToggle` → `milestone_toggle`); al completarlo puede emitir el logro «Hito completado».
- Crear, editar y borrar metas e hitos desde la API JSON (`/api/goals/*`); la pantalla hoy sólo permite marcar hitos.

## Components (C4 level 3)

```mermaid
flowchart TB
    subgraph app["App nativa (app/main.blood)"]
        view["draw_metas<br/>por meta: título, chip categoría, chip %, hitos"]
        msgs["Msg.MilestoneToggle { goal, ms }"]
    end
    subgraph dom["Dominio Blood (domain.blood)"]
        der["goal_progress · milestone_totals"]
        mut["milestone_toggle (logro) · goal_add/update/delete · milestone_add/delete"]
    end
    subgraph api["API JSON (main.blood)"]
        routes["POST /api/goals/{add,update,delete}<br/>POST /api/goals/milestone/{add,toggle,delete}"]
    end
    store[("data/goals.json<br/>AppData.goals")]
    view --> der --> store
    msgs --> mut --> store
    routes --> mut
```

| Component | Responsibility | Code |
|---|---|---|
| `draw_metas` | Encabezado "Tus metas" y una card por meta: título, chip de categoría, chip de porcentaje, `N hitos · due`, `progress_bar` y un `checkbox` por hito | `app/main.blood:draw_metas` |
| `goal_progress` | `hitos hechos / hitos totales` (`0.0` si la meta no tiene hitos) | `domain.blood:goal_progress` |
| `Msg.MilestoneToggle` | Invierte `done` del hito y guarda; emite notificación `achievement` si `notify.achievements_enabled` | `app/main.blood:on`, `domain.blood:milestone_toggle` |
| `milestone_totals` | Cuenta hitos totales y completados de todas las metas (lo usan Hoy y Reset) | `domain.blood:milestone_totals` |
| `App.Goals` rutas `/api/goals/*` | Gate de PIN, decodifica `GoalAdd`/`GoalUpdate`/`IdPayload`/`MilestoneAdd`/`MilestoneRef` y persiste con `saved_response` | `main.blood:App.Goals.routes`, `handle`; ver [API HTTP](../../api/http-api.md) |

## Depends on / used by

- `AppData.goals` (`domain.blood:Goal`, `Milestone`) en `data/goals.json`.
- Es usado por [Hoy](../today/README.md) (`milestone_totals` alimenta el "Camino del mes" y el `bar_chart` de avance) y por [Reset](../reset/README.md) (mini stat "Metas activas").
- Las notificaciones de logro usan `route: "metas"` (`domain.blood:milestone_toggle`).

## Findings

- **La app no crea, edita ni borra metas ni hitos**: `draw_metas` sólo muestra `checkbox` de hitos; el alta y la edición existen únicamente en la API (`goal_add`, `goal_update`, `goal_delete`, `milestone_add`, `milestone_delete`).
- **`goal.progress` queda de adorno**: el porcentaje mostrado sale siempre de `goal_progress` (hitos), nunca del campo `progress` persistido.
- **No hay filtro por categoría en la app**: la categoría se muestra como chip, pero no hay control de filtrado (la versión web lo tenía).
- **Sin confirmación al borrar** (vía API): `goal_delete` y `milestone_delete` no piden confirmación ni dejan rastro.
- **El logro de hito no usa clave de dedupe**: se emite al pasar el hito a `done: true`; desmarcar y volver a marcar lo emite de nuevo.

## See also

[Datos](data.md) · [Estados](states.md) · [Flujos](flows.md) · [API HTTP](../../api/http-api.md) · [Hoy](../today/README.md) · [Reset](../reset/README.md)

## Open questions

- ¿Debe la app permitir crear/editar/borrar metas e hitos (hoy sólo la API)? `TBD (owner: TBD)`
- ¿Debe volver el filtro por categoría? `TBD (owner: TBD)`
- ¿Qué significa `goal.progress` cuando la meta tiene hitos? `TBD (owner: TBD)`
