---
title: Metas — modelo de datos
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

# Data model

Las metas viven en `AppData.goals`, un array de `Goal`; cada `Goal` contiene sus hitos en `milestones: Vec<Milestone>` (`domain.blood:AppData`, 138-154; `domain.blood:Goal`, 21-29; `Milestone`, 32-36). No hay tabla relacional: los hitos se borran junto con la meta porque están anidados (`domain.blood:goal_delete`, 553-555).

```mermaid
erDiagram
    GOAL ||--o{ MILESTONE : "milestones[]"
    GOAL {
        u64 id PK
        string title
        string category
        u64 progress
        string due
        string note
    }
    MILESTONE {
        u64 id PK
        string title
        bool done
    }
```

## Data dictionary

| Entity.field | Type | Meaning | Valid values | Units / precision | Written by |
|---|---|---|---|---|---|
| goal.id | `u64` | Identificador de la meta | Único; se asigna con `next_id` y se incrementa (`domain.blood:goal_add`, 535-539) | — | `goal_add` |
| goal.title | `str` | Nombre de la meta | Texto libre; la UI exige `required` y `maxlength="90"` (`web/assets/js/app.js:188`); el backend no valida | — | `goal_add`, `goal_update` |
| goal.category | `str` | Categoría para agrupar y filtrar | Texto libre; la UI ofrece `Salud`, `Trabajo`, `Aprendizaje`, `Dinero`, `Relaciones`, `Personal` más las categorías existentes (`web/assets/js/app.js:181-185`); el backend no valida | — | `goal_add`, `goal_update` |
| goal.progress | `u64` | Avance manual de la meta | `u64`; nace en `0` (`domain.blood:538`); `goalPct` lo limita a `0..100` sólo cuando la meta no tiene hitos; la UI de edición lo reenvía oculto sin exponerlo (`web/assets/js/app.js:194, 461`) | Porcentaje 0-100 (sólo en la vista) | `goal_add` (0), `goal_update` |
| goal.due | `str` | Horizonte temporal de la meta | Texto libre; la UI ofrece `Anual`, `Trimestral`, `Mensual`, `Sin fecha` (`web/assets/js/app.js:183`); el backend no valida | — | `goal_add`, `goal_update` |
| goal.note | `str` | Nota o próximo paso | Texto libre; la UI limita a 140 caracteres (`web/assets/js/app.js:193`); `goalNext` la usa como próximo paso si no quedan hitos pendientes | — | `goal_add`, `goal_update` |
| goal.milestones | `Milestone[]` | Hitos anidados de la meta | Lista; nace vacía (`domain.blood:538`); `goal_update` no la toca | — | `milestone_add`, `milestone_toggle`, `milestone_delete`; se elimina con la meta |
| milestone.id | `u64` | Identificador del hito | Único; se asigna con `next_id` y se incrementa (`domain.blood:milestone_add`, 557-565) | — | `milestone_add` |
| milestone.title | `str` | Texto del hito | Texto libre; la UI exige `required` y `maxlength="90"` (`web/assets/js/views.js:256-258`); el backend no valida | — | `milestone_add` |
| milestone.done | `bool` | Si el hito está completado | `true` / `false`; nace en `false` (`domain.blood:562`) | — | `milestone_toggle` (`domain.blood:567-587`) |

## Valores derivados en el frontend (no persistidos)

| Valor | Fórmula en código | Entradas | Dónde se muestra |
|---|---|---|---|
| Porcentaje (`goalPct`) | Si `milestones.length > 0`: `round(hitos hechos / total × 100)`. Si no hay hitos: `min(100, max(0, progress || 0))` | `goal.milestones`, `goal.progress` | Número grande y barra de progreso de la tarjeta (`web/assets/js/views.js:234, 246-248`; `web/assets/js/store.js:goalPct`, 168-170) |
| Próximo paso (`goalNext`) | Primer hito con `done: false`; si no hay, `goal.note`; si está vacío, `"Definí el próximo paso"` | `goal.milestones`, `goal.note` | Bloque "Próximo paso" (`web/assets/js/views.js:249`; `web/assets/js/store.js:goalNext`, 172-174) |
| Hitos completados en el encabezado | Cuenta hitos `done` de todas las metas | `goals[].milestones` | Subtítulo de la página (`web/assets/js/views.js:223-227`) |
| Categorías de filtro (`goalCategories`) | `"Todas"` más las categorías no vacías presentes en `goals`, en orden de aparición | `goals[].category` | Chips de filtro (`web/assets/js/views.js:221, 231`; `web/assets/js/store.js:goalCategories`, 176-179) |
| Color y píldora de categoría | Hash determinístico de `category` sobre 5 píldoras (`lav`, `green`, `gold`, `rose`, `blue`) y su color asociado | `goal.category` | `web/assets/js/views.js:catPill`, `catColor` (14-22) |
| Aporte a puntos | 10 puntos por cada hito `done`, sumados en `points()` | `goals[].milestones` | Ver [Hoy — datos](../today/data.md) |

## Reglas de datos observadas en código

- `goal_update` sobrescribe `title`, `category`, `due`, `note` y `progress`, pero no `milestones` (`domain.blood:541-551`); los hitos se conservan.
- `milestone_delete` recibe `{goal_id, milestone_id}` y quita sólo ese hito de la meta indicada (`domain.blood:589-595`); si la meta o el hito no existen, no hay cambios.
- `milestone_toggle` emite una notificación `achievement` con `title: "Hito completado"`, `body: "«<hito>» en <meta>. +10 puntos."` y `route: "metas"` sólo cuando el hito pasa a `done: true` y `notify.achievements_enabled` está activo (`domain.blood:567-587`). No usa clave en `sent`, a diferencia de otros avisos (`domain.blood:check_due`, 389-457; `already_sent`, 347-352).
- La semilla trae 3 metas con 2 a 3 hitos cada una (`domain.blood:default_data`, 252-265); sus IDs son fijos y `next_id` arranca en 600 (`domain.blood:331`).
- El test `las metas y sus hitos se actualizan y eliminan` cubre alta de meta, alta de dos hitos, toggle, `goal_update` y borrado de hito y meta (`main_tests.blood`, 38-83).

## Retention

No hay política de retención declarada: las metas y hitos permanecen en `data/goals.json` hasta que se eliminan con `goal/delete` o `milestone/delete`, un `import` reemplaza el estado o se edita el archivo. Política objetivo: `TBD (owner: TBD)`; ver [nfr](../../architecture/nfr.md).

## Open questions

- Semántica del campo `progress` cuando la meta tiene hitos (hoy ignorado en el cálculo): `TBD (owner: TBD)`
- Rango y validación de `progress` en el servidor (hoy acepta cualquier `u64` y la UI no lo edita): `TBD (owner: TBD)`
- Límites de cantidad de metas e hitos soportados: `TBD (owner: TBD)`
- Política de retención de metas eliminadas (hoy no hay papelera ni historial): `TBD (owner: TBD)`
