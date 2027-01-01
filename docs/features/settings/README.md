---
title: Configuración — perfil, acceso y respaldo
owner: TBD
sources:
  - domain.blood
  - main.blood
  - web/assets/js/app.js
  - web/assets/js/store.js
  - web/assets/js/views.js
  - web/assets/css/tokens.css
  - web/assets/css/app.css
  - app/main.blood
verified: 74c49c4
status: current
---

# Configuración

Pantalla `#/config` de la SPA: perfil (nombre, palabra del año, año), color de acento, vista de la app (automática / escritorio / móvil), PIN opcional, inicio automático con Windows, export/import del respaldo, tarjeta de notificaciones y tarjeta de actualizaciones. La usa el dueño de la app; los ajustes viven en `AppData.settings` (`domain.blood:Settings`, 9-18) y dos preferencias de presentación viven solo en `localStorage`.

Casos de uso (uno por línea):

- Editar nombre, palabra del año, año y color de acento y guardar el perfil (`web/assets/js/views.js:configView`, 572-668; `forms['settings-save']`, `web/assets/js/app.js:473-479`).
- Forzar la vista escritorio o móvil (`actions['view-pick']`, `web/assets/js/app.js:344-351`).
- Activar o desactivar el PIN de acceso (`change` `data-change="pin-toggle"` en `web/assets/js/app.js:532-538`, `forms['pin-set']` 480-485).
- Activar o desactivar el inicio automático con Windows (`change` `data-change="autostart"`, `web/assets/js/app.js:530-531`).
- Exportar el respaldo JSON e importarlo desde un archivo (`actions['export']` 434-447, `actions['import']` 448, `change` `#import-file` 539-548).
- Ver la URL pública y copiarla (`actions['copy-url']`, `web/assets/js/app.js:430-433`).
- Configurar notificaciones y actualizaciones desde sus tarjetas incrustadas (ver [notifications](../notifications/README.md) y [updates](../updates/README.md)).

## Components (C4 level 3)

```mermaid
flowchart TB
    subgraph web["SPA web (web/assets/js)"]
        cfg["configView<br/>tarjetas y formularios"]
        save["forms['settings-save']<br/>forms['pin-set']"]
        changes["change: autostart · pin-toggle · import-file"]
        acts["actions: view-pick · accent-pick<br/>copy-url · export · import"]
        pin["renderPin (pantalla de PIN)"]
        accent["store.applyAccent<br/>html[data-accent]"]
        layout["applyLayout<br/>html[data-layout]"]
    end
    subgraph srv["Servidor Blood (main.blood)"]
        gate["App.Goals.handle<br/>gate PIN x-goals-pin"]
        rCfg["ROUTE_SETTINGS<br/>ROUTE_SYSTEM"]
        rAuto["ROUTE_AUTOSTART<br/>set_autostart"]
        rData["ROUTE_EXPORT<br/>ROUTE_IMPORT"]
        saved["saved_response"]
    end
    json[("data/goals.json")]
    vbs[("Startup/Goals.vbs")]
    ls[("localStorage<br/>goals.view · goals.pin")]

    cfg --> save -->|"POST /api/settings"| gate --> rCfg --> saved --> json
    changes -->|"POST /api/system/autostart"| gate --> rAuto --> vbs
    rAuto --> saved
    changes -->|"POST /api/import"| gate --> rData --> saved
    acts -->|"GET /api/export"| gate --> rData
    acts -->|"POST /api/settings"| gate
    save --> accent
    acts --> layout --> ls
    pin -->|"loadAll con PIN"| gate
```

| Component | Responsibility | Code |
|---|---|---|
| `configView` | Renderiza todas las tarjetas de Configuración e incrusta `notifyCard` y `updateCard` | `web/assets/js/views.js:configView` (572-668) |
| `forms['settings-save']` | Envía `Settings` completo a `POST /api/settings`; reenvía `autostart`, `pin_enabled`, `pin` y `language` desde campos ocultos | `web/assets/js/app.js` (473-479); `web/assets/js/views.js` (584-587) |
| `forms['pin-set']` | Guarda el PIN en `state.pin` y `localStorage` (`goals.pin`) y activa `pin_enabled` por `POST /api/settings` | `web/assets/js/app.js` (480-485); modal en `openPinSetupModal` (258-265) |
| `actions['view-pick']` | Escribe `goals.view` en `localStorage`, reaplica el layout y re-renderiza | `web/assets/js/app.js` (344-351) |
| `actions['accent-pick']` | Actualiza el input oculto `accent-input`, marca el botón activo y aplica `data-accent` al `<html>` como vista previa; se persiste al guardar el perfil | `web/assets/js/app.js` (424-429); `web/assets/js/views.js` (597-600) |
| `actions['copy-url']` | Copia `state.system.public_url` (o `location.origin`) al portapapeles | `web/assets/js/app.js` (430-433) |
| `actions['export']` | `fetch('/api/export')` con `x-goals-pin`, descarga un blob `goals-backup-<fecha>.json` | `web/assets/js/app.js` (434-447) |
| `change` `autostart` / `pin-toggle` / `import-file` | Toggle de inicio automático, activación/desactivación de PIN y lectura del archivo de respaldo | `web/assets/js/app.js` (528-549) |
| `renderPin` | Pantalla de PIN cuando la API responde `401`; guarda el PIN en `localStorage` al acertar | `web/assets/js/app.js` (558-588); `boot` (603-615); `doMutate` (149) |
| `store.applyAccent` | Fija `data-accent` en `<html>` desde `state.data.settings.accent` | `web/assets/js/store.js:applyAccent` (41-44) |
| `applyLayout` / `viewPref` | Decide `html[data-layout]` = `desktop` o `mobile` según `goals.view` y el ancho de ventana (≤ 900 px en `auto`); reacciona a `resize` con 120 ms de debounce | `web/assets/js/app.js` (17-25) |
| `App.Goals.handle` (gate PIN) | Si `pin_enabled && pin` no vacío, exige `x-goals-pin` en toda ruta salvo `/api/health`; si no coincide responde `401 {"error":"pin"}` | `main.blood:handle` (497-506) |
| `ROUTE_SETTINGS` | Decodifica `Settings` y reemplaza `d.settings` completo | `main.blood:handle` (518-524) |
| `ROUTE_SYSTEM` → `system_info` | Devuelve `SystemInfo` (`autostart`, `version`, `data_path`, `port`, `public_url`, `pin_required`) | `main.blood:system_info` (400-403); `main.blood:handle` (517) |
| `ROUTE_AUTOSTART` → `set_autostart` | Crea `Goals.vbs` en la carpeta Startup o la renombra a `.off`, actualiza `settings.autostart` y persiste | `main.blood:set_autostart` (372-388); `startup_vbs_path` (363-366); `main.blood:handle` (620-628) |
| `ROUTE_EXPORT` / `ROUTE_IMPORT` | Devuelven el `AppData` con `content-disposition` / reemplazan todo el estado en memoria y persisten | `main.blood:handle` (513-516, 613-619) |

> Inferred: la tarjeta "Acceso desde el celular" existe para mostrar la URL de Tailscale que configura el operador fuera de la app; el servidor solo expone la constante `PUBLIC_URL` (`main.blood:10`).

## Depends on / used by

- Lee `state.system` (`GET /api/system`) al cargar con `loadAll` (`web/assets/js/store.js:loadAll`, 31-35).
- Los tokens de acento por valor de `data-accent` (`summit`, `lilac`, `gold`, `emerald`, `rose`) están en `web/assets/css/tokens.css` (75-79); las reglas de layout móvil en `web/assets/css/app.css` (543 en adelante).
- Variables de entorno y constantes que afectan esta pantalla (`GOALS_HOME`, `GOALS_EXE`, `APPDATA`, `PUBLIC_URL`, `VERSION`, `PORT`): [operations/config.md](../../operations/config.md).
- El PIN y el permiso que otorga: [security/auth.md](../../security/auth.md). Los contratos de `POST /api/settings`, `GET /api/system`, `POST /api/system/autostart`, `GET /api/export`, `POST /api/import` y `GET /api/state`: [api/http-api.md](../../api/http-api.md).
- La tarjeta de notificaciones se documenta en [notifications](../notifications/README.md); la de actualizaciones en [updates](../updates/README.md).
- `POST /api/settings` no ejecuta `set_autostart`; el único camino que toca la carpeta Startup es `POST /api/system/autostart` (`main.blood:620-625`).
- La app nativa (`app/main.blood`) lee `settings.name`, `settings.word` y `settings.year` del mismo `pumpum.domain.AppData` (`app/main.blood:555,577-579,627`).

## Findings

- **El estado de Tailscale está hardcodeado.** La tarjeta "Acceso desde el celular" muestra siempre "Conectado · visible solo en tu tailnet" con un chip verde (`web/assets/js/views.js`, 622-625); ningún código consulta Tailscale.
- **Guardar el perfil reenvía un `autostart` posiblemente rancio y no toca Windows.** El formulario lleva `autostart` en un campo oculto (`views.js:584`) y `POST /api/settings` reemplaza `d.settings` completo (`main.blood:520`) sin llamar a `set_autostart`. Si `Goals.vbs` y `settings.autostart` difieren, guardar el perfil persiste el valor del formulario sin cambiar el archivo Startup.
- **`language` es un campo sin efecto.** Se guarda y se reenvía (`views.js:587,651-653`; `app.js:477`) pero ningún código lo lee; la UI está fija en español.
- **El PIN se muestra en texto plano en el DOM.** `configView` inyecta `st.pin` en un input oculto (`views.js:586`) y `GET /api/state` lo devuelve; ver [auth.md](../../security/auth.md).

## See also

[Data](data.md) · [Flows](flows.md) · [API HTTP](../../api/http-api.md) · [Configuración de entorno](../../operations/config.md) · [Autenticación](../../security/auth.md) · [Notificaciones](../notifications/README.md) · [Actualizaciones](../updates/README.md)

## Open questions

- ¿Debe `POST /api/settings` sincronizar el estado real de `Goals.vbs` en lugar de dejar el autostart como un booleano reflejado?: `TBD (owner: TBD)`.
- ¿Debe `language` tener efecto o eliminarse del struct `Settings`?: `TBD (owner: TBD)`.
- ¿Se espera una forma de verificar el estado real de Tailscale en vez de un texto fijo?: `TBD (owner: TBD)`.
- ¿Debe poder cambiarse el PIN sin desactivarlo y volver a activarlo? Hoy "activar" abre un modal que sobrescribe el PIN (`app.js:480-485`): `TBD (owner: TBD)`.
- ¿Qué validación se espera para el año (la UI restringe `min=2020 max=2100`, `views.js:595`, pero el servidor acepta cualquier `u64`)?: `TBD (owner: TBD)`.
