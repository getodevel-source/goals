---
title: Hábitos
owner: TBD
sources:
  - domain.blood
  - main.blood
  - app/main.blood
  - main_tests.blood
verified: 74c49c4
status: current
---

# Hábitos

Pantalla `Screen.Habitos` de la app (`app/main.blood:draw_habitos`): matriz semanal de hábitos (lunes a domingo) con una columna por día, celdas por color, racha por hábito y alta de hábito. El estado vive en `AppData.habits` y `AppData.habit_logs`; los derivados (racha, completados) están en `pumpum.domain`.

Casos de uso (uno por línea):

- Ver la matriz de la semana actual con los hábitos y sus marcas por día (`week_dates`, `habit_done`).
- Cambiar entre vista Hoy y Semana (`Msg.HabModePick`).
- Marcar o desmarcar un día de un hábito (`Msg.HabitDayToggle` → `habit_toggle`), con logro si corresponde.
- Ver la racha de cada hábito (`habit_streak_for`) y el total de completados de hoy (`habits_done_count`).
- Crear un hábito nuevo con título y categoría (`Msg.HabNewAdd` → `habit_add`); borrar sólo por API (`habit_delete`).

## Components (C4 level 3)

```mermaid
flowchart TB
    subgraph app["App nativa (app/main.blood)"]
        view["draw_habitos<br/>chips (completados hoy, semana) + matriz L–D + form Nuevo hábito"]
        cell["habit_cell (marca por color, columna de hoy resaltada)"]
        msgs["Msg: HabModePick, HabFormToggle, HabNewTitle, HabNewCat, HabNewAdd, HabitDayToggle, HabitToggle"]
    end
    subgraph dom["Dominio Blood (domain.blood)"]
        der["habit_done · habits_done_count · habit_streak · habit_streak_for · week_dates · week_label"]
        mut["habit_add · habit_toggle (logros) · habit_delete"]
    end
    subgraph api["API JSON (main.blood)"]
        routes["POST /api/habits/{add,toggle,delete}"]
    end
    store[("data/goals.json<br/>AppData.habits, habit_logs")]
    view --> cell
    msgs --> mut --> store
    msgs --> der --> store
    routes --> mut
```

| Component | Responsibility | Code |
|---|---|---|
| `draw_habitos` | Encabezado "Hábitos", chips con `habits_done_count` y `week_label`, toggle Hoy/Semana, botón "Nuevo hábito", matriz con encabezado de días y una fila por hábito con su racha | `app/main.blood:draw_habitos`, `habit_cell` |
| `habit_cell` | Celda de la matriz: pintada según `done` y el color del hábito; marca la columna de hoy | `app/main.blood:habit_cell` |
| `Msg.HabitDayToggle { habit, date }` | Invierte la marca de ese día con `habit_toggle` (puede emitir logros) y guarda | `app/main.blood:on`, `domain.blood:habit_toggle` |
| `Msg.HabModePick` | Cambia `s.hab_mode` entre `Hoy` y `Semana` (estado de UI, no se persiste) | `app/main.blood:on` |
| `Msg.HabNewAdd` | Crea el hábito con `habit_add(title, category, color)`; la categoría por defecto y el color salen del índice del hábito nuevo | `app/main.blood:on`, `domain.blood:habit_add` |
| `habit_streak_for` | Días consecutivos con log `done` de ese hábito, arrancando hoy o ayer | `domain.blood:habit_streak_for` |
| `App.Goals` rutas `/api/habits/*` | Gate de PIN, decodifica `HabitAdd`/`HabitToggle`/`IdPayload` y persiste | `main.blood:App.Goals.routes`, `handle`; ver [API HTTP](../../api/http-api.md) |

## Depends on / used by

- `AppData.habits` (`domain.blood:Habit`) y `AppData.habit_logs` (`domain.blood:HabitLog`) en `data/goals.json`.
- Es usado por [Hoy](../today/README.md) (`HabitToggle` en la tarjeta "Hábitos de hoy"), por [Reset](../reset/README.md) (`month_habit_marks` en la mini stat de hábitos completados) y por la racha/puntos de Hoy (`habit_streak`, `user_points`).
- Los logros de hábito los emite `habit_toggle` (`allhabits:<fecha>`, `firsthabit:<fecha>`); ver [Notificaciones](../notifications/README.md).

## Findings

- **La app no edita ni borra hábitos**: sólo crea (`habit_add`) y marca días (`habit_toggle`); `habit_delete` existe únicamente en la API y borra también todos los logs del hábito.
- **No hay validación de duplicados ni de título vacío en el dominio**: la app descarta el alta si el título queda vacío.
- **Los días futuros son marcables**: `habit_toggle` no limita la fecha y la matriz permite tocar cualquier celda de la semana.
- **La vista Hoy/Semana es sólo de UI**: `hab_mode` no se persiste; al reabrir la app vuelve a Semana.
- **El color del hábito nuevo lo decide la app**: `habit_add` guarda lo que recibe; la pantalla elige el color según el índice.

## See also

[Datos](data.md) · [Estados](states.md) · [Flujos](flows.md) · [API HTTP](../../api/http-api.md) · [Hoy](../today/README.md) · [Reset](../reset/README.md)

## Open questions

- ¿Debe la app permitir borrar y editar hábitos? `TBD (owner: TBD)`
- ¿Deben bloquearse las marcas en días futuros? `TBD (owner: TBD)`
- ¿Debe persistirse la preferencia Hoy/Semana? `TBD (owner: TBD)`
