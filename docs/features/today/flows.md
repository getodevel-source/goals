---
title: Hoy — flujos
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

# Flows

## Cargar la pantalla Hoy

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant FE as SPA (app.js + todayView)
    participant ST as store.js derivados
    participant API as App.Goals.handle
    participant DB as data/goals.json

    U->>FE: abre la app o navega a #/hoy
    FE->>API: GET /api/state (x-goals-pin si existe)
    alt PIN activo y header incorrecto
        API-->>FE: 401 con error pin
        FE->>U: limpia goals.pin y muestra pantalla de PIN
    else servidor responde
        API->>DB: load_data al arrancar (semilla si falta o es inválido)
        API-->>FE: 200 AppData
        FE->>FE: loadAll tambien pide GET /api/system y aplica acento
        FE->>ST: todayFocus, focusDoneCount, dayStreak, points, level, monthProgress, weekMissing, habitDone
        ST-->>FE: valores derivados
        FE->>U: render de Hoy (saludo, fecha, palabra, chips, camino, prioridad, tareas, habitos)
    end
    loop cada 20 s
        FE->>API: GET /api/state
        alt servidor responde
            API-->>FE: AppData
            FE->>FE: pollState reemplaza state.data y actualiza campanita
        else error de red
            FE->>FE: ignora el error y reintenta en el proximo tick
        end
    end
```

- La pantalla no tiene endpoint propio: se arma con `AppData` de `GET /api/state` (`web/assets/js/store.js:loadAll`, 31-35) y se recalcula en cada render (`web/assets/js/app.js:render`). El estado inicial del servidor sale de `data/goals.json` o de la semilla `default_data()` si falta o no decodifica (`main.blood:load_data`, 271-301; `domain.blood:default_data`, 248-333).
- El sondeo de 20 s actualiza el estado y solo dispara avisos si cambian las notificaciones (`web/assets/js/app.js:pollState`, 53-62, `deliverNew`, 39-51; `setInterval` en `boot`).
- Si el `fetch` falla al arrancar, `boot` muestra la pantalla "No se pudo conectar" con botón Reintentar; si es `401`, muestra la pantalla de PIN (`web/assets/js/app.js:boot`, `renderPin` 558-586).

## Definir o cambiar la prioridad del día

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant FE as SPA (todayView + openPriorityModal + doMutate)
    participant API as App.Goals.handle
    participant DOM as domain.blood focus_set
    participant DB as data/goals.json

    U->>FE: pulsa Cambiar o Definir en Prioridad de hoy
    FE->>FE: openPriorityModal precarga todayFocus().priority.text
    U->>FE: escribe el texto y envia el formulario priority-set
    FE->>FE: doMutate ignora el envio si state.saving ya es true
    FE->>API: POST /api/focus/set con date de hoy y text recortado
    alt PIN activo y header incorrecto
        API-->>FE: 401 con error pin
        FE->>U: limpia goals.pin y vuelve a la pantalla de PIN
    else JSON que no decodifica como FocusSet
        API-->>FE: 400 con error json inválido
        FE->>U: toast con el mensaje de error
    else cuerpo valido
        API->>DOM: with_mutex y focus_set sobre AppData.focus
        alt existe prioridad para esa fecha
            DOM->>DOM: reemplaza text y pone done=false
        else no existia prioridad
            DOM->>DOM: crea FocusTask con priority=true y done=false
        end
        API->>DB: saved_response codifica y escribe con write_atomic
        alt no se pudo escribir
            API-->>FE: 500 con error no se pudo guardar
            FE->>U: toast con el mensaje de error
        else persistio
            API-->>FE: 200 AppData completo
            FE->>FE: reemplaza state.data, cierra modal y re-renderiza
            FE->>U: toast Prioridad guardada
        end
    end
```

Idempotencia y fallos, según el código:

- Reemplazar la prioridad es un upsert por fecha con guarda `priority: true` (`domain.blood:focus_set`, 683-698); el test `la prioridad del día se reemplaza y no se duplica` cubre dos llamadas seguidas y el último texto gana (`main_tests.blood`, 85-101).
- `focus_set` pone `done = false` al reemplazar el texto (`domain.blood:689`): si la prioridad estaba completada, vuelve a pendiente; ver [Estados](states.md).
- `doMutate` descarta el envío si ya hay uno en curso (`if (state.saving) return;`, `web/assets/js/app.js:135-137`) y ante `401` borra `goals.pin` y vuelve al PIN (`web/assets/js/app.js:149`).
- El payload de la ruta y los códigos comunes están en [la API HTTP](../../api/http-api.md); el catálogo de errores en [errors.md](../../operations/errors.md).

## Agregar rápido, completar y eliminar tareas

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant FE as SPA (todayView + doMutate)
    participant API as App.Goals.handle
    participant DB as data/goals.json

    U->>FE: escribe una tarea en Agregar rápido y envia quick-add
    FE->>API: POST /api/focus/add con date de hoy, text y priority=false
    API->>API: focus_add asigna id=next_id, done=false y hace push
    API->>DB: saved_response persiste el AppData completo
    alt persistio
        API-->>FE: 200 AppData
        FE->>U: re-render con la tarea en la lista
    else fallo de escritura o PIN o JSON invalido
        API-->>FE: 500 o 401 o 400
        FE->>U: pantalla de PIN si 401, toast de error si es otro
    end
    U->>FE: toca el circulo de una tarea
    FE->>API: POST /api/focus/toggle con id
    API->>API: focus_toggle invierte done de la tarea con ese id
    API->>DB: saved_response
    API-->>FE: 200 AppData
    FE->>U: re-render con la tarea completada o pendiente
    U->>FE: toca la x de una tarea no prioritaria
    FE->>API: POST /api/focus/delete con id
    API->>API: focus_delete quita la tarea con ese id
    API->>DB: saved_response
    API-->>FE: 200 AppData
    FE->>U: re-render y toast Tarea eliminada
```

- Las tres acciones pasan por `doMutate` (`web/assets/js/app.js:388-389`, `453`): un solo guardado a la vez, reemplazo completo de `state.data` con la respuesta y re-render (`web/assets/js/app.js:135-152`).
- `focus_toggle` es una inversión, no idempotente: dos toggles seguidos vuelven al estado original (`domain.blood:671-677`). Ante un `id` inexistente no cambia nada y responde `200`.
- Los errores `400`, `401`, `500` y sus mensajes exactos están en [la API HTTP](../../api/http-api.md) y [errors.md](../../operations/errors.md).
- El usuario también puede marcar los hábitos de hoy desde esta pantalla; ese flujo y sus notificaciones de logro están en [Hábitos — flujos](../habits/flows.md).
