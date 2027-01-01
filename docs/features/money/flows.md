---
title: Money — flujos
owner: TBD
sources:
  - domain.blood
  - main.blood
  - app/main.blood
verified: 74c49c4
status: current
---

# Flows

## Ver el mes

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant APP as GoalsApp.exe (draw_money)
    participant DOM as domain.blood
    participant DB as data/goals.json

    U->>APP: abre Money (sidebar → Msg.Nav(.Money))
    APP->>DOM: money_month(data, today)
    APP->>DOM: month_income, month_expense, month_savings, transactions_in_month, month_expense_categories
    DOM-->>APP: totales, movimientos y categorías
    APP->>U: stat cards (Ingresos / Gastos / Ahorro), Movimientos recientes, Por categoría, Meta de ahorro
```

- Los importes se formatean con `money_ar`; las categorías se dibujan con `tone_bar` según su proporción del gasto total.
- Sin gastos en el mes, la tarjeta "Por categoría" muestra "Todavía no hay gastos este mes.".

## Registrar un movimiento

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant APP as GoalsApp.exe (draw_money → on)
    participant DOM as domain.blood transaction_add
    participant DB as data/goals.json

    U->>APP: "Movimiento" (Msg.MnyFormToggle) y completa título, categoría, tipo y monto
    U->>APP: "Agregar" (Msg.MnyAdd)
    APP->>APP: amt = parse_amount(monto); si título vacío o amt <= 0 no hace nada
    APP->>APP: categoría vacía → "Ingreso" (income) u "Otros" (expense)
    APP->>APP: fecha = hoy (o "${mk}-01" si el mes visible no es el actual)
    APP->>DOM: transaction_add(date, title, category, flow, amount)
    APP->>DB: save_data() con write_atomic
    APP->>U: re-render: totales, lista y categorías actualizados
```

- `flow` se elige con el toggle Ingreso / Gasto del formulario (`Msg.MnyFlow`).
- Por HTTP: `POST /api/money/add` con `{"date","title","category","flow","amount"}`; ver [la API HTTP](../../api/http-api.md).

## Borrar un movimiento

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant APP as GoalsApp.exe (tx_row → on)
    participant DOM as domain.blood transaction_delete
    participant DB as data/goals.json

    U->>APP: toca la basura de un movimiento (Msg.MnyDel(id))
    APP->>DOM: transaction_delete(id)
    APP->>DB: save_data()
    APP->>U: re-render sin el movimiento (sin confirmación)
```

- Por HTTP: `POST /api/money/delete` con `{"id": <u64>}`.

## Editar la meta de ahorro

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant APP as GoalsApp.exe (draw_money → on)
    participant DOM as domain.blood savings_set
    participant DB as data/goals.json

    U->>APP: toca el lápiz de la card (Msg.SavFormToggle)
    U->>APP: escribe nombre y monto objetivo (Msg.SavName, SavTarget)
    U->>APP: "Guardar" (Msg.SavSave)
    APP->>APP: target = parse_amount(objetivo)
    APP->>DOM: savings_set(name, target)
    APP->>DB: save_data()
    APP->>U: re-render con el nombre, el objetivo y la barra de progreso
```

- El progreso de la meta se recalcula con `month_savings` sobre `savings.target`; si `target <= 0` la card muestra "Definí una meta con el lápiz".
- Por HTTP: `POST /api/money/goal` con `{"name","target"}`.

## Open questions

- ¿Debe la app permitir editar la fecha de un movimiento? `TBD (owner: TBD)`
- ¿Debe pedirse confirmación al borrar? `TBD (owner: TBD)`
