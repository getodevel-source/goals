---
title: Hábitos — estados
owner: TBD
sources:
  - domain.blood
  - main.blood
  - app/main.blood
verified: 74c49c4
status: current
---

# States

`Habit` no tiene estado propio; el estado está en los `HabitLog` (`done`) y en los derivados (racha, completados). La vista Hoy/Semana es estado de UI (`s.hab_mode`), no persistido.

## Ciclo de vida de una marca (`HabitLog`)

```mermaid
stateDiagram-v2
    [*] --> sin_marca
    sin_marca --> marcado: habit_toggle (crea log con done=true)
    marcado --> desmarcado: habit_toggle (invierte a done=false)
    desmarcado --> marcado: habit_toggle (invierte a done=true)
    marcado --> eliminado: habit_delete (se borran todos los logs del hábito)
    desmarcado --> eliminado: habit_delete
    eliminado --> [*]
```

| From | To | Trigger | Guard | Code |
|---|---|---|---|---|
| sin marca | marcado | `habit_toggle` o `Msg.HabitDayToggle` | no existe log del par `(habit_id, date)` | `domain.blood:habit_toggle` |
| marcado | desmarcado | ídem | existe log con `done: true` | `domain.blood:habit_toggle` |
| desmarcado | marcado | ídem | existe log con `done: false` | `domain.blood:habit_toggle` |
| cualquiera | eliminado | `POST /api/habits/delete` | hábito con ese `id` | `domain.blood:habit_delete` |

## Estados derivados de la matriz

| Estado visual | Condición | Code |
|---|---|---|
| Celda pintada | `habit_done(h.id, día)` | `app/main.blood:habit_cell` |
| Columna de hoy resaltada | `día == s.today` | `app/main.blood:habit_cell` |
| Racha `N días` | `habit_streak_for(h.id, today)` | `domain.blood:habit_streak_for` |
| Chip "N de M completados hoy" | `habits_done_count(data, today)` sobre `habits.len()` | `domain.blood:habits_done_count` |
| Chip de semana | `week_label(today)` | `domain.blood:week_label` |

## Findings

- **Marcas huérfanas por API**: `habit_toggle` no verifica que el `habit_id` exista; un cliente externo puede crear logs de un hábito inexistente (no se muestran, pero quedan en el archivo).
- **Desmarcar no revierte el logro**: la notificación ya emitida queda en la bandeja; `sent` conserva la clave del día.
- **Días futuros marcables**: la matriz no bloquea celdas posteriores a hoy.
- **Sin edición ni borrado en la app**: `habit_delete` sólo existe por API y borra el hábito junto con todos sus logs sin confirmación.
- **`hab_mode` se pierde al cerrar**: la app vuelve siempre a Semana.

## Open questions

- ¿Deben limpiarse los logs huérfanos? `TBD (owner: TBD)`
- ¿Debe bloquearse la marca de días futuros? `TBD (owner: TBD)`
- ¿Debe `habit_toggle` validar la existencia del hábito? `TBD (owner: TBD)`
