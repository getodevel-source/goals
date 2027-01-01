---
title: Deploy y rollback
owner: TBD
sources:
  - scripts/build-release.ps1
  - main.blood
  - domain.blood
  - desktop/goals_launcher.blood
  - package.blood
  - package.lock
  - web/index.html
  - web/sw.js
  - README.md
  - AGENTS.md
  - .gitignore
verified: 74c49c4
status: current
---

# Deploy y rollback

Goals no tiene servidor central ni CI: cada instalación es local y las releases se publican como zip en GitHub (`UPDATE_REPO = "getodevel-source/goals"`, `main.blood:11`). El deploy es manual y el actualizador de la app aplica el zip en la máquina del usuario.

## Deploy (publicar una release)

1. Actualizar la versión en los cuatro lugares que el repo mantiene sincronizados a mano:
   - `package.blood:3` (`version: "0.3.2"`)
   - `main.blood:9` (`const VERSION: str = "0.3.2"`)
   - `web/index.html:9`, `web/index.html:17-18`, `web/index.html:37` (`goals-version` y `?v=`)
   - `web/sw.js:2` (`CACHE = 'goals-v6'`)
2. Correr el empaquetado (`scripts/build-release.ps1`):
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\scripts\build-release.ps1 [-SkipBuild] [-NoZip] [-Version X.Y.Z]
   ```
   El script (`scripts/build-release.ps1:1-92`):
   - Toma `Version` del parámetro o de `package.blood` (`:13-17`).
   - Salvo `-SkipBuild`, antepone LLVM y Blood al PATH (`:21`) y corre `blood check`, `blood lint`, `blood test` (aborta si cualquiera falla, `:22-30`), compila `goals.exe` (`:32-33`) y `GoalsDesktop.exe` (`:35-36`).
   - Con `-NoZip` termina acá (`:39`).
   - Arma el staging `dist/Goals-<ver>/` (`:41-44`) con `goals.exe`, `GoalsDesktop.exe`, `web/`, `scripts/{toast,start,stop}.ps1`, `README.md`, un archivo `VERSION` (`:47-55`) y genera `install.ps1` (`:58-78`) que copia todo a `%LOCALAPPDATA%\Programs\Goals` y crea accesos directos `Goals.lnk` en Escritorio y Menú Inicio apuntando a `GoalsDesktop.exe`.
   - Comprime `dist/Goals-<ver>-windows-x86_64.zip` (`:80-82`) y escribe `dist/SHA256SUMS.txt` con el SHA-256 en minúsculas del zip (`:85-90`).
3. Publicar: commit + tag `vX.Y.Z` + `gh release create vX.Y.Z dist/Goals-X.Y.Z-windows-x86_64.zip dist/SHA256SUMS.txt --title "Goals vX.Y.Z" --notes "..."` (`AGENTS.md:23`, `README.md:90`).

El tag debe ser `v<version>`: `check_update()` deriva la URL del zip como `https://github.com/<repo>/releases/download/v<latest>/Goals-<latest>-windows-x86_64.zip` y de `SHA256SUMS.txt` (`main.blood:121`, `main.blood:179`).

El staging no incluye la app nativa (`app/`): `build-release.ps1` sólo compila `pumpum.main` y `pumpum.launcher.main` (`:32-36`) y no copia `app/` (`:47-55`). Las deps que agrega el paquete para esa app (`ui`, `ui.app`, `poraui*`, `package.blood:7-11`) quedan fijadas en `package.lock` (21 deps; `poraui*` en `:57-80`).

## Cómo se aplica una actualización en la máquina del usuario

La app consulta e instala desde **Configuración → Actualizaciones** (`web/assets/js/views.js:670-684`), que llama `GET /api/update/check` y `POST /api/update/install` (`main.blood:488-489`).

```mermaid
sequenceDiagram
    participant UI as Frontend (app.js)
    participant Srv as goals.exe
    participant GH as GitHub releases
    participant PS as apply-update.ps1
    UI->>Srv: GET /api/update/check
    Srv->>GH: curl -fsSL -H Cache-Control:no-cache releases/latest
    GH-->>Srv: redirect a /releases/tag/vX.Y.Z
    Srv-->>UI: UpdateInfo {current, latest, available, url, error}
    UI->>Srv: POST /api/update/install
    Srv->>GH: curl zip + SHA256SUMS.txt a data/updates/<ver>/
    Srv->>Srv: verifica SHA-256 (std.crypto.sha256)
    Srv->>Srv: tar.exe -xf zip -C data/updates/<ver>/
    Srv->>PS: spawn detached (own_group) con -Dest <home> -Source <dir>
    Srv-->>UI: 200 UpdateInfo {available:false, error:""}
    PS->>PS: espera 700 ms, mata goals, espera 900 ms
    PS->>PS: Copy-Item -Recurse -Force <source>/* <dest>
    PS->>Srv: inicia goals.exe oculto
    loop 40 x 1500 ms
        UI->>Srv: GET /api/health
    end
    UI->>UI: location.reload()
```

Referencias del flujo:

- `gh_latest_tag()` (`main.blood:90-111`) usa `curl.exe -fsSL --max-time 20 -H "Cache-Control: no-cache" -o NUL -w "%{url_effective}"` contra `https://github.com/<repo>/releases/latest`, sin API de GitHub.
- `check_update()` (`main.blood:113-128`) compara `latest != VERSION`; si falla devuelve `available:false` con `error: "No se pudo consultar GitHub (revisá la conexión)."`.
- `install_update()` (`main.blood:148-268`): descarga zip (timeout 180 s) y `SHA256SUMS.txt` (30 s) a `${data_home()}/data/updates/<latest>/`; valida que `expected_sha_for()` encuentre el hash de 64 hex del asset `Goals-<latest>-windows-x86_64.zip` y que coincida con `sha256_file()`; extrae con `tar.exe -xf`; escribe `data/updates/apply-update.ps1` con `write_atomic` y lo lanza detached con `powershell.exe -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File … -Dest <home> -Source <dir>`.
- `apply-update.ps1` (contenido embebido en `main.blood:228-234`): duerme 700 ms, mata `goals`, duerme 900 ms, copia `<source>/*` sobre `<dest>` y relanza `goals.exe` oculto en `<dest>`.
- El frontend espera hasta 40 ciclos de 1500 ms consultando `/api/health` y recarga (`web/assets/js/app.js:363-386`).
- Los datos sobreviven: `apply-update.ps1` no toca `<dest>/data/`, y el zip no incluye `data/` (`scripts/build-release.ps1:47-55`).

## Verificar tras un deploy

- `GET /api/health` responde `{"ok":true}` (`main.blood:508`).
- `GET /api/system` devuelve el `version` nuevo (`main.blood:402`).
- `data/goals.json` sigue existiendo y con los datos previos; en una instalación real el README registra esta prueba de punta a punta (`README.md:140`).
- En la UI, Configuración → Actualizaciones muestra la versión en el pill (`web/assets/js/views.js:679`).

## Rollback

No existe un rollback automático en el código. Lo que sí existe:

- **Reinstalación manual desde el zip anterior**: los zips de releases previas se publican como assets del release anterior en GitHub; descargar `Goals-<ver-anterior>-windows-x86_64.zip`, descomprimirlo y ejecutar `install.ps1` (o copiar el contenido sobre `%LOCALAPPDATA%\Programs\Goals` con `goals.exe` detenido). `install.ps1` hace `Copy-Item -Recurse -Force` sobre el destino (`scripts/build-release.ps1:58-78`); no borra archivos que ya no estén en el zip. Los datos en `data/goals.json` no se tocan.
- **Volver a ejecutar el actualizador apuntando a la versión anterior**: no está soportado por el código; `install_update()` siempre consulta `releases/latest` (`main.blood:149`) y solo ofrece instalar si `latest != VERSION` (`main.blood:120`, `:150-152`). No hay endpoint para fijar una versión.
- **Respaldo de datos**: `GET /api/export` descarga el `AppData` completo como `goals-backup.json` (`main.blood:513-516`) y `POST /api/import` lo reemplaza (`main.blood:613-619`). Es respaldo de datos, no de binarios.
- **Si el `data/goals.json` quedó incompatible** tras un cambio de esquema, el arranque lo renombra a `data/goals.old.json` y usa la semilla (`main.blood:288-297`); recuperar el contenido requiere editar/importar el JSON viejo a mano.

## Open questions

- ¿Debe existir un rollback automatizado (por ejemplo, endpoint o script que instale una versión anterior)? `TBD (owner: TBD)`.
- ¿Cuánto se conservan los zips de releases anteriores y los directorios `data/updates/<ver>/`? `TBD (owner: TBD)`.
- ¿Quién aprueba publicar una release y qué verificación mínima se exige antes del tag? `TBD (owner: TBD)`.
- ¿Debe `install.ps1` limpiar archivos obsoletos del destino al reinstalar? `TBD (owner: TBD)`.
- ¿Cuándo y cómo entra la app nativa (`app/`) en el zip de release? `TBD (owner: TBD)`.
