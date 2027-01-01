---
title: Actualizaciones — flows
owner: TBD
sources:
  - main.blood
  - web/assets/js/app.js
  - web/assets/js/views.js
verified: 74c49c4
status: current
---

# Flows — Actualizaciones

## Buscar actualización

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant FE as app.js
    participant API as App.Goals.handle
    participant CU as check_update
    participant T as gh_latest_tag
    participant C as curl.exe
    participant GH as github.com/getodevel-source/goals

    U->>FE: click "Buscar actualización"
    FE->>FE: state.ui.update = null
    FE->>API: GET /api/update/check (x-goals-pin)
    API->>API: gate PIN (401 si falta o no coincide)
    API->>CU: check_update()
    CU->>T: gh_latest_tag()
    T->>C: releases/latest -o NUL -w %{url_effective} (max 20 s)
    C->>GH: GET con Cache-Control: no-cache
    alt redirect a /releases/tag/vX.Y.Z
        GH-->>C: 302 y URL efectiva del tag
        C-->>T: stdout = URL del tag
        T-->>CU: tag "vX.Y.Z"
        CU-->>API: UpdateInfo {available: latest != VERSION, url}
    else sin red, timeout o URL fuera del prefijo
        C-->>T: exit != 0 o URL inesperada
        T-->>CU: error "github"
        CU-->>API: UpdateInfo {available:false, latest:VERSION, error:"No se pudo consultar GitHub (revisá la conexión)."}
    end
    API-->>FE: 200 UpdateInfo
    FE->>FE: render()
    alt info.error
        FE->>U: toast de error (err)
    else info.available
        FE->>U: toast "Hay una versión nueva: <latest>"
    else
        FE->>U: toast "Estás en la última versión (<latest>)"
    end
```

- La consulta usa el redirect de `github.com/.../releases/latest`, no la API de GitHub, y envía `Cache-Control: no-cache` (`main.blood:93`).
- Si el PIN está activo, `GET /api/update/check` también lo exige (`main.blood:497-506`); el `api()` del frontend adjunta `x-goals-pin` (`web/assets/js/store.js:20-23`).

## Instalar actualización (con todas las fallas de etapa)

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant FE as app.js
    participant API as App.Goals.handle
    participant IN as install_update
    participant C as curl.exe
    participant FS as data/updates/<ver>/
    participant TAR as tar.exe
    participant PS as powershell.exe

    U->>FE: click "Instalar <latest>"
    FE->>U: toast "Instalando actualización… la app se va a reiniciar"
    FE->>API: POST /api/update/install {} (x-goals-pin)
    API->>IN: install_update()
    IN->>IN: check_update() (vuelve a consultar GitHub)
    alt no disponible o url vacía
        IN-->>API: UpdateInfo tal cual (available=false o error)
        API-->>FE: 200 UpdateInfo
        FE->>FE: hay error → toast y render
    else disponible
        IN->>FS: make_dir_all(<latest>)
        alt no se pudo crear
            IN-->>FE: 200 error "No se pudo preparar la carpeta de la actualización."
        else
            IN->>C: curl zip (max-time 180 s) → Goals.zip
            alt descarga falla
                IN-->>FE: 200 error "No se pudo descargar la actualización."
            else
                IN->>C: curl SHA256SUMS.txt (max-time 30 s)
                alt sums falla o no se lee
                    IN-->>FE: 200 error "...falta SHA256SUMS" / "...no se pudo leer SHA256SUMS"
                else
                    IN->>IN: expected_sha_for(sums, asset) vs sha256_file(Goals.zip)
                    alt mismatch o expected ausente
                        IN-->>FE: 200 error "La verificación SHA-256 falló; no se instaló."
                    else
                        IN->>TAR: tar.exe -xf Goals.zip -C <dir> (timeout 60 s)
                        alt tar falla
                            IN-->>FE: 200 error "No se pudo descomprimir la actualización."
                        else
                            IN->>IN: escribe apply-update.ps1 (write_atomic)
                            alt escritura falla
                                IN-->>FE: 200 error "No se pudo preparar el instalador de la actualización."
                            else
                                IN->>PS: spawn_io + IoChild.detach apply-update.ps1
                                alt spawn/detach falla
                                    IN-->>FE: 200 error "No se pudo iniciar la instalación."
                                else
                                    IN-->>API: UpdateInfo {available:false, error:""}
                                    API-->>FE: 200 UpdateInfo
                                    FE->>FE: waitAndReload()
                                end
                            end
                        end
                    end
                end
            end
        end
    end
```

- Todos los fallos de etapa se responden con HTTP `200` y se describen en `UpdateInfo.error`; el único `4xx` posible es `400 json inválido` por el `{}` del cuerpo (`main.blood:670-673`) y `401` del gate PIN.
- La carpeta de trabajo es `${data_home()}/data/updates/${info.latest}` y el zip siempre se llama `Goals.zip` (`main.blood:153,158`).

## Aplicar, reiniciar y recargar (con falla del health check)

```mermaid
sequenceDiagram
    autonumber
    participant FE as app.js
    participant S1 as goals.exe (versión vieja)
    participant PS as apply-update.ps1
    participant FS as disco
    participant S2 as goals.exe (versión nueva)

    FE->>FE: waitAndReload(): down = false, i = 0
    PS->>PS: Start-Sleep 700 ms
    PS->>S1: Get-Process goals | Stop-Process -Force
    PS->>PS: Start-Sleep 900 ms
    loop hasta 40 veces, cada 1500 ms
        FE->>S1: fetch GET /api/health (cache no-store)
        alt S1 todavía responde y (down o i < 2)
            S1-->>FE: 200 {ok:true}
            FE->>FE: sigue esperando
        else S1 muere
            S1-->>FE: error de red (catch)
            FE->>FE: down = true
        end
    end
    PS->>FS: Copy-Item -Recurse -Force <ver>\* → <home>
    PS->>S2: Start-Process goals.exe -WindowStyle Hidden
    FE->>S2: GET /api/health
    alt S2 responde ok y (down o i >= 2)
        S2-->>FE: 200 {ok:true}
        FE->>FE: location.reload()
    else nunca vuelve
        FE->>FE: al agotar los 40 intentos: location.reload() igual
    end
```

- Si `POST /api/update/install` corta la conexión (por ejemplo porque el servidor se cae antes de responder), el `catch` del frontend ejecuta `waitAndReload` igual (`web/assets/js/app.js:382-384`).
- `apply-update.ps1` no verifica el resultado de `Copy-Item` ni de `Start-Process`: si la copia falla, `goals.exe` viejo arranca de nuevo y `/api/health` responde con la versión vieja; la UI recarga y `updateCard` muestra la versión vieja (`web/assets/js/views.js:679-684`).
- El timeout de `curl.exe` para el zip es 180 s y el del proceso 200 s; el de `tar.exe` es 60 s (`main.blood:161,166,215`). Si el zip supera esos tiempos, la etapa falla y se responde el error correspondiente.

## Open questions

- ¿Debe la UI mostrar el error de instalación antes de recargar (hoy, si todo salió bien a nivel HTTP, recarga sin confirmar)?: `TBD (owner: TBD)`.
- ¿Debe reintentarse la descarga del zip o de `SHA256SUMS.txt` ante fallos transitorios? Hoy no hay retries (`main.blood:159-174,180-195`): `TBD (owner: TBD)`.
- ¿Qué debe mostrarse en la tarjeta si `latest` es más viejo que `current`?: `TBD (owner: TBD)`.
