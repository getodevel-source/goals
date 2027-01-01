---
title: Metas — estados
owner: TBD
sources:
  - domain.blood
  - main.blood
  - main_tests.blood
  - web/assets/js/views.js
  - web/assets/js/store.js
  - web/assets/js/app.js
verified: 74c49c4
status: current
---

# States

## Goal (meta)

`Goal` no tiene campo de estado ni de completado: sólo existe como entidad activa en `AppData.goals` hasta que se elimina (`domain.blood:Goal`, 21-29). El porcentaje es derivado (`web/assets/js/store.js:goalPct`) y no cambia el estado del registro.

```mermaid
stateDiagram-v2
    [*] --> activa: goal/add
    activa --> activa: goal/update
    activa --> eliminada: goal/delete
    eliminada --> [*]
```

| From | To | Trigger | Guard | Code |
|---|---|---|---|---|
| ausente | activa | `POST /api/goals/add` | — (crea `progress: 0` y `milestones: []`) | `domain.blood:goal_add` (535-539) |
| activa | activa | `POST /api/goals/update` | Existe una meta con ese `id` | `domain.blood:goal_update` (541-551) |
| activa | eliminada | `POST /api/goals/delete` | Existe una meta con ese `id`; se eliminan también sus hitos anidados | `domain.blood:goal_delete` (553-555) |

## Milestone (hito)

```mermaid
stateDiagram-v2
    [*] --> pendiente: milestone/add
    pendiente --> hecho: milestone/toggle con done=false
    hecho --> pendiente: milestone/toggle con done=true
    pendiente --> eliminado: milestone/delete
    hecho --> eliminado: milestone/delete
    eliminado --> [*]
```

| From | To | Trigger | Guard | Code |
|---|---|---|---|---|
| ausente | pendiente | `POST /api/goals/milestone/add` | Existe la meta con ese `goal_id`; crea `done: false` | `domain.blood:milestone_add` (557-565) |
| pendiente | hecho | `POST /api/goals/milestone/toggle` | Existen `goal_id` y `milestone_id` y `done: false`; si `achievements_enabled`, emite notificación `achievement` | `domain.blood:milestone_toggle` (567-587) |
| hecho | pendiente | `POST /api/goals/milestone/toggle` | Existen `goal_id` y `milestone_id` y `done: true`; no emite notificación | `domain.blood:milestone_toggle` (567-587) |
| pendiente / hecho | eliminado | `POST /api/goals/milestone/delete` | Existen `goal_id` y `milestone_id` | `domain.blood:milestone_delete` (589-595) |
| pendiente / hecho | eliminado | `POST /api/goals/delete` | La meta completa se elimina y sus hitos quedan incluidos | `domain.blood:goal_delete` (553-555) |

El test `las metas y sus hitos se actualizan y eliminan` ejercita alta de meta e hitos, toggle a `done`, edición y borrado (`main_tests.blood`, 38-83).

## Findings

- **No hay estado "meta completada"**: aunque `goalPct` llegue a 100 con todos los hitos hechos, la meta sigue "activa" y sólo puede editarse o eliminarse (`domain.blood:Goal`; `web/assets/js/views.js:227` cuenta "metas activas" como `d.goals.length`). El diagrama de intención no tiene transición a completada porque el código no la implementa.
- **`milestone_add` consume un ID aunque la meta no exista**: asigna `id = next_id` e incrementa `next_id` antes de buscar `goal_id`; si no encuentra la meta, no crea el hito pero el ID queda gastado (`domain.blood:557-565`).
- **Notificación repetible por toggle**: `milestone_toggle` emite una notificación de logro cada vez que un hito pasa a `done: true`, sin clave de deduplicación (`domain.blood:583-586`). Desmarcar y volver a marcar el mismo hito genera otra notificación.
- **`progress` sólo influye sin hitos**: `goalPct` ignora `progress` si `milestones.length > 0` (`web/assets/js/store.js:168-170`) y el formulario de edición nunca lo cambia (`web/assets/js/app.js:194`, `461`); el backend acepta cualquier `u64` (`domain.blood:GoalUpdate.progress`, 170).
- **El subtítulo no respeta el filtro**: el encabezado muestra `d.goals.length` metas activas aunque la lista esté filtrada por categoría (`web/assets/js/views.js:227`).
- **"Hitos de la semana" no filtra por semana**: la sección lista todos los hitos de todas las metas (`allMilestones`, `web/assets/js/views.js:223-224`, `263-273`), sin fecha asociada; el nombre de la sección sugiere un filtro que el código no aplica.
- **Borrado sin confirmación**: `goal-delete` y `milestone-delete` llaman directo a `doMutate` sin diálogo de confirmación (`web/assets/js/app.js:401-404`); tampoco hay ruta para editar el texto de un hito.

## Open questions

- ¿Debe existir estado completada/archivada para `Goal` cuando todos los hitos están hechos? `TBD (owner: TBD)`
- ¿La notificación de hito completado debe deduplicarse por hito/fecha? `TBD (owner: TBD)`
- ¿Debe validarse que `progress` esté entre 0 y 100 y que `goal_update` no lo pise desde el cliente? `TBD (owner: TBD)`
- ¿Debe rechazarse `milestone/add` con `goal_id` inexistente sin consumir un ID? `TBD (owner: TBD)`
