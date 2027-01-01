---
title: Configuración — data model
owner: TBD
sources:
  - domain.blood
  - main.blood
  - web/assets/js/app.js
  - web/assets/js/store.js
  - web/assets/js/views.js
  - app/main.blood
verified: 74c49c4
status: current
---

# Data model — Configuración

La configuración persistida del servidor es una única entidad, `Settings`, embebida en `AppData` (`domain.blood:AppData`, 138-154) y persistida en `data/goals.json`. La pantalla también consume `SystemInfo` (calculado por el servidor, no persistido, `main.blood:SystemInfo`, 70-78) y guarda preferencias de UI en `localStorage`.

```mermaid
erDiagram
    APPDATA ||--|| SETTINGS : settings
    SETTINGS {
        string name
        string word
        u64 year
        string accent
        bool autostart
        bool pin_enabled
        string pin
        string language
    }
    SETTINGS_BROWSER {
        string goals_view
        string goals_pin
    }
    SETTINGS ||--o| SETTINGS_BROWSER : "copia opcional en localStorage"
```

## Data dictionary — `Settings` (`domain.blood:9-18`)

| Entity.field | Type | Meaning | Valid values | Default | Written by |
|---|---|---|---|---|---|
| settings.name | `str` | Nombre del usuario: saludo en Hoy y nombre en el sidebar | texto libre; si queda vacío la UI envía `"Kanna"` (`web/assets/js/app.js:476`) | `"Kanna"` (`domain.blood:226`) | `forms['settings-save']` → `POST /api/settings` |
| settings.word | `str` | Palabra del año que muestra Hoy (`web/assets/js/views.js:68`) | texto libre | `"Optimista"` (`domain.blood:227`) | igual |
| settings.year | `u64` | Año que muestran Hoy, Metas y Vision board | la UI restringe `2020..2100` (`views.js:595`); el servidor no valida | `2027` (`domain.blood:228`) | igual |
| settings.accent | `str` | Color de acento aplicado como `data-accent` en `<html>` | `summit`, `lilac`, `gold`, `emerald`, `rose` (`web/assets/js/views.js:577`; reglas en `web/assets/css/tokens.css:75-79`) | `"summit"` (`domain.blood:229`) | `actions['accent-pick']` + `forms['settings-save']` |
| settings.autostart | `bool` | Reflejo del inicio automático; no toca por sí solo la carpeta Startup | `true` / `false` | `false` (`domain.blood:230`) | `POST /api/system/autostart` (`main.blood:624`); `POST /api/settings` lo reenvía desde un hidden (`views.js:584`) |
| settings.pin_enabled | `bool` | Habilita el gate PIN cuando hay `pin` no vacío | `true` / `false` | `false` (`domain.blood:231`) | `forms['pin-set']` (`app.js:484`) y `change` `pin-toggle` desactivar (`app.js:536`) |
| settings.pin | `str` | PIN esperado en `x-goals-pin` | 4 a 6 dígitos según el input `pattern="[0-9]{4,6}"` (`app.js:261`); el servidor no valida formato | `""` (`domain.blood:232`) | `forms['pin-set']`; ver [auth.md](../../security/auth.md) |
| settings.language | `str` | Idioma declarado | cualquier string; la UI fija `es-LA` y nadie lo lee | `"es-LA"` (`domain.blood:233`) | hidden del formulario de perfil (`views.js:587`) |

`default_settings()` (`domain.blood:224-235`) es la semilla que usa `default_data()` (`domain.blood:251`). `empty_data()` (`domain.blood:238-246`) repite los mismos defaults de `Settings` (línea 240) y es la que usa la app nativa al no poder leer el archivo (`app/main.blood:16,26`).

## Data dictionary — `SystemInfo` (respuesta de `GET /api/system`)

Struct en `main.blood:70-78`; se arma en `system_info(state)` (`main.blood:400-403`); no se persiste.

| Campo | Type | Meaning | Origen | Quién lo escribe |
|---|---|---|---|---|
| autostart | `bool` | Copia de `settings.autostart` | `d.settings.autostart` (`main.blood:401`) | lectura |
| version | `str` | Versión del servidor | `const VERSION` (`main.blood:9`) | constante de compilación |
| data_path | `str` | Ruta de `data/goals.json` | `pumpum.domain.data_file()` (`domain.blood:220-222`) | cálculo con `data_home()` (`domain.blood:216-218`) |
| port | `u16` | Puerto HTTP | `const PORT` (`main.blood:8`) | constante |
| public_url | `str` | URL pública de Tailscale que muestra Configuración | `const PUBLIC_URL` (`main.blood:10`) | constante |
| pin_required | `bool` | `settings.pin_enabled && settings.pin.len() > 0` | `main.blood:401` | lectura |

El contrato de `GET /api/system` está en [api/http-api.md](../../api/http-api.md#sistema-y-autostart).

## Preferencias del navegador (`localStorage`)

| Clave | Tipo | Meaning | Valid values | Escrita por | Documentada en |
|---|---|---|---|---|---|
| `goals.view` | `str` | Preferencia de layout forzado | `auto`, `desktop`, `mobile`; si falta se usa `auto` (`web/assets/js/app.js:17`) | `actions['view-pick']` (`web/assets/js/app.js:346`) | este documento |
| `goals.pin` | `str` | PIN recordado para enviarlo como `x-goals-pin` | 4-6 dígitos; se borra ante `401` o al desactivar el PIN (`web/assets/js/app.js:149,537`) | `forms['pin-set']` (`app.js:483`), `renderPin` (`app.js:577`) | [auth.md](../../security/auth.md) |
| `goals.seen` | JSON array de IDs | IDs de notificaciones ya anunciados | últimos 300 IDs | `web/assets/js/app.js:30` | [notifications/data.md](../notifications/data.md) |

Layout: `applyLayout` escribe `data-layout="mobile"` o `"desktop"` en `<html>` (`web/assets/js/app.js:18-22`); en `auto` usa `window.innerWidth <= 900`. Las reglas visuales de móvil cuelgan de `html[data-layout="mobile"]` (`web/assets/css/app.css:543-587`).

> Inferred: `goals.view` no viaja al servidor a propósito: el mismo `data/goals.json` se comparte entre escritorio y celular, y el layout se decide por dispositivo.

## Retention

`Settings` se guarda dentro de `data/goals.json` y se reemplaza completo en cada `POST /api/settings` (`main.blood:520`); no hay historial, versión ni migración de campos. `data/goals.old.json` es el único respaldo automático y solo se crea cuando el JSON no decodifica (`main.blood:load_data`, 288-297). Política de retención: `TBD (owner: TBD)`.

## Open questions

- ¿Debe `settings.year` validarse en el servidor?: `TBD (owner: TBD)`.
- ¿Debe existir migración de `Settings` cuando se agregan o quitan campos? El decodificador JSON actual rechaza el archivo entero y arranca con la semilla si falta un campo (`main.blood:load_data`, 285-299): `TBD (owner: TBD)`.
- ¿Debe `goals.view` recordarse por dispositivo en el servidor (por ejemplo `settings`) o queda local al navegador?: `TBD (owner: TBD)`.
