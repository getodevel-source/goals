---
title: Configuración
owner: TBD
sources:
  - main.blood
  - domain.blood
  - app/main.blood
  - desktop/goals_launcher.blood
  - tools/release.blood
  - package.blood
verified: 74c49c4
status: current
---

# Configuración

Dos capas: variables de entorno y constantes de compilación que lee el código, y ajustes persistidos en `AppData` (`domain.blood:AppData`).

## Variables de entorno

| Variable | Default | Efecto | Quién la cambia | ¿Secreto? | Leída en |
|---|---|---|---|---|---|
| `GOALS_HOME` | Carpeta del ejecutable (`exe_dir()`) | Raíz de datos: `<home>/data/goals.json` (`data_file()`), `<home>/data/goals.export.json`, `<home>/data/updates/` | Manual (desarrollo: raíz del repo); el lanzador usa `GOALS_INSTALL_DIR` o su propia carpeta para ubicar `goals.exe` y `GoalsApp.exe` | no | `domain.blood:data_home`, `desktop/goals_launcher.blood:app_dir` |
| `GOALS_INSTALL_DIR` | carpeta del propio lanzador | Carpeta donde GoalsDesktop.exe busca GoalsApp.exe, goals.exe y pi/goals.exe | Manual / pruebas | no | `desktop/goals_launcher.blood:app_dir` |
| `GOALS_EXE` | `${exe_dir()}/goals.exe` | Ruta que escribe en `Goals.vbs` de la carpeta Startup de Windows | Manual | no | `domain.blood:autostart_apply` |
| `GOALS_PUBLIC_URL` | `http://127.0.0.1:8787` | URL pública que muestra Configuración (tarjeta API por Tailscale) | Manual | no | `domain.blood:public_url` |
| `GOALS_LAUNCHER_DRY` | ausente | Si está definida y distinta de `0`, el lanzador no lanza procesos: imprime el plan por stdout y sale con 0 | Pruebas manuales (`README.md`) | no | `desktop/goals_launcher.blood:is_dry` |
| `GOALS_PORA_SCREEN` | ausente | Pantalla inicial de la app: `hoy`, `metas`, `calendario`, `habitos`, `reset`, `vision`, `money`, `health`, `config`, `notifs`; cualquier otro valor (o ausencia) abre Hoy | Pruebas manuales y renders headless | no | `app/main.blood:main` |
| `GOALS_PORA_DARK` | ausente | Si está definida (cualquier valor), la app arranca con tema oscuro | Pruebas manuales y renders headless | no | `app/main.blood:main` |
| `APPDATA` | sin default (si falta, autostart falla) | Carpeta base de `Goals.vbs` para el inicio automático | Windows | no | `domain.blood:autostart_apply` |
| `LOCALAPPDATA`, `Path` | — | La herramienta de release antepone `%LOCALAPPDATA%\Programs\LLVM\bin` y `%LOCALAPPDATA%\Programs\Blood\bin` al `Path` de los procesos hijos y busca ahí `blood.exe` | `tools/release.blood`; manualmente en la sesión (`AGENTS.md`) | no | `tools/release.blood:path_prefix`, `child_env`, `run_blood` |

## Constantes de código

| Constante | Valor | Efecto | Leída en |
|---|---|---|---|
| `PORT` | `8787` | Puerto HTTP del servidor (`http.serve_with(PORT, …)` en loopback o `ANY_ADDR` según `GOALS_BIND`); también en `/api/system` (`SystemInfo.port`) y en el lanzador (`SERVER_PORT`, `HEALTH_URL`) | `main.blood:9`, `main.blood:main`; `desktop/goals_launcher.blood` |
| `GOALS_BIND` | loopback | `any`/`0.0.0.0`/`1` expone la API en todas las interfaces; cualquier otro valor mantiene loopback | `main.blood:main` |
| `APP_VERSION` | `"0.6.0"` | Versión que usan la app, `/api/system` (`SystemInfo.version`), `check_update()` y la herramienta de release (nombre del stage, zip y `VERSION`) | `domain.blood:APP_VERSION`; `main.blood:system_info`; `tools/release.blood:main` |
| `UPDATE_REPO` | `getodevel-source/goals` | Repo GitHub del que se consulta la última release y se descargan zip y `SHA256SUMS.txt` | `domain.blood:UPDATE_REPO`, `gh_latest_tag`, `check_update` |
| `Ticker` `tick_ms` | `15_000` | Cada 15 s corre `Ticker.tick()` → `domain.blood:check_due` (recordatorios y toasts) | `main.blood:main`, `main.blood:tick` |
| `ACCENTS` | `["violet", "lilac", "gold", "green", "rose"]` | Acentos ofrecidos por los swatches de Configuración | `domain.blood:ACCENTS`, `accent_key` |
| Ventana de la app | `1440×988` | Tamaño inicial de la ventana nativa (`ui.app.WindowSpec`) | `app/main.blood:app_shell` |
| `Screenshots` | `1440×988 @2x` | Resolución de los renders headless de `app/screenshots/` | `app/main.blood:app_shell`, `--headless-render` |

> `release.exe` valida que `APP_VERSION` (`domain.blood`) y `version` (`package.blood`) coincidan antes de compilar.

## Ajustes persistidos (`AppData.settings`)

Struct `Settings` (`domain.blood:8-18`); default en `default_settings()` (`domain.blood:224`). Se leen y escriben por `POST /api/settings` (`main.blood:handle`) y en la app por `pumpum.domain.settings_save` (pantalla Configuración, `app/main.blood:draw_config`).

| Campo | Tipo | Default | Efecto | Escrito por |
|---|---|---|---|---|
| `name` | `str` | `""` | Saludo horario en Hoy (Buenos días/tardes/noches) y nombre en el sidebar (si está vacío: "Tu perfil"; inicial del avatar `"?"`) | Tarjeta de perfil (Configuración, `CfgSaveProfile`) |
| `word` | `str` | `""` | "Tu palabra para {year}" en Hoy; vacío muestra la invitación a configurarlo | Tarjeta de perfil (`CfgSaveProfile`) |
| `year` | `u64` | `2027` | Año mostrado en Hoy, Metas y Visión | Tarjeta de perfil (`CfgSaveProfile`) |
| `accent` | `str` | `"summit"` | Acento del tema (`make_theme(dark, accent)` → `pal_acc`); `accent_key` normaliza `summit`→`violet` y cualquier desconocido→`violet` | Swatches de acento (`Msg` de acento en `app/main.blood:on`) |
| `autostart` | `bool` | `false` | Refleja el estado de `Goals.vbs`; también se cambia por `POST /api/system/autostart` | Switch de inicio automático (`CfgAutostart` → `domain.autostart_apply`) |
| `pin_enabled` | `bool` | `false` | Activa el gate PIN en todas las rutas `/api/*` salvo `/api/health` (`main.blood:handle`) | Switch de PIN (`CfgPinToggle`) |
| `pin` | `str` | `""` | PIN esperado en el header `x-goals-pin`; la app lo guarda en `data/goals.json`, no en otro lado | Campo de PIN + Guardar perfil |
| `language` | `str` | `"es-LA"` | Etiqueta de sólo lectura en Configuración (`language_label`); la app está sólo en español y no traduce la UI | Ninguno en la app (sólo lectura; la API puede cambiarlo) |

## Ajustes persistidos (`AppData.notify`)

Struct `NotifySettings` (`domain.blood:115-124`); default en `empty_data()` (todo desactivado; el fixture `seed_data()` usa `true` y `events_lead: 30`). Se escribe por `POST /api/notify/settings` (`main.blood:handle`), que rechaza `daily_time` que no sea `HH:MM` y `events_lead > 240`, y en la app por los switches de la pantalla Notificaciones (`app/main.blood:draw_notifs`).

| Campo | Tipo | Default | Efecto | Escrito por |
|---|---|---|---|---|
| `daily_enabled` | `bool` | `false` | Habilita el recordatorio diario en `check_due` | Switch `NotifyDaily` |
| `daily_time` | `str` | `"09:00"` | Hora local del recordatorio diario; se valida con `hhmm_minutes` | Campo de hora en Notificaciones |
| `events_enabled` | `bool` | `false` | Habilita avisos de eventos | Switch `NotifyEvents` |
| `events_lead` | `u64` | `0` | Minutos de anticipación; máximo 240 | Campo de anticipación |
| `reset_enabled` | `bool` | `false` | Aviso de cierre de mes el último día desde las 18:00 (`1080` minutos) | Switch `NotifyReset` |
| `achievements_enabled` | `bool` | `false` | Avisos de logros al completar hábitos e hitos | Switch `NotifyAch` |
| `system_toasts` | `bool` | `false` | Dispara toasts nativos de Windows con el script inline de `pumpum.domain.toast_script` | Switch `NotifyToasts` |

## Otros estado persistido relevante

- `AppData.next_id`: contador de IDs; arranca en `1` en `empty_data()` (estado inicial) y en `600` en `seed_data()` (fixture).
- `AppData.sent`: claves de dedupe de notificaciones; se recorta a 200 (`domain.blood:check_due`).
- `AppData.notifications`: bandeja; se recorta a 60 (`domain.blood:push_notification`).
- Respaldo: `<home>/data/goals.export.json` (`domain.blood:backup_file`), escrito por `export_backup` y leído por `import_backup` (botones Exportar/Importar de Configuración; importar pide confirmación y se puede deshacer).
- Preferencia de tema oscuro: `<home>/data/ui_dark` (`1`/`0`), separada de `goals.json` para no romper el schema; la escribe `CfgDarkToggle`/`ToggleTheme` y se lee al arrancar (salvo `GOALS_PORA_DARK` en headless).
- Estado de UI de la app (no persistido): pantalla actual, formularios, filtros, toasts, undo y textos en edición viven en el `Model` de `app/main.blood`.

## Open questions

- ¿Qué rol puede cambiar `GOALS_HOME`, `GOALS_EXE` o `PORT` en una instalación real? `TBD (owner: TBD)`.
- ¿Debe `language` traducir la UI o eliminarse del struct `Settings`? Decidido en 0.5.3: la app es sólo español y el selector es una etiqueta honesta de sólo lectura; i18n real queda fuera de alcance. `TBD (owner: TBD)`.
- ¿Conviene validar en el release que `APP_VERSION` y `package.blood:version` coincidan? `TBD (owner: TBD)`.
- ¿`GOALS_PORA_SCREEN` y `GOALS_PORA_DARK` son variables definitivas de la app o sólo de pruebas/render? `TBD (owner: TBD)`.
