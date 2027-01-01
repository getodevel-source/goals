---
title: Configuración — modelo de datos
owner: TBD
sources:
  - domain.blood
  - main.blood
  - app/main.blood
verified: 74c49c4
status: current
---

# Data model

## `Settings` (`AppData.settings`)

Struct en `domain.blood:Settings`; defaults en `default_settings()`. Se persiste en `data/goals.json`; lo escriben la app (`settings_save`) y la API (`POST /api/settings`, que reemplaza el struct completo).

| Campo | Tipo | Default | Efecto en la app | Escrito por |
|---|---|---|---|---|
| `name` | `str` | `""` | Saludo de Hoy (fallback "Buenas tardes") y nombre del sidebar ("Tu perfil" si está vacío); inicial del avatar (`initial_of`, `"?"` si está vacío) | `CfgSaveProfile` |
| `word` | `str` | `""` | "Tu palabra para {year}"; vacío muestra la invitación a configurarlo | `CfgSaveProfile` |
| `year` | `u64` | `2027` | Año mostrado en Hoy, Metas y Visión | `CfgSaveProfile` |
| `accent` | `str` | `"summit"` | Acento del tema vía `accent_key` (normaliza `summit` → `violet`, desconocido → `violet`) | `CfgAccent` |
| `autostart` | `bool` | `false` | Refleja `Goals.vbs`; se aplica con `autostart_apply` | `CfgAutostart` |
| `pin_enabled` | `bool` | `false` | Activa el gate PIN de la API | `CfgPinToggle` |
| `pin` | `str` | `""` | PIN esperado en `x-goals-pin` | `CfgPin` + `CfgSaveProfile` |
| `language` | `str` | `"es-LA"` | Etiqueta (`language_label`) y ciclo (`next_language`); no traduce la UI | `CfgLangCycle` |

## Otros datos que toca la pantalla

| Dato | Dónde vive | Escrito por | Nota |
|---|---|---|---|
| `NotifySettings` | `AppData.notify` | switches de Notificaciones / `POST /api/notify/settings` | ver [Notificaciones — datos](../notifications/data.md) |
| Respaldo | `<home>/data/goals.export.json` | `export_backup(data)` | copia completa del `AppData`; `import_backup()` lo lee y valida |
| `Goals.vbs` | `%APPDATA%/Microsoft/Windows/Start Menu/Programs/Startup/Goals.vbs` | `autostart_apply(true)` (renombra a `.off` al desactivar) | lanza `GOALS_EXE` o `exe_dir()/goals.exe` oculto |
| URL pública | - | `public_url()` = `GOALS_PUBLIC_URL` o `https://geto-1.taile47ce8.ts.net:8444` | la muestra la card API por Tailscale |
| Tema oscuro | `Model.theme` (memoria) | `CfgDarkToggle` | no se persiste |
| Versión | `domain.blood:APP_VERSION` | — | chip de versión y comparación de actualizaciones |

## Reglas observadas en código

- `accent_key` normaliza el acento; `ACCENTS = ["violet", "lilac", "gold", "green", "rose"]` define los swatches.
- `initial_of(name)` toma la primera letra no blanca en mayúscula y devuelve `"?"` si no hay nombre.
- `settings_save` reemplaza el struct completo: la app arma el `Settings` nuevo con los campos del `Model` para no perder los que no edita.
- `autostart_apply(false)` renombra `Goals.vbs` a `Goals.vbs.off`; si no existe, devuelve `true`.
- `export_backup` escribe con `write_atomic`; `import_backup` devuelve `None` si el archivo falta o no decodifica como `AppData` (la app muestra el error y no toca los datos).

## Open questions

- ¿Debe persistirse el tema oscuro? `TBD (owner: TBD)`
- ¿Debe `import_backup` guardar una copia del `goals.json` anterior antes de reemplazarlo? `TBD (owner: TBD)`
- ¿Debe `language` traducir la UI? `TBD (owner: TBD)`
