---
title: Actualizaciones
owner: TBD
sources:
  - domain.blood
  - main.blood
  - app/main.blood
  - tools/release.blood
  - main_tests.blood
  - app/app_tests.blood
verified: 74c49c4
status: current
---

# Actualizaciones

Goals se actualiza desde la propia app: **Configuración → Actualizaciones** consulta la última release publicada en el repo público `getodevel-source/goals` y, si hay una versión más nueva, descarga el zip, verifica su SHA-256 y lo aplica en segundo plano. Todo el mecanismo vive en `domain.blood` (`namespace pumpum.domain`), compartido por la app y la API; no hay archivos `.ps1` en disco.

Casos de uso (uno por línea):

- Buscar si hay versión nueva (`app/main.blood`, `Msg.CfgUpdateCheck` → `pumpum.domain.check_update()`; por HTTP `GET /api/update/check`).
- Instalar la versión nueva (`app/main.blood`, `Msg.CfgUpdateInstall` → `pumpum.domain.install_update_restarting("GoalsApp.exe")`; por HTTP `POST /api/update/install` → `install_update()`, que reinicia `goals.exe`).
- Publicar una release compatible: la arma `release.exe` (`tools/release.blood`), que produce `dist/Goals-<ver>-windows-x86_64.zip` y `dist/SHA256SUMS.txt`.

## Components (C4 level 3)

```mermaid
flowchart TB
    subgraph app["App nativa (app/main.blood)"]
        card["draw_config: card Actualizaciones<br/>upd_state, upd_msg, botón Buscar / Instalar"]
        quit["cmds.quit() tras instalar"]
    end
    subgraph dom["Dominio Blood (domain.blood)"]
        chk["check_update / gh_latest_tag"]
        inst["install_update_restarting(exe)"]
        sha["sha256_file / expected_sha_for"]
        script["update_apply_script(source, dest, exe)"]
    end
    subgraph ext["Externos"]
        gh["GitHub releases"]
        curl["curl.exe"]
        tar["tar.exe"]
        ps["powershell.exe -Command<br/>(aplicador inline, detached)"]
    end
    card -->|"CfgUpdateCheck"| chk
    card -->|"CfgUpdateInstall"| inst
    quit --> inst
    chk --> curl --> gh
    inst --> chk
    inst --> curl
    inst --> sha
    inst --> tar
    inst --> script --> ps
```

| Component | Responsibility | Code |
|---|---|---|
| Card de Actualizaciones | Muestra el chip de versión, el botón "Buscar actualización", el estado (`error`, `available` con botón Instalar, "última versión") y las notas si vinieran | `app/main.blood:draw_config`, `upd_state_text`, `upd_state_col` |
| `check_update` | `gh_latest_tag` (curl al redirect de `releases/latest`) → `UpdateInfo { current, latest, available: version_newer(latest, APP_VERSION), url, notes: "", error }` | `domain.blood:check_update`, `gh_latest_tag`, `version_newer` |
| `install_update_restarting(exe)` | Repite `check_update`, descarga zip y `SHA256SUMS.txt`, verifica SHA-256, extrae con `tar.exe`, genera el aplicador y lo lanza detached | `domain.blood:install_update_restarting` |
| `install_update` | Envoltorio para la API: `install_update_restarting("goals.exe")` | `domain.blood:install_update` |
| `expected_sha_for` / `sha256_file` | Buscan el hash de 64 hex del asset en `SHA256SUMS.txt` y calculan el SHA-256 del zip descargado | `domain.blood:expected_sha_for`, `sha256_file` |
| `update_apply_script` | Script PowerShell inline: espera a que el proceso termine, lo mata, duplica `<source>/*` sobre `<dest>` y relanza el exe oculto | `domain.blood:update_apply_script`, `process_name_of` |
| `release.exe` | Compila los tres exes, arma el zip y `SHA256SUMS.txt` con el formato que consume `expected_sha_for` | `tools/release.blood:main` |

## Depends on / used by

- Constantes: `UPDATE_REPO = "getodevel-source/goals"` y `APP_VERSION` en `domain.blood`.
- Herramientas del sistema: `curl.exe` (redirect de GitHub y descargas), `tar.exe` (descompresión), `powershell.exe` (aplicador).
- La tarjeta vive en Configuración; ver [Configuración](../settings/README.md).
- Empaquetado y publicación: [../../architecture/deployment.md](../../architecture/deployment.md) y [../../operations/deploy-and-rollback.md](../../operations/deploy-and-rollback.md).

## Findings

- **`notes` siempre viene vacío.** `check_update` arma `notes: ""` y no consulta notas de la release, aunque la card tiene lugar para mostrarlas.
- **El aplicador no reporta fallos.** `update_apply_script` no devuelve resultado (corre detached) y no escribe log: si `Copy-Item` o `Start-Process` fallan, la app ya se cerró y nadie se enteró.
- **El aplicador cierra el proceso por nombre.** `process_name_of(exe)` convierte `GoalsApp.exe` en `GoalsApp` y hace `Stop-Process -Force` sobre todos los procesos con ese nombre.
- **No se limpia `data/updates/<ver>/`.** Quedan `Goals.zip`, `SHA256SUMS.txt` y lo extraído; retención `TBD (owner: TBD)`.
- **La API y la app instalan distinto ejecutable.** La app instala y reinicia `GoalsApp.exe` (se cierra sola con `cmds.quit()`); la ruta HTTP instala `goals.exe`, que reinicia la API.
- **El health check de la API no tiene PIN.** `/api/health` es la única ruta exenta, así que el polling tras el reinicio funciona con PIN activo.

## See also

[Datos](data.md) · [Estados](states.md) · [Flujos](flows.md) · [Configuración](../settings/README.md) · [Deploy y rollback](../../operations/deploy-and-rollback.md)

## Open questions

- ¿Debe la card mostrar las notas de la release (`notes`)? `TBD (owner: TBD)`
- ¿Debe limpiarse `data/updates/<ver>/` después de aplicar? `TBD (owner: TBD)`
- ¿Debe el aplicador escribir un log de resultado? `TBD (owner: TBD)`
- ¿Debe la app verificar también la versión de `goals.exe` antes de actualizar? `TBD (owner: TBD)`
