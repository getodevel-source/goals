# Goals

Planner personal, simple y en español latinoamericano. Una app de escritorio para Windows hecha para regalar: organiza el día, las metas, los hábitos, las finanzas y el bienestar en un solo lugar, con una interfaz calma de glassmorphism pastel. El servidor, la lógica, los datos, las notificaciones, el actualizador y el lanzador de escritorio están escritos en **[Blood](https://github.com/anomalyco/blood)**; la interfaz es una capa web propia servida por el mismo binario.

> Última versión: [v0.3.2](https://github.com/getodevel-source/goals/releases/latest) · Windows 10/11 x86-64 · datos 100% locales

## Capturas

| Hoy | Metas |
|---|---|
| ![Hoy](docs/screenshots/desktop-hoy.png) | ![Metas](docs/screenshots/desktop-metas.png) |
| **Hábitos** | **Configuración** |
| ![Hábitos](docs/screenshots/desktop-habitos.png) | ![Configuración](docs/screenshots/desktop-config.png) |

| Móvil: Hoy | Metas | Hábitos | Configuración |
|---|---|---|---|
| ![Hoy móvil](docs/screenshots/mobile-hoy.png) | ![Metas móvil](docs/screenshots/mobile-metas.png) | ![Hábitos móvil](docs/screenshots/mobile-habitos.png) | ![Configuración móvil](docs/screenshots/mobile-config.png) |

La misma app abre en el celular por [Tailscale](https://tailscale.com/) (HTTPS con `tailscale serve`), con layout móvil propio.

## Qué hace

- **Hoy**: saludo, fecha, palabra del año, racha / puntos / nivel, camino del mes, prioridad del día, agregar rápido y hábitos de hoy.
- **Calendario**: grilla mensual con eventos por color, detalle del día y próximos eventos.
- **Metas**: metas con hitos, progreso calculado, próximo paso y filtros por categoría.
- **Hábitos**: matriz semanal con rachas; en móvil, tarjetas con los 7 días.
- **Reset**: cierre de mes con lo que funcionó, lo que suelto, intención, ánimo y diario.
- **Vision board**, **Money** (ingresos, gastos, ahorro y meta), **Health** (agua, sueño, ánimo, peso, nota).
- **Configuración**: perfil, color de acento, vista escritorio/móvil, PIN opcional, inicio automático con Windows, export/import de respaldo, notificaciones y actualizaciones.
- **Notificaciones**: bandeja con campanita, recordatorio diario, aviso de eventos, cierre de mes, logros y toasts nativos de Windows.

## Sobre Blood

[Blood](https://github.com/anomalyco/blood) es un lenguaje de programación general compilado a código nativo (LLVM) y WebAssembly, creado por [Anomaly](https://github.com/anomalyco). Todavía está en **pre-alpha** y cambia rápido, pero ya trae "baterías incluidas": UI nativa, SQL, HTTP, JSON, criptografía, compresión y más en su propio repositorio.

Goals nació como una excusa para usarlo en algo real y estas son las ventajas que aparecieron frente a un stack convencional (Node/Electron, Python + webview, etc.):

- **Un solo binario, cero runtime.** `goals.exe` (≈1,7 MB) es el servidor HTTP, la lógica, la persistencia en JSON, las notificaciones, el chequeo de actualizaciones y el lanzador. No hay `node_modules`, `requirements.txt`, bundler, VM ni instalador de runtime. `GoalsDesktop.exe` pesa ≈600 KB.
- **Ownership sin sintaxis de lifetimes.** Un solo escritor o muchos lectores, `view` para préstamos de solo lectura y `move` para transferir. El compilador rastrea los orígenes de cada vista y rechaza usar algo después de moverlo; no hay refcount oculto ni recolector de basura.
- **Efectos y fallos declarados en la firma.** `needs { std.sys.Fs, std.sys.Net }` dice exactamente qué servicios puede tocar una función; `fails { ... }` declara sus errores. En tests los servicios se reemplazan con `provide { std.sys.Clock.Fixed }` y se pueden probar recordatorios sin esperar a la hora real.
- **Errores como valores.** `Option<T>` y `Result<T, E>` con `match` exhaustivo y `?`/`??` explícitos; no hay excepciones sorpresa.
- **Baterías incluidas.** `http`, `std.json`, `std.crypto.sha256`, `std.sys` (procesos, red, archivos con `write_atomic`), `std.sync` (`Shared<Mutex<T>>`) y `std.time`. El actualizador verifica el SHA-256 del zip descargado con la stdlib.
- **Tooling integrado.** `blood check`, `blood lint`, `blood test` (tests como bloques `test "..."`), `blood map`, `blood show` y `blood build`. Sin archivos de configuración de build.

### UI nativa: lo que hay y lo que probamos

Blood **sí** tiene un framework de UI nativo de escritorio, `pkg/ui` (de Anomaly), y el ecosistema ya es grande:

- **Oficial (`pkg/ui`)**: ventanas nativas dibujadas en la GPU (wgpu en Linux, Win32 + Direct3D 12 + DirectWrite en Windows, macOS nativo), con layout (`col`, `row`, `stack`, `scroll`, `grid`, `list`), texto, imágenes, canvas, teclado, lector de pantalla y animaciones. `ui.kit` trae controles listos (botones, switches, campos, diálogos, drawers, menús, tabs, toasts, tooltips, sliders, skeletons…). `ui.app` maneja una o varias ventanas; `ui.web` compila la misma UI a WebAssembly para el navegador; `tui` es para terminal.
- **Terceros** (todos sobre `pkg/ui` + `ui.kit`, copy-paste o paquete):
  - **[BloodUI](https://github.com/Mail-0/BloodUI)** (★~210): paridad con GPUI, runtime nativo + headless para tests.
  - **BloodHeroUI**: sistema de diseño HeroUI v3 sobre `ui` (Blood 0.0.28).
  - **FerroUI**: framework GPU declarativo con signals y data binding.
  - **[SerumUI](https://github.com/rishabhx29/serumui)**: 77 componentes + 6 paletas, registro copy-paste.
  - **[bloodcn](https://github.com/dazacode/bloodcn)**: 61 componentes estilo shadcn/ui, 8 temas.
  - **[blood-plasma](https://github.com/TechDev009/blood-plasma)**: 122 componentes, 23 gráficos y 203 íconos (nativo + WASM).
  - **[plasma-ui](https://github.com/zomlit/plasma-ui)**: framework estilo GPUI con 153 capacidades auditadas en Linux.
  - **[blood-kit](https://github.com/yukitakasama/blood-kit)**, **BloodUI Components**, **blood-ui-gallery** (galería de `ui.kit`).
- Guía completa y actualizada: **[awesome-blood](https://github.com/devswha/awesome-blood)**.

En esta máquina (Blood 0.0.28, Windows 11) compilamos y corrimos dos prototipos reales de Goals con UI nativa:

- [`prototype/ui-native/`](prototype/ui-native/README.md): con `ui` + `ui.kit` base (ventana, layout, campos de texto, persistencia, binario de ~1,7 MB). Release [v0.4.0](https://github.com/getodevel-source/goals/releases/tag/v0.4.0).
- [`prototype/ui-pora/`](prototype/ui-pora/README.md): con **PoraUI** (ex BloodHeroUI, el sistema de componentes de la comunidad): tema Violet claro/oscuro, cards, chips, avatar, checkbox, input, progress bar/circle, bar chart e íconos Lucide (binario de ~2,2 MB). Release [v0.4.1](https://github.com/getodevel-source/goals/releases/tag/v0.4.1).

El soporte Windows de `ui` todavía figura como **experimental**, pero funciona.

**Por qué la interfaz de Goals hoy es web y no `ui`:** el diseño glass completo se exportó como HTML/CSS y funciona igual en escritorio y en el celular por Tailscale. El backend es 100% Blood y la UI es una capa estática servida por el propio binario Blood. El prototipo nativo demuestra que migrar las pantallas a `ui` es viable; es el paso natural para una versión 100% Blood en escritorio.

## Descargar e instalar

1. Descargar [`Goals-0.3.2-windows-x86_64.zip`](https://github.com/getodevel-source/goals/releases/latest) y descomprimirlo.
2. Ejecutar `install.ps1`: copia todo a `%LOCALAPPDATA%\Programs\Goals` y crea accesos directos en Escritorio y Menú Inicio. También se puede abrir `GoalsDesktop.exe` directo desde la carpeta descomprimida.
3. Requisitos: Windows 10/11 x86-64 con Microsoft Edge o Google Chrome instalados.

`GoalsDesktop.exe` (Blood, `desktop/goals_launcher.blood`) arranca `goals.exe` en segundo plano si hace falta, espera el health check y abre Goals en una ventana independiente de Edge/Chrome en modo app (`--app=http://127.0.0.1:8787/`), con ícono propio y perfil en `data/app-profile`. Los datos viven en `data/goals.json` dentro de la carpeta de la app (`GOALS_HOME` o la carpeta del ejecutable).

## Actualizaciones

El repo público de releases es **[getodevel-source/goals](https://github.com/getodevel-source/goals)**. Desde **Configuración → Actualizaciones → Buscar actualización**:

- `GET /api/update/check` sigue el redirect de `github.com/.../releases/latest` con `Cache-Control: no-cache` (sin la API de GitHub, así no lo afecta el rate limit de 60 req/h por IP) y arma la URL del zip.
- `POST /api/update/install` descarga el zip y `SHA256SUMS.txt` a `data/updates/<ver>/`, verifica el SHA-256 con `std.crypto.sha256`, descomprime con `tar.exe` y lanza `apply-update.ps1` en segundo plano (`own_group` + `detach`): espera, detiene `goals`, copia los archivos nuevos y reinicia. La UI hace polling de `/api/health` y recarga sola.
- Si no hay red o no hay release nueva, responde con `error` o `available:false` sin romper nada.

### Publicar una release nueva

1. Subir la versión en `package.blood`, `main.blood` (`VERSION`), `web/index.html` (`?v=` y meta) y `web/sw.js` (`CACHE`).
2. `powershell -ExecutionPolicy Bypass -File .\scripts\build-release.ps1` — corre `blood check`, `lint` y `test`, compila `goals.exe` y `GoalsDesktop.exe`, arma `dist/Goals-<ver>/` (con `install.ps1`), el zip `dist/Goals-<ver>-windows-x86_64.zip` y `dist/SHA256SUMS.txt`.
3. Commit + tag `vX.Y.Z` + `gh release create vX.Y.Z dist/Goals-X.Y.Z-windows-x86_64.zip dist/SHA256SUMS.txt --title "Goals vX.Y.Z" --notes "..."`.

## Cómo correrlo en desarrollo

```powershell
$env:Path = "$env:LOCALAPPDATA\Programs\LLVM\bin;$env:LOCALAPPDATA\Programs\Blood\bin;$env:Path"

blood build pumpum.main -o .\goals.exe
blood build pumpum.launcher.main -o .\GoalsDesktop.exe
powershell -ExecutionPolicy Bypass -File .\scripts\start.ps1   # oculto + health check
powershell -ExecutionPolicy Bypass -File .\scripts\stop.ps1
```

- Local: <http://127.0.0.1:8787>
- Tailnet (celular con Tailscale): <https://geto-1.taile47ce8.ts.net:8444> (`tailscale serve --bg --https=8444 http://127.0.0.1:8787`)
- Lanzador sin abrir navegador (prueba): `$env:GOALS_LAUNCHER_DRY='1'; .\GoalsDesktop.exe`

## Arquitectura

```
main.blood        Servidor Blood 0.3.2: http.App con 35 rutas JSON + estáticos + autostart + PIN + notificaciones + actualizaciones + Ticker
main_tests.blood  8 tests de Blood (mutaciones, logros, recordatorios, round-trip JSON)
desktop/
  goals_launcher.blood   Lanzador de escritorio (GoalsDesktop.exe)
package.blood     Paquete pumpum (dep: http, versión 0.3.2, ícono y metadatos de Windows)
web/              Frontend estático: index.html, manifest, sw.js, assets/{css,js,fonts,icons}
data/goals.json   Estado persistido (escritura atómica con write_atomic)
scripts/          start.ps1, stop.ps1, toast.ps1, build-release.ps1
docs/screenshots/ Capturas del README
prototype/ui-native/  Prototipo de UI 100% Blood con pkg/ui (Hoy y Metas, ventana nativa, persistencia JSON)
prototype/ui-pora/    Pantalla de prueba con PoraUI (ecosistema de componentes: cards, chips, charts, iconos)
brand/ design/    Identidad y pantallas exportadas de Bleed
dist/             Salida de build-release.ps1 (ignorada por git)
```

- **Backend**: `layer App.Goals: http.App, Ticker` con estado en `Shared<Mutex<AppData>>`. Cada mutación persiste el JSON completo y devuelve el estado nuevo. Si `data/goals.json` no decodifica (esquema viejo), se renombra a `data/goals.old.json` y arranca con la semilla.
- **Rutas**: `/api/state`, `/api/settings`, `/api/goals/{add,update,delete,milestone/add,milestone/toggle,milestone/delete}`, `/api/habits/{add,toggle,delete}`, `/api/events/{add,delete}`, `/api/money/{add,delete,goal}`, `/api/health/save`, `/api/reset/save`, `/api/vision/{add,delete}`, `/api/focus/{add,toggle,delete,set}`, `/api/import`, `/api/export`, `/api/system`, `/api/system/autostart`, `/api/notify/settings`, `/api/notifications/{read,clear,test}`, `/api/update/{check,install}`, `/api/health`.
- **Recordatorios**: `tick()` (servicio `Ticker`, cada 15 s) lee la hora local, corre `check_due` (diario, eventos, cierre de mes y logros, deduplicados en `sent`), persiste y muestra toasts nativos con `scripts/toast.ps1`.
- **PIN opcional**: si está activo, todas las rutas `/api/*` salvo `/api/health` piden el header `x-goals-pin`; el frontend lo guarda en `localStorage`.
- **Frontend**: SPA con hash router y render por estado, cero bundler y cero dependencias en runtime; iconos Lucide inline; fuentes woff2 locales (Poppins + Fraunces, OFL). Layout decidido por `html[data-layout]` (≤ 900 px móvil, o forzado en Configuración). View Transitions y `prefers-reduced-motion` respetados.

## Verificación

```powershell
blood check          # ok
blood lint           # 0 findings
blood test           # 8/8 tests
```

- E2E con Playwright + Chrome headless (fuera del repo): 40/40 flujos de funcionalidad, 18/18 de notificaciones, layout en 6 anchos (390→1440) y tarjeta de Actualizaciones, sin errores de consola.
- Actualizador probado de punta a punta: una instalación aislada 0.3.2 detectó una release temporal 0.3.3, respondió 200 al instante, aplicó el zip verificado, reinició y quedó en 0.3.3 conservando `data/goals.json`.
- Lanzador probado abriendo la ventana de Edge en modo app con el perfil propio.

## Créditos

- Diseño e identidad exportados de **[Bleed](https://bleed.run/)** (`design/`, `brand/`).
- Tipografías Poppins y Fraunces bajo SIL Open Font License.
- Iconos [Lucide](https://lucide.dev/).
- Lenguaje **[Blood](https://github.com/anomalyco/blood)** y su UI nativa `pkg/ui` por Anomaly.
