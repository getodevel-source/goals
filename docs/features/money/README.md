---
title: Money — finanzas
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

# Money

Registro mensual de ingresos y gastos con resumen de ahorro y una meta de ahorro única. La pantalla muestra los totales del mes en curso, los movimientos del mes, el desglose de gastos por categoría y el progreso hacia la meta (`web/assets/js/views.js:moneyView`, 423-490).

Casos de uso:

- Ver ingresos, gastos y ahorro del mes en curso (`web/assets/js/views.js:438-454`).
- Registrar un movimiento (ingreso o gasto) con fecha, categoría y monto (`web/assets/js/app.js:openTxModal`, 230-246).
- Eliminar un movimiento (`web/assets/js/app.js:actions['tx-delete']`, 416).
- Definir nombre y objetivo de la meta de ahorro (`web/assets/js/app.js:openSavingsModal`, 248-256).

## Components (C4 level 3)

```mermaid
flowchart TB
    subgraph web["SPA web (web/assets/js)"]
        view["moneyView<br/>totales, movimientos, categorías, meta"]
        store["store.moneySummary / expenseByCategory / monthTransactions"]
        fmt["util.money<br/>$ con Intl es-AR"]
        modalTx["openTxModal + forms['tx-add']"]
        modalGoal["openSavingsModal + forms['savings-set']"]
        del["actions['tx-delete']"]
    end
    subgraph srv["Dominio y servidor Blood (domain.blood + main.blood)"]
        r1["POST /api/money/add"]
        r2["POST /api/money/delete"]
        r3["POST /api/money/goal"]
        m1["domain.transaction_add"]
        m2["domain.transaction_delete"]
        m3["domain.savings_set"]
    end
    store_[(AppData.transactions / AppData.savings<br/>data/goals.json)]
    view --> store --> store_
    view --> fmt
    modalTx -->|"POST /api/money/add"| r1 --> m1 --> store_
    del -->|"POST /api/money/delete"| r2 --> m2 --> store_
    modalGoal -->|"POST /api/money/goal"| r3 --> m3 --> store_
```

| Component | Responsibility | Code |
|---|---|---|
| `moneyView` | Renderiza tarjetas de Ingresos/Gastos/Ahorro, lista de movimientos, "Por categoría" y "Meta de ahorro" | `web/assets/js/views.js:moneyView` (423-490) |
| `store.monthTransactions` | Filtra `transactions` por prefijo `YYYY-MM` y ordena por fecha e `id` descendentes | `web/assets/js/store.js:monthTransactions` (119-121) |
| `store.moneySummary` | Suma `income` y `expense` del mes y calcula `saved = income - expense` | `web/assets/js/store.js:moneySummary` (123-128) |
| `store.expenseByCategory` | Agrupa los gastos del mes por categoría y calcula `pct = monto / máximo` | `web/assets/js/store.js:expenseByCategory` (130-135) |
| `util.money` | Formatea montos como `$ ` + `Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 })` redondeando con `Math.round` | `web/assets/js/util.js:money` (48-49) |
| `openTxModal` + `forms['tx-add']` | Modal de movimiento y envío a `POST /api/money/add` | `web/assets/js/app.js` (230-246, 465) |
| `openSavingsModal` + `forms['savings-set']` | Modal de meta y envío a `POST /api/money/goal` | `web/assets/js/app.js` (248-256, 466) |
| `actions['tx-new']`, `['tx-delete']`, `['savings-edit']` | Abren modales y borran movimientos por `id` | `web/assets/js/app.js` (415-417) |
| `transaction_add` / `transaction_delete` / `savings_set` | Alta con `id = next_id`, baja por `id`, reemplazo del objeto `savings` | `domain.blood` (607-619) |
| `App.Goals` routes `/api/money/*` | Gate de PIN, decodifican `TransactionAdd` / `IdPayload` / `SavingsPayload`, llaman a la mutación del dominio y persisten | `main.blood` (469-471; rutas en `handle`, 569-580) |

## Depends on / used by

- El dominio compartido `pumpum.domain` (`domain.blood:1-6`) concentra `Transaction`, `SavingsGoal`, `transaction_add`, `transaction_delete` y `savings_set`; lo usan el servidor HTTP (`main.blood`), los tests y la app nativa (`app/main.blood:10`).
- Usa `AppData.transactions`, `AppData.savings` y `AppData.next_id` (`domain.blood:AppData`, 138-154; `domain.blood:Transaction`, 63-70; `domain.blood:SavingsGoal`, 110-113).
- No participa de puntos, logros, recordatorios ni notificaciones (`web/assets/js/store.js:points`, 71-79; `domain.blood:check_due`, 389-457).
- Sin dependencias externas ni llamadas de red más allá de `/api/*`.
- Contrato de las rutas en [la API HTTP](../../api/http-api.md#dinero); convenciones de escritura de la API en [../api/http-api.md](../../api/http-api.md).

## See also

[Data](data.md) · [Flows](flows.md) · [API HTTP](../../api/http-api.md)

## Open questions

- Moneda de los montos: el código no guarda moneda y formatea con `es-AR` sobre enteros (`web/assets/js/util.js:48-49`); el símbolo `$` es fijo. Confirmar moneda esperada: `TBD (owner: TBD)`.
- Precisión/redondeo: hoy son enteros (`i64`) redondeados en el frontend; si se requiere precisión decimal o centavos: `TBD (owner: TBD)`.
- ¿Socket de validación de `flow` en el servidor (`income`/`expense`)? Ver [la API HTTP](../../api/http-api.md#open-questions): `TBD (owner: TBD)`.
