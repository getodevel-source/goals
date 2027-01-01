---
title: Calendario — descripción general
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

# Calendario

Calendario mensual de eventos: cada `Event` tiene `id`, `date`, `time`, `title` y `color` (`domain.blood:Event`, 54-60). La pantalla dibuja una grilla mensual con puntos de color por día, un panel con los eventos del día seleccionado y los próximos tres eventos; el servidor además avisa antes de cada evento mediante el `Ticker` (`main.blood:App.Goals.tick`, 439-452; `domain.blood:check_due`, 417-441).

La usa el dueño de la app como planner personal (`README.md:3`; datos 100 % locales, `README.md:5`). Casos de uso:

- Navegar meses con anterior / siguiente / Hoy y seleccionar un día (`web/assets/js/views.js:calendarView`, 144-215; `web/assets/js/app.js:393-396`).
- Ver los eventos del día seleccionado ordenados por hora y los próximos 3 eventos desde hoy (`web/assets/js/views.js:170-171`, 201-210).
- Crear un evento con título, fecha, hora y color (`openEventModal`, `event-add`).
- Eliminar un evento desde el detalle del día (`event-delete`).
- Recibir una notificación de tipo `event` cuando faltan `events_lead` minutos o menos para un evento de hoy (`domain.blood:check_due`, 417-441; test en `main_tests.blood`, 163-185).

El modelo `Event`, las mutaciones y los recordatorios viven en `domain.blood` (namespace `pumpum.domain`), compartido por el servidor (`main.blood`), los tests y la app nativa (`domain.blood`, 1-5); el servidor HTTP enruta, persiste y ejecuta el `Ticker`.

## Components (C4 level 3)

```mermaid
flowchart TB
    subgraph web["SPA web (web/assets/js)"]
        view["calendarView<br/>grilla mensual, detalle del dia, proximos"]
        ui["state.ui.calMonth y calSelected<br/>+ monthShift local"]
        modal["openEventModal<br/>titulo, fecha, hora, color"]
        acts["actions<br/>cal-prev, cal-next, cal-today, cal-select, event-new, event-delete"]
        forms["forms['event-add']"]
    end
    subgraph srv["Servidor Blood (main.blood)"]
        routes["POST /api/events/add, delete"]
        tick["Ticker.tick cada 15 s"]
    end
    subgraph dom["Dominio Blood (domain.blood)"]
        mut["event_add, event_delete"]
        due["check_due: aviso de evento"]
    end
    store[("AppData<br/>events, sent, notify, notifications")]
    view --> ui
    acts --> modal --> forms -->|"doMutate"| routes
    acts -->|"doMutate"| routes
    routes --> mut --> store
    tick --> due -->|"kind event, route calendario"| store
    view --> store
```

| Component | Responsibility | Code |
|---|---|---|
| `calendarView` | Arma la grilla del mes visible con celdas, puntos de color, día de hoy/seleccionado, detalle del día y próximos eventos | `web/assets/js/views.js:calendarView` (144-215) |
| `actions['cal-prev']`, `['cal-next']`, `['cal-today']` | Cambian `state.ui.calMonth` con `monthShift` y navegan; Hoy fija mes y día actuales | `web/assets/js/app.js` (393-395); `monthShift` (500-504) |
| `actions['cal-select']` | Fija `state.ui.calSelected` y re-renderiza | `web/assets/js/app.js` (396) |
| `openEventModal` | Modal de evento nuevo: título, fecha (por defecto el día seleccionado), hora (19:00 por defecto) y color | `web/assets/js/app.js:openEventModal` (164-178) |
| `forms['event-add']` | Fija el mes/día seleccionados al de la fecha del evento y envía `POST /api/events/add` | `web/assets/js/app.js` (455-459) |
| `actions['event-new']`, `['event-delete']` | Abren el modal o envían `POST /api/events/delete` | `web/assets/js/app.js` (397-398) |
| `event_add`, `event_delete` | Mutaciones sobre `AppData.events` | `domain.blood:event_add` (597-601), `event_delete` (603-605) |
| `Ticker.tick` + `check_due` | Revisan cada 15 s la hora local y crean la notificación de eventos dentro de `events_lead` | `main.blood:App.Goals.tick` (439-452); `domain.blood:check_due` (389-457), bloque de eventos (417-441) |
| Utilidades de fecha | `daysInMonth`, `weekDaysISO`, `DOW`, `DAYS`, `fmtLong`, `fmtMonthYear`, `monthKeyOf`, `todayISO`, `parseISO` | `web/assets/js/util.js` (`calendarView` importa estas piezas en `web/assets/js/views.js:1`) |

## Depends on / used by

- Usa `AppData.events`, `AppData.notify` (`events_enabled`, `events_lead`, `system_toasts`), `AppData.sent` (claves `event:<id>:<fecha>`) y `AppData.notifications` (`domain.blood:NotifySettings`, 116-124; `domain.blood:check_due`, 417-441). Payloads y rutas en [API HTTP](../../api/http-api.md).
- Es usado por [Reset](../reset/README.md): el diario del mes muestra la cantidad de eventos guardados en ese mes (`web/assets/js/views.js:resetView`).
- Sus notificaciones usan `route: "calendario"`; el id de ruta del frontend es `calendario` (`web/assets/js/app.js:VIEWS`, `currentRoute`).
- Los límites de `events_lead` (máximo 240 minutos, `main.blood:ROUTE_NOTIFY_SETTINGS`, 629-638) y el funcionamiento del `Ticker` están en [API HTTP](../../api/http-api.md) y [Configuración](../../operations/config.md).
- Esta feature no tiene `states.md`: `Event` no tiene campo de estado ni enum; su alta, uso y borrado se describen en [Datos](data.md) y [Flujos](flows.md).

## See also

[Datos](data.md) · [Flujos](flows.md) · [API HTTP](../../api/http-api.md) · [Reset](../reset/README.md) · [NFR](../../architecture/nfr.md) · [Configuración](../../operations/config.md) · [Clasificación de datos](../../security/data-classification.md)

## Open questions

- ¿Deben poder editarse los eventos? Hoy no hay ruta de update ni botón de edición; sólo se crean y eliminan (`main.blood:App.Goals.routes`, 467-468; `web/assets/js/app.js:397-398`).
- ¿Qué deben significar los colores de la leyenda? Hoy la leyenda asocia summit/gold/emerald/rose a Metas/Eventos/Hábitos/Fechas especiales, pero los puntos del calendario usan el color del evento (`web/assets/js/views.js:164, 189-194`). `TBD (owner: TBD)`
- ¿Deben notificar los eventos sin hora o con hora vacía? Hoy sólo notifican los de `time.len() >= 5` con `HH:MM` válido (`domain.blood:check_due`, 420-421). `TBD (owner: TBD)`
- Zona horaria de la grilla, los avisos y el día seleccionado: el código usa la hora local del dispositivo y del servidor sin zona explícita (`web/assets/js/util.js:todayISO`; `domain.blood:local_today_hm`, 459-464). `TBD (owner: TBD)`
