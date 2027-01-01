---
title: Actualizaciones — states
owner: TBD
sources:
  - main.blood
  - web/assets/js/app.js
  - web/assets/js/views.js
verified: 74c49c4
status: current
---

# States — Actualizaciones

La actualización no tiene un campo de estado persistido; el ciclo se observa en dos lugares: las etapas de `install_update` (que devuelven un `UpdateInfo` al final de cada una) y el estado que la UI mantiene en `state.ui.update` y en el polling de `/api/health`. El diagrama siguiente modela las etapas del servidor.

## Actualización (etapas de `install_update`)

```mermaid
stateDiagram-v2
    [*] --> sin_consultar
    sin_consultar --> consultando: GET /api/update/check o inicio de install
    consultando --> sin_conexion: gh_latest_tag falla [error de red/curl]
    consultando --> al_dia: latest == VERSION
    consultando --> disponible: latest != VERSION
    sin_conexion --> [*]
    al_dia --> [*]
    disponible --> preparando: POST /api/update/install
    preparando --> error_etapa: no se pudo crear la carpeta
    preparando --> descargando: carpeta creada
    descargando --> error_etapa: curl.exe falla [timeout 180 s]
    descargando --> verificando: zip descargado
    verificando --> error_etapa: falta o no se lee SHA256SUMS
    verificando --> error_sha: expected distinto o ausente
    verificando --> extrayendo: SHA-256 coincide
    extrayendo --> error_etapa: tar.exe falla [timeout 60 s]
    extrayendo --> lanzando: archivos extraídos
    lanzando --> error_etapa: write_atomic o spawn/detach fallan
    lanzando --> aplicando: PowerShell detached lanzado
    aplicando --> [*]: UpdateInfo available=false
    error_etapa --> [*]: UpdateInfo available=true + error
    error_sha --> [*]: UpdateInfo available=true + error
```

| From | To | Trigger | Guard | Code |
|---|---|---|---|---|
| sin_consultar | consultando | `GET /api/update/check` o `POST /api/update/install` | — | `main.blood:check_update` (113-128) |
| consultando | sin_conexion | `gh_latest_tag` devuelve error | `curl.exe` exit != 0, sin URL efectiva o prefijo incorrecto | `main.blood:gh_latest_tag` (90-111); `check_update` (126) |
| consultando | al_dia | consulta ok | `latest.len() > 0 && latest != VERSION` es falso | `main.blood:120` |
| consultando | disponible | consulta ok | `latest != VERSION` | `main.blood:120-124` |
| disponible | preparando | `POST /api/update/install` | `available` true y `url` no vacía; si no, devuelve el `info` tal cual | `main.blood:149-152` |
| preparando | error_etapa | `make_dir_all` falla | — | `main.blood:154-157` |
| preparando | descargando | carpeta creada | — | `main.blood:158-168` |
| descargando | error_etapa | `curl.exe` falla | exit != 0 o error de proceso | `main.blood:169-174` |
| descargando | verificando | zip descargado | — | `main.blood:177-189` |
| verificando | error_etapa | `SHA256SUMS.txt` no descarga o no se lee | — | `main.blood:194-201` |
| verificando | error_sha | hash esperado ausente o distinto | `expected.len() != 64 \|\| expected != actual` | `main.blood:202-205` |
| verificando | extrayendo | hash coincide | — | `main.blood:208-217` |
| extrayendo | error_etapa | `tar.exe` falla | exit != 0 | `main.blood:218-223` |
| extrayendo | lanzando | extracción ok | — | `main.blood:226-235` |
| lanzando | error_etapa | escribir `apply-update.ps1` falla | `write_atomic` error | `main.blood:235-238` |
| lanzando | aplicando | `spawn_io` + `detach` ok | — | `main.blood:250-262` |
| lanzando | error_etapa | `spawn_io` falla o `detach` devuelve error | — | `main.blood:262-265` |
| aplicando | (fin) | respuesta `200` con `available: false`, `error: ""` | — | `main.blood:267` |

> Inferred: las etapas `preparando` → `aplicando` ocurren dentro de una misma petición HTTP; el servidor no guarda estado de instalación, así que si el cliente se desconecta el proceso sigue igual.

## Aplicación en segundo plano (`apply-update.ps1` y la UI)

```mermaid
stateDiagram-v2
    [*] --> servidor_viejo: respuesta 200 de install
    servidor_viejo --> espera_script: 700 ms [Start-Sleep]
    espera_script --> sin_proceso: Stop-Process goals -Force
    sin_proceso --> copiando: 900 ms [Start-Sleep]
    copiando --> reiniciando: Start-Process goals.exe oculto
    reiniciando --> servidor_nuevo: /api/health responde ok
    servidor_viejo --> servidor_nuevo: UI recarga tras 40 intentos de 1500 ms sin exito
```

| From | To | Trigger | Guard | Code |
|---|---|---|---|---|
| servidor_viejo | espera_script | arranque del script | `Start-Sleep -Milliseconds 700` | `main.blood:229` |
| espera_script | sin_proceso | mata el proceso `goals` | `Get-Process goals` filtrado (si no existe, no hace nada) | `main.blood:230` |
| sin_proceso | copiando | pasa la espera | `Start-Sleep -Milliseconds 900` | `main.blood:231` |
| copiando | reiniciando | copia recursiva de `$Source\*` a `$Dest` | `Copy-Item -Recurse -Force` | `main.blood:232` |
| reiniciando | servidor_nuevo | arranca `goals.exe` oculto | `Start-Process -WindowStyle Hidden` | `main.blood:233` |
| servidor_viejo | servidor_nuevo (UI) | `waitAndReload` consulta `/api/health` cada 1500 ms | recarga cuando `r.ok && (down || i >= 2)`; si no, recarga igual al agotar 40 intentos | `web/assets/js/app.js:365-376` |

## Findings

- **No hay transición de vuelta a "disponible" tras un error de etapa**: `install_update` devuelve `available: true` con `error` (`main.blood:156,174,195,200,205,223,237,265`), así que la UI puede reintentar; el diagrama lo marca como estado terminal con `available: true`, y el reintento es una nueva llamada `POST /api/update/install`. La intención de "error definitivo" no está en el código.
- **`available` puede activarse para una versión anterior**: `available = latest != VERSION` (`main.blood:120`) no ordena versiones; un tag `v0.3.1` con `VERSION = "0.3.2"` pasa a `disponible` y el zip se descarga, verifica e instala (downgrade). El diagrama de intención ("solo actualizaciones más nuevas") no se cumple.
- **"aplicando" no tiene confirmación de éxito**: el servidor responde `available: false` antes de que el script copie nada (`main.blood:267`); la única señal de éxito es que `/api/health` vuelva a responder (`web/assets/js/app.js:371-372`), y si el servidor viejo nunca muere (por ejemplo, proceso con otro nombre que no matchea `Get-Process goals`), la UI ve `ok` viejo y recarga a la versión anterior sin aviso.
- **El script puede fallar en silencio**: `Copy-Item` o `Start-Process` fallando no cambian el resultado de la instalación (`main.blood:228-234` no tiene comprobaciones ni `$ErrorActionPreference`).
- **La UI recarga aunque el health nunca vuelva**: al agotar los 40 intentos, `location.reload()` se ejecuta igual (`web/assets/js/app.js:375`), dejando la pantalla de "No se pudo conectar" (`web/assets/js/app.js:612`).

## Open questions

- ¿Debe el servidor registrar la última instalación intentada (versión, etapa, error) para que la UI pueda informar el resultado tras el reinicio?: `TBD (owner: TBD)`.
- ¿Debe rechazarse la instalación cuando `latest` es anterior a `VERSION`?: `TBD (owner: TBD)`.
- ¿Debe la UI distinguir "servidor reiniciándose" de "instalación fallida" en vez de recargar siempre?: `TBD (owner: TBD)`.
