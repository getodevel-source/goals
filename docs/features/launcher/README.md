---
title: Lanzador de escritorio — GoalsDesktop.exe
owner: TBD
sources:
  - desktop/goals_launcher.blood
  - scripts/build-release.ps1
  - scripts/start.ps1
  - scripts/stop.ps1
verified: 74c49c4
status: current
---

# Lanzador de escritorio

`GoalsDesktop.exe` (Blood, `namespace pumpum.launcher`, `desktop/goals_launcher.blood:1`) es el acceso directo del usuario en Windows: comprueba si el servidor local responde en el puerto 8787, arranca `goals.exe` oculto si hace falta, espera a que el puerto conteste y abre Goals en una ventana independiente de Edge o Chrome en modo app con perfil propio.

Casos de uso (uno por línea):

- Abrir Goals desde el acceso directo del escritorio o del menú Inicio (`scripts/build-release.ps1:69-75` genera `Goals.lnk` apuntando a `GoalsDesktop.exe`).
- Arrancar el servidor en segundo plano si no está corriendo (`desktop/goals_launcher.blood:70-81`).
- Probar el lanzador sin abrir el navegador con `GOALS_LAUNCHER_DRY` (`desktop/goals_launcher.blood:92-95`).
- Alternativa por consola para desarrollo: `scripts/start.ps1` (arranca `goals.exe` oculto y hace health check con `Invoke-RestMethod`) y `scripts/stop.ps1` (detiene el proceso `goals`).

## Components (C4 level 3)

```mermaid
flowchart TB
    user["Usuario"] --> lnk["Acceso directo Goals.lnk<br/>install.ps1"]
    lnk --> launch["GoalsDesktop.exe<br/>pumpum.launcher.main"]
    subgraph exe["desktop/goals_launcher.blood"]
        dir["app_dir<br/>GOALS_HOME o carpeta del exe"]
        up["is_server_up<br/>connect localhost:8787"]
        spawn["spawn_detached"]
        browser["find_browser"]
        dry["chequeo GOALS_LAUNCHER_DRY"]
    end
    launch --> dir --> up
    up -->|"no responde"| spawn
    spawn -->|"goals.exe oculto"| srv["Servidor Goals<br/>127.0.0.1:8787"]
    up -->|"bucle 40 x 250 ms"| up
    launch --> browser --> dry
    dry -->|"sin dry"| edge["Edge / Chrome --app<br/>--user-data-dir"]
    edge -->|"abre http://127.0.0.1:8787/"| srv
    srv --> web["Frontend web/<br/>data/goals.json"]
```

| Component | Responsibility | Code |
|---|---|---|
| `main` | Orquesta: resuelve carpeta, arranca el servidor si no responde, espera, elige navegador, arma argumentos, respeta dry-run, lanza el navegador y devuelve `0` | `desktop/goals_launcher.blood:main` (66-99) |
| `app_dir` | Devuelve `GOALS_HOME` si está definida o la carpeta del propio ejecutable (`self_path` → `parent_view_in`), con `"."` como último recurso | `desktop/goals_launcher.blood:app_dir` (21-32) |
| `is_server_up` | Abre una conexión TCP a `localhost:8787` (`SocketAddr.localhost(SERVER_PORT)`) y la cierra; `true` si conecta | `desktop/goals_launcher.blood:is_server_up` (10-19) |
| `spawn_detached` | Lanza un proceso con `spawn_io` (`stdin/stdout/stderr` nulos, `timeout_ns: 0`, `detached: true`) y hace `detach`; devuelve el PID o `0` si falla | `desktop/goals_launcher.blood:spawn_detached` (34-47) |
| `find_browser` | Busca en orden `msedge.exe` (x86, `ProgramFiles`), `chrome.exe` (`ProgramFiles`, `ProgramFiles(x86)`, `LOCALAPPDATA`); si ninguno existe devuelve `"msedge.exe"` | `desktop/goals_launcher.blood:find_browser` (49-64) |
| Constantes | `SERVER_PORT = 8787`, `SERVER_EXE = "goals.exe"`, `SERVER_URL = "http://127.0.0.1:8787"` | `desktop/goals_launcher.blood` (6-8) |
| `scripts/build-release.ps1` | Compila `GoalsDesktop.exe` (`blood build pumpum.launcher.main -o ...`, líneas 34-36), lo incluye en el zip (47-55) y el `install.ps1` generado crea accesos directos que lo invocan (58-78) | `scripts/build-release.ps1` (34-36, 47-55, 58-78) |
| `scripts/start.ps1` | Alternativa de desarrollo: falla si no existe `goals.exe`, evita duplicar si ya corre, fija `GOALS_HOME`/`GOALS_EXE`, arranca oculto con logs en `data/` y consulta `/api/health` | `scripts/start.ps1` (1-23) |
| `scripts/stop.ps1` | Mata todo proceso `goals` | `scripts/stop.ps1` (1-2) |

## Artefactos y rutas

| Ruta / valor | Origen | Uso |
|---|---|---|
| `${dir}/goals.exe` | `SERVER_EXE` + `app_dir()` (`desktop/goals_launcher.blood:69`) | Servidor que se arranca si el puerto no responde |
| `${dir}/data/app-profile` | argumento `--user-data-dir` (`desktop/goals_launcher.blood:87`) | Perfil de navegador exclusivo de Goals; ahí viven `localStorage` (PIN incluido, ver [auth.md](../../security/auth.md)) y el service worker |
| `--app=http://127.0.0.1:8787/` | `SERVER_URL` (`desktop/goals_launcher.blood:84`) | Ventana sin barra de navegador apuntando al servidor local |
| `--window-size=1280,860`, `--window-position=120,60` | argumentos fijos (`desktop/goals_launcher.blood:85-86`) | Tamaño y posición inicial de la ventana |
| `--no-first-run`, `--no-default-browser-check`, `--disable-features=Translate` | argumentos fijos (`desktop/goals_launcher.blood:88-90`) | Evitan diálogos de primer arranque y la barra de traducción |

> Inferred: la carpeta `data/app-profile` la crea el navegador al iniciar con `--user-data-dir`; el lanzador no la crea ni la limpia.

## Depends on / used by

- Usa el servidor `goals.exe` (`pumpum.main`, ver [api/http-api.md](../../api/http-api.md) y [architecture/c4-containers.md](../../architecture/c4-containers.md)); el lanzador solo necesita que exista el archivo y que el puerto 8787 conteste.
- Variables de entorno que lo afectan (`GOALS_HOME`, `GOALS_LAUNCHER_DRY`, `ProgramFiles`, `ProgramFiles(x86)`, `LOCALAPPDATA`): [operations/config.md](../../operations/config.md).
- El `install.ps1` que crea los accesos directos lo genera `scripts/build-release.ps1` (58-78) y apunta a `GoalsDesktop.exe`; empaquetado y publicación: [architecture/deployment.md](../../architecture/deployment.md) y [operations/deploy-and-rollback.md](../../operations/deploy-and-rollback.md).
- El puerto y la URL están duplicados en el binario (`desktop/goals_launcher.blood:6-8`) respecto de `PORT`/`PUBLIC_URL` de `main.blood:8,10`; no se leen de la configuración del servidor.

## Findings

- **El dry-run no evita arrancar el servidor.** El chequeo de `GOALS_LAUNCHER_DRY` ocurre después del bloque que comprueba y arranca `goals.exe` (`desktop/goals_launcher.blood:70-81,92-95`): con `GOALS_LAUNCHER_DRY=1` se puede iniciar el servidor y recién después se imprime el mensaje y se sale con `0`.
- **El lanzador abre el navegador aunque el servidor no haya respondido.** El bucle de espera corta a las 40 vueltas (`i >= 40`) sin error y el flujo sigue a `find_browser` (`desktop/goals_launcher.blood:75-82`); si `goals.exe` no existe (`exists` falso, 71-74) ni siquiera se intenta y no se informa nada.
- **El código de salida es siempre `0`.** `main` devuelve `0` en todos los caminos (`desktop/goals_launcher.blood:94,97`) y `spawn_detached` devuelve `0` si falla el `spawn` o el `detach` (`34-47`), resultado que se descarta con `let _ =` (73, 96).
- **Fallback sin ruta absoluta.** Si no encuentra Edge ni Chrome en las rutas conocidas, `find_browser` devuelve `"msedge.exe"` (`desktop/goals_launcher.blood:63`), que depende del `PATH` y falla en silencio si no está.
- **La detección del servidor es TCP, no HTTP.** `is_server_up` solo verifica que el puerto acepte conexión (`desktop/goals_launcher.blood:10-19`); no consulta `/api/health` ni verifica que el proceso que escucha sea `goals.exe`.

## See also

[Flows](flows.md) · [Configuración de entorno](../../operations/config.md) · [Contenedores C4](../../architecture/c4-containers.md) · [Despliegue](../../architecture/deployment.md) · [Autenticación](../../security/auth.md)

## Open questions

- ¿Debe el lanzador mostrar un error o abrir una ventana de diagnóstico si el servidor no responde tras la espera o si `goals.exe` no existe?: `TBD (owner: TBD)`.
- ¿Debe `GOALS_LAUNCHER_DRY` cortar antes de arrancar el servidor?: `TBD (owner: TBD)`.
- ¿Debe el lanzador consultar `/api/health` en vez de un connect TCP, y verificar la versión del servidor?: `TBD (owner: TBD)`.
- ¿Debe `GoalsDesktop.exe` devolver un código de error distinto de `0` cuando falla el arranque?: `TBD (owner: TBD)`.
- ¿Se instala `GoalsDesktop.exe` en `%LOCALAPPDATA%\Programs\Goals` siempre, o también se soporta ejecutarlo desde la carpeta descomprimida (`install.ps1` vs. ejecución directa)?: `TBD (owner: TBD)`.
