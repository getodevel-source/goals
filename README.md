# Goals

Planner personal de escritorio para Windows, escrito 100% en [Blood](https://github.com/anomalyco/blood). Tres ejecutables nativos, sin runtime, sin Electron/Node y sin frontend web. Los datos viven en un JSON local.

> v0.4.2 · Windows 10/11 x86-64 · repo público: [getodevel-source/goals](https://github.com/getodevel-source/goals)

## Blood vs una app TypeScript/Electron

Goals es también una medición concreta de Blood contra el stack típico de una app de escritorio en TypeScript (Electron + React/Vite o similar).

Los números de Blood son **medidos en esta máquina** (Ryzen 5 7600, 15 GB RAM, Windows 11 Pro, build 0.4.2, ventana 1440×988). Los de TypeScript/Electron son **rangos típicos de referencia**, no medidos acá; el único dato medido del lado JS es un `node.exe` pelado con un server HTTP trivial.

| Métrica | Goals (Blood) | App TypeScript/Electron típica |
|---|---|---|
| Distribuible | **3,0 MB** zip; **5,9 MB** los 3 exes | 80–200 MB (Chromium + Node + app) |
| Runtime | ninguno: binarios nativos | Node + Chromium embebidos |
| Dependencias | 0 npm; 6 deps Blood (`http`, `ui`, `ui.app`, `poraui*`, `motion`) | `node_modules` de cientos de MB en desarrollo |
| API local | `goals.exe` **1,9 MB**, **8,6 MB** RAM, arranque **~0,53 s**, respuesta **~0,6 ms** | `node.exe` solo: **90 MB** de binario, **54 MB** RAM, arranque **~0,12 s** (server HTTP trivial medido) |
| UI | `GoalsApp.exe` **3,0 MB**, ventana en **~0,4 s** (API ya arriba), **163 MB** RAM en reposo, **0% CPU** en reposo | Electron mínimo: 80–300 MB RAM, arranque 0,5–3 s |
| Arranque completo | **~3,0 s** hasta ventana (medido); el lanzador suma ~2 s | 1–4 s típico |
| Build | check 6,9 s · lint 5,2 s · test 6,1 s · build app 6,0 s (medido, ~6,8k líneas Blood) | `tsc`/Vite 1–5 s incremental; empaquetar Electron: 30 s–minutos |
| Plataforma | Windows x64 | Windows, macOS y Linux |
| Ecosistema | chico, pre-alpha | enorme |
| Instalador / firma | no: zip + acceso directo | sí (`electron-builder`, firma, MSI/DMG) |

> Tauri/WebView2 es la comparación más cercana en peso (binario de 3–10 MB + WebView del sistema), pero depende de WebView2 y suma Rust; no está medido acá.

## Dónde gana Blood (en este proyecto)

- **Peso**: 5,9 MB los tres ejecutables completos; 3,0 MB el zip. Solo `node.exe` en esta máquina pesa 90 MB, 15 veces más, sin contar Chromium ni la app.
- **Backend mínimo**: la API JSON completa entra en 1,9 MB de binario y 8,6 MB de RAM, contra 90 MB / 54 MB de un server Node trivial.
- **Cero runtime y cero dependencias npm**: no hay `node_modules`, bundler, VM ni intérprete; un ejecutable por pieza.
- **UI nativa**: `pkg/ui` dibuja con Win32 + Direct3D 12 + DirectWrite; PoraUI aporta componentes y tema claro/oscuro sin DOM ni CSS.
- **Un solo lenguaje para todo**: app, API, dominio compartido, lanzador, tooling de release y tests son 6,8k líneas de Blood en 8 archivos.
- **Tooling integrado sin configuración**: `blood check`, `blood lint`, `blood test` y `blood build`; 24 tests en ~6 s y API local respondiendo en ~0,6 ms.
- **Contratos explícitos**: ownership sin sintaxis de lifetimes, `needs { ... }` para servicios, `fails { ... }` para errores, `Option`/`Result` con `match` exhaustivo.

## Dónde pierde / deficiencias

- **Blood sigue en pre-alpha**: cambios incompatibles, pocas librerías de terceros y una comunidad mínima comparada con TypeScript; lo que no está en std o en los paquetes Blood se escribe a mano.
- **IDE y debugging**: LSP y herramientas menos maduras que las de TypeScript; no hay ecosistema npm.
- **GitHub no reconoce `.blood`**: Linguist no lo tiene, así que no hay syntax highlighting ni estadísticas de lenguaje en GitHub.
- **Solo Windows**: usa Win32, Direct3D 12, DirectWrite, PowerShell/WinRT inline y `tar.exe`/`curl.exe`. No hay build macOS/Linux de esta app.
- **Sin instalador ni firma de código**: se distribuye como zip + acceso directo manual; SmartScreen puede advertir. El actualizador es propio (zip + `SHA256SUMS.txt` + PowerShell inline).
- **RAM y arranque de la UI**: `GoalsApp.exe` usa ~163 MB en reposo (similar a Electron, no es una ventaja) y el arranque completo tarda ~3 s porque el lanzador agrega ~2 s antes de arrancar la API. La API sola arranca en ~0,53 s y la ventana aparece en ~0,4 s.
- **Toolchain**: check/lint/test/build tardan ~5–7 s cada uno para 6,8k líneas; no es la inmediatez de un dev server TypeScript.
- **Tests y CI**: 24 tests unitarios/de dominio y renders headless, pero sin CI ni pruebas E2E de UI automatizadas.
- **Dos escritores del JSON**: la app escribe `data/goals.json` directo y la API mantiene su copia en memoria; la API puede servir estado viejo o pisar cambios de la app.
- **Detalles de UI**: el selector de idioma no traduce los textos, el tema oscuro no se persiste y las fuentes son las del sistema (Georgia como fallback de Fraunces) en vez de las `.woff2` del diseño.

## Cómo está hecho

Tres ejecutables Blood, un paquete (`pumpum`):

| Ejecutable | Entry | Qué hace |
|---|---|---|
| `GoalsApp.exe` | `pumpum.app.main` | App nativa: 9 pantallas + Notificaciones, PoraUI sobre `pkg/ui`. Lee y escribe `data/goals.json` directo. |
| `goals.exe` | `pumpum.main` | API JSON local en el puerto 8787 (35 rutas `/api/*`), gate de PIN opcional y recordatorios cada 15 s. Sin UI. |
| `GoalsDesktop.exe` | `pumpum.launcher.main` | Lanzador: si la API no responde arranca `goals.exe` y espera el health check; abre `GoalsApp.exe`. |

```
domain.blood        Dominio compartido: structs AppData, mutaciones puras, derivados, recordatorios,
                    persistencia, toast WinRT inline, autostart, respaldo, actualizador
main.blood          API JSON (pumpum.main): http.App + Ticker, 35 rutas /api/*, PIN
app/main.blood      App nativa (pumpum.app): PoraUI sobre pkg/ui, tema Doop claro/oscuro
app/app_tests.blood 16 tests de la app
main_tests.blood    8 tests de dominio/API
desktop/goals_launcher.blood  Lanzador (pumpum.launcher.main)
tools/release.blood  Release Blood (pumpum.release.main): checks, builds, zip, SHA256SUMS
app/screenshots/    11 renders headless 1440×988@2x
design/ brand/      Identidad y pantallas exportadas de Bleed
docs/               Arquitectura, features, operaciones y seguridad
```

- **Datos**: `<home>/data/goals.json` con `write_atomic` (`<home>` = `GOALS_HOME` o la carpeta del ejecutable). Un arranque sin archivo usa `empty_data()` (sin datos ni perfil precargados); si el JSON no decodifica se renombra a `data/goals.old.json` y se arranca vacío.
- **Pantallas**: Hoy, Calendario, Metas, Hábitos, Reset, Visión, Money, Health, Configuración y Notificaciones; renders en `app/screenshots/`.
- **API**: `GET /api/health`, `GET /api/state`, `POST /api/settings`, `/api/goals/*`, `/api/habits/*`, `/api/events/*`, `/api/money/*`, `/api/health/save`, `/api/reset/save`, `/api/vision/*`, `/api/focus/*`, `/api/import`, `GET /api/export`, `GET /api/system`, `/api/system/autostart`, `/api/notify/settings`, `/api/notifications/*`, `/api/update/*`. Detalle en [docs/api/http-api.md](docs/api/http-api.md).
- **Acceso remoto**: la API escucha en todas las interfaces; se puede consultar por Tailscale (`tailscale serve --bg --https=8444 http://127.0.0.1:8787`). No hay UI web ni cliente móvil.

## Instalar

1. Descargar [`Goals-0.4.2-windows-x86_64.zip`](https://github.com/getodevel-source/goals/releases/latest) y descomprimirlo.
2. Abrir `GoalsDesktop.exe`. No requiere navegador, Node ni runtime.
3. Opcional: acceso directo en el escritorio apuntando a `GoalsDesktop.exe`.

Los datos quedan en `data/goals.json` dentro de la carpeta de la app. La app se actualiza desde **Configuración → Actualizaciones** (verifica `releases/latest` y el SHA-256 del zip).

## Comandos

```powershell
$env:Path = "$env:LOCALAPPDATA\Programs\LLVM\bin;$env:LOCALAPPDATA\Programs\Blood\bin;$env:Path"

blood check                                    # typecheck / ownership
blood lint                                     # 0 findings
$env:BLOOD_NO_VERDICT_CACHE = '1'; blood test   # 24 tests (8 root + 16 app)

blood build pumpum.main -o .\goals.exe                    # API JSON
blood build pumpum.app.main -o .\GoalsApp.exe             # app nativa
blood build pumpum.launcher.main -o .\GoalsDesktop.exe    # lanzador
blood build pumpum.release.main -o .\release.exe          # herramienta de release
```

- Puerto `8787`. Si `goals.exe` está corriendo, Windows no deja sobrescribirlo: cerralo antes de rebuildear.
- Release: `.\release.exe` corre check/lint/test, compila los tres exes en `dist/Goals-<ver>/`, copia `README.md`, escribe `VERSION`, arma el zip y `dist/SHA256SUMS.txt`.
- Renders headless: `GOALS_PORA_SCREEN=<hoy|metas|calendario|habitos|reset|vision|money|health|config|notifs>` (y `GOALS_PORA_DARK=1`) + `.\GoalsApp.exe --headless-render` → PNG en `app/screenshots/`. No corre recordatorios ni persiste; sin `data/goals.json` usa datos de ejemplo.
- Variables de entorno y API completa: [docs/operations/config.md](docs/operations/config.md) y [docs/api/http-api.md](docs/api/http-api.md).

## Documentación

- [docs/README.md](docs/README.md) — índice de arquitectura, features, operaciones y seguridad.
- [docs/architecture/c4-context.md](docs/architecture/c4-context.md) · [c4-containers.md](docs/architecture/c4-containers.md) · [deployment.md](docs/architecture/deployment.md)
- [docs/operations/local-setup.md](docs/operations/local-setup.md) · [config.md](docs/operations/config.md) · [deploy-and-rollback.md](docs/operations/deploy-and-rollback.md) · [errors.md](docs/operations/errors.md)
- [docs/glossary.md](docs/glossary.md)

## Créditos

- Diseño e identidad exportados de **[Bleed](https://bleed.run/)** (`design/`, `brand/`; tokens en `design/tokens/goals.tokens.json`).
- Componentes **[PoraUI](https://github.com/Porabuild/PoraUI)** v0.4.0 sobre `pkg/ui`.
- Iconos [Lucide](https://lucide.dev/) vía PoraUI.
- Lenguaje **[Blood](https://github.com/anomalyco/blood)** y su UI nativa `pkg/ui` por Anomaly.
