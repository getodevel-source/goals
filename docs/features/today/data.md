---
title: Hoy — modelo de datos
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

Hoy no tiene entidades propias fuera de su día de foco: la única estructura que escribe es `FocusTask`, dentro de `AppData.focus` (`domain.blood:FocusTask`, 101-107; `domain.blood:AppData`, 138-154). Todo lo demás que muestra la pantalla (racha, puntos, nivel, camino del mes) son valores calculados en el frontend a partir de `habit_logs`, `habits`, `goals` y `resets` (`web/assets/js/store.js`), no se persisten.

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

> Inferred: la relación con `HABIT_LOG` no es una clave foránea; `dayStreak` y `monthProgress` cruzan `focus` solo por fecha del dispositivo (`web/assets/js/store.js:62-69`, `82-92`). El modelo de `HabitLog` está en [Hábitos — datos](../habits/data.md).

## Data dictionary

| Entity.field | Type | Meaning | Valid values | Units / precision | Written by |
|---|---|---|---|---|---|
| focus.id | `u64` | Identificador numérico de la tarea de foco | Único; se asigna con `next_id` y se incrementa (`domain.blood:AppData.next_id`, 153) | — | `focus_add` (`domain.blood:665-669`), `focus_set` (`domain.blood:693-697`) |
| focus.date | `str` | Día al que pertenece la tarea | `YYYY-MM-DD`; la UI envía `todayISO()` (`web/assets/js/app.js:453-454`); el backend no valida el formato (`domain.blood:focus_add`, `focus_set`) | — | `focus_add`, `focus_set` |
| focus.text | `str` | Texto de la tarea o de la prioridad | Texto libre; la UI exige `required` y `maxlength="120"` (`web/assets/js/views.js:113-115`; `web/assets/js/app.js:159`); el backend no valida largo ni contenido vacío | — | `focus_add`, `focus_set` |
| focus.done | `bool` | Si la tarea está completada | `true` / `false`; nace en `false` (`domain.blood:668`, `696`) | — | `focus_toggle` (`domain.blood:671-677`), `focus_set` lo fuerza a `false` (`domain.blood:689`) |
| focus.priority | `bool` | Si la tarea es la prioridad única del día | `true` / `false`; el alta rápida de la UI siempre manda `false` (`web/assets/js/app.js:453`); `focus_set` crea `true` (`domain.blood:696`) | — | `focus_add` (acepta el valor recibido), `focus_set` |

## Valores derivados en el frontend (no persistidos)

| Valor | Fórmula en código | Entradas | Dónde se muestra |
|---|---|---|---|
| Racha general (`dayStreak`) | Desde hoy (o ayer si hoy no tiene marcas) cuenta días consecutivos hacia atrás con al menos un `HabitLog` con `done: true`, sin importar el hábito | `habit_logs` | Chip "racha" en el encabezado (`web/assets/js/views.js:74-78`; `web/assets/js/store.js:dayStreak`, 62-69) |
| Puntos (`points`) | `10 ×` cada `habit_log.done` + `10 ×` cada `milestone.done` + `5 ×` cada tarea de foco `done` + `15 ×` cada reset con texto no blanco en `worked + letting_go + intention + diary` | `habit_logs`, `goals[].milestones`, `focus`, `resets` | Chip "puntos" (`web/assets/js/store.js:points`, 71-78) |
| Nivel (`level`) | `1 + floor(puntos / 150)` | `points()` | Chip "Nivel" y pie de la barra lateral (`web/assets/js/store.js:level`, 80; `web/assets/js/app.js:shell`) |
| Camino del mes (`monthProgress.pct`) | `done / possible`, redondeado y tope 100; `possible = hábitos × día del mes actual`; `done` cuenta logs `done` del mes en curso con día ≤ hoy y `habit_id` de un hábito existente; sin hábitos devuelve 0 | `habit_logs`, `habits`, fecha local | Tarjeta "Tu camino este mes" (`web/assets/js/views.js:83-94`; `web/assets/js/store.js:monthProgress`, 82-92) |
| Faltantes de la semana (`weekMissing`) | Cuenta pares hábito × día (lunes a hoy, `weekDaysISO` filtrado ≤ hoy) sin log `done` | `habits`, `habit_logs`, fecha local | Subtítulo de la tarjeta de camino (`web/assets/js/views.js:59-61`, 87) |
| Tareas de hoy (`focusDoneCount`) | Cuenta tareas `focus` de hoy y cuántas tienen `done: true` (incluye la prioridad) | `focus`, fecha local | Barra y texto "N de M tareas de hoy" (`web/assets/js/views.js:96-108`; `web/assets/js/store.js:focusDoneCount`, 112-117) |
| Prioridad y tareas (`todayFocus`) | Filtra `focus` por fecha de hoy; `priority` es la primera con `priority: true` o `null`; `tasks` son las demás | `focus`, fecha local | Tarjeta "Prioridad de hoy" y lista de alta rápida (`web/assets/js/store.js:todayFocus`, 104-110) |
| Saludo y palabra del año | `greetWord(hora local)` + `settings.name`; `settings.year` + `settings.word` | `settings`, hora local | Encabezado (`web/assets/js/views.js:45-48`, `66-71`; `web/assets/js/util.js:greetWord`) |
| Racha por hábito (`habitStreak`) | Días consecutivos con log `done` de ese hábito, arrancando hoy o ayer | `habit_logs` | Se usa en la pantalla Hábitos; ver [Hábitos — datos](../habits/data.md) |

## Reglas de datos observadas en código

- El servidor HTTP (`main.blood`) no calcula ni guarda puntos, nivel, racha ni camino del mes: solo el frontend los deriva (`web/assets/js/store.js`). El texto "+10 puntos" de la notificación de hito (`domain.blood:585`) describe el mismo peso que aplica `points()`.
- `domain.blood` expone derivados equivalentes para la app nativa (`domain.blood:habit_done` 711-716, `habits_done_count` 718-724, `habit_streak` 847-858, `user_points` 868-871, `user_level` 873) con reglas propias que la SPA web no usa: `user_points` suma 10 por log, 10 por hito y 4 por día de racha (sin tareas de foco ni resets), y `user_level` avanza cada 200 puntos en lugar de 150.
- `focus_set` busca todas las tareas con `date == p.date && priority` y reemplaza `text` y `done = false`; si no hay ninguna crea una nueva con `priority: true` (`domain.blood:683-698`). El test verifica que dos llamadas seguidas para la misma fecha dejan una sola prioridad y conservan el último texto (`main_tests.blood`, 85-101).
- Los datos de la semilla de foco son del 2026-12-30 (`domain.blood:default_data`, 319-323); al abrir otro día la tarjeta de tareas aparece vacía hasta crear tareas con la fecha local actual.

## Retention

No hay política de retención declarada para `AppData.focus`: las tareas de días pasados permanecen en `data/goals.json` indefinidamente hasta un `focus/delete`, un `import` que reemplace el estado o la edición manual del archivo (`domain.blood:focus_delete`, 679-681; `domain.blood:AppData`). Política objetivo: `TBD (owner: TBD)`; ver [nfr](../../architecture/nfr.md).

## Open questions

- Política de retención de las tareas de foco históricas: `TBD (owner: TBD)`
- Límite máximo de caracteres de `focus.text` en el servidor (hoy solo la UI limita a 120): `TBD (owner: TBD)`
- Si la prioridad debe ser única por fecha a nivel de datos (hoy la unicidad depende de cómo se cree; ver [Estados](states.md)): `TBD (owner: TBD)`
