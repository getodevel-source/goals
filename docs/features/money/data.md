---
title: Money — modelo de datos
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

# Data model

Dos entidades dentro de `data/goals.json`: `AppData.transactions`, array de `Transaction`, y `AppData.savings`, un único `SavingsGoal` (`domain.blood:AppData`, 138-154). Los movimientos no se relacionan con la meta por clave: el progreso de la meta se calcula en el frontend con los movimientos del mes en curso (`web/assets/js/store.js:moneySummary`, 123-128; `web/assets/js/views.js:426-430`).

```mermaid
erDiagram
    TRANSACTION {
        u64 id "asignado con next_id"
        string date "YYYY-MM-DD"
        string title
        string category
        string flow "income o expense (sin validar en backend)"
        i64 amount "entero, sin moneda"
    }
    SAVINGS_GOAL {
        string name
        i64 target "objetivo entero"
    }
    TRANSACTION }o..|| SAVINGS_GOAL : "el ahorro del mes se compara con target en la vista"
```

> Inferred: la relación es solo de lectura en la UI; `savings_set` no lee ni escribe `transactions` (`domain.blood:savings_set`, 617-619).

## Data dictionary

| Entity.field | Type | Meaning | Valid values | Units / precision | Written by |
|---|---|---|---|---|---|
| transaction.id | `u64` | Identificador del movimiento | Entero positivo; semilla 301-308 (`domain.blood:290-297`) | — | `transaction_add` (`domain.blood:607-611`) |
| transaction.date | `str` | Fecha del movimiento | `YYYY-MM-DD`; la UI usa `<input type="date">` con valor por defecto hoy (`web/assets/js/app.js:242`); el backend no valida formato (`domain.blood:transaction_add`, 607-611) | — | `transaction_add` |
| transaction.title | `str` | Descripción | En la UI: requerido, `maxlength="70"` (`web/assets/js/app.js:233`) | — | `transaction_add` |
| transaction.category | `str` | Categoría del movimiento | En la UI: `Comida`, `Hogar`, `Transporte`, `Salidas`, `Salud`, `Aprendizaje`, `Otros`, `Ingreso` (`web/assets/js/app.js:239-241`); el backend acepta cualquier string | — | `transaction_add` |
| transaction.flow | `str` | Tipo de movimiento | Valores que usa el código: `income` y `expense` (semilla en `domain.blood:290-297`; select en `web/assets/js/app.js:235`). El backend **no valida** `flow` (`domain.blood:transaction_add`, 607-611); el frontend trata cualquier valor distinto de `income` como gasto (`web/assets/js/store.js:126, 132`) | — | `transaction_add` |
| transaction.amount | `i64` | Monto del movimiento | Entero; en la UI `min="1" step="1"` (`web/assets/js/app.js:236`) y se redondea con `Math.round(Number(fd.amount))` (`web/assets/js/app.js:465`); el backend acepta cualquier `i64`, incluidos negativos | Unidades enteras de la moneda (sin campo de moneda) | `transaction_add` |
| savings.name | `str` | Nombre de la meta de ahorro | En la UI: requerido, `maxlength="60"` (`web/assets/js/app.js:252`); semilla `Viaje a la montaña` (`domain.blood:324`) | — | `savings_set` (`domain.blood:617-619`) |
| savings.target | `i64` | Objetivo de ahorro | Entero; en la UI `min="1" step="1"` (`web/assets/js/app.js:253`) y `Math.round(Number(fd.target))` (`web/assets/js/app.js:466`); el backend no valida rango | Unidades enteras de la moneda | `savings_set` |

## Money rules

- **Almacenamiento**: ambos montos son `i64` (`Transaction.amount` en `domain.blood:69`, `SavingsGoal.target` en `domain.blood:112`; payloads `TransactionAdd` 182 y `SavingsPayload` 185). No hay campos de moneda, tasa de cambio ni impuestos en `Transaction` ni en `SavingsGoal`.
- **Redondeo**: ocurre en el frontend antes de enviar (`Math.round(...)` en `web/assets/js/app.js:465-466`) y al formatear (`Math.round(Number(n) || 0)` en `web/assets/js/util.js:49`). El backend no redondea ni valida.
- **Formato**: `money(n)` devuelve `'$ ' + Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 }).format(Math.round(Number(n) || 0))` (`web/assets/js/util.js:48-49`), por ejemplo `$ 820.000` para el sueldo de la semilla (`domain.blood:290`).
- **Cálculo del ahorro**: `moneySummary(mk)` suma `amount` de los movimientos con `flow === 'income'` en `income`, el resto en `expense`, y devuelve `saved = income - expense` (`web/assets/js/store.js:123-128`). Se calcula sobre el mes en curso (`monthKeyNow()`, `web/assets/js/views.js:425`); no hay navegación a otros meses en Money.
- **Progreso de la meta**: la vista usa `saved = Math.max(0, sum.saved)` y `pct = goal.target > 0 ? Math.min(100, Math.round((saved / goal.target) * 100)) : 0` (`web/assets/js/views.js:429-430`); si `target` es 0 o negativo el progreso es `0%` y la etiqueta muestra `faltan $ 0` o `Meta cumplida` según `saved >= target && target > 0` (`web/assets/js/views.js:485`).
- **Desglose por categoría**: `expenseByCategory(mk)` agrupa los gastos (`flow !== 'income'`) por `category`, y `pct` es `monto / máximo de las categorías` (no del total) (`web/assets/js/store.js:130-135`); la vista dibuja la barra con ese `pct` (`web/assets/js/views.js:473-478`).
- **Tarjetas de totales**: "Gastos" muestra `expense / income * 100` % de los ingresos y "Ahorro" muestra `saved / income * 100` % con `Math.max(0, …)` cuando hay ingresos; sin ingresos muestra textos alternativos (`web/assets/js/views.js:440-454`).

## Retention

- No hay purga automática: los movimientos persisten en `data/goals.json` hasta que el usuario los elimina (`domain.blood:transaction_delete`, 613-615).
- Política de retención esperada: `TBD (owner: TBD)`.

## Open questions

- Moneda y símbolo: `TBD (owner: TBD)`.
- ¿Debe el servidor validar `flow ∈ {income, expense}`, `amount ≥ 0` y `target ≥ 0`?: `TBD (owner: TBD)`.
- ¿Se requiere precisión decimal/centavos y un modo de redondeo definido?: `TBD (owner: TBD)`.
- ¿El ahorro debe calcularse sobre todos los meses o permitir contexto acumulado?: `TBD (owner: TBD)`.
