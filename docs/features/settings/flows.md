---
title: Configuración — flows
owner: TBD
sources:
  - domain.blood
  - main.blood
  - web/assets/js/app.js
  - web/assets/js/store.js
  - web/assets/js/views.js
verified: 74c49c4
status: current
---

# Flows — Configuración

## Guardar el perfil (con vista previa de acento)

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant V as configView
    participant FE as app.js
    participant API as App.Goals.handle
    participant FS as data/goals.json

    opt Cambio de color de acento antes de guardar
        U->>FE: click en accent-pick
        FE->>V: input#accent-input.value = key
        FE->>FE: html[data-accent] = key (vista previa)
    end
    U->>V: submit "Guardar perfil"
    V->>FE: forms['settings-save'] con FormData
    FE->>API: POST /api/settings (Settings completo)
    API->>API: gate PIN x-goals-pin
    alt PIN incorrecto
        API-->>FE: 401 {"error":"pin"}
        FE->>FE: limpia goals.pin y renderPin()
    else json inválido
        API-->>FE: 400 {"error":"json inválido"}
        FE->>U: toast de error
    else ok
        API->>API: d.settings = Settings recibido
        API->>FS: saved_response → write_atomic
        alt no pudo escribir
            API-->>FE: 500 {"error":"no se pudo guardar"}
            FE->>U: toast "no se pudo guardar"
        else guardado
            API-->>FE: 200 AppData
            FE->>FE: state.data = data; applyAccent(); closeModal(); render()
            FE->>U: toast "Perfil guardado"
        end
    end
```

- `forms['settings-save']` reenvía `autostart`, `pin_enabled`, `pin` y `language` desde inputs ocultos (`web/assets/js/views.js:584-587`; `web/assets/js/app.js:477`); el servidor reemplaza el `Settings` completo (`main.blood:520`), no hace merge parcial.
- La vista previa del acento pinta `data-accent` al instante pero solo se persiste al guardar el perfil (`web/assets/js/app.js:424-429`); si se recarga sin guardar, `loadAll` vuelve a aplicar el acento guardado (`web/assets/js/store.js:31-44`).
- `doMutate` bloquea nuevas mutaciones mientras `state.saving` es verdadero (`web/assets/js/app.js:135-136`).

## Activar y desactivar el PIN

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant V as configView
    participant FE as app.js
    participant API as App.Goals.handle
    participant LS as localStorage

    U->>V: activa switch "PIN de acceso"
    V->>FE: change data-change="pin-toggle" (checked=true)
    FE->>FE: revierte el checkbox y abre openPinSetupModal()
    U->>FE: ingresa PIN (4-6 dígitos) y envía
    FE->>LS: state.pin = pin; setItem("goals.pin", pin)
    FE->>API: POST /api/settings {pin_enabled:true, pin, resto igual}
    alt 200
        API-->>FE: AppData con settings.pin_enabled=true
        FE->>U: toast "PIN activado"
    else 401/400/500
        API-->>FE: error
        FE->>FE: doMutate limpia goals.pin y muestra renderPin() ante 401
    end

    U->>V: desactiva switch "PIN de acceso"
    V->>FE: change data-change="pin-toggle" (checked=false)
    FE->>API: POST /api/settings {pin_enabled:false, pin: actual}
    alt 200
        API-->>FE: AppData
        FE->>FE: state.pin = ""; removeItem("goals.pin")
        FE->>U: toast "PIN desactivado"
    else error
        FE->>U: toast de error
    end
```

- El PIN activo se aplica en la siguiente petición a cualquier ruta `/api/*` salvo `/api/health` (`main.blood:497-506`); la comprobación completa está en [auth.md](../../security/auth.md).
- Desactivar el PIN no borra `settings.pin`: lo deja guardado con `pin_enabled: false`, y el gate solo se activa si `pin_enabled && pin` no vacío (`main.blood:499-500`).
- Si el `POST /api/settings` de activación falla por red (no 401), el PIN queda en `localStorage` pero el servidor no lo exige (`web/assets/js/app.js:480-485`; `doMutate` 149).

## Inicio automático con Windows

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant V as configView
    participant FE as app.js
    participant API as App.Goals.handle
    participant SA as set_autostart
    participant W as Startup/Goals.vbs
    participant FS as data/goals.json

    U->>V: cambia switch "Iniciar con Windows"
    V->>FE: change data-change="autostart"
    FE->>API: POST /api/system/autostart {enabled}
    API->>API: gate PIN y decode_body<AutostartPayload>
    API->>SA: set_autostart(enabled)
    alt enabled = true
        SA->>W: write_atomic Goals.vbs (lanza goals.exe oculto)
    else enabled = false
        SA->>W: si existe, rename a Goals.vbs.off
    end
    alt set_autostart = false
        SA-->>API: false
        API-->>FE: 500 {"error":"no se pudo cambiar el inicio automático"}
        FE->>U: toast de error (el switch vuelve a su estado al re-renderizar)
    else ok
        API->>API: settings.autostart = enabled
        API->>FS: saved_response
        API-->>FE: 200 AppData
        FE->>U: toast "Inicio automático activado/desactivado"
    end
```

- `set_autostart(false)` devuelve `true` si `Goals.vbs` no existe (`main.blood:381-382`).
- `Goals.vbs` ejecuta `"<exe_path()>"` oculto (`main.blood:375`); `exe_path()` es `GOALS_EXE` o `${exe_dir()}/goals.exe` (`main.blood:368-370`, `domain.blood:206-214`).
- La ruta de la carpeta Startup usa `APPDATA` con fallback `C:/Users/juans/AppData/Roaming` (`main.blood:364`).

## Exportar e importar respaldo

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant V as configView
    participant FE as app.js
    participant API as App.Goals.handle
    participant FS as data/goals.json

    U->>V: click "Exportar respaldo"
    FE->>API: GET /api/export (x-goals-pin)
    alt 200
        API->>FS: with_mutex encode(AppData) (no persiste)
        API-->>FE: 200 AppData + content-disposition
        FE->>U: descarga blob goals-backup-<YYYY-MM-DD>.json
    else 401 o error
        API-->>FE: 401/error
        FE->>U: toast "No se pudo exportar"
    end

    U->>V: click "Importar respaldo" y elige archivo
    V->>FE: change #import-file
    FE->>FE: file.text() y JSON.parse
    alt JSON inválido o sin settings/habits[]
        FE->>U: toast "El archivo no parece un respaldo de Goals"
    else validación local ok
        FE->>API: POST /api/import (AppData)
        API->>API: gate PIN y decode_body<AppData>
        alt 400/401/500
            API-->>FE: error
            FE->>U: toast de error
        else 200
            API->>FS: d = payload; saved_response → write_atomic
            API-->>FE: 200 AppData importado
            FE->>FE: state.data = data; applyAccent(); render()
            FE->>U: toast "Respaldo importado"
        end
    end
```

- La exportación no escribe en disco: solo serializa el estado en memoria (`main.blood:513-516`); el `content-disposition` del servidor es `goals-backup.json` (línea 515) pero la UI usa su propio nombre con fecha (`web/assets/js/app.js:441-443`).
- La importación reemplaza **todo** el `AppData`, incluidos `settings.pin` y `next_id`, sin merge (`main.blood:613-619`).
- La validación del cliente es mínima: `data.settings` presente y `data.habits` array (`web/assets/js/app.js:544`).

## Open questions

- ¿Debe `POST /api/settings` hacer merge parcial en lugar de reemplazar `Settings` completo?: `TBD (owner: TBD)`.
- ¿Debe desactivar el PIN borrar también `settings.pin`?: `TBD (owner: TBD)`.
- ¿Se espera confirmación antes de importar un respaldo que reemplaza todo el estado?: `TBD (owner: TBD)`.
- ¿Debe `POST /api/import` validar invariantes (IDs únicos, fechas, etc.) además de decodificar el struct?: `TBD (owner: TBD)`.
