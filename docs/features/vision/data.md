---
title: Visión — modelo de datos
owner: TBD
sources:
  - domain.blood
  - main.blood
  - app/main.blood
verified: 74c49c4
status: current
---

# Data model

Una entidad, `VisionItem`, dentro de `AppData.vision` (`domain.blood`). Se persiste en `data/goals.json`.

## `VisionItem`

| Campo | Tipo | Significado | Reglas |
|---|---|---|---|
| `id` | `u64` | Identificador | `next_id` al crear (`vision_add`) |
| `title` | `str` | Texto principal de la pieza | La app descarta el alta si queda vacío (trim) |
| `tag` | `str` | Etiqueta corta bajo el título | Opcional; la app la recorta |
| `theme` | `u64` | Índice de estilo visual | La app ofrece 0..5 y lo mapea con `theme % 6` (`tile_tone`) |

## Tonos del tablero (`tile_tone`)

| `theme % 6` | Tono |
|---|---|
| 0 | violet |
| 1 | peach |
| 2 | green |
| 3 | lilac |
| 4 | pink |
| 5 | teal |

Cada tono define un degradado (`from`, `to`) y si el texto va en blanco (`on_dark`); el resto de la paleta sale de `pal_acc` (acento configurado en Configuración).

## Reglas observadas en código

- `vision_add` crea la pieza con `id = next_id` y guarda `title`, `tag`, `theme` tal cual; `vision_delete` quita la pieza con ese `id`.
- La grilla de la app es de 3 columnas: `rows = ceil(n / 3)` (1 fila vacía si no hay piezas) y cada tile se dimensiona con el ancho/alto de la ventana.
- No hay campos derivados ni totales: el tablero no alimenta otras pantallas.

## Open questions

- ¿Debe `theme` limitarse a 0..5 en el dominio? `TBD (owner: TBD)`
- ¿Debe guardarse un orden explícito de las piezas? `TBD (owner: TBD)`
