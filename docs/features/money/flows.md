---
title: Money — flows
owner: TBD
sources:
  - domain.blood
  - main.blood
  - web/assets/js/views.js
  - web/assets/js/store.js
  - web/assets/js/util.js
  - web/assets/js/app.js
verified: 74c49c4
status: current
---

# Flows

## Registrar un movimiento (ingreso o gasto)

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant FE as SPA (moneyView + app.js)
    participant API as App.Goals.handle
    participant DB as data/goals.json

    U->>FE: pulsa Movimiento
    FE->>U: openTxModal con descripción, tipo, monto, categoría y fecha
    U->>FE: completa y pulsa Agregar movimiento
    FE->>FE: forms['tx-add']: flow expense/income, amount Math.round(Number)
    FE->>API: POST /api/money/add (x-goals-pin si existe)
    alt PIN activo y header incorrecto
        API-->>FE: 401 {"error":"pin"}
        FE->>U: limpia goals.pin y muestra pantalla de PIN
    else JSON que no decodifica como TransactionAdd
        API-->>FE: 400 {"error":"json inválido"}
        FE->>U: toast de error
    else cuerpo válido
        API->>API: with_mutex -> pumpum.domain.transaction_add (id = next_id, next_id += 1)
        API->>DB: persist_encoded (write_atomic del AppData completo)
        alt no se pudo escribir
            API-->>FE: 500 {"error":"no se pudo guardar"}
            FE->>U: toast de error
        else persistió
            API-->>FE: 200 AppData
            FE->>FE: reemplaza state.data, cierra modal y re-renderiza
            FE->>U: toast "Movimiento agregado"
        end
    end
```

- El formulario ofrece solo `expense` (Gasto) e `income` (Ingreso) (`web/assets/js/app.js:235`), pero el backend guarda cualquier string en `flow` (`domain.blood:transaction_add`, 607-611).
- El monto se redondea a entero en el cliente antes de enviarlo (`web/assets/js/app.js:465`) y el servidor espera `i64` (`domain.blood:TransactionAdd`, 182). Un monto no numérico produce `400 json inválido` (`main.blood:326-331`).
- La ruta está en `main.blood:469` y su handler en `main.blood:569-571`; `doMutate` ignora envíos nuevos mientras hay un guardado en curso (`web/assets/js/app.js:136`) y ante `401` limpia el PIN y vuelve a la pantalla de PIN (`web/assets/js/app.js:149`).
- El `500` lo produce `saved_response` (`main.blood:391-398`) cuando falla `persist_encoded` (`main.blood:307-316`).
- El payload y la respuesta están en [la API HTTP](../../api/http-api.md#dinero).

## Eliminar un movimiento

- No tiene flujo propio en el frontend: el botón de basura llama a `doMutate('/api/money/delete', { id })` con toast `"Movimiento eliminado"` (`web/assets/js/app.js:416`); la ruta está en `main.blood:470` y el handler en `main.blood:573-575`, que llama a `pumpum.domain.transaction_delete` (`domain.blood:613-615`).

## Definir la meta de ahorro

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant FE as SPA (moneyView + app.js)
    participant API as App.Goals.handle
    participant DB as data/goals.json

    U->>FE: pulsa el lápiz de Meta de ahorro
    FE->>U: openSavingsModal con savings.name y savings.target actuales
    U->>FE: edita nombre y objetivo y pulsa Guardar meta
    FE->>FE: forms['savings-set']: target Math.round(Number)
    FE->>API: POST /api/money/goal {"name","target"}
    alt PIN o JSON inválidos
        API-->>FE: 401 / 400
        FE->>U: pantalla de PIN o toast de error
    else cuerpo válido
        API->>API: pumpum.domain.savings_set reemplaza d.savings completo
        API->>DB: persist_encoded (write_atomic del AppData completo)
        alt falla la escritura
            API-->>FE: 500 {"error":"no se pudo guardar"}
            FE->>U: toast de error
        else persistió
            API-->>FE: 200 AppData
            FE->>FE: reemplaza state.data y re-renderiza el progreso de la meta
            FE->>U: toast "Meta de ahorro guardada"
        end
    end
```

- `savings_set` reemplaza el objeto `SavingsGoal` entero (`domain.blood:savings_set`, 617-619), por lo que el formulario siempre envía nombre y objetivo (`web/assets/js/app.js:252-253, 466`).
- La ruta está en `main.blood:471` y su handler en `main.blood:577-579`.
- La meta es única y no se borra: no hay ruta que elimine `savings` (`main.blood:App.Goals.routes`, 454-490).
