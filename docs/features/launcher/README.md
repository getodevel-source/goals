---
title: Lanzador de escritorio — GoalsDesktop.exe
owner: TBD
sources:
  - desktop/goals_launcher.blood
  - tools/release.blood
  - package.blood
verified: 74c49c4
status: current
---

# Lanzador de escritorio

`GoalsDesktop.exe` (Blood, `namespace pumpum.launcher`, `desktop/goals_launcher.blood:1`) es el acceso directo del usuario en Windows: valida que exista la app nativa, comprueba si la API local responde en `/api/health`, arranca `goals.exe` oculto si hace falta, espera a que responda y abre `GoalsApp.exe`.

Casos de uso (uno por línea):

- Abrir Goals desde la carpeta descomprimida del zip de release (`tools/release.blood` empaqueta `GoalsDesktop.exe` junto a `goals.exe`, `GoalsApp.exe`, `README.md` y `VERSION`).
- Arrancar la API en segundo plano si no está corriendo (para mantener vivo el acceso por Tailscale).
- Abrir la app nativa sin ventana de consola.
- Probar el plan sin lanzar procesos con `GOALS_LAUNCHER_DRY` (`desktop/goals_launcher.blood:is_dry`).

## Components (C4 level 3)

```mermaid
flowchart TB
    user["Usuario"] --> launch["GoalsDesktop.exe<br/>pumpum.launcher.main"]
    subgraph exe["desktop/goals_launcher.blood"]
        dir["app_dir<br/>GOALS_HOME o carpeta del exe"]
        chk["chequeo GoalsApp.exe"]
        up["api_up<br/>TCP + curl /api/health"]
        spawn["spawn_detached"]
        wait["wait_api_up<br/>60 x 250 ms"]
        dry["is_dry (GOALS_LAUNCHER_DRY)"]
    end
    launch --> dir --> chk
    chk -->|"falta"| err["stderr + exit 1"]
    chk -->|"existe"| up
    up -->|"no responde"| spawn
    spawn -->|"goals.exe detached"| srv["API JSON<br/>127.0.0.1:8787"]
    spawn --> wait --> up
    up -->|"responde"| dry
    dry -->|"dry"| plan["stdout: plan, exit 0"]
    dry -->|"sin dry"| app["GoalsApp.exe<br/>ventana PoraUI"]
    app --> store[("data/goals.json")]
    srv --> store
```

| Component | Responsibility | Code |
|---|---|---|
| `main` | Orquesta: resuelve carpeta, valida `GoalsApp.exe`, prueba la API, arranca el servidor si hace falta, espera, respeta dry-run y lanza la app; devuelve `0` o `1` | `desktop/goals_launcher.blood:main` |
| `app_dir` | Devuelve `GOALS_HOME` si está definida o la carpeta del propio ejecutable (`self_path` → `parent_view_in`), con `"."` como último recurso | `desktop/goals_launcher.blood:app_dir` |
| `port_open` | Abre una conexión TCP a `localhost:8787` (`SocketAddr.localhost(SERVER_PORT)`) y la cierra; `true` si conecta | `desktop/goals_launcher.blood:port_open` |
| `api_up` | `port_open()` y además `curl.exe -fsS --max-time 2` contra `/api/health`; si `curl.exe` no se puede ejecutar, alcanza con el puerto abierto | `desktop/goals_launcher.blood:api_up` |
| `wait_api_up` | Hasta 60 vueltas de 250 ms (≈15 s) esperando que `api_up()` sea true | `desktop/goals_launcher.blood:wait_api_up` |
| `spawn_detached` | Lanza un proceso con `spawn_io` (`stdin/stdout/stderr` nulos, `timeout_ns: 0`, `detached: true`) y hace `detach`; devuelve el PID o `0` si falla | `desktop/goals_launcher.blood:spawn_detached` |
| `is_dry` | `true` si `GOALS_LAUNCHER_DRY` está definida, no vacía y distinta de `"0"` | `desktop/goals_launcher.blood:is_dry` |
| `fail_exit` | Imprime `Goals: <mensaje>` por stderr y devuelve `1` | `desktop/goals_launcher.blood:fail_exit` |
| Constantes | `SERVER_PORT = 8787`, `SERVER_EXE = "goals.exe"`, `APP_EXE = "GoalsApp.exe"`, `HEALTH_URL = "http://127.0.0.1:8787/api/health"` | `desktop/goals_launcher.blood` |

## Artefactos y rutas

| Ruta / valor | Origen | Uso |
|---|---|---|
| `${dir}/GoalsApp.exe` | `APP_EXE` + `app_dir()` | App que se abre; si falta, el lanzador sale con error |
| `${dir}/goals.exe` | `SERVER_EXE` + `app_dir()` | API que se arranca si `/api/health` no responde |
| `http://127.0.0.1:8787/api/health` | `HEALTH_URL` | Chequeo de que la API está arriba |

## Depends on / used by

- Usa el servidor `goals.exe` (`pumpum.main`, ver [api/http-api.md](../../api/http-api.md) y [architecture/c4-containers.md](../../architecture/c4-containers.md)) y la app nativa `GoalsApp.exe` (`pumpum.app.main`, ver [architecture/c4-containers.md](../../architecture/c4-containers.md)).
- Variables de entorno que lo afectan (`GOALS_HOME`, `GOALS_LAUNCHER_DRY`): [operations/config.md](../../operations/config.md).
- Empaquetado y publicación: [architecture/deployment.md](../../architecture/deployment.md) y [operations/deploy-and-rollback.md](../../operations/deploy-and-rollback.md).
- El puerto y la URL están duplicados en el binario (`SERVER_PORT`, `HEALTH_URL`) respecto de `PORT` de `main.blood`; la URL pública de la app se configura con `GOALS_PUBLIC_URL`.

## Findings

- **El dry-run se evalúa después de los chequeos de archivos y de la API.** Con `GOALS_LAUNCHER_DRY=1` el lanzador igual verifica que existan `GoalsApp.exe` y `goals.exe` y consulta `/api/health`, pero no lanza procesos (`desktop/goals_launcher.blood:main`).
- **Los errores ahora se informan.** A diferencia de versiones anteriores, si falta un ejecutable, el servidor no arranca o la app no se puede lanzar, el lanzador escribe el motivo por stderr y sale con `1`.
- **La detección del servidor combina TCP y HTTP.** `api_up` exige puerto abierto y `/api/health` 2xx vía `curl.exe`; si `curl.exe` no se puede ejecutar, cae a sólo TCP.
- **No verifica integridad.** No comprueba versión ni hash de `goals.exe`/`GoalsApp.exe`; confía en los archivos de la carpeta.

## See also

[Flows](flows.md) · [Configuración de entorno](../../operations/config.md) · [Contenedores C4](../../architecture/c4-containers.md) · [Despliegue](../../architecture/deployment.md) · [Autenticación](../../security/auth.md)

## Open questions

- ¿Debe `GOALS_LAUNCHER_DRY` cortar antes de los chequeos de archivos y de la API?: `TBD (owner: TBD)`.
- ¿Debe el lanzador verificar la versión del servidor contra la de la app antes de abrirla?: `TBD (owner: TBD)`.
- ¿Se instala `GoalsDesktop.exe` en `%LOCALAPPDATA%\Programs\Goals` con accesos directos (hoy no hay instalador)?: `TBD (owner: TBD)`.
