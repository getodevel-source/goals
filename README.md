# Goals

Planner personal de escritorio para Windows, escrito 100% en [Blood](https://github.com/anomalyco/blood). Tres ejecutables nativos, sin runtime, sin Electron/Node y sin frontend web. Los datos viven en un JSON local.

> v0.7.0 · Windows 10/11 x86-64 · [MIT License](LICENSE) · repo público: [getodevel-source/goals](https://github.com/getodevel-source/goals)

| Hoy (claro) | Hoy (oscuro) |
|---|---|
| ![Hoy](app/screenshots/hoy.png) | ![Hoy oscuro](app/screenshots/hoy-oscuro.png) |

## Qué hace

- **Hoy**: saludo con tu nombre, prioridad del día, tareas con check/edición/borrado, agregar rápido con ideas sugeridas, progreso anual, hábitos de hoy y avance de metas.
- **Calendario**: vista mensual con días vecinos, eventos en la grilla, edición/borrado, panel del día, próximos eventos y navegación por teclado.
- **Metas**: metas con categoría, horizonte, nota e hitos; filtros, CRUD completo y porcentaje animado.
- **Hábitos**: matriz semanal o vista de hoy, racha actual y mejor racha histórica, CRUD con color y categoría, días futuros bloqueados.
- **Reset**: cierre mensual guiado (lo que funcionó, lo que soltás, intención, ánimo, diario), historial de meses y guardado con estado real.
- **Visión**: tablero de visión con tonos degradados, etiquetas, reordenar, editar y borrar.
- **Money**: ingresos, gastos y ahorro del mes con comparativa contra el mes anterior, movimientos por fecha, filtros, categorías con porcentaje, meta de ahorro.
- **Health**: registro diario de agua, sueño, ánimo, peso y nota; historial de fechas, gráfico semanal de sueño y validación.
- **Notificaciones**: bandeja agrupada por día, filtros, leídas/no leídas, borrado, recordatorios configurables (hora diaria, anticipación) y prueba de toast.
- **Configuración**: perfil con foto (avatar recortado y guardado local) y palabra del año, tema claro/oscuro persistido, acento, inicio con Windows, PIN de API, estado real de Tailscale, respaldo/importación con copia previa, actualizador interno y diagnóstico copiable. El logo real de la app aparece en el sidebar, el onboarding y Acerca de.

## Blood vs una app TypeScript/Electron

Los números de Blood son **medidos en esta máquina** (Ryzen 5 7600, 15 GB RAM, Windows 11 Pro, build 0.7.0, ventana 1440×988). Los de TypeScript/Electron son **rangos típicos de referencia**, no medidos acá; el único dato medido del lado JS es un `node.exe` pelado con un server HTTP trivial.

| Métrica | Goals (Blood) | App TypeScript/Electron típica |
|---|---|---|
| Distribuible | **~3,7 MB** zip; **6,4 MB** los 3 exes | 80–200 MB (Chromium + Node + app) |
| Runtime | ninguno: binarios nativos | Node + Chromium embebidos |
| Dependencias | 0 npm; 7 deps Blood (`http`, `ui`, `ui.app`, `poraui*`, `motion`) | `node_modules` de cientos de MB en desarrollo |
| API local | `goals.exe` **1,9 MB**, **8,6 MB** RAM, arranque **~0,53 s**, respuesta **~0,6 ms** | `node.exe` solo: **90 MB** de binario, **54 MB** RAM, arranque **~0,12 s** (server HTTP trivial medido) |
| UI | `GoalsApp.exe` **3,1 MB**, ventana en **~0,4 s** (API ya arriba), **~163 MB** RAM en reposo, **0% CPU** en reposo | Electron mínimo: 80–300 MB RAM, arranque 0,5–3 s |
| Arranque completo | **~3,0 s** hasta ventana (medido); el lanzador suma ~1–2 s | 1–4 s típico |
| Build | check ~7 s · lint ~5 s · test ~6 s · build app ~6 s (medido, ~10,5k líneas Blood) | `tsc`/Vite 1–5 s incremental; empaquetar Electron: 30 s–minutos |
| Plataforma | Windows x64 | Windows, macOS y Linux |
| Ecosistema | chico, pre-alpha | enorme |
| Instalador / firma | no: zip + acceso directo | sí (`electron-builder`, firma, MSI/DMG) |

> Tauri/WebView2 es la comparación más cercana en peso (binario de 3–10 MB + WebView del sistema), pero depende de WebView2 y suma Rust; no está medido acá.

## Dónde gana Blood (en este proyecto)

- **Peso**: ~6,4 MB los tres ejecutables completos; ~3,7 MB el zip. Solo `node.exe` en esta máquina pesa 90 MB, 14 veces más, sin contar Chromium ni la app.
- **Backend mínimo**: la API JSON completa entra en 1,9 MB de binario y 8,6 MB de RAM, contra 90 MB / 54 MB de un server Node trivial.
- **Cero runtime y cero dependencias npm**: no hay `node_modules`, bundler, VM ni intérprete; un ejecutable por pieza.
- **UI nativa**: `pkg/ui` dibuja con Win32 + Direct3D 12 + DirectWrite; PoraUI aporta componentes y tema claro/oscuro sin DOM ni CSS.
- **Un solo lenguaje para todo**: app, API, dominio compartido, lanzador, tooling de release y tests son ~10,5k líneas de Blood en 7 archivos.
- **Tooling integrado sin configuración**: `blood check`, `blood lint`, `blood test` y `blood build`; 31 tests en ~6 s y API local respondiendo en ~0,6 ms.
- **Contratos explícitos**: ownership sin sintaxis de lifetimes, `needs { ... }` para servicios, `fails { ... }` para errores, `Option`/`Result` con `match` exhaustivo.

## Dónde pierde / deficiencias

- **Blood sigue en pre-alpha**: cambios incompatibles, pocas librerías de terceros y una comunidad mínima comparada con TypeScript; lo que no está en std o en los paquetes Blood se escribe a mano.
- **IDE y debugging**: LSP y herramientas menos maduras que las de TypeScript; no hay ecosistema npm.
- **GitHub no reconoce `.blood`**: Linguist no lo tiene, así que no hay syntax highlighting ni estadísticas de lenguaje en GitHub.
- **Solo Windows**: usa Win32, Direct3D 12, DirectWrite, PowerShell/WinRT inline y `tar.exe`/`curl.exe`. No hay build macOS/Linux de esta app.
- **Sin instalador ni firma de código**: se distribuye como zip + acceso directo manual; SmartScreen puede advertir. El actualizador es propio (zip + `SHA256SUMS.txt` + PowerShell inline).
- **RAM y arranque de la UI**: `GoalsApp.exe` usa ~163 MB en reposo (similar a Electron, no es una ventaja) y el arranque completo tarda ~3 s porque el lanzador agrega ~1–2 s antes de arrancar la API. La API sola arranca en ~0,53 s y la ventana aparece en ~0,4 s.
- **Toolchain**: check/lint/test/build tardan ~5–7 s cada uno para ~10,5k líneas; no es la inmediatez de un dev server TypeScript.
- **Tests y CI**: 31 tests unitarios/de dominio, de la app y de `on` con validaciones/undo/confirmación, más renders headless claro/oscuro; workflow de CI en Windows (`.github/workflows/ci.yml`); sin pruebas E2E de puntero/teclado.
- **App y API escribiendo el JSON**: la API recarga `data/goals.json` en cada request/tick y persiste bajo mutex, así que no pisa cambios de la app con estado viejo. Si la app y la API mutan en el mismo instante, la app no relee el archivo y gana el último guardado; la API es para integraciones y Tailscale, la app es la UI principal.
- **Límites conocidos de UI**: el idioma es sólo español (el selector es una etiqueta honesta de sólo lectura), Visión usa gradientes sin selector de imágenes, no hay i18n real ni búsqueda global, y el tamaño/posición de la ventana no se persiste (sí el tema oscuro en `data/ui_dark`). Las fuentes de display usan Fraunces TTF empaquetada en `assets/fonts/` con fallback a Georgia; el cuerpo sigue con la sans del sistema.

## Cómo está hecho

Tres ejecutables Blood, un paquete (`pumpum`):

| Ejecutable | Entry | Qué hace |
|---|---|---|
| `GoalsApp.exe` | `pumpum.app.main` | App nativa: 9 pantallas + Notificaciones, PoraUI sobre `pkg/ui`. Lee y escribe `data/goals.json` directo. |
| `goals.exe` | `pumpum.main` | API JSON local en el puerto 8787 (35 rutas `/api/*`), gate de PIN opcional y recordatorios cada 15 s. Sin UI. |
| `GoalsDesktop.exe` | `pumpum.launcher.main` | Lanzador: si la API no responde arranca `goals.exe` y espera el health check; abre `GoalsApp.exe`. |

```
domain.blood        Dominio compartido: structs AppData, mutaciones puras, derivados, recordatorios,
                    persistencia, toast WinRT inline, autostart, respaldo, actualizador, demo_data
main.blood          API JSON (pumpum.main): http.App + Ticker, 35 rutas /api/*, PIN, recarga en cada request
app/main.blood      App nativa (pumpum.app): PoraUI sobre pkg/ui, tema Doop claro/oscuro,
                    CRUD completo, validaciones, toasts/undo/confirmación y animaciones
app/app_tests.blood 19 tests de la app (dominio aplicado, `on`, validaciones, undo, tema)
main_tests.blood    12 tests de dominio/API (mutaciones, logros, recordatorios, helpers, demo)
desktop/goals_launcher.blood  Lanzador (pumpum.launcher.main)
tools/release.blood  Release Blood (pumpum.release.main): checks, builds, licencias, fuentes, zip, SHA256SUMS
assets/fonts/       Fraunces TTF + itálica + licencia OFL
assets/logo-128.rgba  Logo real de Goals (128×128 RGBA) embebido en la UI
app/screenshots/    20 renders headless 1440×988@2x (10 pantallas claro/oscuro)
licenses/           Licencias de terceros (PoraUI, Blood, Lucide, Fraunces)
design/ brand/      Identidad y pantallas exportadas de Bleed / Doop
docs/               Arquitectura, features, operaciones y seguridad
```

- **Datos**: `<home>/data/goals.json` con `write_atomic` (`<home>` = `GOALS_HOME` o la carpeta del ejecutable). Un arranque sin archivo usa `empty_data()` (sin datos ni perfil precargados); si el JSON no decodifica se mueve a un backup con nombre libre (`data/goals.old.json`, `goals.old.1.json`…) y se arranca vacío. Importar un respaldo escribe antes `data/goals.before-import.json`.
- **Pantallas**: Hoy (onboarding progresivo, tareas del día, prioridad, quick add con ideas y festejo al completar hábitos), Calendario (días vecinos, eventos en grilla, editar/borrar, teclado), Metas (CRUD metas/hitos, filtro), Hábitos (CRUD, Hoy/Semana, futuros bloqueados, mejor racha), Reset (meses/historial, cambios sin guardar), Visión (CRUD, reordenar, tonos claros/oscuros), Money (meses, filtros, comparativas, categorías con %, ahorro), Health (fechas/historial, vasos, sueño, validación), Configuración (Tailscale real, PIN/año validados, tema persistido, import con confirmación, borrar datos, GitHub/licencia/diagnóstico) y Notificaciones (filtros, agrupación por día, hora/anticipación editables, borrar/no leída). Toasts con Deshacer, diálogo de confirmación global y estado real de guardado en el sidebar. Renders claro/oscuro en `app/screenshots/`.
- **API**: `GET /api/health`, `GET /api/state`, `POST /api/settings`, `/api/goals/*`, `/api/habits/*`, `/api/events/*`, `/api/money/*`, `/api/health/save`, `/api/reset/save`, `/api/vision/*`, `/api/focus/*`, `/api/import`, `GET /api/export`, `GET /api/system`, `/api/system/autostart`, `/api/notify/settings`, `/api/notifications/*`, `/api/update/*`. Detalle en [docs/api/http-api.md](docs/api/http-api.md).
- **Seguridad**: la API escucha en `127.0.0.1:8787` por defecto; `GOALS_BIND=any` la expone en la red (p. ej. Tailscale). El PIN opcional (`x-goals-pin`) usa comparación en tiempo constante y se omite en `/api/state` y `/api/export`. Los bodies se limitan a 2 MiB. El actualizador valida versión, descarga sólo por HTTPS y verifica SHA-256. Ver [SECURITY.md](SECURITY.md) y [PRIVACY.md](PRIVACY.md).
- **Acceso remoto**: `tailscale serve --bg --https=8444 http://127.0.0.1:8787` y `GOALS_PUBLIC_URL=https://tu-host.ts.net:8444` para mostrar esa URL en Configuración. No hay UI web ni cliente móvil.

## Instalar

1. Descargar [`Goals-0.7.0-windows-x86_64.zip`](https://github.com/getodevel-source/goals/releases/latest) y descomprimirlo en una carpeta escribible (por ejemplo `%LOCALAPPDATA%\Programs\Goals`; no en `Program Files`).
2. Abrir `GoalsDesktop.exe`. No requiere navegador, Node ni runtime.
3. Opcional: acceso directo en el escritorio apuntando a `GoalsDesktop.exe`.
4. Si SmartScreen advierte (la release no está firmada), verificá el SHA-256 contra `SHA256SUMS.txt` antes de ejecutar.

Los datos quedan en `data/goals.json` dentro de la carpeta de la app. La app se actualiza desde **Configuración → Actualizaciones** (verifica `releases/latest` y el SHA-256 del zip).

## Comandos

```powershell
$env:Path = "$env:LOCALAPPDATA\Programs\LLVM\bin;$env:LOCALAPPDATA\Programs\Blood\bin;$env:Path"

blood check                                    # typecheck / ownership
blood lint                                     # 0 findings
$env:BLOOD_NO_VERDICT_CACHE = '1'; blood test   # 31 tests (12 root + 19 app)

blood build pumpum.main -o .\goals.exe                    # API JSON
blood build pumpum.app.main -o .\GoalsApp.exe             # app nativa
blood build pumpum.launcher.main -o .\GoalsDesktop.exe    # lanzador
blood build pumpum.release.main -o .\release.exe          # herramienta de release
```

- Puerto `8787`. Si `goals.exe` está corriendo, Windows no deja sobrescribirlo: cerralo antes de rebuildear.
- Release: `.\release.exe` verifica que `APP_VERSION` coincida con `package.blood`, corre check/lint/test, compila los exes en `dist/Goals-<ver>/` (`goals.exe` va en `api/`, la app y el lanzador en la raíz), copia `README.md`, `LICENSE`, `THIRD_PARTY_NOTICES.md`, `CHANGELOG.md`, `PRIVACY.md`, `licenses/` y `assets/fonts/`, escribe `VERSION`, arma el zip y `dist/SHA256SUMS.txt`.
- Renders headless: con `GOALS_HOME` apuntando a una carpeta temporal sin `data/goals.json` (usa `demo_data()`), `GOALS_PORA_SCREEN=<hoy|metas|calendario|habitos|reset|vision|money|health|config|notifs>` (y `GOALS_PORA_DARK=1` opcional) + `.\GoalsApp.exe --headless-render app\screenshots\hoy.png --frames 2`. No corre recordatorios ni persiste.
- Variables de entorno y API completa: [docs/operations/config.md](docs/operations/config.md) y [docs/api/http-api.md](docs/api/http-api.md).

## Documentación

- [docs/README.md](docs/README.md) — índice de arquitectura, features, operaciones y seguridad.
- [docs/architecture/c4-context.md](docs/architecture/c4-context.md) · [c4-containers.md](docs/architecture/c4-containers.md) · [deployment.md](docs/architecture/deployment.md)
- [docs/operations/local-setup.md](docs/operations/local-setup.md) · [config.md](docs/operations/config.md) · [deploy-and-rollback.md](docs/operations/deploy-and-rollback.md) · [errors.md](docs/operations/errors.md)
- [docs/glossary.md](docs/glossary.md)
- [CONTRIBUTING.md](CONTRIBUTING.md) · [SECURITY.md](SECURITY.md) · [PRIVACY.md](PRIVACY.md) · [CHANGELOG.md](CHANGELOG.md) · [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)

## Licencia

Goals se publica bajo [MIT License](LICENSE). Las dependencias y recursos de terceros se detallan en [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) y en `licenses/`.

## Créditos

- Diseño e identidad exportados de **[Bleed](https://bleed.run/)** (`design/`, `brand/`; tokens en `design/tokens/goals.tokens.json`) y sistema de componentes en el canvas Doop *Goals — Planner Personal*.
- Componentes **[PoraUI](https://github.com/Porabuild/PoraUI)** v0.4.0 sobre `pkg/ui` (Apache-2.0).
- Iconos [Lucide](https://lucide.dev/) vía PoraUI (ISC).
- Tipografía [Fraunces](https://github.com/undercasetype/Fraunces) (SIL OFL 1.1).
- Lenguaje **[Blood](https://github.com/anomalyco/blood)** y su UI nativa `pkg/ui` por Anomaly (MIT).
