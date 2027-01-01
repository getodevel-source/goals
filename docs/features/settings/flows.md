---
title: Configuración — flujos
owner: TBD
sources:
  - domain.blood
  - main.blood
  - app/main.blood
verified: 74c49c4
status: current
---

# Flows

## Guardar el perfil

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant APP as GoalsApp.exe (draw_config → on)
    participant DOM as domain.blood
    participant DB as data/goals.json

    U->>APP: edita nombre / palabra / año y pulsa Guardar (Msg.CfgSaveProfile)
    APP->>APP: recorta espacios; nombre/palabra vacíos conservan el valor anterior; el año sólo se toma si parsea entre 2000 y 9999
    APP->>DOM: settings_save(Settings con los campos del Model + pin recortado)
    APP->>DB: save_data()
    APP->>U: cfg_msg "Perfil guardado" y header actualizado
```

- El `Settings` que se guarda se arma con los campos que la app ya tiene en el `Model` (accent, autostart, pin_enabled, language) para no perder los que esta tarjeta no edita.
- El campo de PIN guarda en cada cambio (`Msg.CfgPin` → `settings_save` + `save_data`), no sólo al pulsar Guardar.
- La misma escritura está disponible por HTTP: `POST /api/settings` con el `Settings` completo.

## Inicio automático, PIN y tema

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant APP as GoalsApp.exe (on)
    participant DOM as domain.blood
    participant WIN as Windows (Startup)

    U->>APP: switch "Iniciar con Windows" (Msg.CfgAutostart)
    APP->>DOM: autostart_apply(!autostart)
    alt ok
        DOM->>WIN: escribe (o renombra a .off) Goals.vbs
        APP->>APP: settings.autostart = nuevo valor
        APP->>APP: save_data() + cfg_msg "Inicio con Windows activado/desactivado"
    else falla
        APP->>U: cfg_msg "No se pudo cambiar el inicio automático"
    end

    U->>APP: switch "PIN de acceso" (Msg.CfgPinToggle)
    APP->>APP: settings.pin_enabled = !pin_enabled; save_data()
    APP->>U: cfg_msg "PIN activado"/"PIN desactivado"; el campo de PIN queda visible sólo con el switch activo

    U->>APP: switch "Tema oscuro" (Msg.CfgDarkToggle)
    APP->>APP: make_theme(!is_dark, accent) — sólo en memoria
```

- El PIN es un gate de la API (`x-goals-pin`); la app no lo pide al abrir. Ver [../../security/auth.md](../../security/auth.md).
- El tema oscuro no se persiste: se pierde al cerrar la app (salvo `GOALS_PORA_DARK`).

## Exportar e importar respaldo

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant APP as GoalsApp.exe (on)
    participant DOM as domain.blood
    participant FS as data/goals.export.json

    U->>APP: "Exportar respaldo" (Msg.CfgExport)
    APP->>DOM: export_backup(s.data)
    alt ok
        DOM->>FS: write_atomic del AppData completo
        APP->>U: cfg_msg "Respaldo exportado en data/goals.export.json"
    else falla
        APP->>U: cfg_msg "No se pudo exportar el respaldo"
    end

    U->>APP: "Importar respaldo" (Msg.CfgImport)
    APP->>DOM: import_backup()
    alt archivo válido
        DOM-->>APP: Some(AppData)
        APP->>APP: reemplaza s.data y save_data()
        APP->>U: cfg_msg "Respaldo importado"
    else falta o no decodifica
        DOM-->>APP: None
        APP->>U: cfg_msg "No hay un respaldo válido en data/goals.export.json"
    end
```

- El respaldo de la app es un archivo fijo (`data/goals.export.json`); no abre diálogo de archivos.
- Por HTTP el respaldo es otro: `GET /api/export` devuelve el `AppData` como descarga y `POST /api/import` lo reemplaza. Ver [la API HTTP](../../api/http-api.md).

## Idioma, acento y link de Tailscale

| Acción | Efecto | Code |
|---|---|---|
| `Msg.CfgLangCycle` | `language = next_language(language)` y guarda | `app/main.blood:on`, `domain.blood:next_language` |
| `Msg.CfgAccent(tone)` | `settings.accent = tone`, rehace el tema (`make_theme`) y guarda | `app/main.blood:on`, `domain.blood:accent_key` |
| `Msg.CfgCopyLink` | Copia `public_url()` al portapapeles; muestra `Link copiado al portapapeles` o `No se pudo copiar el link` | `app/main.blood:on` |
| `Msg.CfgOpenLink` | Abre `${public_url()}/api/health` en el navegador del sistema; muestra `API abierta en el navegador (/api/health)` o `No se pudo abrir el link` | `app/main.blood:on` |

## Open questions

- ¿Debe la importación pedir confirmación antes de reemplazar los datos actuales? `TBD (owner: TBD)`
- ¿Debe la app permitir elegir el archivo de respaldo en vez de usar una ruta fija? `TBD (owner: TBD)`
- ¿Debe persistirse el tema oscuro? `TBD (owner: TBD)`
