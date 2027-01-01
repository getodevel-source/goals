---
title: Visión
owner: TBD
sources:
  - domain.blood
  - main.blood
  - app/main.blood
  - main_tests.blood
verified: 74c49c4
status: current
---

# Visión

Pantalla `Screen.Vision` de la app (`app/main.blood:draw_vision`): vision board del año en grilla de 3 columnas, con una pieza por tile (título, etiqueta, tono de fondo) y borrado por pieza. Las piezas viven en `AppData.vision` (`VisionItem`) y las mutaciones en `pumpum.domain`.

Casos de uso (uno por línea):

- Ver el tablero del año con las piezas en grilla (`vision_tile`).
- Agregar una pieza con título, etiqueta y uno de 6 tonos (`Msg.VisTitle`, `VisTag`, `VisTheme`, `VisAdd` → `vision_add`).
- Eliminar una pieza con el botón de basura de su tile (`Msg.VisDel` → `vision_delete`).

## Components (C4 level 3)

```mermaid
flowchart TB
    subgraph app["App nativa (app/main.blood)"]
        view["draw_vision<br/>grilla 3 columnas + form Nueva pieza"]
        tile["vision_tile (título, etiqueta, tono, basura) · tile_tone(theme % 6)"]
        msgs["Msg: VisFormToggle, VisTitle, VisTag, VisTheme, VisAdd, VisDel"]
    end
    subgraph dom["Dominio Blood (domain.blood)"]
        mut["vision_add (id = next_id) · vision_delete"]
    end
    subgraph api["API JSON (main.blood)"]
        routes["POST /api/vision/{add,delete}"]
    end
    store[("data/goals.json<br/>AppData.vision")]
    view --> tile
    msgs --> mut --> store
    routes --> mut
```

| Component | Responsibility | Code |
|---|---|---|
| `draw_vision` | Encabezado "Vision board {year}", form de alta (título, etiqueta, 6 tonos) y grilla de 3 columnas cuyas filas se reparten la altura de la ventana | `app/main.blood:draw_vision` |
| `vision_tile` | Tile con el degradado del tono, título, etiqueta y botón de borrar (`Msg.VisDel`) | `app/main.blood:vision_tile` |
| `tile_tone` | Mapea `theme % 6` a un degradado Doop (0 violet, 1 peach, 2 green, 3 lilac, 4 pink, 5 teal) y decide si el texto va en blanco | `app/main.blood:tile_tone` |
| `Msg.VisAdd` | Valida título no vacío (trim), llama `vision_add(title, tag, theme)` y cierra el formulario | `app/main.blood:on`, `domain.blood:vision_add` |
| `Msg.VisDel(id)` | Borra la pieza con `vision_delete` | `app/main.blood:on`, `domain.blood:vision_delete` |
| `App.Goals` rutas `/api/vision/*` | Gate de PIN, decodifica `VisionAdd`/`IdPayload` y persiste | `main.blood:App.Goals.routes`, `handle`; ver [API HTTP](../../api/http-api.md) |

## Depends on / used by

- `AppData.vision` (`domain.blood:VisionItem`) en `data/goals.json`.
- Usa `settings.year` en el título del tablero.
- No emite notificaciones ni participa de puntos/logros; no lo usan otras pantallas.

## Findings

- **No hay edición de piezas**: sólo alta (`vision_add`) y borrado (`vision_delete`).
- **El tono es un índice, no un color**: se guarda `theme: u64` y la app lo mapea con `theme % 6`; valores altos dan la vuelta al ciclo.
- **Borrar es inmediato**: el botón de basura del tile borra sin confirmación ni deshacer.
- **La etiqueta es opcional**: si se deja vacía, el tile se dibuja sin etiqueta.
- **La grilla se adapta a la ventana**: el tamaño de cada tile se calcula con el ancho/alto disponible y la cantidad de piezas.

## See also

[Datos](data.md) · [Flujos](flows.md) · [API HTTP](../../api/http-api.md)

## Open questions

- ¿Debe poder editarse una pieza existente? `TBD (owner: TBD)`
- ¿Debe pedirse confirmación antes de borrar una pieza? `TBD (owner: TBD)`
- ¿Deben poder reordenarse las piezas del tablero? `TBD (owner: TBD)`
