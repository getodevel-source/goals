---
title: Hábitos — modelo de datos
owner: TBD
sources:
  - domain.blood
  - main.blood
  - main_tests.blood
  - web/assets/js/views.js
  - web/assets/js/store.js
  - web/assets/js/app.js
  - web/assets/js/util.js
verified: 74c49c4
status: current
---

# Data model

Los hábitos se persisten en `AppData.habits` y sus marcas diarias en `AppData.habit_logs` (`domain.blood:AppData`, 138-154; `domain.blood:Habit`, 39-44; `HabitLog`, 47-51). No hay tabla relacional: la relación `habit_log.habit_id -> habit.id` es lógica y el backend no la valida al crear marcas; al eliminar un hábito se borran sus logs por filtro (`domain.blood:habit_delete`, 530-533).

```mermaid
erDiagram
    HABIT ||--o{ HABIT_LOG : "registra por fecha"
    HABIT {
        u64 id PK
        string title
        string category
        string color
    }
    HABIT_LOG {
        u64 habit_id FK
        string date "YYYY-MM-DD"
        bool done
    }
```

## Data dictionary

| Entity.field | Type | Meaning | Valid values | Units / precision | Written by |
|---|---|---|---|---|---|
| habit.id | `u64` | Identificador del hábito | Único; se asigna con `next_id` y se incrementa (`domain.blood:habit_add`, 481-485) | — | `habit_add` |
| habit.title | `str` | Nombre del hábito | Texto libre; la UI exige `required` y `maxlength="70"` (`web/assets/js/app.js:202`); el backend no valida (`domain.blood:habit_add`, 481-485) | — | `habit_add` |
| habit.category | `str` | Categoría del hábito | Texto libre; la UI ofrece `Salud`, `Mente`, `Movimiento`, `Aprendizaje`, `Descanso`, `Bienestar` (`web/assets/js/app.js:204-206`); el backend no valida | — | `habit_add` |
| habit.color | `str` | Clave del color del hábito | La UI ofrece `info`, `lilac`, `emerald`, `gold`, `rose`, `summit` (`web/assets/js/app.js:207-209`; `web/assets/js/views.js:4-11`); cualquier otro valor cae en `summit` al renderizar (`web/assets/js/views.js:hc`, 12); el backend no valida | — | `habit_add` |
| habit_log.habit_id | `u64` | Hábito al que pertenece la marca | `u64`; no existe clave foránea ni chequeo de existencia en `habit_toggle` | — | `habit_toggle` (`domain.blood:487-528`) |
| habit_log.date | `str` | Día de la marca | `YYYY-MM-DD`; la UI usa `todayISO()` y los 7 días de `weekDaysISO(today)` (`web/assets/js/util.js:weekDaysISO`, `todayISO`); el backend no valida | — | `habit_toggle` |
| habit_log.done | `bool` | Si el hábito está marcado ese día | `true` / `false`; la ausencia de log significa no marcado; `habit_toggle` crea con `true` e invierte si existe (`domain.blood:494-504`) | — | `habit_toggle`; se elimina con el hábito (`habit_delete`) |

## Valores derivados en el frontend (no persistidos)

| Valor | Fórmula en código | Entradas | Dónde se muestra |
|---|---|---|---|
| Marca del día (`habitDone`) | Existe un log con `habit_id`, `date` y `done: true` | `habit_logs` | Celdas de la matriz y de las tarjetas (`web/assets/js/store.js:habitDone`, 49-51) |
| Racha por hábito (`habitStreak`) | Desde hoy (o ayer si hoy no está marcado) cuenta días consecutivos con log `done` del hábito | `habit_logs` | Columna "Racha" de la tabla y texto de la tarjeta (`web/assets/js/store.js:habitStreak`, 53-60; `web/assets/js/views.js:297, 307, 315, 320`) |
| Completados de hoy | Cuenta hábitos con `habitDone(h.id, today)` | `habits`, `habit_logs` | Subtítulo "N de M completados hoy" (`web/assets/js/views.js:281-283`) |
| Racha general, camino del mes, faltantes de la semana y puntos | Fórmulas documentadas en [Hoy — datos](../today/data.md) | `habits`, `habit_logs` | Pantalla Hoy; también se consumen para logros |
| Semana visible | Lunes a domingo de la semana que contiene hoy (`weekDaysISO`) | Fecha local | Encabezados y celdas de la matriz/tarjetas (`web/assets/js/util.js:weekDaysISO`; `web/assets/js/views.js:280, 290, 303, 324`) |

## Reglas de datos observadas en código

- La identidad lógica de una marca es `(habit_id, date)`. `habit_toggle` recorre todos los logs que coinciden y les invierte `done`; si no encuentra ninguno, agrega `HabitLog` con `done: true` (`domain.blood:487-504`). No hay restricción de unicidad en el esquema: `AppData` es un JSON libre y un `import` puede introducir duplicados.
- `habit_delete` filtra `habits` por `id` y `habit_logs` por `habit_id` (`domain.blood:530-533`): borra el hábito y todas sus marcas, sin confirmación en la UI (`web/assets/js/app.js:392`).
- Los logros se calculan dentro de `habit_toggle` sobre la fecha recibida `p.date`: cuenta logs `done` de esa fecha (no hábitos distintos) y compara contra `d.habits.len()`; si `done == total && total > 0` emite "¡Día completo!" con clave `allhabits:<fecha>`; si `done == 1` emite "Primer paso del día" con clave `firsthabit:<fecha>`; ambas claves se guardan en `AppData.sent` (`domain.blood:505-527`; `already_sent`, 347-352).
- La semilla trae 5 hábitos (colores `info`, `lilac`, `emerald`, `gold`, `rose`) y marcas de ejemplo del 2026-12-26 al 2026-12-30 (`domain.blood:default_data`, 267-280); `next_id` arranca en 600 (`domain.blood:331`).
- El test `los hábitos se crean, se marcan y se desmarcan` cubre alta, toggle a hecho, notificación de logro, toggle a no hecho y borrado en cascada de logs (`main_tests.blood`, 3-36).

## Retention

No hay política de retención declarada: `AppData.habit_logs` conserva todas las marcas históricas mientras exista el hábito; al eliminar el hábito se borran todas sus marcas (`domain.blood:habit_delete`). Política objetivo: `TBD (owner: TBD)`; ver [nfr](../../architecture/nfr.md).

## Open questions

- ¿Debe imponerse unicidad de `(habit_id, date)` en el servidor? Hoy sólo la convención de `habit_toggle` evita duplicados al crear (`domain.blood:487-504`). `TBD (owner: TBD)`
- ¿Debe validarse que `habit_id` exista antes de crear un log? `TBD (owner: TBD)`
- Límite máximo de hábitos y de días históricos: `TBD (owner: TBD)`
- Política de retención de marcas antiguas: `TBD (owner: TBD)`
