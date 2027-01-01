---
title: Autenticación y autorización
owner: TBD
sources:
  - main.blood
  - domain.blood
  - app/main.blood
  - web/assets/js/store.js
  - web/assets/js/app.js
  - web/assets/js/views.js
  - desktop/goals_launcher.blood
verified: 74c49c4
status: current
---

# Autenticación y autorización

Goals es una app de planner personal para un único usuario. No tiene cuentas, sesiones, tokens ni roles: el único control de acceso es un **PIN opcional** que protege las rutas `/api/*` mediante un header. La verificación del PIN ocurre en `main.blood:App.Goals.handle` (líneas 498-506) y el frontend lo guarda en `localStorage` (`web/assets/js/store.js:state`, `web/assets/js/app.js`).

## Flujo de autenticación (PIN opcional)

El PIN se activa desde Configuración (`web/assets/js/app.js:forms['pin-set']`, `web/assets/js/views.js:configView`). Se guarda en claro dentro de `settings.pin` (junto a `settings.pin_enabled`) en `data/goals.json` (`domain.blood:Settings`, líneas 8-18, campos `pin_enabled` y `pin` en 15-16). El servidor considera el PIN "activo" solo cuando `settings.pin_enabled && settings.pin.len() > 0` (`main.blood:499`).

```mermaid
sequenceDiagram
    actor U as Usuario
    participant FE as Frontend (app.js/store.js)
    participant API as Servidor (App.Goals.handle)
    participant FS as data/goals.json
    U->>FE: abre la app
    FE->>API: GET /api/state (sin x-goals-pin)
    API->>API: lee pin_enabled y pin (Mutex)
    alt PIN activo y header distinto
        API-->>FE: 401 {"error":"pin"}
        FE->>U: pantalla renderPin()
        U->>FE: ingresa PIN
        FE->>API: GET /api/state (x-goals-pin: PIN)
        API-->>FE: 200 AppData
        FE->>FE: localStorage.setItem("goals.pin", PIN)
    else PIN inactivo o header correcto
        API-->>FE: 200 AppData
    end
    FE->>API: POST /api/* (x-goals-pin: PIN desde localStorage)
    API->>FS: persiste AppData (saved_response)
```

Notas del flujo, tomadas del código:

- La comprobación es una comparación de strings en el handler: `req.header("x-goals-pin") ?? ""` contra `d.settings.pin`; si no coinciden responde `401` con cuerpo `{"error":"pin"}` (`main.blood:501-503`). No hay hash, sal, rate limit ni bloqueo de intentos en el código.
- La única ruta API exenta es `/api/health` (`ROUTE_HEALTH`), porque el `if route != ROUTE_HEALTH` la saltea (`main.blood:498`). `/api/health` responde `{ "ok": true }` (`main.blood:508`).
- El gate aplica a **todas** las demás rutas `/api/*` registradas en `App.Goals.routes` (`main.blood:454-490`): estado, mutaciones, `/api/system`, `/api/export`, `/api/import`, `/api/system/autostart`, `/api/notifications/*` y `/api/update/*`.
- El frontend adjunta el header en cada llamada (`web/assets/js/store.js:api`) y lo lee al arrancar desde `localStorage.getItem('goals.pin')` (`web/assets/js/store.js:6`). Ante un `401`, limpia `goals.pin` y muestra la pantalla de PIN (`web/assets/js/app.js:doMutate`, `renderPin`).
- El botón de exportar hace `fetch('/api/export', { headers })` con el header manual (`web/assets/js/app.js:actions['export']`).
- Los archivos estáticos (`web/`) se sirven sin PIN: el gate está dentro del handler solo para rutas API; las peticiones sin ruta (`http.NO_ROUTE`) van a `static_response` (`main.blood:494-495`, `405-426`).
- La app nativa (`app/main.blood`) no consulta el PIN: abre `data/goals.json` directamente (`app/main.blood:load_data`, líneas 13-29) y no menciona `settings.pin` en su código. El control de acceso descrito aquí cubre sólo la API HTTP.

## Roles × permisos

No existen roles en el código (ni en `Settings` ni en el handler). El modelo real es "sin PIN" / "con PIN", y el PIN da acceso total a la misma API.

| Permiso | Sin PIN (`pin_enabled=false` o `pin=""`) | Con PIN activo (header correcto) | Con PIN activo (header ausente/incorrecto) |
|---|---|---|---|
| `GET /api/health` | sí | sí | sí (exento) |
| `GET /api/state` | sí | sí | no — 401 `{"error":"pin"}` |
| Todas las mutaciones `POST /api/*` | sí | sí | no — 401 |
| `GET /api/export`, `POST /api/import` | sí | sí | no — 401 |
| `GET /api/system` | sí | sí | no — 401 |
| `POST /api/system/autostart` | sí | sí | no — 401 |
| `GET /api/update/check`, `POST /api/update/install` | sí | sí | no — 401 |
| Archivos estáticos (`/`, `/assets/*`, `/sw.js`, `/manifest.webmanifest`) | sí | sí | sí (no pasan por el gate) |

Dónde se aplica cada control: `main.blood:App.Goals.handle` (gate PIN en líneas 498-506; ramas de rutas en 507-675) y `main.blood:App.Goals.routes` (registro de rutas, 454-490). El frontend no aplica permisos: solo oculta la UI tras la pantalla de PIN (`web/assets/js/app.js:renderPin`) y guarda el PIN en `localStorage`; el servidor es el único que valida.

## Secretos y credenciales

- **PIN**: se guarda en claro en `data/goals.json` (`settings.pin`) y también en el `localStorage` del navegador bajo la clave `goals.pin` (`web/assets/js/app.js:forms['pin-set']`, `renderPin`). El servidor lo expone en `GET /api/state` y `GET /api/export` porque serializa el `AppData` completo (`main.blood:509-516`), y la vista de Configuración lo reinyecta en un campo hidden (`web/assets/js/views.js:configView`, línea 586).
- **No hay otros secretos en el repositorio**: el actualizador consulta el repo público `getodevel-source/goals` sin credenciales (`main.blood:UPDATE_REPO`, línea 11; `gh_latest_tag`, líneas 90-111; `check_update`, líneas 113-128) y las releases se publican con `gh` fuera del código (`README.md`).
- **Canal de transporte**: el servidor escucha en `http.ANY_ADDR` (todas las interfaces IPv4) sobre el puerto `8787` (`main.blood:main`, línea 682). El acceso remoto se documenta como HTTPS vía `tailscale serve --bg --https=8444 http://127.0.0.1:8787` (`README.md`, `AGENTS.md`), pero esa terminación TLS la hace Tailscale, no `main.blood`: el código no configura TLS (`http.serve_with` con `addr: http.ANY_ADDR`, sin opciones TLS). La URL pública está fija en `const PUBLIC_URL` (`main.blood:10`) y se devuelve en `/api/system` (`main.blood:system_info`, líneas 400-403; `SystemInfo.public_url`, líneas 69-77).
- **Lanzador**: `desktop/goals_launcher.blood` arranca `goals.exe` si el puerto no responde, sin credenciales; abre el navegador con `--user-data-dir=${dir}/data/app-profile`, por lo que el `localStorage` (y el PIN guardado) queda en ese perfil.

## Lo que queda sin autenticar

- **Archivos estáticos**: `static_response` (`main.blood:405-426`) sirve `web/` sin comprobar el PIN; cualquiera que alcance el puerto puede descargar `index.html`, JS, CSS e iconos (no contienen datos del usuario).
- **`/api/health`**: siempre responde `200 {"ok":true}` sin PIN (`main.blood:508`).
- **Tráfico de red**: el servidor HTTP no cifra; en la red local el tráfico va en claro, y el PIN viaja en el header `x-goals-pin` en cada petición. Solo el tramo Tailscale HTTPS está cifrado.
- **PIN en claro en disco**: `data/goals.json` guarda `settings.pin` sin hashear, y el `localStorage` del perfil del navegador lo guarda en claro.
- **Acceso directo al archivo por la app nativa**: `app/main.blood` lee y escribe `data/goals.json` sin pedir PIN (`app/main.blood:13-49`); el PIN sólo protege la API HTTP.

## Open questions

- ¿Debe el PIN guardarse hasheado en `data/goals.json` en lugar de texto plano? (owner: TBD)
- ¿Se espera limitar intentos de PIN o aplicar algún bloqueo? El código no lo hace. (owner: TBD)
- ¿Debe el servidor exponer TLS propio o se asume que solo se accede por `127.0.0.1` y `tailscale serve`? (owner: TBD)
- ¿Qué política de rotación/expiración del PIN se espera? (owner: TBD)
- ¿Debe el PIN dejar de viajar en `GET /api/state` y en la vista de Configuración? (owner: TBD)
- ¿Debe la app nativa aplicar también el PIN o se considera confiable por correr en la misma sesión de Windows? (owner: TBD)
