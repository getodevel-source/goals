---
title: Health — flows
owner: TBD
sources:
  - domain.blood
  - main.blood
  - web/assets/js/views.js
  - web/assets/js/store.js
  - web/assets/js/app.js
verified: 74c49c4
status: current
---

# Flows

## Guardar el registro de hoy

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant FE as SPA (healthView + app.js)
    participant ST as store.js
    participant API as App.Goals.handle
    participant DB as data/goals.json

    U->>FE: completa sueño, peso, ánimo y nota y pulsa Guardar registro
    FE->>ST: healthToday() para recuperar el agua ya guardada
    FE->>FE: parsea sleep y weight con coma o punto, invalido cae a 0
    FE->>API: POST /api/health/save {date hoy, water, sleep, mood, weight, note}
    alt PIN activo y header incorrecto
        API-->>FE: 401 {"error":"pin"}
        FE->>U: limpia goals.pin y muestra pantalla de PIN
    else JSON que no decodifica como HealthSave
        API-->>FE: 400 {"error":"json inválido"}
        FE->>U: toast de error
    else cuerpo válido
        API->>API: with_mutex -> pumpum.domain.health_save (upsert por date)
        API->>DB: persist_encoded (write_atomic del AppData completo)
        alt no se pudo escribir
            API-->>FE: 500 {"error":"no se pudo guardar"}
            FE->>U: toast de error
        else persistió
            API-->>FE: 200 AppData
            FE->>FE: reemplaza state.data y re-renderiza métricas y gráfico
            FE->>U: toast "Registro guardado"
        end
    end
```

- El formulario es `data-form="health-save"` (`web/assets/js/views.js:536`) y su handler está en `web/assets/js/app.js:468-472`.
- `toNum` reemplaza la coma por punto y devuelve `0` si el valor no es número (`web/assets/js/app.js:470`); el backend no valida rangos (`domain.blood:HealthSave`, 188).
- La ruta está en `main.blood:472` y su handler en `main.blood:581-584`; el gate de PIN está en `main.blood:497-506` y el `400` en `main.blood:326-331`; el `500` lo produce `saved_response` (`main.blood:391-398`) cuando falla `persist_encoded` (`main.blood:307-316`).
- `doMutate` ignora envíos nuevos mientras hay un guardado en curso (`web/assets/js/app.js:136`) y ante `401` vuelve a la pantalla de PIN (`web/assets/js/app.js:149`).
- El payload y la respuesta están en [la API HTTP](../../api/http-api.md#salud-health).

## Marcar vasos de agua

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant FE as SPA (healthView + app.js)
    participant ST as store.js
    participant API as App.Goals.handle
    participant DB as data/goals.json

    U->>FE: toca el vaso n (1..8)
    FE->>ST: healthToday()
    alt hoy no tiene HealthDay
        ST-->>FE: {date hoy, water 0, sleep 0, mood "", weight 0, note ""}
    end
    FE->>FE: water = (h.water === n) ? n - 1 : n
    FE->>API: POST /api/health/save {date hoy, water, sleep, mood, weight, note actuales}
    alt PIN o JSON inválidos
        API-->>FE: 401 / 400
        FE->>U: pantalla de PIN o toast de error
    else cuerpo válido
        API->>API: pumpum.domain.health_save (upsert por date)
        API->>DB: persist_encoded (write_atomic del AppData completo)
        alt falla la escritura
            API-->>FE: 500 {"error":"no se pudo guardar"}
            FE->>U: toast de error
        else persistió
            API-->>FE: 200 AppData
            FE->>FE: re-renderiza vasos llenos, tarjeta Agua y gráfico
        end
    end
```

- La lógica del vaso está en `web/assets/js/app.js:418-423`: tocar el vaso ya marcado como último deja `water = n - 1`; el máximo que ofrece la UI es 8 (`web/assets/js/views.js:541`).
- El guardado de agua es inmediato y sin debounce: cada clic hace un `POST` completo y persiste el `AppData` entero (`domain.blood:health_save`, 621-636; `main.blood:saved_response`, 391-398).
- Como el payload copia los campos de `healthToday()`, el primer clic del día crea el registro con `sleep: 0`, `mood: ""`, `weight: 0`, `note: ""` si el día aún no existía (`web/assets/js/app.js:420-422`; `web/assets/js/store.js:139`). La tarjeta de Peso muestra `—` mientras `weight` sea 0 (`web/assets/js/views.js:530`) y el ánimo `—` si `mood` está vacío (`web/assets/js/views.js:524`).
- Mientras un `POST` está en vuelo, `doMutate` descarta clics adicionales (`web/assets/js/app.js:136`), así que los clics rápidos pueden perderse.
