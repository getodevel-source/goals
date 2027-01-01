---
title: Reset — flows
owner: TBD
sources:
  - domain.blood
  - main.blood
  - web/assets/js/views.js
  - web/assets/js/store.js
  - web/assets/js/app.js
verified: 74c49c4
status: current
---

# Flows

## Guardar el Reset del mes

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant FE as SPA (resetView + app.js)
    participant API as App.Goals.handle
    participant DB as data/goals.json

    U->>FE: completa worked, letting_go, intention, mood, diary y pulsa Guardar reset
    FE->>FE: forms['reset-save'] arma payload con month oculto y '' por campos vacios
    FE->>API: POST /api/reset/save (x-goals-pin si existe)
    alt PIN activo y header incorrecto
        API-->>FE: 401 {"error":"pin"}
        FE->>U: limpia goals.pin y muestra pantalla de PIN
    else JSON que no decodifica como ResetSave
        API-->>FE: 400 {"error":"json inválido"}
        FE->>U: toast de error
    else cuerpo válido
        API->>API: with_mutex -> pumpum.domain.reset_save (upsert por month)
        API->>DB: persist_encoded (write_atomic del AppData completo)
        alt no se pudo escribir
            API-->>FE: 500 {"error":"no se pudo guardar"}
            FE->>U: toast de error
        else persistió
            API-->>FE: 200 AppData
            FE->>FE: reemplaza state.data y re-renderiza
            FE->>U: toast "Reset guardado"
        end
    end
```

Idempotencia y fallos, según el código:

- El upsert por `month` hace que guardar dos veces seguidas el mismo mes no duplique el registro (`domain.blood:reset_save`, 638-653; `main_tests.blood`, 103-123; forma `data-form="reset-save"` en `web/assets/js/views.js`, 349).
- La UI no permite edición concurrente: `doMutate` ignora el envío si ya hay un guardado en curso (`if (state.saving) return;`, `web/assets/js/app.js:136`) y bloquea el doble clic hasta que la petición resuelve (`web/assets/js/app.js:135-152`).
- Ante `401`, `doMutate` borra el PIN de `localStorage` y vuelve a la pantalla de PIN (`web/assets/js/app.js:149`).
- El `400` con `"json inválido"` lo produce `decode_body` (`main.blood:326-331`) cuando el cuerpo no decodifica como `pumpum.domain.ResetSave` (`main.blood:585-587`); el `500` lo produce `saved_response` (`main.blood:391-398`) cuando `persist_encoded` falla (`main.blood:307-316`).
- El gate de PIN está en `handle` para toda ruta distinta de `ROUTE_HEALTH` (`main.blood:497-506`).
- El payload de la ruta y los códigos están en [la API HTTP](../../api/http-api.md#reset); los errores comunes en [errors.md](../../operations/errors.md).

## Recordatorio de cierre de mes

```mermaid
sequenceDiagram
    autonumber
    participant T as Ticker (cada 15 s)
    participant API as main.blood (tick)
    participant DB as data/goals.json
    participant W as scripts/toast.ps1
    participant FE as SPA (polling 20 s)

    T->>API: tick()
    API->>API: pumpum.domain.local_today_hm() -> today, hm
    API->>API: pumpum.domain.check_due(mut d, today, hm)
    alt reset_enabled y último día del mes y hm >= 18:00 y sin clave reset:YYYY-MM
        API->>API: agrega clave a sent y push_notification kind="reset", route="reset"
        API->>DB: persist_encoded (solo si hay novedades)
        alt notify.system_toasts activo
            API->>W: powershell.exe -File toast.ps1 (título y cuerpo)
        end
    else fuera de ventana o ya avisado
        API-->>T: sin novedades, no persiste
    end
    FE->>API: GET /api/state (cada 20 s)
    API-->>FE: AppData con la notificación nueva
    FE->>FE: deliverNew muestra aviso en el navegador y actualiza la campanita
    FE->>API: POST /api/notifications/read al tocar el aviso
    FE->>FE: navega a #/reset (route de la notificación)
```

- La condición exacta del aviso está en `domain.blood:check_due` (443-451): `now_min >= 1080`, `is_last_day_of_month(today)` y `!already_sent(d, "reset:${mk}")`, con `mk = month_key_of(today)` (`domain.blood:362-364`).
- El texto del cuerpo usa `month_name_of(mk)` (`domain.blood:month_name_of`, 366-372): `"Cerrá <mes> con tu Reset: qué funcionó, qué soltás y tu intención."` (`domain.blood:448`).
- `tick()` llama a `pumpum.domain.check_due` (`main.blood:442`) y solo persiste cuando devolvió notificaciones nuevas (`main.blood:tick`, 443-444); los toasts de Windows se disparan solo si `notify.system_toasts` está activo (`main.blood:tick`, 445-450).
- El envío del toast es best-effort: si PowerShell falla, se escribe en `stderr` y el tick continúa (`main.blood:show_windows_toast`, 339-360; `eprintln` en 355).
- El polling del frontend corre cada 20 s (`web/assets/js/app.js:608`), muestra las notificaciones nuevas con `deliverNew` (`web/assets/js/app.js:39-52`) y al tocar una notificación marca leída y navega a la ruta (`web/assets/js/app.js:302-309`).
- El test `el reset mensual avisa el último día a partir de las 18:00` cubre la ventana horaria, el dedupe y el bisiesto (`main_tests.blood`, 187-211).
