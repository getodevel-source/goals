---
title: Deployment
owner: TBD
sources:
  - scripts/build-release.ps1
  - scripts/start.ps1
  - scripts/stop.ps1
  - scripts/toast.ps1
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

# Deployment

Goals no tiene servidor central ni CI: se compila y empaqueta localmente con `scripts/build-release.ps1`, se publica como zip en GitHub (`getodevel-source/goals`) y cada usuario lo instala en su PC (`README.md:70-90`). La app se actualiza desde Configuración → Actualizaciones (`main.blood:check_update`, líneas 113-128; `install_update`, líneas 148-268).

```mermaid
flowchart TB
    dev["Desarrollador<br/>(repo local)"] -->|"blood build"| exes["goals.exe + GoalsDesktop.exe"]
    exes -->|"scripts/build-release.ps1"| dist["dist/Goals-&lt;ver&gt;/<br/>+ zip + SHA256SUMS.txt"]
    dist -->|"gh release create vX.Y.Z"| gh["GitHub release<br/>getodevel-source/goals"]
    gh -->|"descarga zip + install.ps1"| user["PC del usuario"]
    user -->|"install.ps1"| local["%LOCALAPPDATA%\\Programs\\Goals"]
    local -->|"GoalsDesktop.exe"| run["goals.exe :8787<br/>+ ventana Edge/Chrome"]
    run -->|"GET /api/update/check<br/>POST /api/update/install"| gh
    gh -->|"zip + SHA256SUMS a data/updates/&lt;ver&gt;/"| apply["apply-update.ps1<br/>(detached)"]
    apply -->|"mata goals, copia, reinicia"| run
```

## Ambientes

| Ambiente | URL | Dónde corre | Desplegado por | Datos |
|---|---|---|---|---|
| Desarrollo local | `http://127.0.0.1:8787` (`README.md:103`) | Repo clonado en la PC; `GOALS_HOME` = raíz del repo (`scripts/start.ps1:11`), `goals.exe` y `GoalsDesktop.exe` en la raíz (`scripts/start.ps1:4`, `AGENTS.md:12-13`) | Manual: `blood build` + `scripts/start.ps1` (`README.md:94-101`) | `<repo>/data/goals.json`; logs en `data/goals.err.log` y `data/goals.out.log` (`scripts/start.ps1:15`) |
| Instalación de usuario | `http://127.0.0.1:8787` local; opcional `https://geto-1.taile47ce8.ts.net:8444` (`main.blood:PUBLIC_URL`, línea 10) | `%LOCALAPPDATA%\Programs\Goals` (`scripts/build-release.ps1:62`) | `install.ps1` generado por `build-release.ps1` (`:58-78`) o ejecución directa de `GoalsDesktop.exe` desde el zip (`README.md:73`) | `<home>/data/goals.json`, donde `<home>` = `GOALS_HOME` o carpeta del ejecutable (`domain.blood:data_home`, líneas 216-218) |
| Release publicada | `https://github.com/getodevel-source/goals/releases` (`main.blood:UPDATE_REPO`, línea 11) | GitHub | Manual: commit + tag `vX.Y.Z` + `gh release create` (`AGENTS.md:23`, `README.md:90`) | Assets `Goals-<ver>-windows-x86_64.zip` y `SHA256SUMS.txt` (`scripts/build-release.ps1:80-90`) |

## Flujo de build y publicación

1. Actualizar la versión en `package.blood:3`, `main.blood:9` (`VERSION`), `web/index.html:9` y `:17-18`, `:37` (`?v=`) y `web/sw.js:2` (`CACHE`) (`AGENTS.md:23`, `README.md:88`).
2. Correr `powershell -ExecutionPolicy Bypass -File .\scripts\build-release.ps1 [-SkipBuild] [-NoZip] [-Version X.Y.Z]` (`AGENTS.md:17`). El script:
   - Toma `Version` del parámetro o de `package.blood` (`scripts/build-release.ps1:13-17`).
   - Salvo `-SkipBuild`, antepone LLVM y Blood al PATH (`:21`), corre `blood check`, `blood lint`, `blood test` y aborta si alguno falla (`:22-30`), y compila `goals.exe` (`:32-33`) y `GoalsDesktop.exe` (`:35-36`).
   - Con `-NoZip` termina ahí (`:39`).
   - Arma el staging `dist/Goals-<ver>/` (`:41-44`) con `goals.exe`, `GoalsDesktop.exe`, `web/`, `scripts/{toast,start,stop}.ps1`, `README.md` y `VERSION` (`:47-55`), y embebe `install.ps1` (`:58-78`).
   - Comprime `dist/Goals-<ver>-windows-x86_64.zip` (`:80-82`) y escribe `dist/SHA256SUMS.txt` con el SHA-256 del zip (`:85-90`).
3. Publicar con `gh release create vX.Y.Z dist/Goals-X.Y.Z-windows-x86_64.zip dist/SHA256SUMS.txt` (`README.md:90`). El tag debe ser `v<ver>` porque `check_update()` arma las URLs de descarga con `v${latest}` (`main.blood:121`, `:179`).

`dist/` está ignorado por git (`.gitignore:11`); los binarios y `data/` también (`.gitignore:2`, `:10`), al igual que `/.refs/` (`.gitignore:12`).

El paquete `pumpum` declara las deps de la app nativa (`ui`, `ui.app`, `poraui.core`, `poraui.theme`, `poraui`, `package.blood:7-11`, fijadas en `package.lock:57-80`, `:125-140`), pero `scripts/build-release.ps1` sólo compila `pumpum.main` y `pumpum.launcher.main` (`:32-36`) y el staging no copia `app/` (`:47-55`); el binario local `GoalsApp.exe` no se versiona (`.gitignore:2`).

## Instalación en la PC del usuario

`install.ps1` (generado en `scripts/build-release.ps1:58-78`) copia todo el contenido a `%LOCALAPPDATA%\Programs\Goals` (`:62-64`) y crea accesos directos `Goals.lnk` en Escritorio y Menú Inicio apuntando a `GoalsDesktop.exe` con ícono `web\assets\icons\goals.ico` (`:65-76`). Al abrir el acceso directo, `GoalsDesktop.exe` comprueba el puerto 8787 (`desktop/goals_launcher.blood:is_server_up`, líneas 10-19), arranca `dir/goals.exe` detached si no responde (`:70-80`), busca Edge/Chrome (`:49-64`) y abre la ventana app con `--app=http://127.0.0.1:8787/` y `--user-data-dir=<dir>/data/app-profile` (`:83-96`).

El inicio automático con Windows se configura desde la app: `POST /api/system/autostart` escribe `Goals.vbs` en la carpeta Startup (`main.blood:startup_vbs_path`, líneas 363-366; `set_autostart`, líneas 372-388) y apunta a `GOALS_EXE` o `${exe_dir()}/goals.exe` (`main.blood:exe_path`, líneas 368-370).

## Actualización y rollback

El flujo completo de actualización (check, descarga, verificación SHA-256, `apply-update.ps1`, polling de `/api/health` y recarga) y el rollback manual están documentados en [../operations/deploy-and-rollback.md](../operations/deploy-and-rollback.md). Los archivos temporales de actualización viven en `<home>/data/updates/<ver>/` y el aplicador en `<home>/data/updates/apply-update.ps1` (`main.blood:153`, `:227`); `data/goals.json` no se toca (`main.blood:232`, el script sólo copia `$Source/*` sobre `$Dest`).

## Desarrollo local

- Toolchain: `blood` en `%LOCALAPPDATA%\Programs\Blood\bin` y LLVM en `%LOCALAPPDATA%\Programs\LLVM\bin` (`AGENTS.md:8`, `scripts/build-release.ps1:21`); `package.lock` fija `http` a `refs/tags/v0.0.28` (`package.lock:37`, `:40`) y `poraui*` a `v0.4.0` (`package.lock:57-80`); el lock tiene 21 deps.
- Arranque: `scripts/start.ps1` falla si no existe `goals.exe` (`:5`), no hace nada si ya hay un proceso `goals` (`:8-9`), fija `GOALS_HOME` y `GOALS_EXE` (`:11-12`), crea `data/` (`:14`), lanza `goals.exe` oculto con stdout/stderr a `data/goals.out.log` y `data/goals.err.log` (`:15`), espera 900 ms y consulta `/api/health` con timeout de 4 s (`:16-18`). `scripts/stop.ps1:2` mata el proceso `goals`.
- Puerto `8787` (`main.blood:PORT`, línea 8; `http.serve_with` en `main.blood:682`). Acceso remoto opcional: `tailscale serve --bg --https=8444 http://127.0.0.1:8787` (`README.md:104`, `AGENTS.md:20`), que expone la URL fija de `main.blood:PUBLIC_URL` (`:10`).
- Prueba del lanzador sin abrir navegador: `$env:GOALS_LAUNCHER_DRY='1'; .\GoalsDesktop.exe` (`README.md:105`, `desktop/goals_launcher.blood:92-95`).
- Detalle paso a paso en [../operations/local-setup.md](../operations/local-setup.md); variables y constantes en [../operations/config.md](../operations/config.md).

> Inferred: al no existir CI ni workflow en el repo (no hay `.github/`), los checks de `build-release.ps1` son el único gate automático antes de publicar; la disciplina de tag y `gh release create` queda a cargo de quien publica (`AGENTS.md:23`).

## Open questions

- ¿Quién aprueba publicar una release y qué verificación mínima se exige antes del tag? `TBD (owner: TBD)`
- ¿Debe haber CI (por ejemplo GitHub Actions) que corra `blood check/lint/test` y `build-release.ps1`? `TBD (owner: TBD)`
- ¿Se soportan otras arquitecturas o versiones de Windows además de Windows 10/11 x86-64? `TBD (owner: TBD)`
- ¿Cuánto se conservan los directorios `data/updates/<ver>/` en la máquina del usuario? `TBD (owner: TBD)`
- ¿Cómo se publica la app nativa (`app/`) cuando reemplace a la SPA: mismo zip, instalador aparte u otro nombre de ejecutable? `TBD (owner: TBD)`
