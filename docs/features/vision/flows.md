---
title: Vision board — flows
owner: TBD
sources:
  - domain.blood
  - main.blood
  - web/assets/js/views.js
  - web/assets/js/app.js
verified: 74c49c4
status: current
---

# Flows

## Agregar una pieza al tablero

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant FE as SPA (visionView + app.js)
    participant API as App.Goals.handle
    participant DB as data/goals.json

    U->>FE: pulsa Agregar en el vision board
    FE->>U: openVisionModal con title, tag y radios de theme
    U->>FE: completa y pulsa Agregar al tablero
    FE->>FE: forms['vision-add']: title trim, tag o "Sueño", theme Number
    FE->>API: POST /api/vision/add (x-goals-pin si existe)
    alt PIN activo y header incorrecto
        API-->>FE: 401 {"error":"pin"}
        FE->>U: limpia goals.pin y muestra pantalla de PIN
    else JSON que no decodifica como VisionAdd
        API-->>FE: 400 {"error":"json inválido"}
        FE->>U: toast de error
    else cuerpo válido
        API->>API: with_mutex -> pumpum.domain.vision_add (id = next_id, next_id += 1)
        API->>DB: persist_encoded (write_atomic del AppData completo)
        alt no se pudo escribir
            API-->>FE: 500 {"error":"no se pudo guardar"}
            FE->>U: toast de error
        else persistió
            API-->>FE: 200 AppData
            FE->>FE: reemplaza state.data, cierra modal y re-renderiza
            FE->>U: toast "Pieza agregada"
        end
    end
```

- El título es `required` en el HTML (`web/assets/js/app.js:219`), así que el navegador bloquea el envío vacío antes del `POST`; el servidor no lo revalida (`domain.blood:vision_add`, 655-659).
- `doMutate` ignora nuevos envíos mientras hay un guardado en curso (`web/assets/js/app.js:136`) y, ante `401`, borra el PIN y vuelve a la pantalla de PIN (`web/assets/js/app.js:149`); la ruta está en `main.blood:474` y su handler en `main.blood:589-591`.
- El `400` con `"json inválido"` lo produce `decode_body` (`main.blood:326-331`); el `500` lo produce `saved_response` (`main.blood:391-398`) cuando falla `persist_encoded` (`main.blood:307-316`).
- El payload y las respuestas están en [la API HTTP](../../api/http-api.md#visión).

## Eliminar una pieza

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant FE as SPA (visionView + app.js)
    participant API as App.Goals.handle
    participant DB as data/goals.json

    U->>FE: pulsa el ícono de basura de una pieza
    FE->>API: POST /api/vision/delete {"id": <u64>}
    alt PIN inválido o JSON inválido
        API-->>FE: 401 / 400
        FE->>U: pantalla de PIN o toast de error
    else cuerpo válido
        API->>API: pumpum.domain.vision_delete: retain v.id != id
        API->>DB: persist_encoded (write_atomic del AppData completo)
        alt falla la escritura
            API-->>FE: 500 {"error":"no se pudo guardar"}
            FE->>U: toast de error
        else persistió
            API-->>FE: 200 AppData sin la pieza
            FE->>U: re-renderiza la grilla y toast "Pieza eliminada"
        end
    end
```

- `vision_delete` no falla si el `id` no existe: `retain` deja el array igual y `saved_response` persiste y responde `200` con el estado actual (`domain.blood:vision_delete`, 661-663; `main.blood:saved_response`, 391-398).
- No hay confirmación ni deshacer en la UI: el clic ejecuta `doMutate` directamente (`web/assets/js/app.js:414`).
