---
title: Metas — modelo de datos
owner: TBD
sources:
  - domain.blood
  - main.blood
  - app/main.blood
verified: 74c49c4
status: current
---

# Data model

Una entidad, `Goal`, con `Milestone` anidados, dentro de `AppData.goals` (`domain.blood`). Se persiste completa en `data/goals.json`.

## `Goal`

| Campo | Tipo | Significado | Reglas |
|---|---|---|---|
| `id` | `u64` | Identificador | `next_id` al crear (`goal_add`) |
| `title` | `str` | Nombre de la meta | Texto libre; el dominio no valida |
| `category` | `str` | Categoría para agrupar | Texto libre; la app la muestra como chip |
| `progress` | `u64` | Avance manual | Campo persistido que **no** usa la UI: el porcentaje sale de `goal_progress` |
| `due` | `str` | Horizonte temporal | Texto libre (por ejemplo "Dic 2027"); la app lo muestra junto a la cantidad de hitos |
| `note` | `str` | Nota o próximo paso | Texto libre; la app no lo muestra hoy |
| `milestones` | `Milestone[]` | Hitos anidados | Se crean/borran por `milestone_add`/`milestone_delete` |

## `Milestone`

| Campo | Tipo | Significado |
|---|---|---|
| `id` | `u64` | `next_id` al crear (`milestone_add`) |
| `title` | `str` | Texto del hito |
| `done` | `bool` | `false` al crear; lo invierte `milestone_toggle` |

## Valores derivados (no persistidos)

| Valor | Fórmula | Code |
|---|---|---|
| Porcentaje de una meta | `hitos hechos / hitos totales` (`0.0` sin hitos); la app lo muestra como `${pct}%` y en `progress_bar` | `domain.blood:goal_progress` |
| Totales del año | `(total, hechos)` de todos los hitos de todas las metas | `domain.blood:milestone_totals` |
| Camino del mes (Hoy) | `hechos / total` de todos los hitos | `app/main.blood:draw_hoy`, `header_hoy` |
| Metas activas (Reset) | Cantidad de `goals` | `app/main.blood:draw_reset` |

## Reglas observadas en código

- `goal_add` crea con `progress: 0` y `milestones: []`; `goal_update` reescribe `title`, `category`, `due`, `note` y `progress` sin tocar los hitos; `goal_delete` quita la meta con sus hitos.
- `milestone_toggle` invierte `done`; si pasa a `done: true` y `notify.achievements_enabled`, agrega una notificación `achievement` («Hito completado»).
- `milestone_delete` busca la meta por `goal_id` y quita el hito por `milestone_id`; si no existe, no cambia nada y responde igual.
- Las mutaciones no validan contenido: títulos vacíos o `due` libres se aceptan tal cual.

## Open questions

- ¿Debe `progress` eliminarse del struct o tener un significado definido? `TBD (owner: TBD)`
- ¿Debe validarse `due` con un formato? `TBD (owner: TBD)`
- ¿Debe la app exponer `note` (próximo paso)? `TBD (owner: TBD)`
