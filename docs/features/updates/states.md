---
title: Actualizaciones — estados
owner: TBD
sources:
  - domain.blood
  - main.blood
  - app/main.blood
verified: 74c49c4
status: current
---

# States

## Estado de la card de Actualizaciones (`Model.upd_state`)

```mermaid
stateDiagram-v2
    [*] --> idle
    idle --> error: check_update devuelve error
    idle --> available: available=true
    idle --> uptodate: available=false y error=""
    available --> error: install falla en alguna etapa
    available --> error: "No hay una actualización disponible para instalar"
    available --> installed: install ok → cmds.quit()
    error --> idle: nuevo CfgUpdateCheck
    uptodate --> idle: nuevo CfgUpdateCheck
    installed --> [*]
```

| From | To | Trigger | Guard | Code |
|---|---|---|---|---|
| `idle` / cualquier estado | `error` | `Msg.CfgUpdateCheck` con `info.error.len() > 0` | — | `app/main.blood:on` (`CfgUpdateCheck`) |
| `idle` / cualquier estado | `available` | `Msg.CfgUpdateCheck` con `info.available` | — | `app/main.blood:on` (`CfgUpdateCheck`) |
| `idle` / cualquier estado | `uptodate` | `Msg.CfgUpdateCheck` sin error y `available == false` | — | `app/main.blood:on` (`CfgUpdateCheck`) |
| `available` | `error` | `Msg.CfgUpdateInstall` con `info.error` o con `available: true` (la release cambió entre check e install) | sólo si `upd_state == "available"` | `app/main.blood:on` (`CfgUpdateInstall`) |
| `available` | `installed` | `Msg.CfgUpdateInstall` con `available: false` y `error == ""` | luego llama `cmds.quit()` | `app/main.blood:on` (`CfgUpdateInstall`) |
| otro | — | `Msg.CfgUpdateInstall` | no hace nada si `upd_state != "available"` | `app/main.blood:on` |

## Aplicación en segundo plano (aplicador inline)

```mermaid
stateDiagram-v2
    [*] --> descargando: check_update disponible
    descargando --> fallo: curl del zip falla
    descargando --> verificando: zip + SHA256SUMS.txt descargados
    verificando --> fallo: hash no coincide o falta el asset
    verificando --> extrayendo: SHA-256 ok
    extrayendo --> lanzando: tar.exe ok
    extrayendo --> fallo: tar.exe falla
    lanzando --> aplicando: spawn detached de PowerShell ok
    lanzando --> fallo: spawn/detach falla
    aplicando --> proceso_cerrado: Stop-Process -Force
    proceso_cerrado --> copiando: Copy-Item -Recurse -Force
    copiando --> relanzado: Start-Process del exe oculto
    relanzado --> [*]
    fallo --> [*]
```

| Estado | Evento | Guard | Code |
|---|---|---|---|
| `descargando` | `No se pudo preparar la carpeta de la actualización.` | `make_dir_all` falla | `domain.blood:install_update_restarting` |
| `descargando` | `No se pudo descargar la actualización.` | `curl.exe` del zip falla | `domain.blood:install_update_restarting` |
| `verificando` | `No se pudo verificar la actualización (falta SHA256SUMS).` | `curl.exe` de `SHA256SUMS.txt` falla | `domain.blood:install_update_restarting` |
| `verificando` | `No se pudo verificar la actualización (no se pudo leer SHA256SUMS).` | no se puede leer el archivo | `domain.blood:install_update_restarting` |
| `verificando` | `La verificación SHA-256 falló; no se instaló.` | hash distinto o `expected_sha_for` vacío | `domain.blood:install_update_restarting` |
| `extrayendo` | `No se pudo descomprimir la actualización.` | `tar.exe -xf` falla | `domain.blood:install_update_restarting` |
| `lanzando` | `No se pudo iniciar la instalación.` | `spawn_io`/`detach` falla | `domain.blood:install_update_restarting` |

## Findings

- **"installed" no confirma que la copia haya funcionado**: `install_update_restarting` devuelve `available: false, error: ""` antes de que el aplicador copie nada; la única señal real es que el exe relanzado muestre la versión nueva.
- **La app se cierra antes de que el aplicador termine**: `cmds.quit()` se ejecuta al recibir la respuesta; el aplicador espera a que el proceso desaparezca (10 × 100 ms), lo mata si sigue vivo, copia y relanza.
- **El aplicador no verifica el resultado de `Copy-Item` ni de `Start-Process`**: si la copia falla, el exe viejo vuelve a abrirse con la versión vieja.
- **La API reinicia `goals.exe`, no `GoalsApp.exe`**: `POST /api/update/install` usa `install_update()`; si la app está abierta, sigue con el binario viejo hasta que se cierre.

## Open questions

- ¿Debe la app esperar confirmación del aplicador (por ejemplo un archivo marcador) en vez de asumir éxito? `TBD (owner: TBD)`
- ¿Debe el aplicador registrar fallos en un log? `TBD (owner: TBD)`
- ¿Debe la instalación por API reiniciar también la app? `TBD (owner: TBD)`
