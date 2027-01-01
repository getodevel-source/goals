---
title: Metas — estados
owner: TBD
sources:
  - domain.blood
  - main.blood
  - app/main.blood
verified: 74c49c4
status: current
---

# States

`Goal` no tiene campo de estado ni de completado: sólo existe `Milestone.done` (`bool`) y el `Goal.progress` (`u64`) que la UI no usa. El estado visible (porcentaje, barra) es derivado.

## Ciclo de vida de un hito

```mermaid
stateDiagram-v2
    [*] --> pendiente: milestone_add (done=false)
    pendiente --> hecho: milestone_toggle (done → true)
    hecho --> pendiente: milestone_toggle (done → false)
    pendiente --> eliminado: milestone_delete
    hecho --> eliminado: milestone_delete
    pendiente --> eliminado_meta: goal_delete
    hecho --> eliminado_meta: goal_delete
    eliminado --> [*]
    eliminado_meta --> [*]
```

| From | To | Trigger | Guard | Code |
|---|---|---|---|---|
| ausente | pendiente | `POST /api/goals/milestone/add` | la meta existe | `domain.blood:milestone_add` |
| pendiente | hecho | `POST /api/goals/milestone/toggle` o `Msg.MilestoneToggle` | hito con ese `id` y `done: false` | `domain.blood:milestone_toggle` |
| hecho | pendiente | ídem | hito con ese `id` y `done: true` | `domain.blood:milestone_toggle` |
| cualquiera | eliminado | `POST /api/goals/milestone/delete` | hito con ese `id` | `domain.blood:milestone_delete` |
| cualquiera | eliminado_meta | `POST /api/goals/delete` | meta con ese `id` | `domain.blood:goal_delete` |

## Estados derivados de la card

| Estado visual | Condición | Code |
|---|---|---|
| `0%` | la meta no tiene hitos (`goal_progress` devuelve `0.0`) | `domain.blood:goal_progress` |
| `N%` | `hitos hechos / hitos totales × 100` truncado | `app/main.blood:draw_metas` |
| Barra completa | todos los hitos `done: true` | `domain.blood:goal_progress` |

## Findings

- **No hay estado "meta completada"**: con todos los hitos hechos la card muestra `100%`, pero no existe bandera ni notificación de meta cumplida.
- **`progress` sólo se ve por API**: la app nunca lo lee; `goal_update` puede cambiarlo sin efecto visible.
- **Desmarcar un hito no borra el logro ya emitido**: la notificación queda en la bandeja y `sent` no guarda clave para hitos.
- **Sin confirmación de borrado** (vía API): `goal_delete` y `milestone_delete` actúan de inmediato.

## Open questions

- ¿Debe existir un estado "meta completada" con notificación? `TBD (owner: TBD)`
- ¿Debe `progress` desaparecer del struct? `TBD (owner: TBD)`
