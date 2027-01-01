---
title: Notificaciones — bandeja, recordatorios y toasts
owner: TBD
sources:
  - domain.blood
  - main.blood
  - main_tests.blood
  - scripts/toast.ps1
  - web/sw.js
  - web/assets/js/app.js
  - web/assets/js/views.js
  - web/assets/js/util.js
  - app/main.blood
verified: 74c49c4
status: current
---

# Notificaciones

Bandeja de avisos dentro de la app (campanita con contador de no leídas), recordatorios automáticos que genera el servidor (diario, eventos del calendario, cierre de mes), avisos de logros al marcar hábitos e hitos, y toasts nativos de Windows. Lo usa el dueño de la app: es monousuario y no hay destinatarios ni suscripciones (`domain.blood:AppData`, 138-154).

Los structs y la lógica pura viven en `domain.blood` (`namespace pumpum.domain`), compartidos con el servidor (`pumpum.main`) y la app nativa (`pumpum.app`); las rutas HTTP, el ticker y el toast de Windows viven en `main.blood`.

Casos de uso (uno por línea):

- Ver la bandeja y el contador de no leídas desde la campanita del sidebar o del encabezado móvil (`web/assets/js/app.js:shell`, 68-107; `bellHtml`, 32-35; `unreadCount`, 31).
- Recibir el recordatorio diario a la hora configurada (`domain.blood:check_due`, 395-415).
- Recibir el aviso de un evento dentro de la anticipación configurada (`domain.blood:check_due`, 417-441).
- Recibir el aviso de cierre de mes el último día desde las 18:00 (`domain.blood:check_due`, 443-451).
- Recibir avisos de logros al completar hábitos (`domain.blood:habit_toggle`, 487-528) o hitos (`domain.blood:milestone_toggle`, 567-587).
- Ver toasts nativos de Windows aunque el navegador esté cerrado (`main.blood:App.Goals.tick`, 439-452; `scripts/toast.ps1`).
- Ver avisos del navegador (Notification API) y probar una notificación desde Configuración (`web/assets/js/app.js:deliverNew`, 39-51; `actions['notif-test']`, 322-335; `actions['notif-permission']`, 336-343).
- Ver la bandeja, marcar notificaciones como leídas, vaciarla y elegir qué avisos se generan (`web/assets/js/views.js:notifyCard`, 687-739; `web/assets/js/app.js:openNotifications`, 275-295; `actions['notif-open'|'notif-read-all'|'notif-clear']`, 302-321).

## Components (C4 level 3)

```mermaid
flowchart TB
    subgraph srv["Servidor Blood (main.blood)"]
        ticker["App.Goals.tick<br/>cada 15 s"]
        due["check_due (domain)<br/>daily / event / reset"]
        push["push_notification (domain)<br/>tope 60"]
        ach["habit_toggle / milestone_toggle<br/>(domain) logros"]
        routes["App.Goals.handle<br/>/api/notifications/*<br/>/api/notify/settings"]
        toastFn["show_windows_toast"]
    end
    subgraph fs["Disco (data/)"]
        json[("data/goals.json<br/>notifications · notify · sent")]
        ps["scripts/toast.ps1"]
    end
    subgraph web["SPA web (web/assets/js)"]
        poll["pollState cada 20 s"]
        deliver["deliverNew"]
        bell["bellHtml / openNotifications"]
        cfg["notifyCard en Configuración"]
        browser["Notification API del navegador"]
    end
    ticker --> due --> push --> json
    ach --> push
    routes --> json
    ticker --> toastFn --> ps
    routes --> toastFn
    poll -->|"GET /api/state"| routes
    poll --> deliver
    deliver --> browser
    bell --> routes
    cfg --> routes
```

| Component | Responsibility | Code |
|---|---|---|
| `App.Goals.tick` | Cada tick (15 s) lee la hora local, corre `check_due` bajo el mutex, persiste si hay novedades y dispara toasts si `notify.system_toasts` | `main.blood:tick` (439-452); `main.blood:main` (`tick_ms: 15_000`, 682) |
| `check_due` | Genera las notificaciones de recordatorio diario, evento próximo y cierre de mes; deduplica con claves en `AppData.sent`, recorta `sent` a 200 y devuelve solo las nuevas | `domain.blood:check_due` (389-457) |
| `push_notification` | Crea la `Notification` con `id = next_id`, `read: false`, la agrega a `notifications` y recorta la bandeja a 60 | `domain.blood:push_notification` (336-345) |
| `already_sent` | Comprueba si una clave de dedupe ya está en `sent` | `domain.blood:already_sent` (347-352) |
| `hhmm_minutes` | Convierte `HH:MM` a minutos; `-1` si la longitud es menor a 5 o `hh > 23` / `mm > 59` | `domain.blood:hhmm_minutes` (354-360) |
| `habit_toggle` / `milestone_toggle` | Al completar hábitos generan logros "Primer paso del día" / "¡Día completo!" con dedupe; al completar un hito generan "Hito completado" | `domain.blood:habit_toggle` (487-528); `domain.blood:milestone_toggle` (567-587) |
| `notification_read` / `notification_clear` | Marcan `read = true` (uno o todos si `id = 0`) y vacían la bandeja | `domain.blood:notification_read` (700-704); `domain.blood:notification_clear` (706-708) |
| `show_windows_toast` | Ejecuta `powershell.exe` con `scripts/toast.ps1 -Title -Body`, timeout 15 s; si falla imprime por `stderr` y no reintenta | `main.blood:show_windows_toast` (339-360); `main.blood:toast_script_path` (334-336) |
| `scripts/toast.ps1` | Toast WinRT (`ToastNotificationManager`), XML escapado y `<audio silent="true"/>`; `exit 1` si falla | `scripts/toast.ps1` (1-12) |
| Rutas `/api/notify/settings`, `/api/notifications/{read,clear,test}` | Validan payload, mutan `notify` o `notifications` y responden `AppData`; `test` además dispara toast Windows | `main.blood:App.Goals.handle` (629-668) |
| `pollState` | Cada 20 s consulta `/api/state`; si cambian `notifications`, llama a `deliverNew` y actualiza la campanita | `web/assets/js/app.js:pollState` (53-62); `boot` (608) |
| `deliverNew` | Por cada notificación no leída que no esté en `goals.seen`: la marca vista y muestra aviso del navegador (`Notification` con permiso `granted`) o, si la pestaña tiene foco, un toast interno | `web/assets/js/app.js:deliverNew` (39-51); `const I` (8-14) |
| `openNotifications` | Modal con la bandeja ordenada por `id` descendente, ícono por `kind`, acciones marcar leídas / vaciar / probar | `web/assets/js/app.js:openNotifications` (275-295) |
| `notifyCard` | Tarjeta de Configuración con los switches de `NotifySettings`, hora, anticipación, estado del permiso del navegador y botón de prueba | `web/assets/js/views.js:notifyCard` (687-739) |
| `forms['notify-save']` | Envía `NotifySettings` completo a `POST /api/notify/settings` | `web/assets/js/app.js` (486-497); `views.js:notifyCard` (698) |

> Inferred: la campanita y el modal existen para un único usuario local; no hay bandeja por usuario ni `read` por dispositivo: el estado leído/no leído es global del `AppData`.

## Depends on / used by

- Lee `AppData.habits` y `habit_logs` (texto del recordatorio diario y logros, `domain.blood:check_due` 400-412 y `habit_toggle` 508-513), `events` (recordatorios de eventos, `domain.blood:check_due` 417-420) y `goals[].milestones` (logros de hitos, `domain.blood:milestone_toggle` 571-581).
- Lo usan los hábitos y las metas para publicar logros (`domain.blood:habit_toggle`, `milestone_toggle`) y la pantalla de Reset consume avisos con `route: "reset"` (`domain.blood:check_due` 443-451).
- La tarjeta de Configuración que edita `NotifySettings` está en [settings](../settings/README.md); el PIN y el gate `x-goals-pin` de estas rutas en [auth.md](../../security/auth.md); los límites y topes (60 notificaciones, 200 claves) en [nfr.md](../../architecture/nfr.md).
- Contratos de las rutas `POST /api/notify/settings`, `/api/notifications/read|clear|test` en [http-api.md](../../api/http-api.md#notificaciones).
- Dependencia externa: `powershell.exe` con WinRT de Windows 10/11 (`scripts/toast.ps1:3-11`), invocado con `${data_home()}/scripts/toast.ps1` (`main.blood:toast_script_path`, 334-336; `domain.blood:data_home`, 216-218). No hay servicio de push remoto.
- El service worker no intercepta `/api/*` (`web/sw.js:17`), así que el polling siempre va a la red.
- La app nativa (`app/main.blood`, `namespace pumpum.app`) comparte los structs vía `pumpum.domain` pero no tiene pantalla ni lógica de notificaciones: no hay referencias a `notify`/`notifications` en `app/main.blood`.

## See also

[Data](data.md) · [States](states.md) · [Flows](flows.md) · [API HTTP](../../api/http-api.md#notificaciones) · [Configuración](../settings/README.md) · [NFR](../../architecture/nfr.md) · [Autenticación](../../security/auth.md)

## Open questions

- Política de retención de la bandeja (hoy se recorta a 60 por descarte del más viejo, `domain.blood:341-343`): `TBD (owner: TBD)`.
- ¿Debe el recordatorio diario dispararse "hasta la hora configurada" (catch-up, `domain.blood:398`) o solo en la ventana exacta?: `TBD (owner: TBD)`.
- ¿El aviso de cierre de mes debe respetar un silencio nocturno o una hora configurable (hoy fija 18:00, `domain.blood:443`, `1080` minutos)?: `TBD (owner: TBD)`.
- ¿Se admite más de un canal nativo además de los toasts de Windows (hoy solo `scripts/toast.ps1`)?: `TBD (owner: TBD)`.
- ¿Debe haber aviso nativo cuando el servidor corre sin sesión de usuario interactiva de Windows?: `TBD (owner: TBD)`.
