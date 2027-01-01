---
title: Reset — estados
owner: TBD
sources:
  - domain.blood
  - main.blood
  - app/main.blood
verified: 74c49c4
status: current
---

# States

`ResetEntry` no tiene campo de estado: existe o no existe para un mes (`month`), y el formulario de la app es estado de edición en memoria (`TextAreaState`, `rst_mood`).

## Ciclo de vida del Reset de un mes

```mermaid
stateDiagram-v2
    [*] --> sin_reset: el mes no tiene ResetEntry
    sin_reset --> guardado: reset_save (agrega)
    guardado --> guardado: reset_save (reemplaza los seis campos)
    sin_reset --> guardado: reset_save con campos vacíos (agrega vacío)
    guardado --> [*]
```

| From | To | Trigger | Guard | Code |
|---|---|---|---|---|
| sin reset | guardado | `Msg.ResetSave` o `POST /api/reset/save` | no existe registro con ese `month` | `domain.blood:reset_save` |
| guardado | guardado | ídem | existe registro con ese `month`: lo reemplaza completo | `domain.blood:reset_save` |
| — | (sin cambio) | `Msg.ResetMood` | sólo cambia `s.rst_mood` en memoria hasta guardar | `app/main.blood:on` |

## Estados de la UI

| Estado | Condición | Code |
|---|---|---|
| Formulario precargado | `reset_for(data, rst_month)` devuelve el registro del mes | `app/main.blood:main` |
| Formulario vacío | `reset_for` devuelve la plantilla vacía | `domain.blood:reset_for` |
| Ánimo seleccionado | `s.rst_mood` no vacío; tocar el mismo lo limpia | `app/main.blood:on` |
| Mini stats | `month_habit_marks`, `goals.len()`, `month_event_count` del mes visible | `app/main.blood:draw_reset` |

## Findings

- **No hay borrado de Reset**: no existe mutación para eliminar un `ResetEntry`; sólo se puede sobrescribir.
- **Guardar con campos vacíos borra lo anterior**: `reset_save` reemplaza los seis campos, así que un guardado accidental deja el Reset vacío.
- **El ánimo sin guardar se pierde**: `Msg.ResetMood` no persiste hasta pulsar "Guardar reset".
- **Sólo el mes en curso**: la pantalla no permite ver ni editar otros meses.
- **`month` no se valida**: por API se puede guardar un `month` con cualquier texto.

## Open questions

- ¿Debe existir una mutación para borrar un Reset? `TBD (owner: TBD)`
- ¿Debe `reset_save` conservar los campos que llegan vacíos? `TBD (owner: TBD)`
- ¿Debe validarse el formato `YYYY-MM` en el dominio? `TBD (owner: TBD)`
