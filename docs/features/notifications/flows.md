---
title: Notificaciones — flows
owner: TBD
sources:
  - domain.blood
  - main.blood
  - main_tests.blood
  - scripts/toast.ps1
  - web/assets/js/app.js
verified: 74c49c4
status: current
---

# Flows — Notificaciones

## Tick de recordatorios (Ticker cada 15 s)

```mermaid
sequenceDiagram
    autonumber
    participant S as Servidor http.serve_with
    participant T as App.Goals.tick
    participant D as check_due (domain)
    participant FS as data/goals.json
    participant PS as powershell + toast.ps1

    S->>T: tick cada 15 s (tick_ms 15_000)
    T->>T: local_today_hm()
    alt fecha u hora local inválida
        T-->>S: return (nada)
    else hay fecha y hora
        T->>D: with_mutex(check_due(d, today, hm) + encode)
        D->>D: daily / event / reset con already_sent
        D-->>T: (fresh, json)
        alt fresh no vacío
            T->>FS: persist_encoded(json)
            T->>T: lee notify.system_toasts
            alt system_toasts = true
                loop por cada notificación nueva
                    T->>PS: show_windows_toast(title, body)
                    alt toast ok
                        PS-->>T: exit (timeout 15 s)
                    else falla o timeout
                        T->>T: eprintln("Goals: no se pudo mostrar la notificación de Windows")
                    end
                end
            end
        end
    end
```

Notas de código:

- La mutación y la serialización del JSON ocurren en la misma sección bajo el mutex (`main.blood:442`); la persistencia se hace fuera del mutex y su resultado se ignora (`let _ = persist_encoded(json)`, `main.blood:444`).
- No hay reintento: si el toast falla, se registra en `stderr` (`main.blood:355`) y el siguiente tick evaluará `check_due` de nuevo, pero la clave ya quedó en `sent` y la notificación en la bandeja (`domain.blood:399,427,447`).
- El toast de Windows no pasa por el gate de PIN: lo dispara el propio servidor (`main.blood:445-449`).
- Los tests de este flujo son `main_tests.blood:139` (recordatorio diario), `163` (eventos) y `187` (reset mensual).

## Logro al marcar un hábito

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant FE as app.js
    participant API as App.Goals.handle
    participant H as habit_toggle (domain)
    participant FS as data/goals.json

    U->>FE: click en círculo de hábito
    FE->>API: POST /api/habits/toggle {habit_id, date}
    API->>API: gate PIN (x-goals-pin) y decode_body
    API->>H: with_mutex(habit_toggle)
    H->>H: invierte done del log (o lo crea done=true)
    alt now_done y notify.achievements_enabled
        H->>H: cuenta done del día y total de hábitos
        alt done == total y total > 0
            H->>H: clave allhabits:<date> si no está en sent → push_notification
        else done == 1
            H->>H: clave firsthabit:<date> si no está en sent → push_notification
        end
    end
    H-->>API: AppData mutado
    API->>FS: saved_response → write_atomic
    API-->>FE: 200 AppData
    FE->>FE: doMutate: deliverNew(notifications), render, toast
    alt Notification.permission = granted
        FE->>U: aviso del navegador (title, body)
    else ventana con foco
        FE->>U: toast interno (title · body)
    else 401 PIN
        FE->>FE: limpia goals.pin y renderPin
    end
```

- La ruta de cambio de hito (`POST /api/goals/milestone/toggle`) sigue el mismo camino vía `milestone_toggle` (`domain.blood:567-587`), pero sin dedupe en `sent` (ver [states](states.md#findings)).
- El logro solo se evalúa al quedar `now_done` verdadero; desmarcar no revoca la notificación (`domain.blood:487-528`).
- La ruta `/api/habits/toggle` invoca `habit_toggle` dentro del mutex y responde `saved_response` (`main.blood:553-556`); el 401 del gate PIN está en `main.blood:497-506` y lo trata `doMutate` (`web/assets/js/app.js:135-151`).

## Aviso en el navegador durante el polling de 20 s

```mermaid
sequenceDiagram
    autonumber
    participant P as pollState (setInterval 20 s)
    participant API as GET /api/state
    participant N as deliverNew
    participant B as Notification API
    participant U as Usuario

    P->>API: api('/api/state') con x-goals-pin
    alt 200
        API-->>P: AppData
        P->>P: compara JSON de notifications con state.data
        alt cambió notifications
            P->>N: deliverNew(data.notifications)
            loop cada notificación con read=false y id ∉ goals.seen
                N->>N: seen.add(id)
                alt Notification.permission = granted
                    N->>B: new Notification(title, body)
                    B-->>U: aviso del sistema
                else document.hasFocus()
                    N->>U: toast interno (máx. 90 caracteres)
                end
            end
            N->>N: saveSeen() → localStorage goals.seen (últimos 300 IDs)
        end
        P->>P: updateBell() (campanita y contador)
    else error de red o PIN 401
        P-->>P: catch: se ignora, reintenta en el próximo tick
    end
```

- El polling solo llama a `deliverNew` si cambió el JSON de `notifications` (`web/assets/js/app.js:57-60`).
- En la carga inicial, `afterLoad` precarga `goals.seen` con los IDs existentes; lo que ya estaba en la bandeja no se anuncia (`web/assets/js/app.js:597-599`).
- Si el navegador no tiene permiso `granted` y la pestaña no tiene foco, la notificación no se anuncia: solo queda en la bandeja y en el contador. Si `new Notification(...)` lanza un error, `deliverNew` cae a un toast interno (`web/assets/js/app.js:45-46`).

## Probar notificación y abrir/marcar leída

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant FE as app.js
    participant API as App.Goals.handle
    participant FS as data/goals.json
    participant W as show_windows_toast

    U->>FE: botón "Probar notificación" (Configuración o bandeja)
    FE->>API: POST /api/notifications/test {}
    API->>API: gate PIN y decode_body<EmptyPayload>
    API->>API: push_notification(kind="test", route="hoy")
    API->>FS: saved_response → AppData
    alt notify.system_toasts = true
        API->>W: show_windows_toast("Notificación de prueba", ...)
    end
    API-->>FE: 200 AppData
    FE->>FE: seen.add(último id) y saveSeen
    alt permiso granted
        FE->>U: Notification del navegador
    else
        FE->>U: toast interno "Notificación de prueba enviada"
    end

    U->>FE: click en un ítem de la bandeja (notif-open)
    FE->>API: POST /api/notifications/read {id}
    alt 200
        API->>FS: marca read=true en esa notificación
        API-->>FE: AppData
        FE->>FE: closeModal y navega al hash de n.route
    else 401 (PIN incorrecto)
        FE-->>FE: catch vacío: el modal se cierra y navega igual
    end
```

- "Marcar todas leídas" llama a `POST /api/notifications/read` con `{ id: 0 }`; "Vaciar" llama a `POST /api/notifications/clear` con `{}`; ambos muestran toast de error si la API falla (`web/assets/js/app.js:310-321`).
- A diferencia de `doMutate`, `notif-open` no limpia el PIN ni muestra la pantalla de PIN ante un `401`: el `catch` está vacío (`web/assets/js/app.js:304-306`). Es el único camino de notificaciones que ignora el error.

## Open questions

- ¿Debe `notif-open` tratar el `401` como `doMutate` (limpiar PIN y mostrar pantalla de PIN)?: `TBD (owner: TBD)`.
- ¿Debe `App.Goals.tick` reintentar el toast o registrar el fallo en otro lugar que `stderr`?: `TBD (owner: TBD)`.
- ¿Qué pasa si el usuario marca leída una notificación mientras el polling trae un estado anterior? El código no ordena por versión, sobrescribe `state.data` con la respuesta (`web/assets/js/app.js:56-58`): `TBD (owner: TBD)`.
