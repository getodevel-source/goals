---
title: Hoy — modelo de datos
owner: TBD
sources:
  - domain.blood
  - main.blood
  - main_tests.blood
  - app/main.blood
  - app/app_tests.blood
verified: 74c49c4
status: current
---

# Data model

Hoy no tiene entidades propias fuera de su día de foco: la única estructura que escribe es `FocusTask`, dentro de `AppData.focus` (`domain.blood:FocusTask`, `domain.blood:AppData`). Todo lo demás que muestra la pantalla (racha, puntos, nivel, camino del mes) son valores calculados por `pumpum.domain` a partir de `habit_logs`, `habits`, `goals` y `resets`, no se persisten.

```mermaid
erDiagram
    FOCUS_TASK {
        u64 id PK
        string date "YYYY-MM-DD"
        string text
        bool done
        bool priority
    }
    FOCUS_TASK }o..o{ HABIT_LOG : "comparte fecha para racha y camino"
```

> Inferred: la relación con `HABIT_LOG` no es una clave foránea; `habit_streak` y `milestone_totals` cruzan `focus` solo por fecha del dispositivo (`domain.blood:habit_streak`, `milestone_totals`). El modelo de `HabitLog` está en [Hábitos — datos](../habits/data.md).

## Data dictionary

| Entity.field | Type | Meaning | Valid values | Units / precision | Written by |
|---|---|---|---|---|---|
| focus.id | `u64` | Identificador numérico de la tarea de foco | Único; se asigna con `next_id` y se incrementa (`domain.blood:AppData.next_id`, 153) | — | `focus_add` (`domain.blood:665-669`), `focus_set` (`domain.blood:693-697`) |
| focus.date | `str` | Día al que pertenece la tarea | `YYYY-MM-DD`; la app envía `s.today` (fecha local) y la API no valida el formato (`domain.blood:focus_add`, `focus_set`) | — | `focus_add`, `focus_set` |
| focus.text | `str` | Texto de la tarea o de la prioridad | Texto libre; la app recorta espacios (`trim()`) y no agrega si queda vacío; el backend no valida largo ni contenido vacío | — | `focus_add`, `focus_set` |
| focus.done | `bool` | Si la tarea está completada | `true` / `false`; nace en `false` (`domain.blood:668`, `696`) | — | `focus_toggle` (`domain.blood:671-677`), `focus_set` lo fuerza a `false` (`domain.blood:689`) |
| focus.priority | `bool` | Si la tarea es la prioridad única del día | `true` / `false`; el alta rápida de la app siempre manda `false` (`app/main.blood:on`, `Msg.QuickAdd`); `focus_set` crea `true` (`domain.blood:focus_set`) | — | `focus_add` (acepta el valor recibido), `focus_set` |

## Valores derivados en el dominio (no persistidos)

| Valor | Fórmula en código | Entradas | Dónde se muestra |
|---|---|---|---|
| Racha general (`habit_streak`) | Desde hoy (o ayer si hoy no tiene marcas) cuenta días consecutivos hacia atrás con al menos un `HabitLog` con `done: true`, sin importar el hábito, hasta 365 | `habit_logs` | Chip "racha" del encabezado (`app/main.blood:header_hoy`) |
| Puntos (`user_points`) | `10 ×` cada `habit_log.done` + `10 ×` cada `milestone.done` + `4 ×` día de racha | `habit_logs`, `goals[].milestones`, racha | Chip "puntos" (`domain.blood:user_points`, `done_log_count`) |
| Nivel (`user_level`) | `1 + points / 200` | `user_points` | Chip "Nivel" (`domain.blood:user_level`) |
| Camino del mes (`milestone_totals`) | Porcentaje de hitos completados sobre el total de hitos de todas las metas; `remaining = total − hechos` | `goals[].milestones` | Hero "TU CAMINO ESTE MES" con `progress_bar` (`app/main.blood:draw_hoy`) |
| Hábitos de hoy (`habits_done_count`, `habit_done`) | Hábitos con log `done` en la fecha de hoy sobre el total de hábitos | `habits`, `habit_logs` | Tarjeta "Hábitos de hoy": `progress_bar` y checkboxes (`app/main.blood:draw_hoy`) |
| Prioridad (`focus_priority`) | Primera tarea `focus` de la fecha con `priority: true` y `done: false` | `focus`, fecha local | Tarjeta "Prioridad de hoy" (`domain.blood:focus_priority`) |
| Avance por meta (`goal_progress`) | `hitos hechos / hitos totales` de cada meta (`0.0` sin hitos) | `goals[].milestones` | `bar_chart` "Avance de tus metas" (`app/main.blood:draw_hoy`) |
| Saludo y palabra del año | `eyebrow(fecha)` + `settings.name`; `settings.year` + `settings.word` | `settings`, fecha local | Encabezado (`app/main.blood:header_hoy`, `domain.blood:eyebrow`) |
| Racha por hábito (`habit_streak_for`) | Días consecutivos con log `done` de ese hábito, arrancando hoy o ayer | `habit_logs` | Se usa en la pantalla Hábitos; ver [Hábitos — datos](../habits/data.md) |

## Reglas de datos observadas en código

- La API HTTP (`main.blood`) no calcula ni guarda puntos, nivel, racha ni camino del mes: la app los deriva con `pumpum.domain`. El texto "+10 puntos" de la notificación de hito (`domain.blood:milestone_toggle`) describe el mismo peso que aplica `user_points`.
- Los derivados son únicos y viven en `domain.blood`: los consumen la app (`app/main.blood:header_hoy`, `draw_hoy`) y los tests (`main_tests.blood`, `app/app_tests.blood`).
- `focus_set` busca todas las tareas con `date == p.date && priority` y reemplaza `text` y `done = false`; si no hay ninguna crea una nueva con `priority: true` (`domain.blood:683-698`). El test verifica que dos llamadas seguidas para la misma fecha dejan una sola prioridad y conservan el último texto (`main_tests.blood`, 85-101).
- El fixture `seed_data()` (sólo tests/demos) trae tareas de foco del 2026-12-30 (`domain.blood:seed_data`, 319-323); un arranque nuevo con `empty_data()` no tiene tareas y al abrir otro día la tarjeta aparece vacía hasta crear tareas con la fecha local actual.

## Retention

No hay política de retención declarada para `AppData.focus`: las tareas de días pasados permanecen en `data/goals.json` indefinidamente hasta un `focus/delete`, un `import` que reemplace el estado o la edición manual del archivo (`domain.blood:focus_delete`, 679-681; `domain.blood:AppData`). Política objetivo: `TBD (owner: TBD)`; ver [nfr](../../architecture/nfr.md).

## Open questions

- Política de retención de las tareas de foco históricas: `TBD (owner: TBD)`
- Límite máximo de caracteres de `focus.text` en el servidor (hoy solo la UI limita a 120): `TBD (owner: TBD)`
- Si la prioridad debe ser única por fecha a nivel de datos (hoy la unicidad depende de cómo se cree; ver [Estados](states.md)): `TBD (owner: TBD)`
