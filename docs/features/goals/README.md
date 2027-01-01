---
title: Metas — descripción general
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

# Metas

Gestión de metas y sus hitos: cada `Goal` tiene título, categoría, horizonte (`due`), nota y una lista anidada de `Milestone` con `done` (`domain.blood:Goal`, 21-29; `Milestone`, 32-36). La pantalla muestra metas filtrables por categoría, con porcentaje de avance calculado, próximo paso e hitos; además lista todos los hitos de todas las metas en una sección única.

La usa el dueño de la app como planner personal (`README.md:3`; datos 100 % locales, `README.md:5`). Casos de uso:

- Ver las metas activas del año con su porcentaje y próximo paso (`web/assets/js/views.js:goalsView`, 218-274).
- Filtrar las tarjetas por categoría (filtro en memoria, `web/assets/js/store.js:goalCategories`; `actions['goal-filter']`, `web/assets/js/app.js:402`).
- Crear, editar y eliminar metas (`goal/add`, `goal/update`, `goal/delete`).
- Agregar, marcar y eliminar hitos dentro de cada meta (`milestone/add`, `milestone/toggle`, `milestone/delete`).
- Recibir una notificación de logro al marcar un hito (`domain.blood:milestone_toggle`, 583-586).

El modelo `Goal`/`Milestone`, las mutaciones y las notificaciones viven en `domain.blood` (namespace `pumpum.domain`), compartido por el servidor (`main.blood`), los tests y la app nativa (`domain.blood`, 1-5); el servidor HTTP solo enruta y persiste.

## Components (C4 level 3)

```mermaid
flowchart TB
    subgraph web["SPA web (web/assets/js)"]
        view["goalsView<br/>tarjetas, filtros, hitos globales"]
        der["store.js<br/>goalPct, goalNext, goalCategories"]
        modal["openGoalModal<br/>categoria y horizonte"]
        acts["actions<br/>goal-new, goal-edit, goal-delete, goal-filter, milestone-toggle, milestone-delete"]
        forms["forms<br/>goal-add, goal-edit, milestone-add"]
    end
    subgraph srv["Servidor Blood (main.blood)"]
        routes["POST /api/goals/add, update, delete<br/>POST /api/goals/milestone/add, toggle, delete"]
    end
    subgraph dom["Dominio Blood (domain.blood)"]
        mut["goal_add, goal_update, goal_delete<br/>milestone_add, milestone_toggle, milestone_delete"]
        notif["push_notification achievement (route metas)"]
    end
    store[("AppData<br/>goals, goals[].milestones, notifications, next_id")]
    view --> der --> store
    acts --> modal --> forms -->|"doMutate"| routes
    routes --> mut --> store
    mut -->|"hito completado y achievements_enabled"| notif --> store
```

| Component | Responsibility | Code |
|---|---|---|
| `goalsView` | Encabezado con año y conteos, chips de filtro por categoría, grilla de tarjetas con porcentaje/progreso/próximo paso/hitos y sección "Hitos de la semana" | `web/assets/js/views.js:goalsView` (218-274) |
| `catPill` / `catColor` | Eligen la píldora y el color de categoría por hash del texto de `category` | `web/assets/js/views.js` (14-22) |
| `goalPct` | Calcula el porcentaje: razón de hitos `done` si hay hitos; si no, `progress` limitado a 0..100 | `web/assets/js/store.js:goalPct` (168-170) |
| `goalNext` | Devuelve el primer hito no completado o, si no hay, `note` o `"Definí el próximo paso"` | `web/assets/js/store.js:goalNext` (172-174) |
| `goalCategories` | Lista `"Todas"` más las categorías presentes en las metas | `web/assets/js/store.js:goalCategories` (176-179) |
| `openGoalModal` | Modal de alta/edición: categoría desde una lista base más las existentes, horizonte, título y nota | `web/assets/js/app.js:openGoalModal` (180-197) |
| `actions['goal-new']`, `['goal-edit']`, `['goal-delete']`, `['goal-filter']` | Abren el modal, editan, eliminan o cambian el filtro local | `web/assets/js/app.js` (399-402) |
| `actions['milestone-toggle']`, `['milestone-delete']` | Llaman a las rutas de hitos con `goal_id` y `milestone_id` | `web/assets/js/app.js` (403-404) |
| `forms['goal-add']`, `['goal-edit']`, `['milestone-add']` | Arman y envían los payloads de metas e hitos | `web/assets/js/app.js` (460-462) |
| `goal_add`, `goal_update`, `goal_delete`, `milestone_add`, `milestone_toggle`, `milestone_delete` | Mutaciones sobre `AppData.goals` | `domain.blood:goal_add` (535-539), `goal_update` (541-551), `goal_delete` (553-555), `milestone_add` (557-565), `milestone_toggle` (567-587), `milestone_delete` (589-595) |

## Depends on / used by

- Usa `AppData.goals` (`domain.blood:Goal`, `Milestone`), `AppData.notifications` y `AppData.sent` (dedupe sólo en otras notificaciones; este flujo no usa clave) y `notify.achievements_enabled` (`domain.blood:milestone_toggle`, 583-586). El detalle de rutas y payloads está en [API HTTP](../../api/http-api.md).
- Es usado por Hoy: `points()` suma 10 puntos por cada hito `done` (`web/assets/js/store.js:points`, 71-78; documentado en [Hoy — datos](../today/data.md)).
- Sus notificaciones usan `route: "metas"`; `actions['notif-open']` navega a esta pantalla (`web/assets/js/app.js`, 302-309).
- El estado de metas (y por qué no hay estado "completada") está en [Estados](states.md); los datos en [Datos](data.md); los flujos en [Flujos](flows.md).

## See also

[Datos](data.md) · [Estados](states.md) · [Flujos](flows.md) · [API HTTP](../../api/http-api.md) · [Hoy](../today/README.md) · [NFR](../../architecture/nfr.md) · [Clasificación de datos](../../security/data-classification.md)

## Open questions

- ¿Debe existir un estado "meta completada" o archivada cuando todos los hitos están hechos? Hoy no hay campo de estado ni transición; sólo se puede eliminar la meta (`domain.blood:Goal`, `goal_delete`). `TBD (owner: TBD)`
- ¿Qué significa `progress` cuando la meta tiene hitos, si el porcentaje calculado ignora ese campo (`web/assets/js/store.js:goalPct`)? `TBD (owner: TBD)`
- ¿El progreso debe poder editarse desde la UI? Hoy el formulario de edición conserva `progress` en un campo oculto y no lo expone (`web/assets/js/app.js:194`). `TBD (owner: TBD)`
- ¿Debe deduplicarse la notificación de "Hito completado" si se desmarca y vuelve a marcar el mismo hito? Hoy no tiene clave de dedupe (`domain.blood:milestone_toggle`, 583-586). `TBD (owner: TBD)`
