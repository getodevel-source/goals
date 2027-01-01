# Goals — documentación

Goals es un planner personal de escritorio para Windows escrito 100% en Blood: una app nativa con PoraUI sobre `pkg/ui` (`app/main.blood`, namespace `pumpum.app`), un servidor local de API JSON (`main.blood`, namespace `pumpum`), un dominio compartido (`domain.blood`, namespace `pumpum.domain`), un lanzador de escritorio (`desktop/goals_launcher.blood`, `pumpum.launcher`) y una herramienta de release (`tools/release.blood`, `pumpum.release`). Los datos viven solo en `data/goals.json`, bajo `GOALS_HOME` o la carpeta del ejecutable (`domain.blood:data_home`, `domain.blood:data_file`).

## Empezá por acá

- [Correr Goals en local](operations/local-setup.md)
- [Glosario](glossary.md)
- [Contexto del sistema (C4 nivel 1)](architecture/c4-context.md) → [Contenedores (C4 nivel 2)](architecture/c4-containers.md)
- [API HTTP de Goals](api/http-api.md)

## Cómo correrlo en local

Requisitos: Windows 10/11 x86-64 y la toolchain de Blood en el `PATH` (detalle en [Correr Goals en local](operations/local-setup.md)).

```powershell
$env:Path = "$env:LOCALAPPDATA\Programs\LLVM\bin;$env:LOCALAPPDATA\Programs\Blood\bin;$env:Path"

blood check
blood lint
$env:BLOOD_NO_VERDICT_CACHE = '1'; blood test
blood build pumpum.main -o .\goals.exe
blood build pumpum.app.main -o .\GoalsApp.exe
blood build pumpum.launcher.main -o .\GoalsDesktop.exe
blood build pumpum.release.main -o .\release.exe
```

- API local: <http://127.0.0.1:8787> (`main.blood:PORT`). Por Tailscale: <https://geto-1.taile47ce8.ts.net:8444> (`main.blood:PUBLIC_URL`).
- Datos: `data/goals.json` (`domain.blood:data_file`); logs de la API en `data/goals.err.log`.
- App nativa: `app/main.blood` (entry `pumpum.app.main`; dependencias `ui`, `ui.app` y `poraui.*` en `package.blood`); CRUD completo, validaciones, toasts/undo/confirmación, Fraunces TTF en `assets/fonts/`; renders claro/oscuro en `app/screenshots/`.
- Lanzador en seco (imprime el plan sin lanzar procesos): `$env:GOALS_LAUNCHER_DRY='1'; .\GoalsDesktop.exe`.
- Publicar una release: [Deploy y rollback](operations/deploy-and-rollback.md), con `release.exe` (`tools/release.blood`).

## Features

| Feature | Qué hace | Documentos |
|---|---|---|
| [Hoy](features/today/README.md) | Pantalla de inicio (pantalla por defecto de la app): saludo, fecha, palabra del año, racha / puntos / nivel, camino del mes, prioridad y tareas del día, alta rápida y hábitos de hoy (`app/main.blood:draw_hoy`). | [datos](features/today/data.md) · [estados](features/today/states.md) · [flujos](features/today/flows.md) |
| [Metas](features/goals/README.md) | Metas con hitos anidados, progreso derivado, próximo paso y filtros por categoría (`app/main.blood:draw_metas`). | [datos](features/goals/data.md) · [estados](features/goals/states.md) · [flujos](features/goals/flows.md) |
| [Hábitos](features/habits/README.md) | Matriz semanal de hábitos con rachas y vista Hoy/Semana (`app/main.blood:draw_habitos`); marcado diario con logs. | [datos](features/habits/data.md) · [estados](features/habits/states.md) · [flujos](features/habits/flows.md) |
| [Calendario](features/calendar/README.md) | Grilla mensual de eventos por color, detalle del día y próximos eventos (`app/main.blood:draw_calendario`). | [datos](features/calendar/data.md) · [flujos](features/calendar/flows.md) |
| [Reset](features/reset/README.md) | Cierre de mes por `YYYY-MM`: lo que funcionó, lo que se suelta, intención, ánimo y diario (`app/main.blood:draw_reset`). | [datos](features/reset/data.md) · [estados](features/reset/states.md) · [flujos](features/reset/flows.md) |
| [Vision board](features/vision/README.md) | Piezas con título, etiqueta y tema visual para el año (`app/main.blood:draw_vision`). | [datos](features/vision/data.md) · [flujos](features/vision/flows.md) |
| [Money](features/money/README.md) | Ingresos, gastos y ahorro del mes en curso, desglose por categoría y meta de ahorro única (`app/main.blood:draw_money`). | [datos](features/money/data.md) · [flujos](features/money/flows.md) |
| [Health](features/health/README.md) | Registro diario de agua, sueño, ánimo, peso y nota, con gráfico de sueño de 7 días (`app/main.blood:draw_health`). | [datos](features/health/data.md) · [flujos](features/health/flows.md) |
| [Notificaciones](features/notifications/README.md) | Pantalla de bandeja y recordatorios, más el `Ticker` (diario, eventos, cierre de mes), logros y toasts nativos de Windows (`app/main.blood:draw_notifs`, `domain.blood:check_due`, `main.blood:App.Goals.tick`). | [datos](features/notifications/data.md) · [estados](features/notifications/states.md) · [flujos](features/notifications/flows.md) |
| [Configuración](features/settings/README.md) | Perfil, palabra del año, color de acento, PIN, tema oscuro, inicio automático con Windows, export/import y tarjetas de notificaciones y actualizaciones (`app/main.blood:draw_config`). | [datos](features/settings/data.md) · [flujos](features/settings/flows.md) |
| [Actualizaciones](features/updates/README.md) | Chequeo de la última release e instalación con verificación SHA-256 y reinicio del servidor (`domain.blood:check_update`, `domain.blood:install_update_restarting`). | [datos](features/updates/data.md) · [estados](features/updates/states.md) · [flujos](features/updates/flows.md) |
| [Lanzador de escritorio](features/launcher/README.md) | `GoalsDesktop.exe`: arranca `goals.exe` si el puerto 8787 no responde y abre la app nativa `GoalsApp.exe` (`desktop/goals_launcher.blood`). | [flujos](features/launcher/flows.md) |

## Arquitectura

- [Contexto del sistema (C4 nivel 1)](architecture/c4-context.md): límites del sistema y sistemas externos.
- [Contenedores (C4 nivel 2)](architecture/c4-containers.md): contenedores desplegables, comunicación y estado.
- [Deployment](architecture/deployment.md): build y publicación, instalación en la PC del usuario, actualización y rollback.
- [Requisitos no funcionales](architecture/nfr.md): NFRs observables en el código.
- [API HTTP de Goals](api/http-api.md): referencia mantenida a mano derivada de `main.blood` (sin `docs/api/` generado): rutas `/api/*`, payloads, códigos y PIN.

## Operaciones

- [Correr Goals en local](operations/local-setup.md): prerrequisitos, pasos de build y arranque, verificación y problemas comunes.
- [Configuración](operations/config.md): variables de entorno, constantes de código y ajustes persistidos (`settings` y `notify`).
- [Deploy y rollback](operations/deploy-and-rollback.md): cómo se publica una release y cómo se aplica la actualización en la máquina del usuario.
- [Catálogo de errores](operations/errors.md): errores HTTP, del actualizador y de arranque (stderr).

## Seguridad

- [Autenticación y autorización](security/auth.md): PIN opcional por header y lo que queda sin autenticar.
- [Clasificación de datos](security/data-classification.md): inventario de datos, dónde viven, quién los alcanza y riesgos observados.
- [Modelo de amenazas](security/threat-model.md): STRIDE por frontera de confianza y controles presentes en el código.

## Decisiones

Todavía no hay ADRs en `docs/adr/`.

## Mantener esta documentación al día

Cada documento declara en su front matter el código que describe (`sources`) y el commit en que se verificó (`verified`); este índice no lleva front matter. Corré `/skill:architecture-docs check` para ver qué quedó desactualizado o roto, y `/skill:architecture-docs update` para ponerlo al día. `docs/api/http-api.md` es referencia mantenida a mano y se actualiza en el mismo cambio que `main.blood`.
