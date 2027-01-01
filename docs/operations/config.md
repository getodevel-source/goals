---
title: Configuración
owner: TBD
sources:
  - main.blood
  - domain.blood
  - app/main.blood
  - desktop/goals_launcher.blood
  - scripts/start.ps1
  - scripts/build-release.ps1
  - package.blood
  - web/assets/js/app.js
  - web/assets/js/store.js
  - web/assets/js/views.js
  - web/index.html
  - web/sw.js
verified: 74c49c4
status: current
---

# Configuración

Dos capas: variables de entorno y constantes de compilación que lee el código, y ajustes persistidos en `AppData` (`domain.blood:AppData`, líneas 137-155).

## Variables de entorno

| Variable | Default | Efecto | Quién la cambia | ¿Secreto? | Leída en |
|---|---|---|---|---|---|
| `GOALS_HOME` | Carpeta del ejecutable (`exe_dir()`) | Raíz de datos y estáticos: `<home>/data/goals.json` (`data_file()`), `<home>/data/updates/`, `<home>/web` (`static_response`), `<home>/scripts/toast.ps1` (`toast_script_path`) | `scripts/start.ps1:11` la fija a la raíz del repo; el lanzador la usa para ubicar `goals.exe` | no | `domain.blood:217` (`data_home`), `desktop/goals_launcher.blood:22` (`app_dir`) |
| `GOALS_EXE` | `${exe_dir()}/goals.exe` | Ruta que escribe en `Goals.vbs` de la carpeta Startup de Windows | `scripts/start.ps1:12` la fija al `goals.exe` del repo | no | `main.blood:369` (`exe_path`) |
| `GOALS_LAUNCHER_DRY` | ausente | Si está definida (cualquier valor), el lanzador no abre el navegador: imprime `Goals launcher (dry): servidor en …; abriría …` por stderr y sale con 0 | Pruebas manuales (`README.md:105`) | no | `desktop/goals_launcher.blood:92` |
| `GOALS_PORA_SCREEN` | ausente | Pantalla inicial de la app nativa: `metas`, `calendario` o `habitos`; cualquier otro valor (o ausencia) abre Hoy | Pruebas manuales de la app nativa | no | `app/main.blood:897-898` |
| `GOALS_PORA_DARK` | ausente | Si está definida (cualquier valor), la app nativa arranca con tema oscuro | Pruebas manuales de la app nativa | no | `app/main.blood:899` |
| `APPDATA` | `C:/Users/juans/AppData/Roaming` | Carpeta base de `Goals.vbs` para el inicio automático | Windows | no | `main.blood:364` (`startup_vbs_path`) |
| `ProgramFiles`, `ProgramFiles(x86)`, `LOCALAPPDATA` | `C:/Program Files`, `C:/Program Files (x86)`, `""` | Rutas donde el lanzador busca `msedge.exe` / `chrome.exe`; si no encuentra ninguno usa `msedge.exe` | Windows | no | `desktop/goals_launcher.blood:50-52` (`find_browser`) |
| `Path` (proceso de build) | — | El script de release antepone `%LOCALAPPDATA%\Programs\LLVM\bin` y `%LOCALAPPDATA%\Programs\Blood\bin` | `scripts/build-release.ps1:21`; manualmente en la sesión (`AGENTS.md:8`) | no | `scripts/build-release.ps1:21` |

## Constantes de código

| Constante | Valor | Efecto | Leída en |
|---|---|---|---|
| `PORT` | `8787` | Puerto HTTP del servidor (`http.serve_with(PORT, …, addr: http.ANY_ADDR)`); también en `/api/system` (`SystemInfo.port`) y en las URLs por defecto del lanzador (`SERVER_PORT`, `SERVER_URL`) | `main.blood:8`, `main.blood:682`, `main.blood:402`; `desktop/goals_launcher.blood:6-8` |
| `VERSION` | `"0.3.2"` | Versión que devuelve `/api/system` (`SystemInfo.version`) y que compara `check_update()` (`available = latest != VERSION`) | `main.blood:9`, `main.blood:402`, `main.blood:120` |
| `PUBLIC_URL` | `https://geto-1.taile47ce8.ts.net:8444` | URL pública que muestra Configuración (`SystemInfo.public_url`, botón Copiar link) | `main.blood:10`, `main.blood:402`, `web/assets/js/views.js:617` |
| `UPDATE_REPO` | `getodevel-source/goals` | Repo GitHub del que se consulta la última release y se descargan zip y `SHA256SUMS.txt` | `main.blood:11`, `main.blood:93`, `main.blood:121`, `main.blood:179` |
| `Ticker` `tick_ms` | `15_000` | Cada 15 s corre `Ticker.tick()` → `domain.blood:check_due` (recordatorios y toasts) | `main.blood:682`, `main.blood:439-452` |
| `CACHE` (service worker) | `'goals-v6'` | Nombre de la caché offline del frontend | `web/sw.js:2` |
| Versión de assets | `?v=0.3.2` y `<meta name="goals-version" content="0.3.2">` | Cache-busting de CSS/JS y meta de versión | `web/index.html:9`, `web/index.html:17-18`, `web/index.html:37` |

> Inferred: el script `build-release.ps1` no valida que `VERSION` (`main.blood:9`), la versión de `package.blood:3` y los `?v=` de `web/index.html` coincidan; el único control es el patrón de versión leído de `package.blood` para nombrar el zip (`scripts/build-release.ps1:13-17`).

## Ajustes persistidos (`AppData.settings`)

Struct `Settings` (`domain.blood:8-18`); default en `default_settings()` (`domain.blood:224-235`). Se leen y escriben por `POST /api/settings` (`main.blood:518-524`) y el frontend (`web/assets/js/app.js:475-478`).

| Campo | Tipo | Default | Efecto | Escrito por |
|---|---|---|---|---|
| `name` | `str` | `"Kanna"` | Saludo en Hoy y nombre en el sidebar (`views.js:48`, `app.js:92`) | Formulario de perfil (`web/assets/js/views.js:590`) |
| `word` | `str` | `"Optimista"` | "Tu palabra para {year}" en Hoy (`views.js:68`) | Formulario de perfil (`views.js:593`) |
| `year` | `u64` | `2027` | Año mostrado en Hoy, Metas y Vision board (`views.js:68`, `views.js:227`, `views.js:407`) | Formulario de perfil (`views.js:595`) |
| `accent` | `str` | `"summit"` | Atributo `data-accent` del `<html>` (`store.js:41-44`); opciones `summit`, `lilac`, `gold`, `emerald`, `rose` (`views.js:577`) | Selector de acento (`views.js:597-600`) |
| `autostart` | `bool` | `false` | Refleja el estado de `Goals.vbs`; también se cambia por `POST /api/system/autostart` (`main.blood:620-628`) | Switch de inicio automático (`app.js:530-531`) |
| `pin_enabled` | `bool` | `false` | Activa el gate PIN en todas las rutas `/api/*` salvo `/api/health` (`main.blood:498-506`) | Switch de PIN (`app.js:532-537`) |
| `pin` | `str` | `""` | PIN esperado en el header `x-goals-pin`; el frontend lo guarda además en `localStorage` (`goals.pin`, `app.js:483`, `app.js:577`) | Modal de PIN (`app.js:480-485`) |
| `language` | `str` | `"es-LA"` | Sin efecto en el código: la UI fija `es-LA` en `views.js:651-652` y no lo lee | Hidden del formulario de perfil (`views.js:587`) |

## Ajustes persistidos (`AppData.notify`)

Struct `NotifySettings` (`domain.blood:115-124`); default en `default_data()` (`domain.blood:325`). Se escribe por `POST /api/notify/settings` (`main.blood:629-638`), que rechaza `daily_time` que no sea `HH:MM` y `events_lead > 240` (`main.blood:631-633`).

| Campo | Tipo | Default | Efecto | Escrito por |
|---|---|---|---|---|
| `daily_enabled` | `bool` | `true` | Habilita el recordatorio diario en `check_due` (`domain.blood:395-415`) | `views.js:704` |
| `daily_time` | `str` | `"09:00"` | Hora local del recordatorio diario; se valida con `hhmm_minutes` (`domain.blood:354-360`, `main.blood:631-632`) | `views.js:706` |
| `events_enabled` | `bool` | `true` | Habilita avisos de eventos (`domain.blood:417-441`) | `views.js:709` |
| `events_lead` | `u64` | `30` | Minutos de anticipación; máximo 240 (`main.blood:633`); el select ofrece 15/30/60/120 (`views.js:711`) | `views.js:711` |
| `reset_enabled` | `bool` | `true` | Aviso de cierre de mes el último día desde las 18:00 (`domain.blood:443-451`, `1080` minutos) | `views.js:714` |
| `achievements_enabled` | `bool` | `true` | Avisos de logros al completar hábitos e hitos (`domain.blood:506-527`, `domain.blood:583-586`) | `views.js:725` |
| `system_toasts` | `bool` | `true` | Dispara toasts nativos de Windows vía `scripts/toast.ps1` (`main.blood:445-450`, `main.blood:661-664`) | `views.js:721` |

## Otros estado persistido relevante

- `AppData.next_id` (`domain.blood:153`): contador de IDs; arranca en `600` en la semilla (`domain.blood:331`).
- `AppData.sent` (`domain.blood:152`): claves de dedupe de notificaciones; se recorta a 200 (`domain.blood:453-455`).
- `AppData.notifications` (`domain.blood:151`): bandeja; se recorta a 60 (`domain.blood:341-343`).
- Estado del frontend en `localStorage` (no viaja al servidor): `goals.pin` (`store.js:6`, `app.js:483`, `537`, `577`), `goals.view` (`app.js:17`, `346`; valores `auto`/`desktop`/`mobile`), `goals.seen` (`app.js:29-30`). El layout (`desktop`/`mobile`) no es un campo de `Settings`: se decide por `goals.view` y el ancho de ventana (`app.js:17-22`).

## Open questions

- ¿Qué rol puede cambiar `GOALS_HOME`, `GOALS_EXE` o `PORT` en una instalación real? `TBD (owner: TBD)`.
- ¿Debe `language` tener efecto o eliminarse del struct `Settings`? `TBD (owner: TBD)`.
- ¿Se requiere validación de coincidencia de versiones entre `package.blood`, `main.blood`, `web/index.html` y `web/sw.js` en el build? `TBD (owner: TBD)`.
- ¿`GOALS_PORA_SCREEN` y `GOALS_PORA_DARK` son variables definitivas de la app nativa o sólo de la etapa de prototipo? `TBD (owner: TBD)`.
