---
title: Reset
owner: TBD
sources:
  - domain.blood
  - main.blood
  - app/main.blood
  - main_tests.blood
verified: 74c49c4
status: current
---

# Reset

Pantalla `Screen.Reset` de la app (`app/main.blood:draw_reset`): cierre de mes con lo que funcionó, lo que se suelta, la intención, el ánimo, el diario y tres mini stats del mes. Los registros viven en `AppData.resets` (uno por `YYYY-MM`) y los derivados en `pumpum.domain`.

Casos de uso (uno por línea):

- Escribir o editar el Reset del mes en curso: lo que funcionó, lo que se suelta, la intención y el diario (`Msg.ResetWorked`, `ResetLetting`, `ResetIntention`, `ResetDiary`).
- Elegir el ánimo de cierre entre 5 opciones (`Msg.ResetMood`).
- Guardar el Reset del mes con el botón del encabezado (`Msg.ResetSave` → `reset_save`).
- Ver las mini stats del mes: hábitos completados, metas activas y días especiales (`month_habit_marks`, `goals.len()`, `month_event_count`).
- Recibir el aviso "Cierre de mes" el último día a partir de las 18:00 (`domain.blood:check_due`).

## Components (C4 level 3)

```mermaid
flowchart TB
    subgraph app["App nativa (app/main.blood)"]
        view["draw_reset<br/>3 prompt cards + Tu ánimo + Diario + mini stats"]
        cards["prompt_card (textarea con pista) · mood_row · mini_stat"]
        msgs["Msg: ResetWorked, ResetLetting, ResetIntention, ResetDiary, ResetMood, ResetSave"]
    end
    subgraph dom["Dominio Blood (domain.blood)"]
        mut["reset_save (upsert por month) · reset_for"]
        der["month_habit_marks · month_event_count · month_name_of · month_label"]
    end
    subgraph api["API JSON (main.blood)"]
        routes["POST /api/reset/save"]
    end
    store[("data/goals.json<br/>AppData.resets")]
    view --> cards
    msgs --> mut --> store
    view --> der --> store
    routes --> mut
```

| Component | Responsibility | Code |
|---|---|---|
| `draw_reset` | Encabezado "Reset de {mes}" con chip del mes y botón "Guardar reset", grilla de 3 tarjetas de escritura, card "Tu ánimo" con 5 opciones, card "Diario" y las tres mini stats | `app/main.blood:draw_reset`, `prompt_card`, `mood_row`, `mini_stat` |
| `Msg.ResetSave` | Arma `ResetSave` con `s.rst_month` y los textos de los `TextAreaState` + el ánimo elegido, y llama `reset_save` | `app/main.blood:on`, `domain.blood:reset_save` |
| `Msg.ResetMood` | Alterna el ánimo elegido: tocar el activo lo deja en `""` | `app/main.blood:on` |
| `reset_for` | Devuelve el `ResetEntry` del mes o una plantilla vacía (la app lo usa para precargar los campos al abrir) | `domain.blood:reset_for` |
| Mini stats | Hábitos completados (`month_habit_marks`), metas activas (`goals.len()`), días especiales (`month_event_count`) | `app/main.blood:draw_reset` |
| `App.Goals` ruta `/api/reset/save` | Gate de PIN, decodifica `ResetSave` y persiste | `main.blood:App.Goals.routes`, `handle`; ver [API HTTP](../../api/http-api.md) |

## Depends on / used by

- `AppData.resets` (`domain.blood:ResetEntry`) en `data/goals.json`.
- Lee `habit_logs` y `events` para las mini stats; ver [Hábitos](../habits/README.md) y [Calendario](../calendar/README.md).
- El aviso de cierre de mes lo emite `check_due` con `notify.reset_enabled` (clave `reset:<YYYY-MM>`, último día desde las 18:00); ver [Notificaciones](../notifications/README.md).

## Findings

- **La app sólo muestra el mes en curso**: `rst_month` se fija con `month_of(today)` al abrir y no hay botones para navegar a otro mes (la versión web tenía anterior/siguiente).
- **El guardado reemplaza los cinco campos**: lo que esté vacío en el formulario se guarda como `""` (`reset_save` sobrescribe el registro completo).
- **El ánimo es excluyente**: tocar otro ánimo reemplaza el anterior; tocar el activo lo limpia.
- **No hay validación ni confirmación**: guardar no valida contenido y `reset_save` hace upsert por `month` sin preguntar.
- **Los 15 puntos por Reset de la versión web ya no existen**: `user_points` suma logs, hitos y racha (`domain.blood:user_points`).

## See also

[Datos](data.md) · [Estados](states.md) · [Flujos](flows.md) · [API HTTP](../../api/http-api.md) · [Hábitos](../habits/README.md) · [Calendario](../calendar/README.md)

## Open questions

- ¿Debe la app permitir navegar a otros meses del Reset? `TBD (owner: TBD)`
- ¿Debe el Reset aportar puntos o logros? `TBD (owner: TBD)`
- ¿Debe pedirse confirmación antes de sobrescribir un Reset ya guardado? `TBD (owner: TBD)`
