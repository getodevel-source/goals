---
title: Vision board — modelo de datos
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

# Data model

Las piezas viven en `AppData.vision`, un array de `VisionItem` dentro de `data/goals.json` (`domain.blood:AppData`, 138-154; `domain.blood:VisionItem`, 93-98). No hay relación con otras entidades.

```mermaid
erDiagram
    VISION_ITEM {
        u64 id "asignado con next_id"
        string title
        string tag
        u64 theme "índice 0-5"
    }
```

## Data dictionary

| Entity.field | Type | Meaning | Valid values | Units / precision | Written by |
|---|---|---|---|---|---|
| vision.id | `u64` | Identificador de la pieza | Entero positivo (semilla: 401-406, `domain.blood:312-317`); único por alta con `next_id` | — | `vision_add` (`domain.blood:655-659`) |
| vision.title | `str` | Texto principal de la pieza | En la UI: requerido, `maxlength="70"` (`web/assets/js/app.js:219`); la semilla tiene títulos como `Viajar a la montaña` (`domain.blood:312`) | — | `vision_add` |
| vision.tag | `str` | Etiqueta corta que se muestra arriba del título | En la UI: `maxlength="24"` (`web/assets/js/app.js:220`); si queda vacía el frontend envía `"Sueño"` (`web/assets/js/app.js:464`) y la vista además reemplaza una etiqueta vacía por `"Sueño"` al renderizar (`web/assets/js/views.js:414`) | — | `vision_add` |
| vision.theme | `u64` | Índice del estilo visual | En el modal: 0-5 (`web/assets/js/app.js:216, 223`); la vista lo usa como `VISION_THEMES[v.theme % VISION_THEMES.length]` con `VISION_THEMES = ['summit','gold','emerald','lilac','rose','deep']` (`web/assets/js/views.js:24, 412`), por lo que cualquier índice se mapea a un tema | Índice 0-5 (módulo 6) | `vision_add` |

## Notas de datos

- Alta y baja son las únicas operaciones: `vision_add` toma `id = d.next_id` y lo incrementa, y `vision_delete` filtra por `id` (`domain.blood:655-663`). No hay edición de una pieza existente.
- La semilla crea 6 piezas con `theme` 0 a 5 (`domain.blood:311-318`); la etiqueta `Sueño` no aparece en la semilla.
- El frontend manda `theme` con `Number(fd.theme || 0)` (`web/assets/js/app.js:464`); si el valor no es numérico, el payload no decodifica como `VisionAdd` (`theme: u64`, `domain.blood:194`) y el servidor responde `400 {"error":"json inválido"}` (`main.blood:589-591`).
- El servidor no valida `title` no vacío ni el rango de `theme`: cualquier `u64` se guarda (`domain.blood:VisionAdd`, 194; `domain.blood:vision_add`, 655-659).
- El test `el JSON de ida y vuelta conserva todo el estado` comprueba que `vision` conserve la misma cantidad de piezas tras serializar y decodificar `AppData` (`main_tests.blood`, 125-137; aserción en 131).

## Retention

- No hay purga ni borrado masivo de `AppData.vision`; cada pieza se conserva hasta que el usuario la elimina con `vision_delete` (`domain.blood:661-663`).
- Política de retención esperada: `TBD (owner: TBD)`.

## Open questions

- ¿`theme` debe validarse en el rango 0-5 en el servidor en vez de usar módulo en la vista?: `TBD (owner: TBD)`.
- ¿Se requiere límite de piezas por tablero?: `TBD (owner: TBD)`.
