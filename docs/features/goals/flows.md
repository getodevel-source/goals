---
title: Metas — flujos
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

# Flows

Las mutaciones de metas e hitos viven en `domain.blood` (namespace `pumpum.domain`), compartido con la app nativa (`domain.blood`, 1-5); el servidor `main.blood` decodifica el payload, toma el mutex de `AppData`, llama a la mutación y persiste con `saved_response` (`main.blood:App.Goals.handle`, 492-507, 525-548).

## Crear una meta y agregarle hitos

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant FE as SPA (goalsView + openGoalModal + doMutate)
    participant API as App.Goals.handle
    participant DB as data/goals.json

    U->>FE: pulsa Nueva meta
    FE->>FE: openGoalModal con categorias base y horizontes
    U->>FE: completa titulo, categoria, horizonte y nota y envia
    FE->>API: POST /api/goals/add con title, category, due y note
    alt PIN incorrecto o JSON invalido
        API-->>FE: 401 o 400
        FE->>U: pantalla de PIN o toast de error
    else cuerpo valido
        API->>API: goal_add asigna id, progress 0 y milestones vacio
        API->>DB: saved_response persiste el AppData
        alt persistio
            API-->>FE: 200 AppData
            FE->>U: re-render de Metas y toast Meta creada
        else fallo de escritura
            API-->>FE: 500 con error no se pudo guardar
            FE->>U: toast de error
        end
    end
    U->>FE: escribe un hito en Agregar hito y envia milestone-add
    FE->>API: POST /api/goals/milestone/add con goal_id y title
    API->>API: milestone_add asigna id y crea Milestone con done=false
    API->>DB: saved_response
    alt meta existente y persistio
        API-->>FE: 200 AppData
        FE->>U: re-render con el hito en la tarjeta y en Hitos de la semana
    else meta inexistente
        API-->>FE: 200 AppData sin cambios (el next_id si avanzo)
    end
```

- Los payloads y códigos exactos están en [la API HTTP](../../api/http-api.md); los errores comunes en [errors.md](../../operations/errors.md).
- `goal_add` crea siempre con `progress: 0` y sin hitos (`domain.blood:goal_add`, 535-539). `milestone_add` crea con `done: false` (`domain.blood:milestone_add`, 557-565).
- El test `las metas y sus hitos se actualizan y eliminan` cubre alta de meta, dos hitos, toggle, edición y borrado (`main_tests.blood`, 38-83).

## Marcar un hito y recibir la notificación de logro

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant FE as SPA (goalsView + doMutate + points)
    participant API as App.Goals.handle
    participant DB as data/goals.json
    participant N as notifications y sent

    U->>FE: toca el circulo de un hito (tarjeta o Hitos de la semana)
    FE->>API: POST /api/goals/milestone/toggle con goal_id y milestone_id
    API->>API: milestone_toggle invierte done del hito
    alt el hito paso a done y achievements_enabled
        API->>N: push_notification achievement Hito completado, route metas
        API->>N: guarda titulo del hito y de la meta en el cuerpo (+10 puntos)
    else se desmarco o los logros estan desactivados
        API->>API: no genera notificacion
    end
    API->>DB: saved_response escribe el AppData completo
    alt persistio
        API-->>FE: 200 AppData
        FE->>FE: reemplaza state.data, recalcula points y level
        FE->>FE: deliverNew avisa de notificaciones nuevas si corresponde
        FE->>U: re-render con el hito marcado
    else PIN o JSON invalido o fallo de escritura
        API-->>FE: 401 o 400 o 500
        FE->>U: pantalla de PIN o toast de error
    end
```

- No hay clave de deduplicación para esta notificación: cada paso del hito a `done` agrega una nueva (`domain.blood:milestone_toggle`, 583-586). Desmarcar un hito no genera aviso y resta los 10 puntos derivados de `points()` (`web/assets/js/store.js:71-78`).
- Si `goal_id` o `milestone_id` no existen, la mutación no cambia nada y responde `200` con el `AppData` actual (`domain.blood:milestone_toggle`, 567-587; `main.blood:App.Goals.handle`, 541-544).
- Las notificaciones nuevas se muestran como aviso del navegador o toast interno según el permiso, y actualizan la campanita (`web/assets/js/app.js:deliverNew`, 39-51).

## Editar, eliminar y filtrar metas

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant FE as SPA (goalsView + openGoalModal + doMutate)
    participant API as App.Goals.handle
    participant DB as data/goals.json

    U->>FE: toca un chip de categoria
    FE->>FE: actions goal-filter guarda ui.goalFilter y renderiza en memoria
    U->>FE: pulsa el lapiz de una meta
    FE->>FE: openGoalModal precarga campos y progress oculto
    U->>FE: cambia datos y envia goal-edit
    FE->>API: POST /api/goals/update con id, campos y progress sin cambios
    API->>API: goal_update sobrescribe la meta sin tocar milestones
    API->>DB: saved_response
    alt persistio
        API-->>FE: 200 AppData
        FE->>U: re-render y toast Meta actualizada
    else error
        API-->>FE: 400 o 401 o 500
        FE->>U: toast de error o pantalla de PIN
    end
    U->>FE: pulsa la papelera de un hito o de una meta
    FE->>API: POST /api/goals/milestone/delete o POST /api/goals/delete
    API->>API: milestone_delete quita el hito o goal_delete quita la meta y sus hitos
    API->>DB: saved_response
    API-->>FE: 200 AppData
    FE->>U: re-render y toast Hito eliminado o Meta eliminada
```

- El filtro por categoría es totalmente local: no llama al servidor, sólo cambia `state.ui.goalFilter` y re-renderiza (`web/assets/js/app.js:402`; `web/assets/js/views.js:220-222`).
- `goal-edit` reenvía `progress: Number(fd.progress || 0)` desde el input oculto del modal (`web/assets/js/app.js:461`; `web/assets/js/app.js:194`): la UI no permite modificarlo.
- Las eliminaciones no piden confirmación (`web/assets/js/app.js:401, 404`) y `goal_delete` borra la meta con todos sus hitos anidados (`domain.blood:553-555`).
- La sección "Hitos de la semana" permite marcar hitos de todas las metas sin filtrar por fecha ni por categoría (`web/assets/js/views.js:223-224`, `263-273`).
