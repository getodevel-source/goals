---
title: Lanzador de escritorio — flows
owner: TBD
sources:
  - desktop/goals_launcher.blood
verified: 74c49c4
status: current
---

# Flows — Lanzador de escritorio

## Arranque del lanzador (validaciones, servidor caído, espera, app)

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant L as GoalsDesktop.exe (main)
    participant D as app_dir
    participant A as GoalsApp.exe
    participant P as api_up (TCP + curl /api/health)
    participant S as goals.exe
    participant W as wait_api_up

    U->>L: abre GoalsDesktop.exe
    L->>D: app_dir() (GOALS_HOME o carpeta del exe)
    D-->>L: dir
    alt falta ${dir}/GoalsApp.exe
        L-->>U: stderr "no se encontró ... Compilá con: blood build pumpum.app.main -o .\GoalsApp.exe" + exit 1
    else existe
        L->>P: api_up()
        alt API responde
            P-->>L: true (no se arranca nada)
        else no responde y falta ${dir}/goals.exe
            L-->>U: stderr "la API no responde ... y no se encontró ... Compilá con: blood build pumpum.main -o .\goals.exe" + exit 1
        else no responde y existe goals.exe
            L->>S: spawn_detached(goals.exe, [], dir)
            L->>W: espera hasta 60 x 250 ms
            loop cada 250 ms
                W->>P: api_up()
                alt responde
                    P-->>W: true → break
                end
            end
            alt no respondió en 15 s
                W-->>L: false
                L-->>U: stderr "el servidor no respondió en http://127.0.0.1:8787/api/health tras 15 s" + exit 1
            end
        end
    end
    opt GOALS_LAUNCHER_DRY definida (no vacía y != "0")
        L-->>U: stdout "Goals launcher (dry): …" + exit 0 (no lanza procesos)
    end
    L->>A: spawn_detached(GoalsApp.exe, [], dir)
    alt spawn/detach falla
        L-->>U: stderr "no se pudo iniciar GoalsApp.exe" + exit 1
    else ok
        A-->>U: ventana nativa 1440×988 (PoraUI) leyendo data/goals.json
    end
```

- `spawn_detached` usa `spawn_io` con `stdin/stdout/stderr` en `.Null`, `timeout_ns: 0`, `detached: true` y luego `detach`; devuelve el PID o `0` si falla (`desktop/goals_launcher.blood:spawn_detached`).
- `api_up` exige el puerto 8787 abierto y `curl.exe -fsS --max-time 2` contra `/api/health`; si `curl.exe` no se puede ejecutar, cae a sólo TCP (`desktop/goals_launcher.blood:port_open`, `api_up`).
- La espera máxima es de 60 comprobaciones con `sleep(250 ms)` entre cada una (≈15 s) (`desktop/goals_launcher.blood:wait_api_up`).
- La app nativa no habla con la API: lee y escribe `data/goals.json` directo (`app/main.blood:load_data`, `save_data`).

## Modo dry-run

```mermaid
sequenceDiagram
    autonumber
    participant L as GoalsDesktop.exe (main)
    participant S as API (127.0.0.1:8787)
    participant A as GoalsApp.exe

    L->>S: api_up()
    alt API ya responde
        L-->>L: stdout "la API ya responde en ...; se omite goals.exe"
    else no responde
        L-->>L: stdout "la API no responde en ...; iniciaría <dir>/goals.exe y esperaría hasta 15 s a que responda"
    end
    L-->>L: stdout "abriría <dir>/GoalsApp.exe"
    L-->>L: return 0 (no lanza ningún proceso)
```

- El plan sale por **stdout** y el proceso termina con `0` sin lanzar procesos (`desktop/goals_launcher.blood:is_dry`, `out_line`).
- Ejemplo: `$env:GOALS_LAUNCHER_DRY='1'; .\GoalsDesktop.exe` (`README.md`).

## Open questions

- ¿Debe el dry-run ejecutarse antes de los chequeos de archivos y de la API?: `TBD (owner: TBD)`.
- ¿Debe el lanzador registrar el motivo del arranque en un log además de stderr?: `TBD (owner: TBD)`.
