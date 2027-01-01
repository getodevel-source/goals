---
title: Reset — states
owner: TBD
sources:
  - domain.blood
  - main.blood
  - main_tests.blood
  - web/assets/js/views.js
  - web/assets/js/app.js
verified: 74c49c4
status: current
---

# States

`ResetEntry` no tiene campo `status` ni enum: su único estado persistido es el contenido de sus cinco campos de texto, y su ciclo de vida es "mes sin registro → registro guardado → sobrescrito" (`domain.blood:ResetEntry`, 83-90; `domain.blood:reset_save`, 638-653). El otro ciclo con estado relevante es el del aviso de cierre de mes, que se deduplica con la clave `reset:YYYY-MM` en `AppData.sent` (`domain.blood:check_due`, 443-451).

## ResetEntry (por mes)

```mermaid
stateDiagram-v2
    [*] --> SinRegistro: mes sin ResetEntry
    SinRegistro --> Guardado: POST /api/reset/save [month nuevo]
    Guardado --> Guardado: POST /api/reset/save [month existente] (sobrescribe)
```

| From | To | Trigger | Guard | Code |
|---|---|---|---|---|
| `SinRegistro` | `Guardado` | `POST /api/reset/save` con un `month` que no está en `resets` | cuerpo decodifica como `ResetSave` y PIN válido (o sin PIN) | `domain.blood:reset_save` (650-652); ruta en `main.blood:handle` (585-587) |
| `Guardado` | `Guardado` | `POST /api/reset/save` con el mismo `month` | — | `domain.blood:reset_save` (640-649); `main_tests.blood` (114-122) |

## Aviso de cierre de mes

```mermaid
stateDiagram-v2
    [*] --> SinAviso
    SinAviso --> Avisado: check_due [reset_enabled y último día del mes y >= 18:00 y clave ausente]
    Avisado --> Avisado: check_due [clave reset:YYYY-MM ya en sent]
```

| From | To | Trigger | Guard | Code |
|---|---|---|---|---|
| `SinAviso` | `Avisado` | tick del `Ticker` que llama a `check_due` | `notify.reset_enabled` es verdadero, `now_min >= 1080` (18:00), `is_last_day_of_month(today)` y `!already_sent(d, "reset:"+mk)` | `domain.blood:check_due` (443-451); `domain.blood:is_last_day_of_month` (374-385); `main.blood:tick` (439-452) |
| `Avisado` | `Avisado` | tick siguiente dentro del mismo mes | clave presente en `sent` | `domain.blood:already_sent` (347-352), `domain.blood:check_due` (445-446) |

## Findings

- `reset_save` no tiene rama de borrado y `App.Goals.routes` no registra un endpoint de borrado de Reset (`main.blood:454-490`): un `ResetEntry` creado nunca vuelve a `SinRegistro`.
- `reset_save` sobrescribe los cinco campos con lo recibido, incluidos strings vacíos; el formulario envía `''` cuando el campo se deja en blanco (`web/assets/js/app.js:467`). El código permite así "vaciar" el Reset sin distinguirlo de un Reset nuevo de ese mes.
- El backend no valida el formato de `month` (`domain.blood:reset_save`, 638-653): un `month` arbitrario crea un registro que la UI nunca muestra (la vista navega solo con `monthShift`, `web/assets/js/app.js:500-504`).
- `sent` se recorta a 200 claves eliminando las más viejas (`domain.blood:check_due`, 453-455). Dentro del mismo mes, si 200 claves nuevas se agregan antes del siguiente tick (p. ej. muchos avisos de eventos), la clave `reset:YYYY-MM` puede caerse y el aviso de cierre se dispararía de nuevo. El código lo permite; el dedupe no está atado al mes.
- El aviso usa la hora fija 18:00 (`domain.blood:check_due`, 443) y depende de `is_last_day_of_month`, que calcula bisiesto con `(y % 4 == 0 && y % 100 != 0) || y % 400 == 0` (`domain.blood:is_last_day_of_month`, 374-385); el test `el reset mensual avisa el último día a partir de las 18:00` cubre 30/31 de marzo y febrero de 2028 (`main_tests.blood`, 187-211).

## Open questions

- ¿Debe bloquearse el guardado con campos vacíos o con `month` mal formado?: `TBD (owner: TBD)`.
- ¿El dedupe del aviso debe sobrevivir al recorte de 200 claves?: `TBD (owner: TBD)`.
