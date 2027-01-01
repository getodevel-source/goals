---
title: Hoy — estados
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

## FocusTask (tareas y prioridad del día)

`FocusTask` tiene dos banderas: `done` (completada) y `priority` (prioridad única del día) (`domain.blood:FocusTask`, 101-107). La prioridad es un atributo de la tarea, no un estado separado; el diagrama siguiente modela el ciclo de vida de `done` y el borrado.

```mermaid
stateDiagram-v2
    [*] --> pendiente: focus/add o focus/set
    pendiente --> completada: focus/toggle con done=false
    completada --> pendiente: focus/toggle con done=true
    pendiente --> eliminada: focus/delete
    completada --> eliminada: focus/delete
    eliminada --> [*]
```

| From | To | Trigger | Guard | Code |
|---|---|---|---|---|
| ausente | pendiente | `POST /api/focus/add` | — (crea `done: false`) | `domain.blood:focus_add` (665-669) |
| ausente | pendiente (prioridad) | `POST /api/focus/set` | No existe tarea con `date == fecha` y `priority: true` | `domain.blood:focus_set` (693-697) |
| pendiente | completada | `POST /api/focus/toggle` | Existe tarea con ese `id` y `done: false` | `domain.blood:focus_toggle` (671-677) |
| completada | pendiente | `POST /api/focus/toggle` | Existe tarea con ese `id` y `done: true` | `domain.blood:focus_toggle` (671-677) |
| prioridad pendiente | prioridad pendiente | `POST /api/focus/set` | Existe tarea prioritaria para esa fecha: reemplaza `text` y fuerza `done: false` | `domain.blood:focus_set` (686-692) |
| prioridad completada | prioridad pendiente | `POST /api/focus/set` | Igual que la fila anterior; el completado se pierde | `domain.blood:focus_set` (686-692) |
| pendiente / completada | eliminada | `POST /api/focus/delete` | Existe tarea con ese `id`; si no existe, no-op con `200` | `domain.blood:focus_delete` (679-681) |

La UI de Hoy expone:

- Prioridad: `focus-toggle` (completar) y `priority-edit` (cambiar texto) sobre la tarea prioritaria (`web/assets/js/views.js:96-108`).
- Tareas no prioritarias: `focus-toggle` y `focus-delete` (`web/assets/js/views.js:117-122`).
- Alta rápida: `quick-add` crea una tarea no prioritaria con la fecha local (`web/assets/js/app.js:453`).

El test `la prioridad del día se reemplaza y no se duplica` verifica que dos `focus_set` consecutivos sobre la misma fecha dejan una sola tarea prioritaria con el último texto y no aumentan el total en más de una (`main_tests.blood`, 85-101).

## Findings

- **Prioridad duplicable por API**: `focus_add` acepta `priority: true` sin verificar si ya existe una prioridad para esa fecha; dos llamadas con `priority: true` crean dos tareas prioritarias. La UI nunca manda `true` en el alta rápida (`web/assets/js/app.js:453`), pero la API sí lo permite (`domain.blood:focus_add`, 665-669). `todayFocus` muestra solo la primera (`web/assets/js/store.js:104-110`) y `focus_set` actualiza todas las prioritarias de la fecha (`domain.blood:686-692`).
- **Editar la prioridad borra su completado**: `focus_set` asigna `f.done = false` al reemplazar el texto (`domain.blood:689`); no hay guarda que conserve `done`. El diagrama de intención lo marca como transición completada → pendiente por edición.
- **No se puede borrar la prioridad desde la UI**: la tarjeta de prioridad no tiene botón `focus-delete` (`web/assets/js/views.js:96-108`), aunque `POST /api/focus/delete` lo permitiría si se conociera el `id` (`domain.blood:focus_delete`; `main.blood:App.Goals.handle`, 605-608).
- **Ids inexistentes no fallan**: `focus_toggle` y `focus_delete` con un `id` que no existe no cambian nada y responden `200` con el `AppData` actual (`domain.blood:focus_toggle`, `focus_delete`; `main.blood:App.Goals.handle`, 601-608).
- **Sin validación de entrada**: el backend no valida formato de `date` ni que `text` no esté vacío (`domain.blood:focus_add`, `focus_set`); las restricciones (`required`, `maxlength="120"`) son solo de la UI (`web/assets/js/views.js:114`; `web/assets/js/app.js:159`).

## Open questions

- ¿Debe el backend rechazar `priority: true` en `focus/add` cuando ya hay prioridad para esa fecha? `TBD (owner: TBD)`
- ¿Cambiar el texto de una prioridad completada debe conservar `done: true`? `TBD (owner: TBD)`
- ¿Debe exponerse el borrado de la prioridad en la UI o impedirse por API? `TBD (owner: TBD)`
- ¿Deben devolver error las mutaciones con `id` inexistente en lugar de `200`? `TBD (owner: TBD)`
