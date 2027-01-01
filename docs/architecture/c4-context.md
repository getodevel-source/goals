---
title: Contexto del sistema (C4 nivel 1)
owner: TBD
sources:
  - main.blood
  - domain.blood
  - app/main.blood
  - desktop/goals_launcher.blood
  - tools/release.blood
  - package.blood
  - README.md
  - AGENTS.md
verified: 74c49c4
status: current
---

# Contexto del sistema

Goals es un planner personal local para Windows 10/11 x86-64: un único dueño organiza su día, metas, hábitos, calendario, finanzas y bienestar en una app instalada en su PC (`README.md:3`). El sistema es **100% Blood**: una app nativa de escritorio con PoraUI sobre `pkg/ui` (`app/main.blood`, namespace `pumpum.app`, entry `pumpum.app.main`), un servidor local de API JSON (`main.blood`, namespace `pumpum`, entry `pumpum.main`, `package.blood:2-4`), un dominio compartido (`domain.blood`, `pumpum.domain`), un lanzador (`desktop/goals_launcher.blood`, `pumpum.launcher`) y una herramienta de release (`tools/release.blood`, `pumpum.release`). Todo el estado persiste en un JSON local (`<home>/data/goals.json`, `domain.blood:data_file`). La API JSON puede consultarse por Tailscale; la vieja UI web para el celular ya no existe.

El modelo de datos, el estado vacío (`empty_data`) y el fixture de ejemplo (`seed_data`), las mutaciones puras, los recordatorios, el toast nativo, el autostart y el actualizador viven en `domain.blood` (namespace `pumpum.domain`), compartidos por la API, la app nativa y los tests (`domain.blood:3-5`). La app nativa lee y escribe el mismo `data/goals.json` (`app/main.blood:load_data`, `save_data`); la API sirve JSON y mantiene los recordatorios con su `Ticker`.

```mermaid
flowchart LR
    dueno(["Dueño (PC Windows)"])
    celular(["Dueño (celular en su tailnet)"])
    goals["<b>Goals</b><br/>Planner personal local"]
    app["GoalsApp.exe<br/>(app nativa PoraUI)"]
    tailscale["Tailscale serve<br/>(HTTPS :8444)"]
    github["GitHub releases<br/>getodevel-source/goals"]
    toast["Windows Toast<br/>(WinRT)"]
    dueno -->|"abre"| app
    dueno -->|"abre"| goals
    app -->|"lee/escribe data/goals.json"| goals
    celular -->|"HTTPS /api/* (JSON)"| tailscale -->|"proxy a 127.0.0.1:8787"| goals
    goals -->|"curl.exe releases/latest + zip"| github
    goals -->|"powershell.exe inline (toast WinRT)"| toast
```

| Actor o sistema | Rol | Integración | Owner |
|---|---|---|---|
| Dueño en la PC | Único usuario; crea y consulta todo el estado | App nativa `GoalsApp.exe` abierta por `GoalsDesktop.exe` (`desktop/goals_launcher.blood:main`) | — |
| Dueño en el celular | Mismo usuario, acceso remoto opcional | HTTPS en `https://geto-1.taile47ce8.ts.net:8444` vía `tailscale serve` (`main.blood:PUBLIC_URL`); el servidor escucha en `http.ANY_ADDR` (`main.blood:main`) | TBD |
| App nativa | UI de escritorio: 9 pantallas + Notificaciones, tema claro/oscuro | Escribe `data/goals.json` directo (no usa la API); mutaciones de `pumpum.domain` | TBD |
| Tailscale | Termina TLS y expone la API local al tailnet | `tailscale serve --bg --https=8444 http://127.0.0.1:8787` (`README.md`, `AGENTS.md`) | TBD |
| GitHub releases (`getodevel-source/goals`) | Publica los zip de release y `SHA256SUMS.txt`; origen del actualizador | `curl.exe` a `github.com/<repo>/releases/latest` y `/releases/download/...` (`domain.blood:UPDATE_REPO`, `gh_latest_tag`, `install_update`) | TBD |
| Windows Toast (WinRT) | Muestra recordatorios nativos aunque la app esté cerrada | `powershell.exe -Command` con el script inline de `pumpum.domain.toast_script` (`domain.blood:show_windows_toast`) | TBD |

Fuera del sistema: no hay backend remoto, cuentas, base de datos ni telemetría; los datos viven solo en el disco del usuario (`domain.blood:data_home`). Los contenedores internos están en [c4-containers.md](c4-containers.md); el despliegue en [deployment.md](deployment.md); los controles de acceso en [../security/auth.md](../security/auth.md).

## Open questions

- ¿Goals es estrictamente monousuario o se prevé más de un usuario/dispositivo concurrente sobre el mismo `data/goals.json`? `TBD (owner: TBD)`
- ¿Quién es el owner operativo de la instancia de Tailscale (`geto-1.taile47ce8.ts.net`) y del repo `getodevel-source/goals`? `TBD (owner: TBD)`
- ¿Hay otros sistemas externos previstos (por ejemplo, backup en la nube o sync entre dispositivos)? `TBD (owner: TBD)`
- ¿La API JSON sigue siendo la superficie pública para un futuro cliente móvil o alcanza con el acceso por Tailscale? `TBD (owner: TBD)`
