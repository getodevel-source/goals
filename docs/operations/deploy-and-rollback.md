---
title: Deploy y rollback
owner: TBD
sources:
  - tools/release.blood
  - main.blood
  - domain.blood
  - app/main.blood
  - desktop/goals_launcher.blood
  - package.blood
  - package.lock
  - README.md
  - AGENTS.md
  - .gitignore
verified: 74c49c4
status: current
---

# Deploy y rollback

Goals no tiene servidor central ni CI: cada instalación es local y las releases se publican como zip en GitHub (`UPDATE_REPO = "getodevel-source/goals"`, `domain.blood:UPDATE_REPO`). El deploy es manual con la herramienta Blood `release.exe` y el actualizador de la app aplica el zip en la máquina del usuario.

## Deploy (publicar una release)

1. Actualizar la versión en los dos lugares que el repo mantiene sincronizados a mano:
   - `domain.blood` (`pub const APP_VERSION: str = "0.6.0"`)
   - `package.blood` (`version: "0.6.0"`)
2. Correr la herramienta de release (`tools/release.blood`):
   ```powershell
   blood build pumpum.release.main -o .\release.exe
   .\release.exe --skip-build   # o --no-zip
   ```
   La herramienta (`tools/release.blood:main`):
   - Toma la versión de `pumpum.domain.APP_VERSION` y rehace de cero el staging `dist/Goals-<ver>/`.
   - Con `--skip-build` copia los exes ya compilados de la raíz; si no, antepone LLVM y Blood al `Path` de los hijos (`path_prefix`, `child_env`), corre `blood check`, `blood lint` y `blood test` (aborta si cualquiera falla) y compila `GoalsApp.exe` (`pumpum.app.main`) y `GoalsDesktop.exe` (`pumpum.launcher.main`) en la raíz del staging y `goals.exe` (`pumpum.main`) en `api/goals.exe` (layout compatible con el updater viejo, que no podía pisar `goals.exe` en ejecución).
   - Copia `README.md`, `assets/fonts/` (Fraunces TTF + itálica + OFL) y escribe `VERSION` con la versión.
   - Con `--no-zip` termina acá.
   - Comprime `dist/Goals-<ver>-windows-x86_64.zip` con `tar.exe` (contenido: `GoalsApp.exe`, `GoalsDesktop.exe`, `api/goals.exe`, `README.md`, `VERSION` y `assets/`) y escribe `dist/SHA256SUMS.txt` con el SHA-256 en minúsculas del zip.
3. Publicar: commit + tag `vX.Y.Z` + `gh release create vX.Y.Z dist/Goals-X.Y.Z-windows-x86_64.zip dist/SHA256SUMS.txt --title "Goals vX.Y.Z" --notes "..."` (`AGENTS.md`, `README.md`).

El tag debe ser `v<version>`: `check_update()` deriva la URL del zip como `https://github.com/<repo>/releases/download/v<latest>/Goals-<latest>-windows-x86_64.zip` y de `SHA256SUMS.txt` (`domain.blood:update_zip_url`, `update_sums_url`).

## Cómo se aplica una actualización en la máquina del usuario

La app consulta e instala desde **Configuración → Actualizaciones** (`app/main.blood:draw_config`, mensajes `CfgUpdateCheck` / `CfgUpdateInstall`), llamando directo a `pumpum.domain.check_update()` e `install_update_restarting("GoalsApp.exe")`. La API expone el mismo par por HTTP (`GET /api/update/check`, `POST /api/update/install` → `pumpum.domain.install_update()` que reinicia `goals.exe`).

```mermaid
sequenceDiagram
    participant App as GoalsApp.exe (PoraUI)
    participant Dom as pumpum.domain
    participant GH as GitHub releases
    participant PS as PowerShell inline (detached)
    App->>Dom: check_update()
    Dom->>GH: curl -fsSL -H Cache-Control:no-cache releases/latest
    GH-->>Dom: redirect a /releases/tag/vX.Y.Z
    Dom-->>App: UpdateInfo {current, latest, available, url, error}
    App->>Dom: install_update_restarting("GoalsApp.exe")
    Dom->>GH: curl zip + SHA256SUMS.txt a data/updates/<ver>/
    Dom->>Dom: verifica SHA-256 (std.crypto.sha256)
    Dom->>Dom: tar.exe -xf zip -C data/updates/<ver>/
    Dom->>PS: spawn detached con update_apply_script(source, dest, "GoalsApp.exe")
    Dom-->>App: 200 UpdateInfo {available:false, error:""}
    App->>App: cmds.quit() (la app se cierra)
    PS->>PS: cierra GoalsApp y goals, espera 700 ms
    PS->>PS: copia archivo por archivo con reintentos (assets, exes, README, VERSION)
    PS->>PS: copia api/goals.exe → goals.exe y limpia api/
    PS->>App: Start-Process goals.exe y GoalsApp.exe ocultos
```

Referencias del flujo:

- `gh_latest_tag()` (`domain.blood`) usa `curl.exe -fsSL --max-time 20 -H "Cache-Control: no-cache" -o NUL -w "%{url_effective}"` contra `https://github.com/<repo>/releases/latest`, sin API de GitHub.
- `check_update()` (`domain.blood:1784`) compara `latest != APP_VERSION`; si falla devuelve `available:false` con `error: "No se pudo consultar GitHub (revisá la conexión)."`.
- `install_update_restarting(exe)` (`domain.blood:1810`): descarga zip y `SHA256SUMS.txt` a `${data_home()}/data/updates/<latest>/`; valida que `expected_sha_for()` encuentre el hash de 64 hex del asset `Goals-<latest>-windows-x86_64.zip` y que coincida con `sha256_file()`; extrae con `tar.exe -xf`; genera el aplicador con `update_apply_script(source, dest, exe)` y lo lanza detached con `powershell.exe -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -Command …`.
- `update_apply_script()` (`domain.blood`): script inline (sin `.ps1` en disco) que cierra `GoalsApp` y `goals`, copia cada archivo con `CopyRetry` (hasta 30 reintentos de 200 ms) para no abortar si un archivo sigue bloqueado, copia `api/goals.exe` sobre `goals.exe`, limpia `api/`, registra en `<dest>/data/update-apply.log` y relanza la API y la app (o sólo la API si el target es `goals.exe`).
- `api_migration_script()` / `migrate_api_layout()` (`domain.blood`): al arrancar la app, si existe `<home>/api/goals.exe` (release instalada por el updater v0.4.2, que no podía reemplazar `goals.exe` bloqueado), detiene la API, copia el exe nuevo a `goals.exe`, limpia `api/` y reinicia la API. El lanzador también copia `api/goals.exe` a la raíz en instalaciones manuales limpias.
- Los datos sobreviven: el aplicador no toca `<dest>/data/`, y el zip no incluye `data/`.

## Verificar tras un deploy

- `GET /api/health` responde `{"ok":true}` (`main.blood:handle`).
- `GET /api/system` devuelve el `version` nuevo (`main.blood:system_info`).
- `data/goals.json` sigue existiendo y con los datos previos.
- En la app, Configuración muestra el chip con la versión nueva (`app/main.blood:draw_config`).

## Rollback

No existe un rollback automático en el código. Lo que sí existe:

- **Reinstalación manual desde el zip anterior**: descargar `Goals-<ver-anterior>-windows-x86_64.zip` del release anterior, cerrar la app y la API y descomprimir sobre la carpeta de instalación. Los datos en `data/goals.json` no se tocan.
- **Volver a ejecutar el actualizador apuntando a la versión anterior**: no está soportado por el código; `install_update_restarting()` siempre consulta `releases/latest` y sólo ofrece instalar si `latest != APP_VERSION`. No hay endpoint para fijar una versión.
- **Respaldo de datos**: la app exporta el `AppData` completo a `data/goals.export.json` (`domain.blood:export_backup`) y lo reimporta con `import_backup`; por HTTP, `GET /api/export` y `POST /api/import`. Es respaldo de datos, no de binarios.
- **Si el `data/goals.json` quedó incompatible** tras un cambio de esquema, la API y la app lo renombran a `data/goals.old.json` y arrancan con `empty_data()` (`main.blood:load_data`, `app/main.blood:load_data`); recuperar el contenido requiere editar/importar el JSON viejo a mano.

## Open questions

- ¿Debe existir un rollback automatizado (por ejemplo, endpoint o comando que instale una versión anterior)? `TBD (owner: TBD)`.
- ¿Cuánto se conservan los zips de releases anteriores y los directorios `data/updates/<ver>/`? `TBD (owner: TBD)`.
- ¿Quién aprueba publicar una release y qué verificación mínima se exige antes del tag? `TBD (owner: TBD)`.
- ¿Conviene que `release.exe` acepte también `--version X.Y.Z` en vez de depender sólo de `APP_VERSION`? `TBD (owner: TBD)`.
