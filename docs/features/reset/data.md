---
title: Reset — modelo de datos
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

# Data model

El Reset se persiste en `AppData.resets`, un array de `ResetEntry` dentro de `data/goals.json` (`domain.blood:AppData`, 138-154; `domain.blood:ResetEntry`, 83-90). No hay tabla ni clave física: la identidad lógica de cada registro es el valor de `month`, y `reset_save` hace upsert por ese campo (`domain.blood:reset_save`, 638-653).

```mermaid
erDiagram
    RESET_ENTRY {
        string month "YYYY-MM, clave lógica de upsert"
        string worked
        string letting_go
        string intention
        string mood
        string diary
    }
    RESET_REMINDER_KEY {
        string key "reset:YYYY-MM"
    }
    RESET_ENTRY ||..|| RESET_REMINDER_KEY : "aviso único por mes en AppData.sent"
```

> Inferred: `RESET_REMINDER_KEY` no es una entidad persistida aparte; representa la clave `"reset:${mk}"` que `check_due` agrega a `AppData.sent` para no repetir el aviso (`domain.blood:check_due`, 443-451).

## Data dictionary

| Entity.field | Type | Meaning | Valid values | Units / precision | Written by |
|---|---|---|---|---|---|
| reset.month | `str` | Mes al que pertenece el cierre | `YYYY-MM`; el formulario lo envía como campo oculto del mes visible (`web/assets/js/views.js:350`); el backend no valida el formato (`domain.blood:reset_save`, 638-653) | — | `reset_save` (`domain.blood:638-653`) |
| reset.worked | `str` | Lo que funcionó este mes | Texto libre; la UI limita a 1200 caracteres (`web/assets/js/views.js:356`) | — | `reset_save` |
| reset.letting_go | `str` | Lo que se suelta | Texto libre; la UI limita a 1200 caracteres (`web/assets/js/views.js:362`) | — | `reset_save` |
| reset.intention | `str` | Intención para el mes que empieza | Texto libre; la UI limita a 1200 caracteres (`web/assets/js/views.js:368`) | — | `reset_save` |
| reset.mood | `str` | Ánimo de cierre | En la UI: `En paz`, `Agradecida`, `Expectante`, `Cansada`, `Con ganas` (`web/assets/js/views.js:340-342`); la semilla usa `Expectante` (`domain.blood:309`); el backend acepta cualquier string (`domain.blood:ResetSave`, 191) | — | `reset_save`; en el frontend lo setea `actions['pick-mood']` (`web/assets/js/app.js:407-412`) |
| reset.diary | `str` | Diario del mes | Texto libre; la UI limita a 2000 caracteres (`web/assets/js/views.js:388`) | — | `reset_save` |
| sent[] (clave) | `str` | Clave de dedupe del aviso de cierre | `reset:YYYY-MM` (`domain.blood:check_due`, 443-447) | — | `check_due` (`domain.blood:447`) |

## Reglas de datos observadas en código

- **Upsert por mes**: `reset_save` recorre `d.resets` y, si encuentra un registro con el mismo `month`, sobrescribe los cinco campos de texto; si no existe, agrega uno nuevo al final (`domain.blood:reset_save`, 638-653). El test `los registros de salud y reset se hacen upsert por fecha y mes` verifica que dos guardados del mismo mes no duplican el registro (`main_tests.blood`, 103-123; caso de Reset en 114-122).
- **Reemplazo total de campos**: el formulario envía `''` para los campos vacíos (`web/assets/js/app.js:467`), así que guardar con un campo en blanco borra el texto anterior de ese campo.
- **Sin validación de servidor**: `POST /api/reset/save` solo valida que el cuerpo decodifique como `pumpum.domain.ResetSave` (`main.blood:585-587`; `main.blood:decode_body`, 326-331); no exige `month` no vacío ni formato `YYYY-MM`.
- **Lectura en UI**: `store.resetFor(mk)` devuelve el registro del mes o un objeto vacío con los seis campos (`web/assets/js/store.js:164-166`); la vista escribe esos valores en los inputs (`web/assets/js/views.js:349-397`).
- **Aporte a puntos**: `points()` suma 15 por cada `ResetEntry` que tenga texto en `worked`, `letting_go`, `intention` o `diary` (concatenados y con `trim`), sin distinguir el mes (`web/assets/js/store.js:77`).

## Retention

- No hay borrado ni purga de `ResetEntry` en el código: `AppData.resets` crece como máximo un registro por mes (`domain.blood:reset_save`, 638-653; `domain.blood:AppData.resets`, 146).
- La clave de dedupe `reset:YYYY-MM` vive en `AppData.sent`, que se recorta a 200 claves eliminando las más viejas (`domain.blood:check_due`, 453-455).
- Política de retención esperada: `TBD (owner: TBD)`.

## Open questions

- ¿`month` debe validarse en el servidor con formato `YYYY-MM`?: `TBD (owner: TBD)`.
- ¿Se quiere historial de versiones de un Reset o solo el último guardado por mes?: `TBD (owner: TBD)`.
- ¿Retención de los resets por mes (indefinida hoy)?: `TBD (owner: TBD)`.
