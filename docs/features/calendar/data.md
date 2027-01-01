---
title: Calendario — modelo de datos
owner: TBD
sources:
  - domain.blood
  - main.blood
  - main_tests.blood
  - web/assets/js/views.js
  - web/assets/js/app.js
  - web/assets/js/util.js
  - web/assets/js/store.js
verified: 74c49c4
status: current
---

# Data model

Los eventos viven en `AppData.events`, un array plano de `Event` sin relaciones con otras entidades (`domain.blood:AppData`, 138-154; `domain.blood:Event`, 54-60). El servidor además guarda en `AppData.sent` la clave de deduplicación del aviso de cada evento por día (`event:<id>:<YYYY-MM-DD>`, `domain.blood:check_due`, 425-427).

```mermaid
erDiagram
    EVENT {
        u64 id PK
        string date "YYYY-MM-DD"
        string time "HH:MM o vacio"
        string title
        string color
    }
    REMINDER_KEY {
        string key "event:id:YYYY-MM-DD"
    }
    EVENT ||..|| REMINDER_KEY : "aviso unico por evento y dia en AppData.sent"
```

> Inferred: `REMINDER_KEY` no es una entidad persistida aparte; representa la clave `"event:${ev.id}:${today}"` que `check_due` agrega a `AppData.sent` para no repetir el aviso (`domain.blood:417-441`).

## Data dictionary

| Entity.field | Type | Meaning | Valid values | Units / precision | Written by |
|---|---|---|---|---|---|
| event.id | `u64` | Identificador del evento | Único; se asigna con `next_id` y se incrementa (`domain.blood:event_add`, 597-601) | — | `event_add` |
| event.date | `str` | Fecha del evento | `YYYY-MM-DD`; la UI usa `input type="date"` `required` con valor por defecto del día seleccionado (`web/assets/js/app.js:165, 170`); el backend no valida; la grilla filtra con `ev.date.startsWith(mk)` (`web/assets/js/views.js:153-158`) | — | `event_add` |
| event.time | `str` | Hora del evento | `HH:MM` o `""`; la UI usa `input type="time"` opcional con valor inicial `19:00` y manda `""` si queda vacío (`web/assets/js/app.js:171, 458`); con `""` el detalle muestra "Todo el día" (`web/assets/js/views.js:203`); los avisos requieren `time.len() >= 5` y `HH:MM` válido (`domain.blood:420-421`, `hhmm_minutes`, 354-360) | 24 h, `HH:MM` | `event_add` |
| event.title | `str` | Título del evento | Texto libre; la UI exige `required` y `maxlength="90"` (`web/assets/js/app.js:168`); el backend no valida | — | `event_add` |
| event.color | `str` | Clave de color del evento | La UI ofrece `summit`, `gold`, `emerald`, `rose` (`web/assets/js/app.js:173-175`); la semilla usa esos mismos valores (`domain.blood:default_data`, 281-287); las celdas usan `color || 'summit'` (`web/assets/js/views.js:164`); las clases CSS disponibles son `bg-summit`, `bg-gold`, `bg-emerald`, `bg-rose`, `bg-info`, `bg-lilac` (`web/assets/css/app.css`, 159-164); el backend no valida | — | `event_add` |

## Valores derivados en el frontend (no persistidos)

| Valor | Fórmula en código | Entradas | Dónde se muestra |
|---|---|---|---|
| Eventos por día del mes visible | Agrupa en un `Map` los eventos cuyo `date` empieza con `YYYY-MM` del mes visible (`s.ui.calMonth` o mes actual) | `events`, `ui.calMonth` | Puntos de color y detalle del día (`web/assets/js/views.js:147-158`) |
| Puntos del día | Colores únicos de los eventos de esa celda (con `summit` por defecto), máximo 4 | `events[].color` | Celda de la grilla (`web/assets/js/views.js:164`) |
| Eventos del día seleccionado | Lista de `eventsByDay.get(selected)` ordenada por `String(time).localeCompare` | `events`, `ui.calSelected`, `ui.calMonth` | Panel de detalle del día (`web/assets/js/views.js:170, 201-205`) |
| Próximos eventos | Eventos con `date >= hoy`, ordenados por `date + time` y recortados a 3 | `events`, fecha local | Bloque "Próximos" (`web/assets/js/views.js:171, 206-210`) |
| Día de la semana y fecha larga | `DAYS[parseISO(selected).getDay()]` y `fmtLong(selected)` | `ui.calSelected` | Encabezado del panel lateral (`web/assets/js/views.js:199-200`) |
| Clave de aviso único | `event:<id>:<YYYY-MM-DD>` agregada a `sent` cuando se notifica | `events`, `sent`, fecha local | Estado interno del servidor (`domain.blood:424-435`) |

## Reglas de datos observadas en código

- `event_add` guarda los campos tal cual llegan, sin validar formato de fecha/hora ni valores de color (`domain.blood:597-601`); el límite de 90 caracteres del título y los valores de color son restricciones del formulario (`web/assets/js/app.js:168-175`).
- No hay ruta de edición de eventos: sólo `events/add` y `events/delete` (`main.blood:App.Goals.routes`, 467-468); `event_delete` filtra por `id` y si no existe responde `200` sin cambios (`domain.blood:603-605`).
- La leyenda de la grilla muestra etiquetas fijas "Metas / Eventos / Hábitos / Fechas especiales" para los colores summit/gold/emerald/rose (`web/assets/js/views.js:189-194`), pero los puntos de las celdas salen exclusivamente de `event.color` (`web/assets/js/views.js:164`); no hay eventos de metas ni de hábitos en el calendario.
- Los avisos usan la hora local del servidor y el campo `event.time`: si la hora no tiene al menos 5 caracteres o no es `HH:MM` válido, el evento nunca notifica (`domain.blood:420-421`; `hhmm_minutes`, 354-360).
- La semilla trae 6 eventos del 2026-12-29 al 2027-01-12 con los cuatro colores (`domain.blood:default_data`, 281-287); `next_id` arranca en 600 (`domain.blood:331`).
- El test `los eventos avisan dentro de la anticipación configurada` cubre ventana de 30 minutos, disparo único y no repetición (`main_tests.blood`, 163-185).

## Retention

No hay política de retención declarada: los eventos permanecen en `data/goals.json` hasta que se eliminan con `event/delete`, un `import` reemplaza el estado o se edita el archivo. Las claves de aviso en `AppData.sent` se recortan a las 200 más recientes (`domain.blood:check_due`, 453-455). Política objetivo: `TBD (owner: TBD)`; ver [nfr](../../architecture/nfr.md).

## Open questions

- ¿Debe el servidor validar `date`, `time` y `color` en `events/add`? `TBD (owner: TBD)`
- ¿Debe existir actualización de eventos (`events/update`)? `TBD (owner: TBD)`
- Significado esperado de la leyenda de colores de la grilla (`web/assets/js/views.js:189-194`): `TBD (owner: TBD)`
- Política de retención de eventos pasados: `TBD (owner: TBD)`
