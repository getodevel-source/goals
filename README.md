# Goals

Planner personal (single-user, local, en español latinoamericano) hecho con **Blood** en el backend y una interfaz web propia (glassmorphism pastel) servida como archivos estáticos por el mismo binario. Incluye app de escritorio para Windows (`GoalsDesktop.exe`) y actualizaciones desde GitHub Releases.

> Diseño: tablero de identidad, sistema visual y las 14 pantallas están en Bleed (proyecto **Goals**) y exportados en `design/` y `brand/`.

## Pantallas

| Sección | Qué hace |
|---|---|
| **Hoy** | Saludo, fecha, palabra del año, racha / puntos / nivel, camino del mes, prioridad de hoy, agregar rápido, hábitos del día |
| **Calendario** | Grilla mensual con eventos por color, detalle del día, próximos eventos y alta/baja de eventos |
| **Metas** | Metas con hitos, progreso calculado, próximo paso, filtros por categoría, hitos de la semana |
| **Hábitos** | Matriz semanal L–D con rachas; en móvil tarjetas con los 7 días |
| **Reset** | Cierre de mes: lo que funcionó / lo que suelto / intención, ánimo, diario y resumen del mes |
| **Vision board** | Piezas con gradientes de marca, etiqueta y título; alta y baja |
| **Money** | Ingresos, gastos y ahorro del mes, movimientos, categorías y meta de ahorro |
| **Health** | Agua (8 vasos), sueño con gráfico de 7 días, ánimo, peso y nota rápida |
| **Configuración** | Perfil (nombre, palabra, año, color de acento), **vista de la app** (Automática / Escritorio / Móvil), acceso por Tailscale, inicio automático con Windows, PIN opcional, export/import de respaldo **Notificaciones** (recordatorio diario, eventos, cierre de mes, logros, toasts de Windows, avisos del navegador y botón de prueba) y **Actualizaciones** (buscar e instalar la última release de GitHub con verificación SHA-256) |

## Notificaciones

- **Bandeja**: campanita con contador de no leídas (sidebar en escritorio, top bar en móvil) → lista con marcar todas leídas, vaciar y probar.
- **Recordatorios** (los evalúa el servidor de Blood cada 15 s con `tick_ms` + servicio `Ticker`): diario a la hora elegida, eventos con anticipación configurable (15/30/60/120 min), cierre de mes el último día a las 18:00 y logros (día completo, primer paso, hito completado). Se deduplican con claves en `sent`.
- **Entrega**: `Notification` API del navegador (con permiso) + toasts nativos de Windows vía `scripts/toast.ps1` (PowerShell/WinRT, lanzado por el server aunque el navegador esté cerrado) + toasts in-app. El frontend hace polling de `/api/state` cada 20 s para avisar de recordatorios nuevos.
- **Ajustes**: tarjeta “Notificaciones” en Configuración y endpoints `POST /api/notify/settings`, `/api/notifications/read`, `/api/notifications/clear`, `/api/notifications/test`.

## Cómo correrlo

```powershell
# compilar (Blood 0.0.28 en el PATH junto con LLVM/clang)
blood build pumpum.main -o .\goals.exe

# iniciar en segundo plano (oculto) y verificar /api/health
powershell -ExecutionPolicy Bypass -File .\scripts\start.ps1

# detener
powershell -ExecutionPolicy Bypass -File .\scripts\stop.ps1
```

- Local: <http://127.0.0.1:8787>
- Celular (Tailscale, HTTPS con `tailscale serve`): <https://geto-1.taile47ce8.ts.net:8444>
- IP Tailscale directa: <http://100.101.187.84:8787>

`tailscale serve --bg --https=8444 http://127.0.0.1:8787` deja el proxy configurado (no pisa los otros serve que ya estaban en 443 y 8443).

## App de escritorio

- `GoalsDesktop.exe` (Blood, `desktop/goals_launcher.blood`, entry `pumpum.launcher.main`) es el lanzador: si el puerto 8787 no responde, arranca `goals.exe` en segundo plano (desde la carpeta del propio ejecutable) y espera el health check; después abre la app en una ventana independiente de Edge/Chrome con `--app=http://127.0.0.1:8787/` y un perfil propio en `data/app-profile` (sin barra de navegador ni pestañas, con el ícono de Goals).
- `package.blood` incrusta el ícono `web/assets/icons/goals.ico` y los metadatos de Windows (producto, descripción, compañía).
- `goals.exe` y `GoalsDesktop.exe` se compilan por separado:

```powershell
blood build pumpum.main -o .\goals.exe
blood build pumpum.launcher.main -o .\GoalsDesktop.exe
```

- Para probar el lanzador sin abrir el navegador: `$env:GOALS_LAUNCHER_DRY='1'; .\GoalsDesktop.exe`.
- Datos y rutas: `data_home()` usa `GOALS_HOME` si está definido; si no, la carpeta del ejecutable (`exe_dir()`); los archivos estáticos se sirven desde `<home>/web`. Así la app instalada en `%LOCALAPPDATA%\Programs\Goals` guarda sus datos ahí mismo.

## Releases y actualizaciones

El repo público es `getodevel-source/goals`. Para publicar una versión:

1. Subir la versión en `package.blood` (`version`), `main.blood` (`VERSION`), y el cache-busting de `web/index.html` (`?v=`) y `web/sw.js` (`CACHE`).
2. `powershell -ExecutionPolicy Bypass -File .\scripts\build-release.ps1` — corre `blood check`, `lint`, `test`, compila `goals.exe` y `GoalsDesktop.exe`, arma `dist/Goals-<ver>/` con `goals.exe`, `GoalsDesktop.exe`, `web/`, `scripts/{toast,start,stop}.ps1`, `install.ps1`, `VERSION`, `README.md`, genera `dist/Goals-<ver>-windows-x86_64.zip` y `dist/SHA256SUMS.txt`. Acepta `-Version`, `-SkipBuild` y `-NoZip`.
3. Commit + tag `vX.Y.Z` y `gh release create vX.Y.Z dist/Goals-X.Y.Z-windows-x86_64.zip dist/SHA256SUMS.txt --title "Goals vX.Y.Z" --notes "..."`.

Instalación para alguien nuevo: descomprimir el zip, ejecutar `install.ps1` (copia todo a `%LOCALAPPDATA%\Programs\Goals` y crea accesos directos en Escritorio y Menú Inicio) o abrir `GoalsDesktop.exe` directo desde la carpeta descomprimida.

Actualización desde la app (Configuración → **Actualizaciones** → “Buscar actualización”):

- `GET /api/update/check` sigue el redirect de `https://github.com/getodevel-source/goals/releases/latest` con `curl.exe` (sin la API de GitHub, así no lo afecta el rate limit de 60 req/h por IP), extrae el tag y arma la URL del asset `Goals-<latest>-windows-x86_64.zip`.
- `POST /api/update/install` descarga el zip y `SHA256SUMS.txt` a `data/updates/<ver>/`, verifica el SHA-256 localmente (`std.crypto.sha256`), descomprime con `tar.exe`, escribe `data/updates/apply-update.ps1` y lo lanza: el script detiene `goals`, copia los archivos nuevos sobre la carpeta de la app y reinicia `goals.exe`; el frontend hace polling de `/api/health` y recarga.
- Si no hay red o no hay release nueva, el endpoint responde con `error` o `available:false` sin romper la UI.

## Arquitectura

```
main.blood        Servidor Blood 0.3.2: http.App con 35 rutas JSON + estáticos + autostart + PIN + notificaciones + actualizaciones (check/install) + servicio Ticker (recordatorios)
main_tests.blood  8 tests de Blood (mutaciones, logros, recordatorios, round-trip JSON)
desktop/
  goals_launcher.blood   Lanzador de escritorio (GoalsDesktop.exe): arranca goals.exe y abre Edge/Chrome en modo app
package.blood     Paquete pumpum (dep: http, versión 0.3.2, ícono y metadatos de Windows)
web/
  index.html      Shell de la SPA
  manifest.webmanifest, sw.js   PWA instalable (service worker network-first)
  assets/css/     tokens.css (tokens exportados de Bleed) + app.css
  assets/js/      app.js (router, acciones, modales), views.js, store.js, util.js, icons.js (Lucide inline)
  assets/fonts/   Poppins + Fraunces (self-hosted, OFL)
  assets/icons/   iconos de la app (favicon, apple-touch, 192, 512, logo.svg)
data/goals.json   Estado persistido (escritura atómica: write_atomic)
brand/            Identidad exportada de Bleed (SVG + PNGs 16→512)
design/           Tablero de branding + 9 pantallas desktop + 5 mobile + tokens (CSS/DTCG) + capturas reales en design/app/
scripts/          start.ps1 / stop.ps1 / toast.ps1 / build-release.ps1 (corre checks, compila, arma zip + SHA256SUMS)
dist/             Salida de build-release.ps1 (ignorada por git): Goals-<ver>/ y Goals-<ver>-windows-x86_64.zip
```

### Backend (Blood)

- `layer App.Goals: http.App` con estado en `Shared<Mutex<AppData>>`; cada mutación persiste el JSON completo con `std.sys.Fs.write_atomic` y devuelve el estado nuevo.
- Rutas: `/api/state`, `/api/settings`, `/api/goals/{add,update,delete,milestone/add,milestone/toggle,milestone/delete}`, `/api/habits/{add,toggle,delete}`, `/api/events/{add,delete}`, `/api/money/{add,delete,goal}`, `/api/health/save`, `/api/reset/save`, `/api/vision/{add,delete}`, `/api/focus/{add,toggle,delete,set}`, `/api/import`, `/api/export`, `/api/system`, `/api/system/autostart`, `/api/notify/settings`, `/api/notifications/{read,clear,test}`, `/api/health`.
- `tick()` (servicio `Ticker`, invocado por `http.serve_with` con `tick_ms: 15 s`): lee la hora local con `std.time.local`, corre `check_due` (recordatorio diario, eventos, cierre de mes y logros, deduplicados en `sent`), persiste y muestra el toast nativo de Windows con `scripts/toast.ps1`.
- Si `data/goals.json` no se puede decodificar (formato viejo), se renombra a `data/goals.old.json` y se arranca con la semilla.
- PIN opcional: si está activo, todas las rutas `/api/*` salvo `/api/health` piden el header `x-goals-pin`; el frontend lo guarda en `localStorage`.
- Estáticos con `http.serve_file` sobre `web/` (sin traversal; cualquier ruta no-API cae en `index.html`).
- Autostart: escribe `Goals.vbs` en la carpeta Inicio de Windows (`WScript.Shell.Run` oculto); desactivar lo renombra a `.off`.
- Datos de ejemplo (semilla) la primera vez que no existe `data/goals.json`.

### Frontend

- SPA con hash router (`#/hoy`, `#/calendario`, …), render por estado (`state.data`) y delegación de eventos (`data-action` / `data-form` / `data-change`).
- Cero bundler y cero dependencias en runtime: ES modules + CSS; iconos Lucide inline; fuentes woff2 locales.
- Responsive: sidebar glass en escritorio y top bar + tab bar inferior + hoja “Más” en móvil. El layout lo decide JS (`html[data-layout="mobile"|"desktop"]`): automático según el ancho (≤ 900 px) o forzado desde Configuración → “Vista de la app”; hay un modo escritorio compacto para ventanas de 901–1180 px.
- View Transitions API cuando el navegador la soporta; animaciones respetan `prefers-reduced-motion`.

## Verificación

```powershell
blood check          # ok
blood lint           # 0 findings
blood test           # 8/8 tests
```

- Suite E2E (Playwright + Chrome headless, fuera del repo): 40/40 flujos de funcionalidad (alta/baja/edición de tareas, prioridad, hábitos, eventos, metas e hitos, reset, vision board, movimientos, ahorro, salud, perfil/acento, export, autostart, PIN) + 18/18 de notificaciones (bandeja, marcar leídas, vaciar, logro al completar hábito, ajustes, tick del servidor que dispara el recordatorio diario, entrega vía Notification API mockeada en el navegador y layout escritorio/móvil forzado) + layout en 6 anchos (390→1440) + tarjeta de actualizaciones en Configuración — sin errores de consola.
- `GET /api/update/check` verificado contra GitHub (respuesta `latest`/`available`) y el flujo de instalación probado de punta a punta: una instalación aislada 0.3.2 detectó una release temporal 0.3.3, respondió 200 al instante, aplicó el zip verificado, reinició el servidor y quedó en 0.3.3 conservando `data/goals.json`.
- Capturas reales de la app en `design/app/desktop-*.png` y `mobile-*.png`.
