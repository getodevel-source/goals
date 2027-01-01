---
title: Health — modelo de datos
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

# Data model

Los registros viven en `AppData.health`, un array de `HealthDay` en `data/goals.json` (`domain.blood:AppData`, 138-154; `domain.blood:HealthDay`, 73-80). La identidad lógica de cada registro es `date`; `health_save` hace upsert por ese campo (`domain.blood:health_save`, 621-636).

```mermaid
erDiagram
    HEALTH_DAY {
        string date "YYYY-MM-DD, clave lógica de upsert"
        u64 water "vasos"
        f64 sleep "horas"
        string mood "texto libre"
        f64 weight "kg"
        string note "nota rápida"
    }
```

## Data dictionary

| Entity.field | Type | Meaning | Valid values | Units / precision | Written by |
|---|---|---|---|---|---|
| health.date | `str` | Día del registro | `YYYY-MM-DD`; la UI siempre envía la fecha local de hoy (`web/assets/js/app.js:422, 471`); la semilla usa 2026-12-24 a 2026-12-30 (`domain.blood:300-306`); el backend no valida formato (`domain.blood:health_save`, 621-636) | — | `health_save` |
| health.water | `u64` | Vasos de agua del día | Entero ≥ 0; la UI maneja 8 vasos y manda `n` o `n - 1` (`web/assets/js/app.js:418-422`); la semilla usa 5-7 (`domain.blood:300-306`) | Vasos (la vista muestra `${water} / 8`, `web/assets/js/views.js:512`) | `health_save` (vía formulario o `water-set`) |
| health.sleep | `f64` | Horas de sueño | Número; en la UI `min="0" max="24" step="0.5"` (`web/assets/js/views.js:544`); se parsea con coma o punto y cae a `0` si no es número (`web/assets/js/app.js:470`); semilla 6.5-8.4 (`domain.blood:300-306`) | Horas (decimales) | `health_save` |
| health.mood | `str` | Ánimo del día | En la UI: `Con energía`, `Tranquila`, `Un poco cansada`, `Con dolor de cabeza` (`web/assets/js/views.js:500`); la semilla usa `Tranquila`, `Con energía`, `Un poco cansada` (`domain.blood:300-306`); el backend acepta cualquier string (`domain.blood:HealthSave`, 188) | — | `health_save` |
| health.weight | `f64` | Peso | Número; en la UI `min="20" max="300" step="0.1"` (`web/assets/js/views.js:545`); se parsea con coma o punto y cae a `0` si no es número (`web/assets/js/app.js:470`); `weight > 0` se usa como "hay peso" en `latestWeight` (`web/assets/js/store.js:150`) y en la vista (`web/assets/js/views.js:530`) | kg | `health_save` |
| health.note | `str` | Nota rápida del día | Texto libre; la UI limita a 800 caracteres (`web/assets/js/views.js:552`) | — | `health_save` |

## Reglas de datos observadas en código

- **Upsert por fecha**: `health_save` recorre `d.health`; si encuentra un registro con el mismo `date` sobrescribe `water`, `sleep`, `mood`, `weight` y `note`; si no, agrega un `HealthDay` nuevo (`domain.blood:health_save`, 621-636). El test `los registros de salud y reset se hacen upsert por fecha y mes` verifica que dos guardados del mismo día no duplican y conservan los últimos valores (`main_tests.blood`, 103-123; caso de Health en 105-113).
- **Escritura parcial desde los vasos de agua**: `actions['water-set']` llama a `/api/health/save` con `date` de hoy, el nuevo `water` y el resto de los campos copiados de `healthToday()` o, si hoy no tiene registro, con `sleep: 0`, `mood: ''`, `weight: 0`, `note: ''` (`web/assets/js/app.js:418-423`; `web/assets/js/store.js:139`). Por eso un clic en un vaso puede crear el registro del día con sueño 0, ánimo vacío, peso 0 y nota vacía.
- **El formulario preserva el agua**: `forms['health-save']` envía `water: h.water || 0` leído de `healthToday()`, es decir el agua ya persistida por `water-set` (`web/assets/js/app.js:468-472`).
- **Cálculos en el frontend**:
  - Promedio de sueño de 7 días: solo filas de `lastDays(7)` con `sleep > 0`; si no hay filas devuelve `0` y la vista muestra `—` (`web/assets/js/store.js:157-162`; `web/assets/js/views.js:518`).
  - Último peso y delta: filas con `weight > 0` ordenadas por fecha; `delta = +(último - anterior).toFixed(1)` o `0` si hay una sola fila (`web/assets/js/store.js:149-155`).
  - Vasos: la vista pinta 8 botones y marca llenos los primeros `today.water` (`web/assets/js/views.js:541`); la barra se limita a 100% con `Math.min(100, …)` (`web/assets/js/views.js:514`).
  - Gráfico de sueño: altura relativa a `maxSleep = Math.max(9, …)` de los últimos 7 días, con mínimo visual 5% (`web/assets/js/views.js:499, 560-563`).
- **Validación**: el backend no valida rangos ni formatos: `water` es `u64`, `sleep` y `weight` son `f64` (`domain.blood:HealthSave`, 188); solo rechaza cuerpos que no decodifican (`main.blood:581-584`; `main.blood:decode_body`, 326-331).

## Retention

- No hay purga ni borrado de `HealthDay` en el código: el histórico persiste en `data/goals.json` hasta que se reemplace o elimine el archivo desde fuera de la app (`domain.blood:health_save`, 621-636; no hay ruta DELETE de salud en `main.blood:App.Goals.routes`, 454-490).
- Política de retención esperada: `TBD (owner: TBD)`.

## Open questions

- ¿`date` debe validarse en el servidor con formato `YYYY-MM-DD` y rechazarse fechas futuras?: `TBD (owner: TBD)`.
- ¿Debe poder borrarse un registro diario? Hoy no hay endpoint: `TBD (owner: TBD)`.
- ¿Rango válido de `water` (la UI solo llega a 8) y de `sleep`/`weight` en servidor?: `TBD (owner: TBD)`.
