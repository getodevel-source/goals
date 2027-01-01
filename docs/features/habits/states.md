---
title: Hábitos — estados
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

## Habit (hábito)

`Habit` no tiene campo de estado: existe mientras esté en `AppData.habits` y sólo puede crearse o eliminarse (`domain.blood:Habit`, 39-44; `habit_add`, `habit_delete`). No hay ruta de edición.

```mermaid
stateDiagram-v2
    [*] --> activo: habit/add
    activo --> eliminado: habit/delete
    eliminado --> [*]
```

| From | To | Trigger | Guard | Code |
|---|---|---|---|---|
| ausente | activo | `POST /api/habits/add` | — (crea `Habit` con `id = next_id`) | `domain.blood:habit_add` (481-485) |
| activo | eliminado | `POST /api/habits/delete` | Existe el hábito con ese `id`; elimina también todos sus `habit_logs` | `domain.blood:habit_delete` (530-533) |

## HabitLog (marca diaria)

```mermaid
stateDiagram-v2
    [*] --> ausente: sin log para habit_id y fecha
    ausente --> hecho: habit/toggle sin log existente
    hecho --> no_hecho: habit/toggle con done=true
    no_hecho --> hecho: habit/toggle con done=false
    hecho --> ausente: habit/delete
    no_hecho --> ausente: habit/delete
    ausente --> [*]
```

| From | To | Trigger | Guard | Code |
|---|---|---|---|---|
| ausente | hecho | `POST /api/habits/toggle` | No existe log con ese `habit_id` y `date`; crea `HabitLog` con `done: true` | `domain.blood:habit_toggle` (501-504) |
| hecho | no_hecho | `POST /api/habits/toggle` | Existe log para esa clave y `done` pasa a `false` | `domain.blood:habit_toggle` (494-500) |
| no_hecho | hecho | `POST /api/habits/toggle` | Existe log para esa clave y `done` pasa a `true` | `domain.blood:habit_toggle` (494-500) |
| hecho / no_hecho | ausente | `POST /api/habits/delete` | Se elimina el hábito dueño: `habit_delete` quita todos los logs con ese `habit_id` | `domain.blood:habit_delete` (530-533) |
| ausente | ausente | `POST /api/import` | El `AppData` importado reemplaza por completo `habits` y `habit_logs` | `main.blood:App.Goals.handle` (`ROUTE_IMPORT`, 613-619) |

El test `los hábitos se crean, se marcan y se desmarcan` recorre ausente → hecho → no_hecho y el borrado en cascada (`main_tests.blood`, 3-36).

## Findings

- **Logros para cualquier fecha, no sólo hoy**: el comentario de `habit_toggle` dice `achievements (only on completing, and only for today to avoid noise)`, pero el código usa `let today = p.date.clone()` (`domain.blood:505-507`). Marcar un día pasado o futuro puede emitir "Primer paso del día" o "¡Día completo!" con textos que dicen "de hoy" (`domain.blood:518, 524`). El test usa la fecha fija 2026-12-30 (`main_tests.blood`, 14-29).
- **Marca huérfana por API**: `habit_toggle` no verifica que `habit_id` exista en `d.habits`; si no existe, el título queda en el valor por defecto `"Hábito"` (`domain.blood:490-493`) y, si no hay log previo, crea un `HabitLog` huérfano (`domain.blood:501-504`). Ese log suma en `points()` (cuenta todos los logs `done`, `web/assets/js/store.js:71-78`) y en el conteo de logros del día (`domain.blood:508-514`), aunque `monthProgress` ignora hábitos inexistentes (`web/assets/js/store.js:82-92`).
- **Conteo de logros por logs, no por hábitos distintos**: `done` suma todos los logs `done` de la fecha (`domain.blood:508-514`) y se compara con `done == total` (`domain.blood:514`). Si hay logs duplicados (posibles vía `import`), el conteo se infla; si `done > total`, la comparación de igualdad no emite "¡Día completo!".
- **Sin edición de hábito**: no existe ruta de update (`main.blood:App.Goals.routes`, 464-466) ni acción en la UI; título, categoría y color son inmutables salvo borrar y recrear o importar (`web/assets/js/app.js:390-392`).
- **Días futuros marcables**: la matriz y las tarjetas muestran los 7 días de la semana actual y permiten marcar cualquiera (`web/assets/js/views.js:290, 303-305, 324-327`); el servidor no restringe `date` (`domain.blood:habit_toggle`, 494-504).
- **Borrado destructivo sin confirmación**: eliminar un hábito borra todas sus marcas y no hay diálogo de confirmación ni papelera (`domain.blood:habit_delete`; `web/assets/js/app.js:392`).

## Open questions

- ¿Los logros deben limitarse a la fecha de hoy (según el comentario y los textos) o mantenerse por fecha arbitraria? `TBD (owner: TBD)`
- ¿Debe rechazarse `habit/toggle` con `habit_id` inexistente? `TBD (owner: TBD)`
- ¿Debe bloquearse el marcado de fechas futuras? `TBD (owner: TBD)`
- ¿Se necesita edición de hábitos y confirmación antes de borrar? `TBD (owner: TBD)`
