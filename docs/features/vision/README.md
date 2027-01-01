---
title: Vision board
owner: TBD
sources:
  - domain.blood
  - main.blood
  - main_tests.blood
  - web/assets/js/views.js
  - web/assets/js/app.js
verified: 74c49c4
status: current
---

# Vision board

Tablero de visualización: piezas con título, etiqueta y un estilo visual (tema) que el dueño agrega para tener presentes sus deseos del año (`web/assets/js/views.js:visionView`, 403-421). El año que se muestra en el encabezado sale de `settings.year` (`web/assets/js/views.js:406`).

Casos de uso:

- Ver el tablero del año con las piezas en grilla o el estado vacío (`web/assets/js/views.js:403-421`).
- Agregar una pieza desde el modal "Nueva pieza" (`web/assets/js/app.js:openVisionModal`, 215-228).
- Eliminar una pieza con el botón de basura de cada tarjeta (`web/assets/js/app.js:actions['vision-delete']`, 414).

## Components (C4 level 3)

```mermaid
flowchart TB
    subgraph web["SPA web (web/assets/js)"]
        view["visionView<br/>grilla de piezas"]
        modal["openVisionModal<br/>título, etiqueta, estilo"]
        form["forms['vision-add']"]
        del["actions['vision-delete']"]
    end
    subgraph srv["Dominio y servidor Blood (domain.blood + main.blood)"]
        add["POST /api/vision/add"]
        rm["POST /api/vision/delete"]
        fadd["domain.vision_add"]
        fdel["domain.vision_delete"]
    end
    store[("AppData.vision<br/>data/goals.json")]
    view --> store
    modal --> form -->|"POST /api/vision/add"| add --> fadd --> store
    del -->|"POST /api/vision/delete"| rm --> fdel --> store
```

| Component | Responsibility | Code |
|---|---|---|
| `visionView` | Renderiza la grilla de piezas con `v.title` y `v.tag`, o el estado vacío; mapea `theme` a un tema visual con `VISION_THEMES` | `web/assets/js/views.js:visionView` (403-421), `VISION_THEMES` (24), `VISION_THEME_LABELS` (25) |
| `openVisionModal` | Modal con `title` (maxlength 70, required), `tag` (maxlength 24) y 6 radios de `theme` (0-5) | `web/assets/js/app.js:openVisionModal` (215-228) |
| `forms['vision-add']` | Envía `title` (trim), `tag` (trim o `"Sueño"` si queda vacío) y `theme` numérico | `web/assets/js/app.js` (464) |
| `actions['vision-new']`, `['vision-delete']` | Abren el modal y borran una pieza por `id` | `web/assets/js/app.js` (413-414) |
| `App.Goals` route `/api/vision/add` | PIN, decodifica `VisionAdd`, llama a `pumpum.domain.vision_add` y persiste | `main.blood` (474; ruta en `handle`, 589-591) |
| `App.Goals` route `/api/vision/delete` | PIN, decodifica `IdPayload`, llama a `pumpum.domain.vision_delete` y persiste | `main.blood` (475; ruta en `handle`, 593-596) |
| `vision_add` / `vision_delete` | Alta con `id = next_id`; baja por `id` con `retain` | `domain.blood:vision_add` (655-659), `domain.blood:vision_delete` (661-663) |

## Depends on / used by

- El dominio compartido `pumpum.domain` (`domain.blood:1-6`) define `VisionItem`, `vision_add` y `vision_delete`; lo usan el servidor HTTP (`main.blood`), los tests (`main_tests.blood`) y la app nativa (`app/main.blood:10`).
- Usa `AppData.vision` (`domain.blood:VisionItem`, 93-98) y `AppData.next_id` (`domain.blood:AppData`, 153).
- Aparece en la hoja "Más secciones" del layout móvil (`web/assets/js/app.js:openMoreSheet`, 267-273) y en el menú lateral del shell (`web/assets/js/app.js:NAV`, 64-68).
- Sin dependencias externas ni notificaciones: no participa de `check_due` (`domain.blood:389-457`) ni de los logros (`domain.blood:habit_toggle`, 487-528).
- El contrato de las rutas está en [la API HTTP](../../api/http-api.md#visión).

## See also

[Data](data.md) · [Flows](flows.md) · [API HTTP](../../api/http-api.md)

## Open questions

- ¿Las piezas admiten imagen además de texto? Hoy la pieza es solo `title`, `tag` y `theme` (`domain.blood:VisionItem`, 93-98): `TBD (owner: TBD)`.
- ¿Debe poder editarse una pieza existente? Hoy no hay ruta de edición (`main.blood:App.Goals.routes`, 454-490): `TBD (owner: TBD)`.
