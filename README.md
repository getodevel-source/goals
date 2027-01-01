# Goals

Planner personal, simple y en español latinoamericano. Una app de escritorio para Windows hecha para regalar: organiza el día, las metas, los hábitos, las finanzas y el bienestar en un solo lugar. **Todo el repo es Blood**: la interfaz nativa de escritorio (PoraUI sobre `pkg/ui`), el servidor de API JSON, el dominio compartido, el lanzador de escritorio y la herramienta de release.

> Última versión: [v0.4.2](https://github.com/getodevel-source/goals/releases/latest) · Windows 10/11 x86-64 · datos 100% locales

## Qué es

Tres ejecutables Blood, un solo paquete (`pumpum`):

| Ejecutable | Entry | Qué hace |
|---|---|---|
| `GoalsApp.exe` | `pumpum.app.main` | La app: ventana nativa 1440×988 con las 9 pantallas + Notificaciones, PoraUI v0.4.0 sobre `pkg/ui`. Lee y escribe `data/goals.json` directo. |
| `goals.exe` | `pumpum.main` | Servidor HTTP local sin UI: sólo la API JSON `/api/*` en el puerto 8787 (para integraciones o un futuro cliente móvil). Mantiene recordatorios (`Ticker` cada 15 s). |
| `GoalsDesktop.exe` | `pumpum.launcher.main` | Lanzador: si la API no responde arranca `goals.exe` oculto y espera el health check; abre `GoalsApp.exe`. |

No hay frontend web, ni archivos `.ps1`, ni runtime externo: los tres binarios son código nativo compilado con Blood.

## Pantallas

Las 9 pantallas más Notificaciones están implementadas en `app/main.blood` (`namespace pumpum.app`) con la paleta Doop claro/oscuro y los componentes de PoraUI. Cada una tiene su render headless nativo en `app/screenshots/` (1440×988 @2x):

| Pantalla | Render | Qué hace |
|---|---|---|
| **Hoy** | `app/screenshots/hoy.png` · `hoy-oscuro.png` | Saludo, fecha, palabra del año, racha / puntos / nivel, camino del mes, prioridad y tareas del día, alta rápida y hábitos de hoy. |
| **Calendario** | `app/screenshots/calendario.png` | Grilla mensual con eventos por color, detalle del día, próximos eventos y alta de evento. |
| **Metas** | `app/screenshots/metas.png` | Metas con hitos, progreso derivado, próximo paso y filtro por categoría. |
| **Hábitos** | `app/screenshots/habitos.png` | Matriz semanal L–D con celdas por color, racha por hábito, vista Hoy/Semana y alta de hábito. |
| **Reset** | `app/screenshots/reset.png` | Cierre de mes: lo que funcionó, lo que se suelta, intención, ánimo, diario y mini stats. |
| **Visión** | `app/screenshots/vision.png` | Vision board del año: tiles por tono con etiqueta y borrado, panel de alta con 6 tonos. |
| **Money** | `app/screenshots/money.png` | Ingresos, gastos y ahorro del mes, movimientos, desglose por categoría y meta de ahorro. |
| **Health** | `app/screenshots/health.png` | Agua (vasos clickeables), sueño de la semana, ánimo, peso y nota del día. |
| **Configuración** | `app/screenshots/configuracion.png` | Perfil, inicio con Windows, PIN, tema oscuro, acceso por API Tailscale (URL, copiar/probar), respaldo export/import, idioma, 5 acentos y actualizaciones. |
| **Notificaciones** | `app/screenshots/notificaciones.png` | Bandeja real (marcar leídas / limpiar / probar) y panel de Recordatorios con switches. |

### Deltas de fidelidad respecto de los frames Doop

- **Tipografías**: DirectWrite no carga `.woff2`, así que la display usa Georgia del sistema (con itálica real) como fallback de Fraunces, y el cuerpo usa la sans del sistema en lugar de Poppins.
- **Datos reales**: los renders salen de `data/goals.json`, no del mock de Doop; cambian los eventos del mes, los tiles de Visión y los avisos de la bandeja.
- **Configuración**: sin ítem de icono en la bandeja; el idioma se cambia con click (cycle); el campo de PIN sólo aparece si el PIN está activo; el chip de versión y la card de Actualizaciones son reales.
- **Notificaciones**: la campana abre la pantalla de Notificaciones; los avisos del sistema son toasts WinRT disparados desde `pumpum.domain` (sin script auxiliar).

## Qué hace

- **Hoy**: saludo, fecha, palabra del año, racha / puntos / nivel, camino del mes, prioridad del día, alta rápida y hábitos de hoy.
- **Calendario**, **Metas**, **Hábitos**, **Reset**, **Visión**, **Money**, **Health**: mismas funciones y datos que la versión anterior, ahora en UI nativa.
- **Configuración**: perfil, palabra del año, 5 acentos, PIN opcional, tema oscuro, inicio automático con Windows, export/import de respaldo (`data/goals.export.json`), URL pública de Tailscale y actualizador.
- **Notificaciones**: recordatorio diario, aviso de eventos, cierre de mes y logros, deduplicados en `sent`, con toasts nativos de Windows opcionales.
- **Acceso remoto**: la API JSON sigue escuchando en todas las interfaces, así que se puede consultar por [Tailscale](https://tailscale.com/) (`https://geto-1.taile47ce8.ts.net:8444` con `tailscale serve`). El viejo acceso móvil por navegador ya no existe; queda la API para un futuro cliente.

## Sobre Blood

[Blood](https://github.com/anomalyco/blood) es un lenguaje compilado a código nativo (LLVM) y WebAssembly, creado por [Anomaly](https://github.com/anomalyco). Sigue en **pre-alpha** y cambia rápido, pero trae "baterías incluidas": UI nativa (`pkg/ui`), HTTP, JSON, criptografía, procesos y más en su propio repositorio.

Ventajas que aparecieron al escribir Goals 100% en Blood:

- **Un solo binario por pieza, cero runtime.** `goals.exe` (≈1,9 MB), `GoalsApp.exe` (≈3 MB) y `GoalsDesktop.exe` (≈1 MB). Sin `node_modules`, sin bundler, sin VM, sin instalador de runtime.
- **Ownership sin sintaxis de lifetimes.** Un escritor o muchos lectores, `view` para préstamos de solo lectura y `move` para transferir; el compilador rastrea los orígenes de cada vista.
- **Efectos y fallos declarados en la firma.** `needs { std.sys.Fs, std.sys.Net }` dice qué servicios toca una función; `fails { ... }` declara sus errores. En tests los servicios se reemplazan con `provide { std.sys.Clock.Fixed }`.
- **Errores como valores.** `Option<T>` y `Result<T, E>` con `match` exhaustivo y `?`/`??` explícitos; no hay excepciones sorpresa.
- **UI nativa.** `pkg/ui` dibuja en Win32 + Direct3D 12 + DirectWrite; [PoraUI](https://github.com/Porabuild/PoraUI) v0.4.0 aporta el sistema de componentes (cards, chips, inputs, switches, progress, charts, íconos Lucide) y el tema claro/oscuro.
- **Tooling integrado.** `blood check`, `blood lint`, `blood test` (bloques `test "..."`), `blood build`. Sin archivos de configuración de build.

## Arquitectura

```
package.blood          Paquete pumpum 0.4.2: deps http + ui/ui.app + poraui* + motion, ícono assets/goals.ico
domain.blood           Dominio compartido (pumpum.domain): structs AppData, estado vacío, fixture de ejemplo, mutaciones puras,
                       paths (data_home/data_file), recordatorios (check_due), toast WinRT inline,
                       autostart, respaldo, acentos, APP_VERSION y actualizador
main.blood             API JSON (pumpum.main): http.App con 35 rutas /api/*, gate de PIN, Ticker 15 s
main_tests.blood       8 tests de dominio/API (mutaciones, logros, recordatorios, round-trip JSON)
app/main.blood         App nativa (pumpum.app): PoraUI sobre pkg/ui, 9 pantallas + Notificaciones,
                       tema Doop claro/oscuro, render headless, recordatorios cada 15 s
app/app_tests.blood    16 tests de la app (dominio aplicado, backup, updater, toast inline, tema)
app/screenshots/       Renders headless 1440×988@2x de cada pantalla
desktop/goals_launcher.blood  Lanzador nativo (pumpum.launcher.main): API + GoalsApp.exe
tools/release.blood    Herramienta de release (pumpum.release.main): checks, builds, zip, SHA256SUMS
assets/goals.ico       Ícono de Windows del paquete
design/ brand/         Identidad y pantallas exportadas de Bleed
docs/                  Documentación de arquitectura, features, operaciones y seguridad
data/goals.json        Estado persistido (escritura atómica con write_atomic)
```

- **Dominio único**: `domain.blood` es la única fuente de structs, mutaciones y derivados; lo usan la app nativa, la API y los tests. Cada mutación devuelve el `AppData` completo.
- **Persistencia**: `<home>/data/goals.json` con `write_atomic`, donde `<home>` = `GOALS_HOME` o la carpeta del ejecutable. Un arranque sin archivo parte de `empty_data()` (sin datos ni perfil, tanto en la API como en la app); si el JSON no decodifica, se renombra a `data/goals.old.json` y se arranca vacío.
- **API**: `layer App.Goals: http.App, Ticker` con `Shared<Mutex<AppData>>`, `PORT = 8787`, `http.ANY_ADDR` y tick de 15 s. Cualquier ruta fuera de `/api/*` responde `404 {"error": "not found"}`.
- **PIN opcional**: si está activo, todas las rutas `/api/*` salvo `/api/health` piden el header `x-goals-pin`.
- **Recordatorios**: `check_due` corre en el `Ticker` de la API y cada 15 s en la app (`Shell.every`); en render headless no corre ni persiste.
- **Toast nativo**: PowerShell inline (WinRT) generado desde `pumpum.domain.show_windows_toast`; sin archivos auxiliares en disco.
- **Actualizador**: `pumpum.domain.check_update` (redirect de `github.com/.../releases/latest`, sin la API de GitHub) e `install_update` (zip + `SHA256SUMS.txt`, verificación con `std.crypto.sha256`, `tar.exe` y aplicador PowerShell inline detached).

### Rutas de la API JSON

`GET /api/health` · `GET /api/state` · `POST /api/settings` · `POST /api/goals/{add,update,delete}` · `POST /api/goals/milestone/{add,toggle,delete}` · `POST /api/habits/{add,toggle,delete}` · `POST /api/events/{add,delete}` · `POST /api/money/{add,delete,goal}` · `POST /api/health/save` · `POST /api/reset/save` · `POST /api/vision/{add,delete}` · `POST /api/focus/{add,toggle,delete,set}` · `POST /api/import` · `GET /api/export` · `GET /api/system` · `POST /api/system/autostart` · `POST /api/notify/settings` · `POST /api/notifications/{read,clear,test}` · `GET /api/update/check` · `POST /api/update/install`. Detalle en [docs/api/http-api.md](docs/api/http-api.md).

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

- Puerto `8787`; tailnet: `https://geto-1.taile47ce8.ts.net:8444` vía `tailscale serve --bg --https=8444 http://127.0.0.1:8787`.
- Si `goals.exe` está corriendo, Windows no deja sobrescribirlo: cerralo antes de rebuildear.
- Lanzador en seco (imprime el plan sin lanzar procesos): `$env:GOALS_LAUNCHER_DRY='1'; .\GoalsDesktop.exe`.

### Renders headless

La app expone un modo de captura que no corre recordatorios ni persiste datos:

```powershell
$env:GOALS_HOME = "$PWD"            # datos del repo (data/goals.json)
$env:GOALS_PORA_SCREEN = 'hoy'      # hoy | metas | calendario | habitos | reset | vision | money | health | config | notifs
$env:GOALS_PORA_DARK = '1'          # opcional: tema oscuro
.\GoalsApp.exe --headless-render
```

Cada render se guarda como PNG 1440×988@2x en `app/screenshots/<pantalla>.png` (`hoy.png`, `hoy-oscuro.png`, `metas.png`, `calendario.png`, `habitos.png`, `reset.png`, `vision.png`, `money.png`, `health.png`, `configuracion.png`, `notificaciones.png`).

### Variables de entorno

| Variable | Uso |
|---|---|
| `GOALS_HOME` | Carpeta base de datos (`<home>/data/goals.json`) y del respaldo (`data/goals.export.json`). Si falta, se usa la carpeta del ejecutable. |
| `GOALS_PUBLIC_URL` | URL pública de Tailscale que muestra Configuración (por defecto `https://geto-1.taile47ce8.ts.net:8444`). |
| `GOALS_EXE` | Ruta del ejecutable que registra el inicio automático (por defecto `<home>/goals.exe`). |
| `GOALS_PORA_SCREEN` | Pantalla que abre la app (y que captura el render headless). |
| `GOALS_PORA_DARK` | Si está definida, la app arranca en tema oscuro. |
| `GOALS_LAUNCHER_DRY` | Distinta de `0`: el lanzador imprime el plan y no lanza procesos. |

## Descargar e instalar

1. Descargar [`Goals-0.4.2-windows-x86_64.zip`](https://github.com/getodevel-source/goals/releases/latest) y descomprimirlo (trae `goals.exe`, `GoalsApp.exe`, `GoalsDesktop.exe`, `README.md` y `VERSION`).
2. Abrir `GoalsDesktop.exe`: arranca la API si hace falta y abre la app nativa. No requiere navegador ni runtime.
3. Requisitos: Windows 10/11 x86-64.

Los datos viven en `data/goals.json` dentro de la carpeta de la app (`GOALS_HOME` o la carpeta del ejecutable). La API queda en `http://127.0.0.1:8787` para integraciones y para Tailscale.

## Actualizaciones

Repo público de releases: **[getodevel-source/goals](https://github.com/getodevel-source/goals)**. Desde **Configuración → Actualizaciones → Buscar actualización**:

- `GET /api/update/check` sigue el redirect de `github.com/.../releases/latest` con `Cache-Control: no-cache` (sin la API de GitHub, así no lo afecta el rate limit de 60 req/h por IP) y arma la URL del zip.
- `POST /api/update/install` descarga el zip y `SHA256SUMS.txt` a `data/updates/<ver>/`, verifica el SHA-256 con `std.crypto.sha256`, descomprime con `tar.exe` y lanza un aplicador PowerShell inline en segundo plano (`own_group` + `detach`): espera, cierra `goals`, copia los archivos nuevos y reinicia. La app hace polling de `/api/health` y recarga.
- Si no hay red o no hay release nueva, responde `error` o `available:false` sin romper nada.

### Publicar una release nueva

1. Subir `APP_VERSION` en `domain.blood` y `version` en `package.blood` (la versión se usa en la UI, en `/api/system` y en la herramienta de release).
2. Compilar la herramienta y correrla:

```powershell
blood build pumpum.release.main -o .\release.exe
.\release.exe                # checks + builds + dist/Goals-<ver>/ + zip + SHA256SUMS.txt
.\release.exe --skip-build   # usa los exes ya compilados en la raíz
.\release.exe --no-zip       # stage sin zip ni checksums
```

`release.exe` corre `blood check`, `blood lint` y `blood test`, compila los tres ejecutables dentro de `dist/Goals-<ver>/`, copia `README.md`, escribe `VERSION`, arma `dist/Goals-<ver>-windows-x86_64.zip` con `tar.exe` y genera `dist/SHA256SUMS.txt`.

3. Commit + tag `vX.Y.Z` + `gh release create vX.Y.Z dist/Goals-X.Y.Z-windows-x86_64.zip dist/SHA256SUMS.txt --title "Goals vX.Y.Z" --notes "..."`.

## Verificación

```powershell
blood check                                    # ok
blood lint                                     # 0 findings
$env:BLOOD_NO_VERDICT_CACHE = '1'; blood test  # 24/24 tests
```

- 8 tests en `main_tests.blood` (mutaciones, logros, recordatorios con dedupe, round-trip JSON) y 16 en `app/app_tests.blood` (dominio aplicado desde la app, respaldo export/import, autostart, actualizador, toast inline, tema/acentos).
- Renders headless de las 10 vistas revisados contra sus frames Doop (deltas arriba).
- Lanzador verificado con `GOALS_LAUNCHER_DRY=1` (plan: iniciar `goals.exe` si la API no responde + abrir `GoalsApp.exe`).

## Qué cambió (100% Blood)

- Se borraron la SPA web estática, todos los scripts `.ps1` y los prototipos de UI. No queda ningún `.js`, `.css`, `.html` ni `.ps1` de aplicación en el repo.
- La interfaz es ahora la app nativa Blood + PoraUI (`app/main.blood` → `GoalsApp.exe`); el servidor `goals.exe` quedó como API JSON sin UI.
- El lanzador ya no abre un navegador: lanza `GoalsApp.exe`.
- El release se arma con `tools/release.blood` en lugar del viejo script de PowerShell; no hay `install.ps1`.
- El toast nativo y el aplicador de actualizaciones se generan inline desde Blood (sin archivos auxiliares en disco).
- El acceso desde el celular por navegador desaparece; queda la API JSON por Tailscale para un futuro cliente móvil.

## Créditos

- Diseño e identidad exportados de **[Bleed](https://bleed.run/)** (`design/`, `brand/`).
- Componentes **[PoraUI](https://github.com/Porabuild/PoraUI)** v0.4.0 sobre `pkg/ui`.
- Iconos [Lucide](https://lucide.dev/) (vía PoraUI).
- Lenguaje **[Blood](https://github.com/anomalyco/blood)** y su UI nativa `pkg/ui` por Anomaly.
