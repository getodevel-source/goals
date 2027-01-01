# Goals — documentación

Goals es un planner personal de escritorio para Windows escrito en Blood: un servidor HTTP local con API JSON (`main.blood`, namespace `pumpum`) que sirve el frontend web estático de `web/`, un dominio compartido (`domain.blood`, namespace `pumpum.domain`), un lanzador de escritorio (`desktop/goals_launcher.blood`) y una app nativa Blood con PoraUI en `app/` (`pumpum.app`). Los datos viven solo en `data/goals.json`, bajo `GOALS_HOME` o la carpeta del ejecutable (`domain.blood:data_home`, `domain.blood:data_file`).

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
blood test
blood build pumpum.main -o .\goals.exe
blood build pumpum.launcher.main -o .\GoalsDesktop.exe

powershell -ExecutionPolicy Bypass -File .\scripts\start.ps1   # oculto + health check
powershell -ExecutionPolicy Bypass -File .\scripts\stop.ps1
```

- App local: <http://127.0.0.1:8787> (`main.blood:PORT`). Por Tailscale: <https://geto-1.taile47ce8.ts.net:8444> (`main.blood:PUBLIC_URL`).
- Datos: `data/goals.json` (`domain.blood:data_file`); logs de arranque en `data/goals.err.log` (`scripts/start.ps1`).
- Lanzador sin abrir navegador: `$env:GOALS_LAUNCHER_DRY='1'; .\GoalsDesktop.exe`.
- App nativa: `app/main.blood` (entry `pumpum.app.main`; dependencias `ui`, `ui.app` y `poraui.*` en `package.blood`).
- Publicar una release: [Deploy y rollback](operations/deploy-and-rollback.md), con `scripts/build-release.ps1`.

## Features

| Feature | Qué hace | Documentos |
|---|---|---|
| [Hoy](features/today/README.md) | Pantalla de inicio (`#/hoy`, ruta por defecto del router): saludo, fecha, palabra del año, racha / puntos / nivel, camino del mes, prioridad y tareas del día, alta rápida y hábitos de hoy (`web/assets/js/views.js:todayView`, `app/main.blood:draw_hoy`). | [datos](features/today/data.md) · [estados](features/today/states.md) · [flujos](features/today/flows.md) |
| [Metas](features/goals/README.md) | Metas con hitos anidados, progreso derivado, próximo paso y filtros por categoría (`web/assets/js/views.js:goalsView`). | [datos](features/goals/data.md) · [estados](features/goals/states.md) · [flujos](features/goals/flows.md) |
| [Hábitos](features/habits/README.md) | Matriz semanal de hábitos con rachas y tarjetas de 7 días en móvil (`web/assets/js/views.js:habitsView`); marcado diario con logs. | [datos](features/habits/data.md) · [estados](features/habits/states.md) · [flujos](features/habits/flows.md) |
| [Calendario](features/calendar/README.md) | Grilla mensual de eventos por color, detalle del día y próximos eventos (`web/assets/js/views.js:calendarView`). | [datos](features/calendar/data.md) · [flujos](features/calendar/flows.md) |
| [Reset](features/reset/README.md) | Cierre de mes por `YYYY-MM`: lo que funcionó, lo que se suelta, intención, ánimo y diario (`web/assets/js/views.js:resetView`). | [datos](features/reset/data.md) · [estados](features/reset/states.md) · [flujos](features/reset/flows.md) |
| [Vision board](features/vision/README.md) | Piezas con título, etiqueta y tema visual para el año (`web/assets/js/views.js:visionView`). | [datos](features/vision/data.md) · [flujos](features/vision/flows.md) |
| [Money](features/money/README.md) | Ingresos, gastos y ahorro del mes en curso, desglose por categoría y meta de ahorro única (`web/assets/js/views.js:moneyView`). | [datos](features/money/data.md) · [flujos](features/money/flows.md) |
| [Health](features/health/README.md) | Registro diario de agua, sueño, ánimo, peso y nota, con gráfico de sueño de 7 días (`web/assets/js/views.js:healthView`). | [datos](features/health/data.md) · [flujos](features/health/flows.md) |
| [Notificaciones](features/notifications/README.md) | Bandeja con campanita, recordatorios del Ticker (diario, eventos, cierre de mes), logros y toasts nativos de Windows (`domain.blood:check_due`, `main.blood:App.Goals.tick`). | [datos](features/notifications/data.md) · [estados](features/notifications/states.md) · [flujos](features/notifications/flows.md) |
| [Configuración](features/settings/README.md) | Perfil, palabra del año, color de acento, vista auto/escritorio/móvil, PIN, inicio automático con Windows, export/import y tarjetas de notificaciones y actualizaciones (`web/assets/js/views.js:configView`). | [datos](features/settings/data.md) · [flujos](features/settings/flows.md) |
| [Actualizaciones](features/updates/README.md) | Chequeo de la última release e instalación con verificación SHA-256 y reinicio del servidor (`main.blood:check_update`, `main.blood:install_update`). | [datos](features/updates/data.md) · [estados](features/updates/states.md) · [flujos](features/updates/flows.md) |
| [Lanzador de escritorio](features/launcher/README.md) | `GoalsDesktop.exe`: arranca `goals.exe` si el puerto 8787 no responde y abre Goals en una ventana app de Edge/Chrome con perfil propio (`desktop/goals_launcher.blood`). | [flujos](features/launcher/flows.md) |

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
- [Catálogo de errores](operations/errors.md): errores HTTP, del actualizador, de arranque (stderr) y de frontend.

## Seguridad

- [Autenticación y autorización](security/auth.md): PIN opcional por header y lo que queda sin autenticar.
- [Clasificación de datos](security/data-classification.md): inventario de datos, dónde viven, quién los alcanza y riesgos observados.
- [Modelo de amenazas](security/threat-model.md): STRIDE por frontera de confianza y controles presentes en el código.

## Decisiones

Todavía no hay ADRs en `docs/adr/`.

## Mantener esta documentación al día

Cada documento declara en su front matter el código que describe (`sources`) y el commit en que se verificó (`verified`); este índice no lleva front matter. Corré `/skill:architecture-docs check` para ver qué quedó desactualizado o roto, y `/skill:architecture-docs update` para ponerlo al día. `docs/api/http-api.md` es referencia mantenida a mano y se actualiza en el mismo cambio que `main.blood`.
