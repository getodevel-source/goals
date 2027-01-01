---
title: Money
owner: TBD
sources:
  - domain.blood
  - main.blood
  - app/main.blood
  - main_tests.blood
verified: 74c49c4
status: current
---

# Money

Pantalla `Screen.Money` de la app (`app/main.blood:draw_money`): ingresos, gastos y ahorro del mes en curso, movimientos recientes con borrado, desglose por categoría y meta de ahorro editable. Los movimientos viven en `AppData.transactions` y la meta en `AppData.savings`; los totales son derivados de `pumpum.domain`.

Casos de uso (uno por línea):

- Ver ingresos, gastos y ahorro del mes (`month_income`, `month_expense`, `month_savings`).
- Registrar un movimiento con título, categoría, tipo (Ingreso / Gasto) y monto (`Msg.MnyAdd` → `transaction_add`).
- Borrar un movimiento (`Msg.MnyDel` → `transaction_delete`).
- Ver "Por categoría" con barras (`month_expense_categories`) y editar la meta de ahorro (`Msg.SavSave` → `savings_set`).

## Components (C4 level 3)

```mermaid
flowchart TB
    subgraph app["App nativa (app/main.blood)"]
        view["draw_money<br/>stat cards + Movimientos + Por categoría + Meta de ahorro + form Movimiento"]
        rows["tx_row (monto, tono, borrar) · category_row (barra y %) · tone_bar"]
        msgs["Msg: MnyFormToggle, MnyTitle, MnyCat, MnyFlow, MnyAmount, MnyAdd, MnyDel, SavFormToggle, SavName, SavTarget, SavSave"]
    end
    subgraph dom["Dominio Blood (domain.blood)"]
        der["money_month · transactions_in_month · month_income · month_expense · month_savings · month_expense_categories · money_ar"]
        mut["transaction_add · transaction_delete · savings_set"]
    end
    subgraph api["API JSON (main.blood)"]
        routes["POST /api/money/{add,delete,goal}"]
    end
    store[("data/goals.json<br/>AppData.transactions, savings")]
    view --> rows
    msgs --> mut --> store
    msgs --> der --> store
    routes --> mut
```

| Component | Responsibility | Code |
|---|---|---|
| `draw_money` | Encabezado "Money" con el mes, stat cards de Ingresos/Gastos/Ahorro, lista de movimientos, "Por categoría" y card "Meta de ahorro" con su barra | `app/main.blood:draw_money` |
| `tx_row` | Fila de movimiento: título, categoría, monto con `money_ar` y botón de borrar (`Msg.MnyDel`) | `app/main.blood:tx_row` |
| `category_row` / `tone_bar` | Fila por categoría con total y barra proporcional al gasto total | `app/main.blood:category_row`, `tone_bar`, `cat_tone_name` |
| `Msg.MnyAdd` | Valida título no vacío y monto > 0 (`parse_amount`), completa categoría por defecto (`Ingreso` / `Otros`) y llama `transaction_add` con la fecha de hoy (o el día 1 si el mes visible no es el actual) | `app/main.blood:on`, `domain.blood:transaction_add` |
| `Msg.MnyDel(id)` | Borra el movimiento con `transaction_delete` | `app/main.blood:on`, `domain.blood:transaction_delete` |
| `Msg.SavSave` | Guarda nombre y objetivo con `savings_set` (`parse_amount` para el objetivo) | `app/main.blood:on`, `domain.blood:savings_set` |
| `App.Goals` rutas `/api/money/*` | Gate de PIN, decodifica `TransactionAdd`/`IdPayload`/`SavingsPayload` y persiste | `main.blood:App.Goals.routes`, `handle`; ver [API HTTP](../../api/http-api.md) |

## Depends on / used by

- `AppData.transactions` (`domain.blood:Transaction`) y `AppData.savings` (`domain.blood:SavingsGoal`) en `data/goals.json`.
- No emite notificaciones ni participa de puntos/logros; no lo usan otras pantallas.

## Findings

- **`flow` separa ingresos de gastos**: `month_income` suma `flow == "income"` y `month_expense` suma `flow == "expense"`, ambos en valor absoluto (`abs_amount`). Un `flow` distinto (por API) no suma en ninguno de los dos.
- **Los montos son enteros**: `parse_amount` deja sólo dígitos; no hay decimales ni moneda persistida (`money_ar` formatea en `es-AR` con `$ `).
- **La fecha del movimiento la decide la app**: hoy si el mes visible es el actual, o el día 1 de ese mes si se mira otro mes.
- **El ahorro del mes no se persiste**: es `month_income − month_expense` y puede ser negativo; la barra de la meta usa ese valor contra `savings.target`.
- **Borrar es inmediato**: `Msg.MnyDel` no pide confirmación.

## See also

[Datos](data.md) · [Flujos](flows.md) · [API HTTP](../../api/http-api.md)

## Open questions

- ¿Debe soportarse moneda o decimales en los montos? `TBD (owner: TBD)`
- ¿Debe validarse `flow` en el dominio? `TBD (owner: TBD)`
- ¿Debe pedirse confirmación al borrar un movimiento? `TBD (owner: TBD)`
