---
title: Deployment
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

# Deployment

Goals no tiene servidor central ni CI: se compila y empaqueta localmente con la herramienta Blood `release.exe` (`tools/release.blood`), se publica como zip en GitHub (`getodevel-source/goals`) y cada usuario lo descomprime en su PC (`README.md`). La app se actualiza desde Configuración → Actualizaciones (`domain.blood:check_update`, `domain.blood:install_update_restarting`).

```mermaid
flowchart TB
    dev["Desarrollador<br/>(repo local)"] -->|"blood build"| exes["goals.exe + GoalsApp.exe + GoalsDesktop.exe"]
    exes -->|"release.exe (tools/release.blood)"| dist["dist/Goals-&lt;ver&gt;/<br/>+ zip + SHA256SUMS.txt"]
    dist -->|"gh release create vX.Y.Z"| gh["GitHub release<br/>getodevel-source/goals"]
    gh -->|"descarga zip"| user["PC del usuario"]
    user -->|"descomprimir + GoalsDesktop.exe"| run["goals.exe :8787<br/>+ GoalsApp.exe (PoraUI)"]
    run -->|"GET /api/update/check<br/>POST /api/update/install"| gh
    gh -->|"zip + SHA256SUMS a data/updates/&lt;ver&gt;/"| apply["aplicador PowerShell inline<br/>(detached)"]
    apply -->|"mata goals, copia, reinicia"| run
```

## Ambientes

| Ambiente | URL | Dónde corre | Desplegado por | Datos |
|---|---|---|---|---|
| Desarrollo local | `http://127.0.0.1:8787` | Repo clonado en la PC; los tres exes en la raíz (`AGENTS.md`) y `GOALS_HOME` opcional apuntando al repo | Manual: `blood build` de los tres entries y ejecutar `GoalsDesktop.exe` / `GoalsApp.exe` | `<repo>/data/goals.json` |
| Instalación de usuario | `http://127.0.0.1:8787` local; opcional URL de Tailscale en `GOALS_PUBLIC_URL` (`domain.blood:public_url`) | Carpeta descomprimida del zip (por ejemplo `%LOCALAPPDATA%\Programs\Goals`) | Descomprimir `Goals-<ver>-windows-x86_64.zip` y abrir `GoalsDesktop.exe` | `<home>/data/goals.json`, donde `<home>` = `GOALS_HOME` o carpeta del ejecutable (`domain.blood:data_home`) |
| Release publicada | `https://github.com/getodevel-source/goals/releases` (`domain.blood:UPDATE_REPO`) | GitHub | Manual: commit + tag `vX.Y.Z` + `gh release create` (`AGENTS.md`) | Assets `Goals-<ver>-windows-x86_64.zip` y `SHA256SUMS.txt` |

## Flujo de build y publicación

1. Actualizar la versión en `domain.blood` (`pub const APP_VERSION`) y en `package.blood` (`version`). La herramienta de release lee `pumpum.domain.APP_VERSION` para nombrar el stage, el zip y el archivo `VERSION`.
2. Compilar y correr la herramienta (`AGENTS.md`):

```powershell
blood build pumpum.release.main -o .\release.exe
.\release.exe                # todo
.\release.exe --skip-build   # sin checks ni builds: copia los exes de la raíz
.\release.exe --no-zip       # stage sin zip ni SHA256SUMS
```

   - Salvo `--skip-build`, corre `blood check`, `blood lint` y `blood test` y aborta si alguno falla; compila `goals.exe` (`pumpum.main`), `GoalsApp.exe` (`pumpum.app.main`) y `GoalsDesktop.exe` (`pumpum.launcher.main`) directamente dentro del stage.
   - Rehace de cero `dist/Goals-<ver>/`, copia `README.md`, escribe `VERSION` con la versión.
   - Con `--no-zip` termina ahí.
   - Comprime `dist/Goals-<ver>-windows-x86_64.zip` con `tar.exe` (sólo `goals.exe`, `GoalsApp.exe`, `GoalsDesktop.exe`, `README.md` y `VERSION`) y escribe `dist/SHA256SUMS.txt` con el SHA-256 del zip.
3. Publicar con `gh release create vX.Y.Z dist/Goals-X.Y.Z-windows-x86_64.zip dist/SHA256SUMS.txt`. El tag debe ser `v<ver>` porque `check_update()` arma las URLs de descarga con `v${latest}` (`domain.blood:update_asset_name`, `update_zip_url`).

`dist/`, `data/`, los `.exe`, `release.exe`, `.blood/` y `/.refs/` están ignorados por git (`.gitignore`).

El paquete `pumpum` declara las deps de la app nativa (`ui`, `ui.app`, `poraui.core`, `poraui.theme`, `poraui`, `package.blood`, fijadas en `package.lock`: `http` en `refs/tags/v0.0.28` y `poraui*` en `v0.4.0`, 21 deps). El ícono de Windows (`assets/goals.ico`) y los metadatos del producto se declaran en `package.blood`.

## Instalación en la PC del usuario

No hay instalador: el zip trae los tres ejecutables, `README.md` y `VERSION`. Se descomprime en cualquier carpeta y se abre `GoalsDesktop.exe`, que:

1. verifica que exista `GoalsApp.exe` en la carpeta (`desktop/goals_launcher.blood:main`);
2. prueba `/api/health` en `127.0.0.1:8787` (curl con fallback TCP, `api_up`);
3. si la API no responde y `goals.exe` existe, lo arranca detached y espera hasta 15 s (`wait_api_up`);
4. lanza `GoalsApp.exe` detached.

Los errores salen por stderr con código de salida 1 (`no se encontró ...`, `el servidor no respondió ...`).

El inicio automático con Windows se configura desde la app: `pumpum.domain.autostart_apply` escribe `Goals.vbs` en la carpeta Startup (`domain.blood:1558`) apuntando a `GOALS_EXE` o `${exe_dir()}/goals.exe`.

## Actualización y rollback

El flujo completo de actualización (check, descarga, verificación SHA-256, aplicador inline, polling de `/api/health` y recarga) y el rollback manual están documentados en [../operations/deploy-and-rollback.md](../operations/deploy-and-rollback.md). Los archivos temporales de actualización viven en `<home>/data/updates/<ver>/` y el aplicador es un script PowerShell generado en memoria (`domain.blood:update_apply_script`), sin archivos `.ps1` en disco; `data/goals.json` no se toca.

## Desarrollo local

- Toolchain: `blood` en `%LOCALAPPDATA%\Programs\Blood\bin` y LLVM en `%LOCALAPPDATA%\Programs\LLVM\bin` (`AGENTS.md`).
- Arranque: no hay scripts de arranque; se ejecutan los binarios compilados (`.\GoalsApp.exe`, `.\goals.exe`, `.\GoalsDesktop.exe`). La API escribe su mensaje de arranque y sus errores por stderr.
- Puerto `8787` (`main.blood:PORT`, `http.serve_with` en `main.blood:main`). Acceso remoto opcional: `tailscale serve --bg --https=8444 http://127.0.0.1:8787` (`README.md`, `AGENTS.md`), que expone la URL configurada en `GOALS_PUBLIC_URL` (`domain.blood:public_url`).
- Prueba del lanzador en seco: `$env:GOALS_LAUNCHER_DRY='1'; .\GoalsDesktop.exe` (`README.md`, `desktop/goals_launcher.blood:is_dry`).
- Renders headless de la app: `GOALS_PORA_SCREEN=<pantalla>` + `.\GoalsApp.exe --headless-render` (`app/main.blood:headless_render`).
- Detalle paso a paso en [../operations/local-setup.md](../operations/local-setup.md); variables y constantes en [../operations/config.md](../operations/config.md).

> Inferred: al no existir CI ni workflow en el repo (no hay `.github/`), los checks de `release.exe` son el único gate automático antes de publicar; la disciplina de tag y `gh release create` queda a cargo de quien publica (`AGENTS.md`).

## Open questions

- ¿Quién aprueba publicar una release y qué verificación mínima se exige antes del tag? `TBD (owner: TBD)`
- ¿Debe haber CI (por ejemplo GitHub Actions) que corra `blood check/lint/test` y `release.exe`? `TBD (owner: TBD)`
- ¿Se soportan otras arquitecturas o versiones de Windows además de Windows 10/11 x86-64? `TBD (owner: TBD)`
- ¿Cuánto se conservan los directorios `data/updates/<ver>/` en la máquina del usuario? `TBD (owner: TBD)`
- ¿Conviene volver a tener accesos directos (`Goals.lnk`) en Escritorio/Menú Inicio ahora que no hay instalador? `TBD (owner: TBD)`
