---
title: Hábitos — modelo de datos
owner: TBD
sources:
  - domain.blood
  - main.blood
  - app/main.blood
verified: 74c49c4
status: current
---

# Data model

Dos entidades dentro de `AppData` (`domain.blood`): `habits` y `habit_logs`. Se persisten completas en `data/goals.json`.

## `Habit`

| Campo | Tipo | Significado | Reglas |
|---|---|---|---|
| `id` | `u64` | Identificador | `next_id` al crear (`habit_add`) |
| `title` | `str` | Nombre del hábito | Texto libre; la app descarta el alta si queda vacío |
| `category` | `str` | Categoría | La app usa `"Personal"` si se deja vacía |
| `color` | `str` | Clave de color | La app elige de `["info","lilac","emerald","gold","rose"]` según `habits.len() % 5`; `tone_of` mapea desconocidos al tono por defecto |

## `HabitLog`

| Campo | Tipo | Significado |
|---|---|---|
| `habit_id` | `u64` | Hábito al que pertenece la marca |
| `date` | `str` | Día de la marca (`YYYY-MM-DD`) |
| `done` | `bool` | Marca activa; `habit_toggle` la invierte o crea el log con `done: true` |

## Valores derivados (no persistidos)

| Valor | Fórmula | Code |
|---|---|---|
| Marca del día | Existe un log con `habit_id` y `date` y `done: true` | `domain.blood:habit_done` |
| Completados de hoy | Hábitos con `habit_done(h.id, hoy)` | `domain.blood:habits_done_count` |
| Racha por hábito | Días consecutivos con marca de ese hábito, arrancando hoy o ayer (tope 365) | `domain.blood:habit_streak_for` |
| Racha general | Días consecutivos con al menos una marca de cualquier hábito (tope 365) | `domain.blood:habit_streak`, `day_has_done` |
| Semana visible | Lunes a domingo de la semana de hoy | `domain.blood:week_start_date`, `week_dates`, `weekday_mon`, `week_label` |
| Marcas del mes | Logs `done` del mes en curso con hábito existente | `domain.blood:month_habit_marks` |

## Reglas observadas en código

- `habit_add` crea con `id = next_id`; `habit_delete` filtra `habits` por `id` y quita todos los `habit_logs` de ese hábito.
- `habit_toggle` busca el par `(habit_id, date)`: si existe invierte `done`, si no crea el log con `done: true`. Con `notify.achievements_enabled` puede emitir «¡Día completo!» (`allhabits:<fecha>`) o «Primer paso del día» (`firsthabit:<fecha>`).
- `habit_toggle` no valida que el `habit_id` exista ni que la fecha sea pasada: acepta cualquier par.
- Los logs se guardan por día; no se compactan ni purgan.

## Open questions

- ¿Deben purgarse logs de hábitos borrados o de fechas futuras? `TBD (owner: TBD)`
- ¿Debe validarse `habit_id` en `habit_toggle`? `TBD (owner: TBD)`
- ¿Debe poder editarse `title`/`category`/`color` de un hábito? `TBD (owner: TBD)`
