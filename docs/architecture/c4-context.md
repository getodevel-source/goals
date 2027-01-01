---
title: Contexto del sistema (C4 nivel 1)
owner: TBD
sources:
  - main.blood
  - domain.blood
  - app/main.blood
  - desktop/goals_launcher.blood
  - web/index.html
  - web/assets/js/app.js
  - web/assets/js/views.js
  - web/assets/js/store.js
  - scripts/toast.ps1
  - scripts/build-release.ps1
  - package.blood
  - README.md
  - AGENTS.md
verified: 74c49c4
status: current
---

# Contexto del sistema

Goals es un planner personal local para Windows 10/11 x86-64: un único dueño organiza su día, metas, hábitos, calendario, finanzas y bienestar en una app instalada en su PC (`README.md:3`, `README.md:21-30`). El sistema es un servidor HTTP escrito en Blood (`main.blood`, paquete `pumpum`, entry `pumpum.main`, `package.blood:2-4`) que sirve una SPA estática propia (`web/`, `main.blood:static_response`, líneas 405-426) y persiste todo en un JSON local (`<home>/data/goals.json`, `domain.blood:data_file`, líneas 220-222). El acceso desde el celular es opcional y se hace por Tailscale (`README.md:19`, `main.blood:PUBLIC_URL`, línea 10).

El modelo de datos, la semilla, las mutaciones puras y los recordatorios viven en `domain.blood` (namespace `pumpum.domain`), compartidos por el servidor y por la app nativa (`domain.blood:3-5`). El repositorio también contiene esa app nativa Blood (`app/main.blood`, namespace `pumpum.app`, `main` en 893-918) sobre `ui`/`ui.app`/`poraui` (`package.blood:7-11`), que lee y escribe el mismo `data/goals.json` (`app/main.blood:13-49`); `scripts/build-release.ps1` todavía no la compila ni la empaqueta en el zip (`scripts/build-release.ps1:31-36`, `:47-55`).

```mermaid
flowchart LR
    dueno(["Dueño (PC Windows)"])
    celular(["Dueño (celular en su tailnet)"])
    goals["<b>Goals</b><br/>Planner personal local"]
    browser["Edge / Chrome<br/>(ventana app o navegador)"]
    tailscale["Tailscale serve<br/>(HTTPS :8444)"]
    github["GitHub releases<br/>getodevel-source/goals"]
    toast["Windows Toast<br/>(WinRT)"]
    dueno -->|"abre la app"| browser
    browser -->|"HTTP :8787, /api/* y estáticos"| goals
    celular -->|"HTTPS"| tailscale -->|"proxy a 127.0.0.1:8787"| goals
    goals -->|"curl.exe releases/latest + zip"| github
    goals -->|"powershell.exe scripts/toast.ps1"| toast
```

| Actor o sistema | Rol | Integración | Owner |
|---|---|---|---|
| Dueño en la PC | Único usuario; crea y consulta todo el estado | Ventana app de Edge/Chrome abierta por `GoalsDesktop.exe` (`desktop/goals_launcher.blood:82-96`) o navegador en `http://127.0.0.1:8787` (`README.md:103`) | — |
| Dueño en el celular | Mismo usuario, acceso remoto opcional | HTTPS en `https://geto-1.taile47ce8.ts.net:8444` vía `tailscale serve` (`README.md:104`, `main.blood:10`); el servidor escucha en `http.ANY_ADDR` (`main.blood:682`) | TBD |
| Edge / Chrome | Renderiza la SPA y muestra notificaciones del navegador | HTTP local contra `127.0.0.1:8787` (`web/assets/js/store.js:20-29`); el lanzador lo busca en rutas conocidas (`desktop/goals_launcher.blood:find_browser`, líneas 49-64) | TBD |
| Tailscale | Termina TLS y expone el servidor local al tailnet | `tailscale serve --bg --https=8444 http://127.0.0.1:8787` (`README.md:104`, `AGENTS.md:20`) | TBD |
| GitHub releases (`getodevel-source/goals`) | Publica los zip de release y `SHA256SUMS.txt`; origen del actualizador | `curl.exe` a `github.com/<repo>/releases/latest` y `/releases/download/...` (`main.blood:UPDATE_REPO`, línea 11; `gh_latest_tag`, líneas 90-111; `install_update`, líneas 148-268) | TBD |
| Windows Toast (WinRT) | Muestra recordatorios nativos aunque el navegador esté cerrado | `powershell.exe -File <home>/scripts/toast.ps1` (`main.blood:show_windows_toast`, líneas 339-360; `scripts/toast.ps1:4-11`) | TBD |

Fuera del sistema: no hay backend remoto, cuentas, base de datos ni telemetría; los datos viven solo en el disco del usuario (`README.md:5`, `domain.blood:data_home`, líneas 216-218). Los contenedores internos están en [c4-containers.md](c4-containers.md); el despliegue en [deployment.md](deployment.md); los controles de acceso en [../security/auth.md](../security/auth.md).

## Open questions

- ¿Goals es estrictamente monousuario o se prevé más de un usuario/dispositivo concurrente sobre el mismo `data/goals.json`? `TBD (owner: TBD)`
- ¿Quién es el owner operativo de la instancia de Tailscale (`geto-1.taile47ce8.ts.net`) y del repo `getodevel-source/goals`? `TBD (owner: TBD)`
- ¿Hay otros sistemas externos previstos (por ejemplo, backup en la nube o sync entre dispositivos)? `TBD (owner: TBD)`
- ¿La app nativa (`app/`) reemplaza la SPA web servida por `goals.exe` o convive con ella? `TBD (owner: TBD)`
