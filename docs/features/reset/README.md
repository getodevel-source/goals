---
title: Reset — cierre de mes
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

# Reset

Cierre de mes del planner: por cada mes (`YYYY-MM`) guarda un registro con lo que funcionó, lo que se suelta, la intención, el ánimo y un diario. Lo usa el dueño de la app como ritual de cierre y se apoya en un recordatorio automático el último día del mes.

Casos de uso:

- Escribir o editar el Reset del mes visible (`web/assets/js/views.js:resetView`, 334-401).
- Navegar entre meses con los botones de mes anterior / siguiente (`web/assets/js/app.js:actions['reset-prev']` / `['reset-next']`, 405-406).
- Recibir el aviso "Cierre de mes" el último día del mes a partir de las 18:00 (`domain.blood:check_due`, 443-451); el aviso es una notificación con `route: "reset"` que abre esta pantalla (`web/assets/js/app.js:actions['notif-open']`, 302-309). El modelo de notificaciones se documenta en [la API HTTP](../../api/http-api.md#notificaciones).

## Components (C4 level 3)

```mermaid
flowchart TB
    subgraph web["SPA web (web/assets/js)"]
        view["resetView<br/>formulario y contadores"]
        sel["ui.resetMonth<br/>store.resetFor"]
        form["forms['reset-save']"]
        acts["actions reset-prev / reset-next / pick-mood"]
    end
    subgraph srv["Dominio y servidor Blood (domain.blood + main.blood)"]
        route["POST /api/reset/save"]
        save["domain.reset_save"]
        due["domain.check_due<br/>invocado por Ticker cada 15 s"]
    end
    store[("AppData.resets / AppData.sent<br/>data/goals.json")]
    view --> sel --> store
    form -->|"POST /api/reset/save"| route --> save --> store
    acts --> sel
    due -->|"Notification kind reset"| store
```

| Component | Responsibility | Code |
|---|---|---|
| `resetView` | Renderiza el formulario del mes visible: tres textareas de prompts, selector de ánimo, diario y contadores de eventos/hábitos/metas del mes | `web/assets/js/views.js:resetView` (334-401) |
| `store.resetFor` | Busca el `ResetEntry` de un `YYYY-MM` o devuelve uno vacío con los campos en `""` | `web/assets/js/store.js:resetFor` (164-166) |
| `forms['reset-save']` | Envía `month`, `worked`, `letting_go`, `intention`, `mood`, `diary` a `POST /api/reset/save` | `web/assets/js/app.js` (467) |
| `actions['reset-prev']`, `['reset-next']` | Cambian `state.ui.resetMonth` con `monthShift` y re-renderizan | `web/assets/js/app.js` (405-406, 500-504) |
| `actions['pick-mood']` | Escribe la etiqueta de ánimo elegida en el input oculto `reset-mood` | `web/assets/js/app.js` (407-412); `web/assets/js/views.js` (376-381) |
| `App.Goals` route `/api/reset/save` | Gate de PIN, decodifica `ResetSave`, llama a `pumpum.domain.reset_save` y persiste con `saved_response` | `main.blood` (473; ruta en `handle`, 585-587) |
| `reset_save` | Upsert por `month`: actualiza los 5 campos de texto si el mes existe, si no agrega un `ResetEntry` | `domain.blood:reset_save` (638-653) |
| `check_due` (Ticker) | Genera la notificación `kind: "reset"` una vez por mes con dedupe en `sent` | `domain.blood:check_due` (443-451); `main.blood:tick` (439-452) |

## Depends on / used by

- El dominio compartido `pumpum.domain` (`domain.blood:1-6`) concentra `ResetEntry`, `reset_save` y `check_due`; lo usan el servidor HTTP (`main.blood`), los tests (`main_tests.blood`) y la app nativa (`app/main.blood:10`).
- Usa `AppData.resets` y `AppData.sent` (`domain.blood:ResetEntry`, 83-90; `domain.blood:AppData`, 138-154) y el flag `notify.reset_enabled` (`domain.blood:NotifySettings`, 121).
- Lee `events` y `habit_logs` para los contadores del panel de diario (`web/assets/js/views.js:338-339`) y `goals.length` para el contador de metas activas (`web/assets/js/views.js:392`); no crea referencias a esas entidades.
- Aporta 15 puntos por cada Reset con algún texto en `worked`, `letting_go`, `intention` o `diary`, según `points()` (`web/assets/js/store.js:77`).
- La validación de payload y el contrato de la ruta están en [la API HTTP](../../api/http-api.md#reset); los códigos de error comunes en [errors.md](../../operations/errors.md).
- Sin dependencias externas: escribe y lee solo el JSON local (`main.blood:saved_response`, 391-398; `main.blood:persist_encoded`, 307-316).

## See also

[Data](data.md) · [States](states.md) · [Flows](flows.md) · [API HTTP](../../api/http-api.md) · [NFR](../../architecture/nfr.md)

## Open questions

- ¿Debe poder borrarse un Reset ya guardado? Hoy no hay ruta de borrado (`main.blood:App.Goals.routes`, 454-490): `TBD (owner: TBD)`.
- ¿La hora del recordatorio de cierre (18:00 fija, `domain.blood:443`) debe ser configurable como la hora diaria?: `TBD (owner: TBD)`.
- ¿Se espera guardar más de un Reset por mes o auditoría de versiones? El modelo actual es uno por mes (`domain.blood:reset_save`, 638-653): `TBD (owner: TBD)`.
