---
title: Hábitos — descripción general
owner: TBD
sources:
  - domain.blood
  - main.blood
  - main_tests.blood
  - web/assets/js/views.js
  - web/assets/js/store.js
  - web/assets/js/app.js
  - web/assets/js/util.js
  - web/assets/css/app.css
verified: 74c49c4
status: current
---

# Hábitos

Seguimiento semanal de hábitos: cada `Habit` tiene título, categoría y color (`domain.blood:Habit`, 39-44) y cada marca diaria es un `HabitLog` con `habit_id`, `date` y `done` (`domain.blood:HabitLog`, 47-51). La pantalla muestra una matriz semanal con rachas en escritorio y tarjetas de 7 días en móvil; los hábitos también se marcan desde Hoy.

La usa el dueño de la app como planner personal (`README.md:3`; datos 100 % locales, `README.md:5`). Casos de uso:

- Ver la matriz de la semana actual (lunes a domingo) con racha por hábito (`web/assets/js/views.js:habitsView`, 277-331).
- Marcar o desmarcar cualquier día de la semana visible (`POST /api/habits/toggle`).
- Crear un hábito con categoría y color (`POST /api/habits/add`).
- Eliminar un hábito junto con todas sus marcas (`POST /api/habits/delete`).
- Marcar los hábitos de hoy desde la pantalla [Hoy](../today/README.md) (`web/assets/js/views.js:todayView`, 125-139).
- Recibir notificaciones de logro "Primer paso del día" y "¡Día completo!" (`domain.blood:habit_toggle`, 505-527).

El modelo `Habit`/`HabitLog`, las mutaciones y los logros viven en `domain.blood` (namespace `pumpum.domain`), compartido por el servidor (`main.blood`), los tests y la app nativa (`domain.blood`, 1-5); el servidor HTTP solo enruta y persiste.

## Components (C4 level 3)

```mermaid
flowchart TB
    subgraph web["SPA web (web/assets/js + css)"]
        view["habitsView<br/>tabla semanal + tarjetas moviles"]
        der["store.js<br/>habitDone, habitStreak, dayStreak, monthProgress, weekMissing"]
        acts["actions<br/>habit-new, habit-delete, habit-toggle"]
        modal["openHabitModal<br/>titulo, categoria y color"]
        form["forms['habit-add']"]
        css["app.css<br/>tabla en escritorio, tarjetas con data-layout=mobile"]
    end
    subgraph srv["Servidor Blood (main.blood)"]
        routes["POST /api/habits/add, toggle, delete"]
    end
    subgraph dom["Dominio Blood (domain.blood)"]
        mut["habit_add, habit_toggle, habit_delete"]
        notif["push_notification achievement"]
    end
    store[("AppData<br/>habits, habit_logs, notifications, sent")]
    view --> der --> store
    css --> view
    acts --> modal --> form -->|"doMutate"| routes
    acts -->|"doMutate"| routes
    routes --> mut --> store
    mut -->|"logro diario con dedupe en sent"| notif --> store
```

| Component | Responsibility | Code |
|---|---|---|
| `habitsView` | Renderiza la matriz semanal (escritorio) y las tarjetas de 7 días (móvil), con racha, completados de hoy, estado vacío y botones de crear/marcar/eliminar | `web/assets/js/views.js:habitsView` (277-331) |
| `habitDone` | Indica si existe un log `done: true` para hábito y fecha | `web/assets/js/store.js:habitDone` (49-51) |
| `habitStreak` | Cuenta días consecutivos con marca del hábito, arrancando hoy o ayer | `web/assets/js/store.js:habitStreak` (53-60) |
| `dayStreak` | Racha general: días consecutivos con al menos un hábito marcado | `web/assets/js/store.js:dayStreak` (62-69) |
| `monthProgress` / `weekMissing` | Camino del mes y marcas faltantes de la semana para los derivados de Hoy | `web/assets/js/store.js` (82-102) |
| `HABIT_COLORS` / `hc` | Definen fondo y color de cada clave de color y caen en `summit` si la clave no existe | `web/assets/js/views.js` (4-12) |
| `openHabitModal` | Modal de alta con título, categoría y color | `web/assets/js/app.js:openHabitModal` (199-213) |
| `actions['habit-new']`, `['habit-toggle']`, `['habit-delete']` | Abren el modal, envían toggle con `habit_id` y `date`, o eliminan el hábito | `web/assets/js/app.js` (390-392) |
| `forms['habit-add']` | Envía `title`, `category` y `color` a `POST /api/habits/add` | `web/assets/js/app.js` (463) |
| `habit_add`, `habit_toggle`, `habit_delete` | Mutaciones sobre `AppData.habits` y `AppData.habit_logs`; los logros se generan en `habit_toggle` | `domain.blood:habit_add` (481-485), `habit_toggle` (487-528), `habit_delete` (530-533) |
| Layout móvil | Oculta la tabla y muestra las tarjetas cuando `html[data-layout="mobile"]` | `web/assets/css/app.css` (609-610, 627, 641); `web/assets/js/app.js:applyLayout` |

## Depends on / used by

- Usa `AppData.habits`, `AppData.habit_logs`, `AppData.notifications`, `AppData.sent` y `notify.achievements_enabled` (`domain.blood:AppData`, 138-154; `domain.blood:NotifySettings`, 116-124). El detalle de rutas y payloads está en [API HTTP](../../api/http-api.md).
- Es usado por [Hoy](../today/README.md): de `habit_logs` derivan la racha general, el camino del mes, los faltantes de la semana y los puntos; de `habits` sale la lista "Hábitos de hoy".
- Es usado por [Reset](../reset/README.md) para contar las marcas del mes en el diario (`web/assets/js/views.js:resetView`).
- Sus notificaciones usan `route: "hoy"` (`domain.blood:habit_toggle`, 518, 524).
- Datos, estados, flujos y tests están en [Datos](data.md), [Estados](states.md) y [Flujos](flows.md).

## See also

[Datos](data.md) · [Estados](states.md) · [Flujos](flows.md) · [API HTTP](../../api/http-api.md) · [Hoy](../today/README.md) · [Reset](../reset/README.md) · [NFR](../../architecture/nfr.md) · [Clasificación de datos](../../security/data-classification.md)

## Open questions

- ¿Debe existir edición de hábitos (título, categoría, color)? Hoy no hay ruta de update ni botón de edición (`main.blood:App.Goals.routes`, 464-466; `web/assets/js/app.js:390-392`). `TBD (owner: TBD)`
- ¿Los logros deben emitirse sólo al marcar el día de hoy, como dice el comentario del código (`domain.blood:505`), o para cualquier fecha marcada? `TBD (owner: TBD)`
- ¿Se debe permitir marcar días futuros de la semana? Hoy la matriz y la API lo permiten (`web/assets/js/views.js:290, 303-305`; `domain.blood:habit_toggle`, 494-504). `TBD (owner: TBD)`
- Política de retención de `habit_logs` históricos: `TBD (owner: TBD)`; ver [nfr](../../architecture/nfr.md).
