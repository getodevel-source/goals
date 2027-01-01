---
title: Money — modelo de datos
owner: TBD
sources:
  - domain.blood
  - main.blood
  - app/main.blood
verified: 74c49c4
status: current
---

# Data model

Dos entidades en `AppData` (`domain.blood`): `transactions` (movimientos) y `savings` (meta de ahorro única). Se persisten en `data/goals.json`.

## `Transaction`

| Campo | Tipo | Significado | Reglas |
|---|---|---|---|
| `id` | `u64` | Identificador | `next_id` al crear (`transaction_add`) |
| `date` | `str` | Fecha del movimiento | `YYYY-MM-DD`; la app usa hoy (o el día 1 del mes visible) |
| `title` | `str` | Descripción | La app no agrega si está vacío |
| `category` | `str` | Categoría | La app usa `Ingreso` (si `flow == "income"`) u `Otros` cuando se deja vacía |
| `flow` | `str` | Tipo | `"income"` o `"expense"`; el dominio no valida |
| `amount` | `i64` | Monto | Entero positivo (`parse_amount` en la app); los totales usan `abs_amount` |

## `SavingsGoal` (`AppData.savings`)

| Campo | Tipo | Significado |
|---|---|---|
| `name` | `str` | Nombre de la meta; si está vacío la app muestra "Meta de ahorro" |
| `target` | `i64` | Objetivo de ahorro; `savings_set` reemplaza el struct completo |

## Valores derivados (no persistidos)

| Valor | Fórmula | Code |
|---|---|---|
| Mes de trabajo | Mes en curso (`YYYY-MM` de hoy) | `domain.blood:money_month` |
| Movimientos del mes | Filtra `transactions` por `month_of(date) == mk` | `domain.blood:transactions_in_month` |
| Ingresos | Suma de `abs_amount(amount)` con `flow == "income"` | `domain.blood:month_income` |
| Gastos | Suma de `abs_amount(amount)` con `flow == "expense"` | `domain.blood:month_expense` |
| Ahorro | `month_income − month_expense` (puede ser negativo) | `domain.blood:month_savings` |
| Por categoría | Gastos del mes agrupados por categoría, con total y proporción | `domain.blood:month_expense_categories` |
| Progreso de la meta | `clamp(ahorro / target, 0, 1)`; la app muestra `%` y "faltan $ X" | `app/main.blood:draw_money` |
| Formato de montos | `$ ` + separador de miles en `es-AR` | `domain.blood:money_ar` |

## Reglas observadas en código

- `transaction_add` crea con `id = next_id`; `transaction_delete` quita el movimiento con ese `id`.
- `savings_set` sobrescribe `name` y `target`.
- La app calcula además el porcentaje de gastos y de ahorro sobre los ingresos del mes para los subtítulos de las stat cards.
- Un `flow` distinto de `"income"`/`"expense"` (posible sólo por API) no suma en ingresos ni en gastos.

## Open questions

- ¿Debe validarse `flow` y el signo de `amount` en el dominio? `TBD (owner: TBD)`
- ¿Debe soportarse moneda y decimales? `TBD (owner: TBD)`
- ¿Debe guardarse el histórico de metas de ahorro? `TBD (owner: TBD)`
