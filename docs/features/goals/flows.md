---
title: Metas — flujos
owner: TBD
sources:
  - domain.blood
  - main.blood
  - app/main.blood
verified: 74c49c4
status: current
---

# Flows

## Ver metas y marcar un hito

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant APP as GoalsApp.exe (draw_metas → on)
    participant DOM as domain.blood
    participant DB as data/goals.json
    participant TOAST as Toast nativo (opcional)

    U->>APP: abre Metas (sidebar → Msg.Nav(.Metas))
    APP->>DOM: goal_progress(g) por cada meta
    DOM-->>APP: 0.0..1.0
    APP->>U: card por meta (título, categoría, %, N hitos · due, barra, checkboxes)
    U->>APP: marca un hito (Msg.MilestoneToggle { goal, ms })
    APP->>DOM: milestone_toggle(goal_id, milestone_id)
    alt pasa a done=true y achievements_enabled
        DOM-->>APP: notificación achievement «Hito completado»
        APP->>TOAST: show_windows_toast si system_toasts
    end
    APP->>DB: save_data() con write_atomic
    APP->>U: re-render con el % y la barra actualizados
```

- El porcentaje y la barra se recalculan en cada `draw` con `goal_progress`; no se guarda ningún contador.
- Si `save_data()` falla, la app sólo escribe por stderr (`goals_app: no se pudo guardar data/goals.json`).

## Crear, editar y borrar por API

```mermaid
sequenceDiagram
    autonumber
    participant C as Cliente de la API
    participant API as goals.exe (App.Goals.handle)
    participant DOM as domain.blood
    participant DB as data/goals.json

    C->>API: POST /api/goals/add {title, category, due, note}
    API->>DOM: goal_add (id = next_id, progress: 0, milestones: [])
    API->>DB: saved_response (write_atomic)
    API-->>C: 200 AppData
    C->>API: POST /api/goals/milestone/add {goal_id, title}
    API->>DOM: milestone_add (id = next_id, done: false)
    API-->>C: 200 AppData
    C->>API: POST /api/goals/milestone/toggle {goal_id, milestone_id}
    API->>DOM: milestone_toggle (puede emitir logro)
    API-->>C: 200 AppData
    C->>API: POST /api/goals/delete {id}
    API->>DOM: goal_delete (quita la meta y sus hitos)
    API-->>C: 200 AppData
```

- Todas las rutas exigen `x-goals-pin` si el PIN está activo y responden `400 {"error":"json inválido"}` si el payload no decodifica; detalle en [la API HTTP](../../api/http-api.md).
- Un `id`/`goal_id` inexistente no es error: la mutación no cambia nada y la respuesta es `200` con el `AppData` actual.

## Open questions

- ¿Debe la app ofrecer alta/edición de metas e hitos con formularios nativos? `TBD (owner: TBD)`
- ¿Debe el toggle de un hito avisar por toast si el logro se emitió con `system_toasts` apagado? `TBD (owner: TBD)`
