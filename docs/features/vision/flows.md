---
title: Visión — flujos
owner: TBD
sources:
  - domain.blood
  - main.blood
  - app/main.blood
verified: 74c49c4
status: current
---

# Flows

## Ver el tablero

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant APP as GoalsApp.exe (draw_vision)
    participant DB as data/goals.json

    U->>APP: abre Visión (sidebar → Msg.Nav(.Vision))
    APP->>DB: load_data() (al abrir la app)
    APP->>APP: rows = ceil(vision.len() / 3); tamaño de tile según la ventana
    APP->>U: encabezado "Vision board {year}" + grilla de tiles (título, etiqueta, tono)
```

- Sin piezas, la grilla muestra el estado vacío (`vb-empty`).
- El alto de las filas se reparte la altura disponible: al cambiar el tamaño de la ventana los tiles se redimensionan.

## Agregar una pieza

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant APP as GoalsApp.exe (draw_vision → on)
    participant DOM as domain.blood vision_add
    participant DB as data/goals.json

    U->>APP: "Nueva pieza" (Msg.VisFormToggle)
    U->>APP: escribe título y etiqueta (Msg.VisTitle, VisTag)
    U->>APP: elige un tono entre 6 (Msg.VisTheme)
    U->>APP: "Agregar" (Msg.VisAdd)
    APP->>APP: título vacío (trim) → no hace nada
    APP->>DOM: vision_add(title, tag, theme)
    APP->>DB: save_data() con write_atomic
    APP->>U: re-render: la pieza aparece en la grilla y el form se cierra
```

- Por HTTP: `POST /api/vision/add` con `{"title","tag","theme"}`; ver [la API HTTP](../../api/http-api.md).

## Eliminar una pieza

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant APP as GoalsApp.exe (vision_tile → on)
    participant DOM as domain.blood vision_delete
    participant DB as data/goals.json

    U->>APP: toca la basura del tile (Msg.VisDel(id))
    APP->>DOM: vision_delete(id)
    APP->>DB: save_data()
    APP->>U: re-render sin el tile (sin confirmación ni deshacer)
```

- Por HTTP: `POST /api/vision/delete` con `{"id": <u64>}`.
- Si el `id` no existe, `vision_delete` no cambia nada y la respuesta es igual `200`.

## Open questions

- ¿Debe pedirse confirmación antes de borrar una pieza? `TBD (owner: TBD)`
- ¿Debe el formulario de alta permitir editar una pieza existente? `TBD (owner: TBD)`
