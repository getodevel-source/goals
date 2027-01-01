---
title: Calendario — flujos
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

# Flows

Las mutaciones de eventos y el cálculo de recordatorios viven en `domain.blood` (namespace `pumpum.domain`), compartido con la app nativa (`domain.blood`, 1-5); el servidor `main.blood` enruta, persiste y ejecuta el `Ticker`.

## Crear un evento

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant FE as SPA (calendarView + openEventModal + doMutate)
    participant API as App.Goals.handle
    participant DB as data/goals.json

    U->>FE: pulsa Nuevo evento
    FE->>FE: openEventModal con fecha del dia seleccionado o hoy, hora 19:00 y color
    U->>FE: completa titulo, fecha, hora y color y envia event-add
    FE->>FE: fija ui.calMonth y ui.calSelected al mes y dia del evento
    FE->>API: POST /api/events/add con date, time o cadena vacia, title y color
    alt PIN incorrecto o JSON invalido
        API-->>FE: 401 o 400
        FE->>U: pantalla de PIN o toast de error
    else cuerpo valido
        API->>API: event_add asigna id=next_id y hace push en events
        API->>DB: saved_response persiste el AppData
        alt persistio
            API-->>FE: 200 AppData
            FE->>U: re-render mostrando el mes y dia del evento y toast Evento agregado
        else fallo de escritura
            API-->>FE: 500 con error no se pudo guardar
            FE->>U: toast de error
        end
    end
```

- El modal usa como fecha inicial el día seleccionado (`state.ui.calSelected`) o hoy (`web/assets/js/app.js:164-166`); la hora es opcional y por defecto `19:00` (`web/assets/js/app.js:171`).
- Al enviar, `forms['event-add']` actualiza `state.ui.calMonth = monthKeyOf(date)` y `state.ui.calSelected = date` antes de llamar a `doMutate`, de modo que al re-renderizar el calendario muestra el mes y el día del evento nuevo (`web/assets/js/app.js:455-459`).
- `event_add` no valida fecha, hora ni color (`domain.blood:597-601`); no hay ruta de edición (`main.blood:App.Goals.routes`, 467-468).
- `doMutate` bloquea envíos concurrentes mientras `state.saving` es verdadero (`web/assets/js/app.js:135-137`).

## Navegar el mes, ver el día y eliminar un evento

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant FE as SPA (calendarView + actions)
    participant API as App.Goals.handle
    participant DB as data/goals.json

    U->>FE: pulsa mes anterior, mes siguiente o Hoy
    FE->>FE: monthShift sobre ui.calMonth y navigate sin llamar al servidor
    U->>FE: pulsa un dia de la grilla
    FE->>FE: cal-select guarda ui.calSelected y re-renderiza
    FE->>FE: calendarView agrupa events del mes visible y muestra el dia seleccionado y 3 proximos
    U->>FE: pulsa la papelera de un evento del dia
    FE->>API: POST /api/events/delete con id
    alt PIN incorrecto o JSON invalido
        API-->>FE: 401 o 400
        FE->>U: pantalla de PIN o toast de error
    else cuerpo valido
        API->>API: event_delete quita el evento con ese id
        API->>DB: saved_response persiste el AppData
        alt persistio
            API-->>FE: 200 AppData
            FE->>U: re-render sin el evento y toast Evento eliminado
        else fallo de escritura
            API-->>FE: 500 con error no se pudo guardar
            FE->>U: toast de error
        end
    end
```

- La navegación de mes es local: `cal-prev` y `cal-next` usan `monthShift` (`web/assets/js/app.js:393-395, 500-504`) y `cal-select` sólo cambia `ui.calSelected` (`web/assets/js/app.js:396`); no hay petición al servidor.
- Los eventos del día salen de `eventsByDay`, que sólo contiene eventos del mes visible (`ev.date.startsWith(mk)`, `web/assets/js/views.js:153-158, 170`). Si se cambia de mes sin elegir un día, `selected` sigue siendo el día anterior (o hoy) y el panel muestra "No hay eventos este día" aunque ese día tenga eventos en su propio mes (`web/assets/js/views.js:170, 201-205`).
- El botón "Hoy" (`cal-today`) fija `state.ui.calMonth = monthKeyNow()` y `state.ui.calSelected = todayISO()` y navega (`web/assets/js/app.js:395`).
- Las eliminaciones no piden confirmación (`web/assets/js/app.js:398`); si el `id` no existe, `event_delete` no cambia nada y responde `200` (`domain.blood:603-605`).

## Aviso de evento (Ticker)

```mermaid
sequenceDiagram
    autonumber
    participant T as Ticker cada 15 s
    participant API as App.Goals.tick (main.blood)
    participant DOM as domain.blood check_due
    participant DB as data/goals.json
    participant W as scripts/toast.ps1
    participant FE as SPA polling cada 20 s

    T->>API: tick()
    API->>DOM: local_today_hm obtiene today y hm
    API->>DOM: check_due con today y hm
    alt events_enabled y hay evento de hoy con hora HH:MM valida
        DOM->>DOM: calcula diff = hora del evento - hm
        alt ahora <= hora del evento y diff <= events_lead y clave event:id:today no esta en sent
            DOM->>DOM: agrega clave a sent y push_notification kind event, route calendario
            DOM->>DOM: body Es ahora, Empieza en 1 minuto o Empieza en N minutos
            API->>DB: persist_encoded del AppData actualizado
            alt notify.system_toasts activo
                API->>W: powershell.exe -File toast.ps1 con titulo y cuerpo
                W-->>API: toast nativo o error registrado en stderr
            end
        else fuera de ventana, hora pasada o ya avisado
            DOM-->>API: sin novedades, no persiste
        end
    else events_enabled falso o sin eventos de hoy
        DOM-->>API: sin novedades, no persiste
    end
    FE->>API: GET /api/state cada 20 s
    API-->>FE: AppData con la notificacion nueva
    FE->>FE: deliverNew muestra aviso en el navegador o toast y actualiza la campanita
```

- La ventana de aviso es `diff <= notify.events_lead` con `now_min <= ev_min`; el evento debe tener fecha igual a hoy y `time.len() >= 5` con `HH:MM` válido (`domain.blood:417-441`; `hhmm_minutes`, 354-360). El límite de `events_lead` es 240 minutos y se valida al guardar la configuración (`main.blood:App.Goals.handle`, `ROUTE_NOTIFY_SETTINGS`, 629-638).
- La deduplicación es por evento y día (`event:<id>:<today>` en `AppData.sent`, `domain.blood:425-427`); el `Ticker` persiste sólo si hay notificaciones nuevas y muestra toasts de Windows sólo si `notify.system_toasts` está activo (`main.blood:App.Goals.tick`, 439-452). Si el toast falla, se registra `Goals: no se pudo mostrar la notificación de Windows` en `stderr` (`main.blood:show_windows_toast`, 339-360).
- El test `los eventos avisan dentro de la anticipación configurada` fija `events_lead = 30` y un evento a las 14:00: a las 13:00 no avisa, a las 13:30 avisa una vez, a las 13:45 y a las 14:00 ya no repite (`main_tests.blood`, 163-185).
- El texto del cuerpo del aviso es "Es ahora (HH:MM)." si `diff == 0`, "Empieza en 1 minuto (HH:MM)." si `diff == 1`, o "Empieza en N minutos (HH:MM)." en el resto (`domain.blood:428-434`).
