---
title: Configuración
owner: TBD
sources:
  - domain.blood
  - main.blood
  - app/main.blood
  - desktop/goals_launcher.blood
verified: 74c49c4
status: current
---

# Configuración

Pantalla `Screen.Config` de la app (`app/main.blood:draw_config`): perfil, comportamiento en Windows, PIN, tema, actualizaciones, acceso por Tailscale, respaldo de datos, idioma y acento. Todo lo que guarda va a `AppData.settings` en `data/goals.json` (`domain.blood:settings_save`) salvo el tema oscuro y el idioma en curso de edición, que viven en el `Model`.

Casos de uso (uno por línea):

- Editar nombre, palabra del año y año, y guardarlos (`Msg.CfgName/CfgWord/CfgYear/CfgSaveProfile` → `settings_save`).
- Iniciar con Windows (`Msg.CfgAutostart` → `domain.autostart_apply`), activar PIN (`Msg.CfgPinToggle` + campo `Msg.CfgPin`) y cambiar a tema oscuro (`Msg.CfgDarkToggle`).
- Buscar e instalar actualizaciones (`Msg.CfgUpdateCheck`, `Msg.CfgUpdateInstall`); ver [Actualizaciones](../updates/README.md).
- Copiar la URL pública de Tailscale o probar la API (`Msg.CfgCopyLink`, `Msg.CfgOpenLink` → `domain.public_url`, abre `/api/health`).
- Exportar e importar el respaldo (`Msg.CfgExport`, `Msg.CfgImport` → `domain.export_backup` / `import_backup`, archivo `data/goals.export.json`).
- Cambiar el idioma (ciclo) y el acento entre los 5 swatches (`Msg.CfgLangCycle`, `Msg.CfgAccent`).

## Components (C4 level 3)

```mermaid
flowchart TB
    subgraph app["App nativa (app/main.blood)"]
        cfg["draw_config<br/>cards: Tu perfil · Inicio y segundo plano · Actualizaciones · API por Tailscale · Datos y respaldo · idioma · acentos"]
        theme["make_theme(dark, accent) / pal_acc"]
        msg["Msg: Cfg* · ToggleTheme"]
    end
    subgraph dom["Dominio Blood (domain.blood)"]
        st["settings_save · accent_key/ACCENTS · language_label/next_language"]
        sys["autostart_apply · public_url · export_backup/import_backup"]
        upd["check_update · install_update_restarting"]
    end
    store[("data/goals.json<br/>AppData.settings")]
    cfg --> msg --> st --> store
    msg --> sys
    msg --> upd
    msg --> theme
```

| Component | Responsibility | Code |
|---|---|---|
| Card "Tu perfil" | Nombre, palabra del año y año; botón Guardar (recorta espacios; nombre/palabra vacíos conservan el valor anterior; el año sólo se toma si parsea entre 2000 y 9999) | `app/main.blood:draw_config`, `on` (`CfgSaveProfile`) |
| Card "Inicio y segundo plano" | Switches "Iniciar con Windows", "PIN de acceso" (con campo de PIN si está activo) y "Tema oscuro" | `app/main.blood:cfg_switch_row`, `on` (`CfgAutostart`, `CfgPinToggle`, `CfgPin`, `CfgDarkToggle`) |
| Card "Actualizaciones" | Versión actual, botón "Buscar actualización", estado y botón "Instalar actualización" | `app/main.blood:draw_config`; ver [Actualizaciones](../updates/README.md) |
| Card "API por Tailscale" | Muestra la URL pública y botones Copiar link / Probar API (`/api/health`); el servidor no sirve UI | `app/main.blood:cfg_link_box`, `domain.blood:public_url` |
| Card "Datos y respaldo" | Exportar / Importar respaldo a `data/goals.export.json` | `app/main.blood:draw_config`, `domain.blood:export_backup`, `import_backup` |
| Idioma y acentos | Selector de idioma que cicla `es-LA → es-ES → en-US` y 5 swatches de acento que rehacen el tema | `app/main.blood:cfg_select`, `accent_swatch`, `domain.blood:language_label`, `next_language`, `ACCENTS`, `accent_key` |
| `autostart_apply` | Escribe o renombra `Goals.vbs` en la carpeta Startup (`GOALS_EXE` o `exe_dir()/goals.exe`) | `domain.blood:autostart_apply` |

## Depends on / used by

- Campos persistidos y sus defaults: [Datos](data.md) y [../../operations/config.md](../../operations/config.md).
- Variables de entorno que afectan la pantalla (`GOALS_PUBLIC_URL`, `GOALS_EXE`, `GOALS_HOME`, `GOALS_BIND`): [../../operations/config.md](../../operations/config.md).
- El PIN es un gate de la API: ver [../../security/auth.md](../../security/auth.md).

## Findings

- **El PIN no protege la app**: activar el PIN sólo restringe las rutas `/api/*`; la app nativa sigue abriendo `data/goals.json` directo.
- **El switch de PIN no exige un PIN cargado**: se puede activar con `pin` vacío; en ese caso la API no pide header porque el gate exige `pin.len() > 0`.
- **`language` no traduce la UI**: se guarda y se muestra su etiqueta, pero los textos de la app están fijos en español.
- **El tema oscuro no se persiste**: `CfgDarkToggle` cambia `s.theme` en memoria; al reabrir la app vuelve al tema claro salvo `GOALS_PORA_DARK`.
- **El autostart apunta a `goals.exe`**: `autostart_apply` registra la API, no la app nativa; al encender la PC arranca la API en segundo plano.
- **"Probar API" abre `/api/health` en el navegador del sistema**: es la única acción de la app que abre un navegador; la URL base devuelve `404` JSON porque no hay UI web.

## See also

[Datos](data.md) · [Flujos](flows.md) · [Configuración de entorno](../../operations/config.md) · [Actualizaciones](../updates/README.md) · [Autenticación](../../security/auth.md)

## Open questions

- ¿Debe el tema oscuro persistirse en `AppData.settings`? `TBD (owner: TBD)`
- ¿Debe el autostart registrar `GoalsApp.exe` en vez de `goals.exe`? `TBD (owner: TBD)`
- ¿Debe `language` traducir la UI o eliminarse del struct? `TBD (owner: TBD)`
- ¿Debe la pantalla permitir editar `daily_time` y `events_lead` de los recordatorios? `TBD (owner: TBD)`
