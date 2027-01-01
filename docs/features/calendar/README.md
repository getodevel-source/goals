---
title: Calendario
owner: TBD
sources:
  - domain.blood
  - main.blood
  - app/main.blood
  - main_tests.blood
verified: 74c49c4
status: current
---

# Calendario

Pantalla `Screen.Calendario` de la app (`app/main.blood:draw_calendario`): grilla del mes con los días de la semana, puntos de color por evento, detalle del día seleccionado, próximos eventos y alta de evento. Los eventos viven en `AppData.events` y los cálculos de mes están en `pumpum.domain`.

Casos de uso (uno por línea):

- Navegar meses con anterior / siguiente / Hoy (`Msg.CalPrev`, `Msg.CalNext`, `Msg.CalToday`) y seleccionar un día (`Msg.CalSelect`).
- Ver los eventos del día seleccionado (`events_on_day`) y eliminarlos (`Msg.CalDel` → `event_delete`).
- Ver los próximos eventos (`upcoming_events`) y agregar uno nuevo con título, hora y color (`Msg.CalAdd` → `event_add`).
- Recibir el aviso de evento próximo por recordatorio (`check_due` con `notify.events_lead`).

## Components (C4 level 3)

```mermaid
flowchart TB
    subgraph app["App nativa (app/main.blood)"]
        view["draw_calendario<br/>grilla mensual + panel del día + próximos + form Nuevo evento"]
        cells["cal_cell (puntos por color, hoy/seleccionado)"]
        msgs["Msg: CalPrev, CalNext, CalToday, CalSelect, CalFormToggle, CalTitle, CalTime, CalColor, CalAdd, CalDel"]
    end
    subgraph dom["Dominio Blood (domain.blood)"]
        cal["month_of · month_add · month_lead · month_days · weekday_mon · days_in_month"]
        ev["events_on_day · upcoming_events · day_name_upper · long_date · event_add · event_delete"]
    end
    subgraph api["API JSON (main.blood)"]
        routes["POST /api/events/{add,delete}"]
    end
    store[("data/goals.json<br/>AppData.events")]
    view --> cells
    msgs --> ev --> store
    msgs --> cal
    routes --> ev
```

| Component | Responsibility | Code |
|---|---|---|
| `draw_calendario` | Encabezado con mes visible, acciones Hoy / mes anterior / mes siguiente, grilla con celdas de 7 columnas, leyenda de colores, panel del día seleccionado y "PRÓXIMOS" | `app/main.blood:draw_calendario`, `cal_cell`, `cal_legend_item`, `event_row`, `color_pick` |
| `cal_cell` | Dibuja el número del día, resalta hoy y el día seleccionado y pinta hasta 4 puntos con los colores únicos de los eventos de esa fecha | `app/main.blood:cal_cell` |
| `Msg.CalPrev` / `CalNext` / `CalToday` | Cambian el mes visible con `month_add` / `month_of` y vuelven al día de hoy | `app/main.blood:on` |
| `Msg.CalSelect` | Fija `s.cal_sel` para el panel del día | `app/main.blood:on` |
| `Msg.CalAdd` | Crea el evento con `event_add(date = cal_sel, time, title, color)` y limpia el formulario | `app/main.blood:on`, `domain.blood:event_add` |
| `Msg.CalDel(id)` | Borra el evento con `event_delete` | `app/main.blood:on`, `domain.blood:event_delete` |
| `events_on_day` / `upcoming_events` | Filtran y ordenan eventos del día y los próximos desde una fecha | `domain.blood:events_on_day`, `upcoming_events` |
| `App.Goals` rutas `/api/events/*` | Gate de PIN, decodifica `EventAdd`/`IdPayload` y persiste | `main.blood:App.Goals.routes`, `handle`; ver [API HTTP](../../api/http-api.md) |

## Depends on / used by

- `AppData.events` (`domain.blood:Event`) en `data/goals.json`.
- Lo usa [Reset](../reset/README.md) para la mini stat de días especiales del mes (`month_event_count`).
- El recordatorio de eventos lo genera `domain.blood:check_due` con `notify.events_enabled` y `notify.events_lead` (minutos, máximo 240); ver [Notificaciones](../notifications/README.md).

## Findings

- **Los colores son de paleta**: el formulario ofrece `summit`, `gold`, `emerald` y `rose`; cualquier otro valor guardado por API se pinta con el tono por defecto (`tone_of`).
- **La leyenda es fija**: no resume los colores realmente usados en el mes.
- **Borrar es inmediato**: el botón de basura de cada fila llama `event_delete` sin confirmación.
- **No hay edición de eventos**: sólo alta y borrado (`event_add`, `event_delete`).
- **Los avisos dependen de `time`**: un evento sin hora (`time` vacío o `HH:MM` inválido) nunca genera recordatorio (`check_due` exige hora válida).

## See also

[Datos](data.md) · [Flujos](flows.md) · [API HTTP](../../api/http-api.md) · [Reset](../reset/README.md) · [Notificaciones](../notifications/README.md)

## Open questions

- ¿Debe poder editarse un evento existente? `TBD (owner: TBD)`
- ¿Debe la leyenda derivarse de los colores usados? `TBD (owner: TBD)`
- ¿Debe pedirse confirmación antes de borrar un evento? `TBD (owner: TBD)`
