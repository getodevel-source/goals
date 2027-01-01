---
title: Hoy — pantalla principal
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

# Hoy

Pantalla de inicio de Goals (`#/hoy`, ruta por defecto del router en `web/assets/js/app.js:currentRoute`). Reúne en una vista el saludo, la fecha, la palabra del año, la racha / puntos / nivel, el camino del mes, la prioridad y las tareas del día, el alta rápida y los hábitos de hoy.

La usa el dueño de la app como planner personal (`README.md:3`; datos 100 % locales, `README.md:5`). Casos de uso:

- Ver saludo según la hora, fecha y palabra del año (`web/assets/js/views.js:todayView`, 43-141; `web/assets/js/util.js:greetWord`).
- Ver los chips de racha, puntos y nivel, y el porcentaje del camino del mes (`web/assets/js/store.js:dayStreak`, `points`, `level`, `monthProgress`).
- Definir o cambiar la prioridad única del día y marcar tareas rápidas (`focus/set`, `focus/add`, `focus/toggle`, `focus/delete`).
- Marcar los hábitos de hoy sin salir de la pantalla (`habit/toggle`); el módulo completo vive en [Hábitos](../habits/README.md).

El modelo `AppData`/`FocusTask`, las mutaciones y los recordatorios viven en `domain.blood` (namespace `pumpum.domain`), compartido por el servidor (`main.blood`), los tests y la app nativa (`domain.blood`, 1-5); el servidor HTTP solo enruta y persiste.

## Components (C4 level 3)

```mermaid
flowchart TB
    subgraph web["SPA web (web/assets/js)"]
        view["todayView<br/>encabezado, camino, prioridad, quick add, hábitos"]
        der["store.js derivados<br/>todayFocus, focusDoneCount, dayStreak, points, level, monthProgress, weekMissing, habitDone"]
        acts["actions<br/>priority-edit, focus-toggle, focus-delete, habit-toggle"]
        forms["forms<br/>priority-set, quick-add"]
        modal["openPriorityModal"]
    end
    subgraph srv["Servidor Blood (main.blood)"]
        routes["POST /api/focus/add, toggle, delete, set<br/>POST /api/habits/toggle"]
    end
    subgraph dom["Dominio Blood (domain.blood)"]
        mut["focus_add, focus_toggle, focus_delete, focus_set"]
    end
    store[("AppData<br/>focus, habit_logs, habits, goals, resets, settings")]
    view --> der --> store
    acts -->|"doMutate"| routes
    forms -->|"doMutate"| routes
    acts --> modal --> forms
    routes --> mut --> store
```

| Component | Responsibility | Code |
|---|---|---|
| `todayView` | Renderiza el encabezado (fecha, saludo, palabra del año), los chips, el camino del mes, la tarjeta de prioridad, el alta rápida, la lista de tareas y los hábitos de hoy | `web/assets/js/views.js:todayView` (43-141) |
| Derivados de Hoy | Calculan racha, puntos, nivel, camino del mes, faltantes de la semana, prioridad/tareas y conteo de completadas | `web/assets/js/store.js:dayStreak` (62-69), `points` (71-78), `level` (80), `monthProgress` (82-92), `weekMissing` (94-102), `todayFocus` (104-110), `focusDoneCount` (112-117), `habitDone` (49-51), `streakLabel` (181) |
| `forms['priority-set']` | Envía `date` (hoy local) y `text` a `POST /api/focus/set` | `web/assets/js/app.js` (454) |
| `forms['quick-add']` | Envía `date`, `text` y `priority: false` a `POST /api/focus/add` | `web/assets/js/app.js` (453) |
| `actions['priority-edit']` | Abre el modal de prioridad con el texto actual | `web/assets/js/app.js` (387); `openPriorityModal` (155-162) |
| `actions['focus-toggle']`, `['focus-delete']` | Llaman a `POST /api/focus/toggle` y `POST /api/focus/delete` | `web/assets/js/app.js` (388-389) |
| `actions['habit-toggle']` | Marca/desmarca un hábito de hoy vía `POST /api/habits/toggle` | `web/assets/js/app.js` (390); ver [Hábitos](../habits/README.md) |
| `doMutate` | Serializa las mutaciones, reemplaza `state.data`, re-renderiza, maneja `401` y errores | `web/assets/js/app.js:doMutate` (135-152) |
| `App.Goals` rutas `/api/focus/*` | Gate de PIN, decodifica `FocusAdd` / `FocusToggle` / `IdPayload` / `FocusSet`, llama a la mutación del dominio y persiste con `saved_response` | `main.blood:App.Goals.routes` (454-489), `App.Goals.handle` (492-507); detalle en [API HTTP](../../api/http-api.md) |
| `focus_add`, `focus_toggle`, `focus_delete`, `focus_set` | Mutaciones puras del array `focus` | `domain.blood:focus_add` (665-669), `focus_toggle` (671-677), `focus_delete` (679-681), `focus_set` (683-698) |

## Depends on / used by

- Usa `AppData.focus` (`domain.blood:FocusTask`, 101-107) y, como solo lectura para derivados, `habit_logs`, `habits`, `goals` (hitos), `resets` y `settings` (`domain.blood:AppData`, 138-154; `web/assets/js/store.js:points`, `monthProgress`, `weekMissing`).
- Usa `settings.name`, `settings.word` y `settings.year` para el saludo y la línea de la palabra del año (`web/assets/js/views.js:todayView`); se editan en Configuración.
- Es la pantalla por defecto: cualquier hash desconocido cae en `hoy` (`web/assets/js/app.js:currentRoute`, `VIEWS`).
- Recibe notificaciones con `route: "hoy"`: el recordatorio diario y los logros de hábitos (`domain.blood:check_due`, 395-415; `domain.blood:habit_toggle`, 505-527). Al tocarlas, `actions['notif-open']` navega a `#/hoy`.
- Los hábitos, las metas y el reset se documentan en [Hábitos](../habits/README.md), [Metas](../goals/README.md) y [Reset](../reset/README.md).

## See also

[Datos](data.md) · [Estados](states.md) · [Flujos](flows.md) · [API HTTP](../../api/http-api.md) · [Hábitos](../habits/README.md) · [Metas](../goals/README.md) · [Reset](../reset/README.md) · [NFR](../../architecture/nfr.md) · [Clasificación de datos](../../security/data-classification.md)

## Open questions

- ¿Los pesos de puntos (10 por hábito hecho, 10 por hito, 5 por tarea de foco, 15 por reset con contenido) y el umbral de 150 puntos por nivel son definitivos? `TBD (owner: TBD)`
- ¿Las tareas de foco de días anteriores deben purgarse o archivarse? Hoy `AppData.focus` conserva todo el histórico sin purga (`domain.blood:focus_add`, `focus_delete`); ver [nfr](../../architecture/nfr.md). `TBD (owner: TBD)`
- Al cambiar el texto de la prioridad, `focus_set` pone `done = false` (`domain.blood:689`): ¿es el comportamiento deseado o debería conservar el estado completado? `TBD (owner: TBD)`
- ¿La prioridad del día debe arrastrarse automáticamente al día siguiente si no se completó? El código no lo hace (`web/assets/js/store.js:todayFocus` filtra por fecha exacta). `TBD (owner: TBD)`
