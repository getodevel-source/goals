---
title: Calendario — modelo de datos
owner: TBD
sources:
  - domain.blood
  - main.blood
  - app/main.blood
verified: 74c49c4
status: current
---

# Data model

Una entidad, `Event`, dentro de `AppData.events` (`domain.blood`). Se persiste completa en `data/goals.json`.

## `Event`

| Campo | Tipo | Significado | Reglas |
|---|---|---|---|
| `id` | `u64` | Identificador | `next_id` al crear (`event_add`) |
| `date` | `str` | Fecha del evento | `YYYY-MM-DD`; la app usa el día seleccionado (`s.cal_sel`); el dominio no valida el formato |
| `time` | `str` | Hora del evento | `HH:MM` o `""` (todo el día); el formulario arranca en `09:00`; sin hora válida no hay recordatorio |
| `title` | `str` | Título | Texto libre; la app no agrega si está vacío |
| `color` | `str` | Clave de color | La app ofrece `summit`, `gold`, `emerald` y `rose`; `tone_of` mapea cualquier desconocido al tono por defecto |

## Cálculos de mes y fecha (`domain.blood`)

| Función | Qué hace |
|---|---|
| `month_of(date)` | `"YYYY-MM"` de una fecha `"YYYY-MM-DD"` |
| `month_add(month, delta)` | Suma o resta meses a un `"YYYY-MM"` cruzando el año |
| `month_lead(month)` | Celdas vacías antes del día 1 en la grilla que empieza en lunes |
| `month_days(month)` / `days_in_month(y, m)` | Cantidad de días del mes (con años bisiestos) |
| `weekday_mon(y, m, d)` | Día de la semana con lunes = 0 |
| `month_name_of(mk)` / `month_label(mk)` / `month_name_upper(mk)` | Etiquetas en español del mes |
| `day_name_upper(date)` / `long_date(date)` | "JUEVES" y "31 de diciembre" para el panel del día |
| `events_on_day(d, date)` | Eventos de esa fecha ordenados por hora |
| `upcoming_events(d, from_date, limit)` | Próximos eventos desde una fecha, ordenados y recortados |
| `month_event_count(d, mk)` | Eventos del mes (lo usa la mini stat de Reset) |

## Reglas observadas en código

- `event_add` crea con `id = next_id` y guarda los campos tal cual; `event_delete` quita el evento con ese `id`.
- La grilla agrupa por `month_of(ev.date) == mes visible` y pinta hasta 4 colores únicos por celda.
- El recordatorio de evento (`check_due`) exige `ev.date == today`, `time` de al menos 5 caracteres y `hhmm_minutes(time) >= 0`, con `0 <= ev_min − now_min <= notify.events_lead`; la clave de dedupe es `event:<id>:<fecha>`.
- La notificación de evento usa `kind: "event"` y `route: "calendario"`.

## Open questions

- ¿Debe validarse `date`/`time` en el dominio? `TBD (owner: TBD)`
- ¿Deben soportarse eventos de varios días? `TBD (owner: TBD)`
