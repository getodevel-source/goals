---
title: Health — registros diarios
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

# Health

Registro diario de bienestar: agua, horas de sueño, ánimo, peso y una nota rápida por fecha (`YYYY-MM-DD`). La pantalla muestra las métricas de hoy, el registro editable de hoy y un gráfico de sueño de los últimos 7 días (`web/assets/js/views.js:healthView`, 492-569).

Casos de uso:

- Ver agua de hoy, promedio de sueño de 7 días, ánimo de hoy y último peso con su delta (`web/assets/js/views.js:509-534`).
- Guardar el registro de hoy: sueño, peso, ánimo y nota (`web/assets/js/app.js:forms['health-save']`, 468-472).
- Marcar vasos de agua con un clic; cada clic guarda el día completo al instante (`web/assets/js/app.js:actions['water-set']`, 418-423).

## Components (C4 level 3)

```mermaid
flowchart TB
    subgraph web["SPA web (web/assets/js)"]
        view["healthView<br/>métricas, formulario, gráfico"]
        store["store.healthToday / lastDays / latestWeight / avgSleep7"]
        form["forms['health-save']"]
        water["actions['water-set']"]
        mood["actions['pick-mood']"]
    end
    subgraph srv["Dominio y servidor Blood (domain.blood + main.blood)"]
        route["POST /api/health/save"]
        save["domain.health_save<br/>upsert por date"]
    end
    db[("AppData.health<br/>data/goals.json")]
    view --> store --> db
    form -->|"POST /api/health/save"| route --> save --> db
    water -->|"POST /api/health/save"| route
    mood --> form
```

| Component | Responsibility | Code |
|---|---|---|
| `healthView` | Renderiza las 4 tarjetas de métricas, el formulario de hoy, los 8 vasos, los chips de ánimo y el gráfico de sueño de 7 días | `web/assets/js/views.js:healthView` (492-569) |
| `store.healthToday` | Devuelve el `HealthDay` de hoy o un objeto con `date` de hoy y `water`, `sleep`, `mood`, `weight`, `note` en cero/`""` | `web/assets/js/store.js:healthToday` (137-140) |
| `store.lastDays` | Devuelve los últimos `n` días en orden ascendente (`YYYY-MM-DD`) | `web/assets/js/store.js:lastDays` (142-147) |
| `store.latestWeight` | Toma los registros con `weight > 0` ordenados por fecha y devuelve el último peso y el delta contra el anterior redondeado a 1 decimal | `web/assets/js/store.js:latestWeight` (149-155) |
| `store.avgSleep7` | Promedio de `sleep` de los días de `lastDays(7)` con `sleep > 0`; `0` si no hay datos | `web/assets/js/store.js:avgSleep7` (157-162) |
| `forms['health-save']` | Envía `date` de hoy, `water` actual, `sleep` y `weight` parseados (coma o punto), `mood` y `note` | `web/assets/js/app.js` (468-472) |
| `actions['water-set']` | Calcula `water` según el vaso tocado (o `n - 1` si ya era el marcado) y guarda el día completo | `web/assets/js/app.js` (418-423) |
| `actions['pick-mood']` | Escribe el chip de ánimo elegido en `health-mood` y en `state.ui.healthMood` | `web/assets/js/app.js` (407-412) |
| `App.Goals` route `/api/health/save` | PIN, decodifica `HealthSave`, llama a `pumpum.domain.health_save` y persiste | `main.blood` (472; ruta en `handle`, 581-584) |
| `health_save` | Upsert por `date`: si existe el día actualiza `water`, `sleep`, `mood`, `weight`, `note`; si no lo agrega | `domain.blood:health_save` (621-636) |

## Depends on / used by

- El dominio compartido `pumpum.domain` (`domain.blood:1-6`) define `HealthDay` y `health_save`; lo usan el servidor HTTP (`main.blood`), los tests (`main_tests.blood`) y la app nativa (`app/main.blood:10`).
- Usa `AppData.health` (`domain.blood:HealthDay`, 73-80) y la fecha local del navegador (`web/assets/js/util.js:todayISO`, 20).
- Sin dependencias externas: no hay notificaciones, logros ni puntos asociados a Health (`domain.blood:check_due`, 389-457; `web/assets/js/store.js:points`, 71-79).
- El contrato de la ruta está en [la API HTTP](../../api/http-api.md#salud-health).
- Referencia de los topes visuales fijos: agua sobre 8 vasos (`web/assets/js/views.js:512, 541`), barra de sueño sobre `Math.max(9, …)` horas (`web/assets/js/views.js:499, 562`), barra de ánimo 66% si hay ánimo (`web/assets/js/views.js:526`) y barra de peso 55% si hay peso (`web/assets/js/views.js:532`).

## See also

[Data](data.md) · [Flows](flows.md) · [API HTTP](../../api/http-api.md)

## Open questions

- Meta diaria de agua: el código fija 8 vasos (`web/assets/js/views.js:512, 541`) y no explica la unidad (`water: u64`, `domain.blood:75`); confirmar equivalencia (ml/vaso) y si debe ser configurable: `TBD (owner: TBD)`.
- Objetivo de sueño y de peso: no hay valores de referencia en código; el máximo del gráfico es 9 horas (`web/assets/js/views.js:499`): `TBD (owner: TBD)`.
- Unidad de peso: la UI muestra `kg` (`web/assets/js/views.js:530`) pero el campo es `f64` sin unidad en el modelo (`domain.blood:73-80`): `TBD (owner: TBD)`.
- ¿Debe poder editarse un día pasado? Hasta donde llega el código, solo se guarda la fecha de hoy (`web/assets/js/app.js:422, 471`): `TBD (owner: TBD)`.
