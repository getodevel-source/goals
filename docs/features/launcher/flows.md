---
title: Lanzador de escritorio — flows
owner: TBD
sources:
  - desktop/goals_launcher.blood
  - scripts/start.ps1
  - scripts/stop.ps1
verified: 74c49c4
status: current
---

# Flows — Lanzador de escritorio

## Arranque del lanzador (servidor caído, arranque, espera)

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant L as GoalsDesktop.exe (main)
    participant D as app_dir
    participant U1 as is_server_up (TCP 8787)
    participant S as goals.exe
    participant F as find_browser

    U->>L: abre GoalsDesktop.exe
    L->>D: app_dir() (GOALS_HOME o carpeta del exe)
    D-->>L: dir
    L->>U1: is_server_up()
    alt puerto 8787 acepta conexión
        U1-->>L: true (no se arranca nada)
    else puerto cerrado
        U1-->>L: false
        alt ${dir}/goals.exe existe
            L->>S: spawn_detached(goals.exe, [], dir)
            loop hasta 40 comprobaciones, 250 ms entre ellas
                L->>U1: is_server_up()
                alt conecta
                    U1-->>L: true → break
                else sigue cerrado
                    L->>L: sleep 250 ms, i = i + 1
                end
            end
        else goals.exe no existe
            L->>L: no arranca nada (sin aviso)
            Note over L: sigue igual al bloque de espera omitido
        end
    end
    opt servidor no respondió tras 40 vueltas
        L->>L: break del bucle sin error → continúa
    end
    L->>F: find_browser()
    F-->>L: ruta del Edge/Chrome encontrado o "msedge.exe"
```

- `spawn_detached` usa `spawn_io` con `stdin/stdout/stderr` en `.Null`, `timeout_ns: 0`, `detached: true` y luego `detach` (`desktop/goals_launcher.blood:35-43`); el resultado (PID o `0`) se descarta con `let _ =` en la línea 73.
- Si `goals.exe` no existe o no responde tras la espera, el lanzador no informa nada: sigue al navegador (`desktop/goals_launcher.blood:70-82`).
- La espera máxima es de 40 comprobaciones con `sleep(250 ms)` entre cada una, es decir, menos de 10 s (`desktop/goals_launcher.blood:75-80`).

## Apertura de la ventana app y modo dry-run

```mermaid
sequenceDiagram
    autonumber
    participant L as GoalsDesktop.exe (main)
    participant B as msedge.exe / chrome.exe
    participant S as Servidor Goals (127.0.0.1:8787)
    participant W as Frontend web/

    L->>L: args = [--app=http://127.0.0.1:8787/, --window-size=1280,860, --window-position=120,60, --user-data-dir=<dir>/data/app-profile, --no-first-run, --no-default-browser-check, --disable-features=Translate]
    alt GOALS_LAUNCHER_DRY definido
        L->>L: eprintln("Goals launcher (dry): servidor en …; abriría <browser>")
        L-->>L: return 0 (no abre navegador)
    else sin dry-run
        L->>B: spawn_detached(browser, args, dir)
        alt spawn/detach ok
            B-->>L: PID (descartado)
        else falla spawn o detach
            B-->>L: 0 (descartado)
        end
        B->>S: GET http://127.0.0.1:8787/
        S-->>B: web/index.html (+ assets con Cache-Control no-cache)
        B->>S: luego /api/state, /api/system (x-goals-pin si hay PIN)
        alt servidor no responde o no está
            S-->>B: error de conexión
            B->>W: pantalla "No se pudo conectar" (web/assets/js/app.js:612)
        end
    end
```

- El mensaje del dry-run va a `stderr` y el proceso termina con `0` antes de lanzar el navegador (`desktop/goals_launcher.blood:92-95`); el servidor sí pudo haberse arrancado antes (ver [README](README.md#findings)).
- El perfil `--user-data-dir=${dir}/data/app-profile` guarda `localStorage` (PIN incluido) y el service worker de la app; ver [auth.md](../../security/auth.md) y [api/http-api.md](../../api/http-api.md).
- Si el servidor está caído, el navegador abre igual la ventana y la SPA muestra el cartel de "No se pudo conectar" con botón Reintentar (`web/assets/js/app.js:612`).

## Arranque manual de desarrollo (scripts/start.ps1)

```mermaid
sequenceDiagram
    autonumber
    actor U as Desarrollador
    participant PSS as scripts/start.ps1
    participant OS as Windows
    participant S as goals.exe
    participant H as GET /api/health

    U->>PSS: powershell -File scripts\\start.ps1
    alt falta goals.exe
        PSS->>U: throw "No existe <root>\\goals.exe. Compilá con: blood build pumpum.main -o .\\goals.exe"
    else existe
        PSS->>OS: Get-Process goals
        alt ya corre
            PSS->>U: "Goals ya está corriendo (PID …)" y exit 0
        else no corre
            PSS->>PSS: GOALS_HOME=<root>; GOALS_EXE=<root>\\goals.exe
            PSS->>S: Start-Process oculto con redirect a data/goals.err.log y goals.out.log
            PSS->>PSS: Start-Sleep 900 ms
            PSS->>H: Invoke-RestMethod http://127.0.0.1:8787/api/health (TimeoutSec 4)
            alt responde
                H-->>PSS: {ok:true}
                PSS->>U: "Goals iniciado (PID …) en http://127.0.0.1:8787"
            else no responde
                H-->>PSS: excepción
                PSS->>U: "No respondió el health check: …" + últimas 5 líneas de data/goals.log
            end
        end
    end
```

- `scripts/start.ps1` y `scripts/stop.ps1` son para desarrollo; el lanzador de escritorio no los invoca (`desktop/goals_launcher.blood` solo llama a `goals.exe` y al navegador).
- `scripts/start.ps1` apunta al log `data/goals.log` para el resumen de error (`scripts/start.ps1:13,22`), mientras que el redirect real escribe en `data/goals.err.log` y `data/goals.out.log` (`scripts/start.ps1:15`); ver [operations/errors.md](../../operations/errors.md).

## Open questions

- ¿Debe el lanzador avisar de alguna forma cuando no encuentra `goals.exe` o el puerto no responde?: `TBD (owner: TBD)`.
- ¿Debe el dry-run ejecutarse antes de arrancar el servidor?: `TBD (owner: TBD)`.
- ¿Debe `scripts/start.ps1` leer `data/goals.err.log` en vez de `data/goals.log` para el resumen de error?: `TBD (owner: TBD)`.
