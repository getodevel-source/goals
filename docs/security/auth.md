---
title: Autenticación y autorización
owner: TBD
sources:
  - main.blood
  - domain.blood
  - app/main.blood
  - desktop/goals_launcher.blood
verified: 74c49c4
status: current
---

# Autenticación y autorización

Goals es una app de planner personal para un único usuario. No tiene cuentas, sesiones, tokens ni roles: el único control de acceso es un **PIN opcional** que protege las rutas `/api/*` mediante un header. La verificación del PIN ocurre en `main.blood:App.Goals.handle`; la app nativa no pasa por la API (escribe `data/goals.json` directo) y sólo edita el PIN en Configuración.

## Flujo de autenticación (PIN opcional)

El PIN se activa desde Configuración (tarjeta de PIN, `app/main.blood:draw_config`, mensajes `CfgPinToggle`/`CfgPin`) y también por `POST /api/settings`. Se guarda en claro dentro de `settings.pin` (junto a `settings.pin_enabled`) en `data/goals.json` (`domain.blood:Settings`). El servidor considera el PIN "activo" solo cuando `settings.pin_enabled && settings.pin.len() > 0` (`main.blood:handle`).

```mermaid
sequenceDiagram
    actor U as Usuario
    participant C as Cliente de la API (curl, Tailscale, futuro móvil)
    participant API as Servidor (App.Goals.handle)
    participant FS as data/goals.json
    U->>C: invoca /api/*
    C->>API: GET /api/state (sin x-goals-pin)
    API->>API: lee pin_enabled y pin (Mutex)
    alt PIN activo y header distinto
        API-->>C: 401 {"error":"pin"}
        U->>C: reintenta con header x-goals-pin: PIN
        C->>API: GET /api/state (x-goals-pin: PIN)
        API-->>C: 200 AppData
    else PIN inactivo o header correcto
        API-->>C: 200 AppData
    end
    C->>API: POST /api/* (x-goals-pin: PIN)
    API->>FS: persiste AppData (saved_response)
```

Notas del flujo, tomadas del código:

- La comprobación es una comparación en tiempo constante (`main.blood:ct_equal`) del header `x-goals-pin` contra `d.settings.pin`; si no coincide responde `401` con cuerpo `{"error":"pin"}` (`main.blood:handle`). El PIN se guarda sin hash y no hay rate limit ni bloqueo de intentos en el código.
- La única ruta API exenta es `/api/health` (`ROUTE_HEALTH`), porque el `if route != ROUTE_HEALTH` la saltea. `/api/health` responde `{ "ok": true }`.
- El gate aplica a **todas** las demás rutas `/api/*` registradas en `App.Goals.routes`: estado, mutaciones, `/api/system`, `/api/export`, `/api/import`, `/api/system/autostart`, `/api/notifications/*` y `/api/update/*`.
- El PIN es un gate de la **API**: la app nativa abre `data/goals.json` directamente (`app/main.blood:load_data`) sin pedir PIN; el campo de PIN de Configuración existe para el acceso desde otro dispositivo (Tailscale).
- Las rutas desconocidas no pasan por el gate: cualquier ruta fuera de `/api/*` responde `404 {"error": "not found"}` (`main.blood:not_found_response`) y el servidor no sirve archivos estáticos.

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
| Cualquier ruta fuera de `/api/*` | 404 JSON | 404 JSON | 404 JSON |

Dónde se aplica cada control: `main.blood:App.Goals.handle` (gate PIN) y `main.blood:App.Goals.routes` (registro de rutas). La app nativa no aplica permisos: es el usuario local sobre su propio archivo.

## Secretos y credenciales

- **PIN**: se guarda en claro en `data/goals.json` (`settings.pin`). El servidor lo omite en `GET /api/state` y `GET /api/export` (copia el AppData con `pin` vacío), y la app lo carga en el campo de PIN de Configuración cuando el switch está activo.
- **No hay otros secretos en el repositorio**: el actualizador consulta el repo público `getodevel-source/goals` sin credenciales (`domain.blood:UPDATE_REPO`, `gh_latest_tag`, `check_update`) y las releases se publican con `gh` fuera del código (`README.md`).
- **Canal de transporte**: el servidor escucha en loopback (`127.0.0.1:8787`) por defecto; `GOALS_BIND=any` lo expone en todas las interfaces IPv4 (`main.blood:main`). El acceso remoto se documenta como HTTPS vía `tailscale serve --bg --https=8444 http://127.0.0.1:8787` (`README.md`, `AGENTS.md`), pero esa terminación TLS la hace Tailscale, no `main.blood`: el código no configura TLS. La URL pública se configura con `GOALS_PUBLIC_URL` (`domain.blood:public_url`), se devuelve en `/api/system` (`main.blood:system_info`, `SystemInfo.public_url`) y la app la muestra con `pumpum.domain.public_url()`.
- **Lanzador**: `desktop/goals_launcher.blood` arranca `goals.exe` si `/api/health` no responde, sin credenciales, y luego abre `GoalsApp.exe`.

## Lo que queda sin autenticar

- **`/api/health`**: siempre responde `200 {"ok":true}` sin PIN (`main.blood:handle`).
- **Tráfico de red**: el servidor HTTP no cifra; en la red local el tráfico va en claro, y el PIN viaja en el header `x-goals-pin` en cada petición. Solo el tramo Tailscale HTTPS está cifrado.
- **PIN en claro en disco**: `data/goals.json` guarda `settings.pin` sin hashear.
- **Acceso directo al archivo por la app nativa**: `app/main.blood` lee y escribe `data/goals.json` sin pedir PIN (`app/main.blood:load_data`, `save_data`); el PIN sólo protege la API HTTP.

## Open questions

- ¿Debe el PIN guardarse hasheado en `data/goals.json` en lugar de texto plano? (owner: TBD)
- ¿Se espera limitar intentos de PIN o aplicar algún bloqueo? El código no lo hace. (owner: TBD)
- ¿Debe el servidor exponer TLS propio o se asume que solo se accede por `127.0.0.1` y `tailscale serve`? (owner: TBD)
- ¿Qué política de rotación/expiración del PIN se espera? (owner: TBD)
- ¿Debe el PIN dejar de viajar en `GET /api/state`? (owner: TBD)
- ¿Debe la app nativa aplicar también el PIN al abrir? (owner: TBD)
