---
title: Requisitos no funcionales
owner: TBD
sources:
  - main.blood
  - domain.blood
  - main_tests.blood
  - app/app_tests.blood
  - app/main.blood
  - desktop/goals_launcher.blood
  - web/sw.js
  - web/assets/js/app.js
  - web/assets/js/store.js
  - web/assets/css/app.css
  - scripts/build-release.ps1
  - scripts/start.ps1
  - package.blood
verified: 74c49c4
status: current
---

# Requisitos no funcionales

Goals es una app local monousuario (`README.md:5`, `domain.blood:AppData`, líneas 137-155): no hay SLOs, presupuestos de latencia ni políticas de retención declarados en el código ni en el repo. Esta tabla registra solo lo que el código muestra; los objetivos desconocidos quedan como `TBD (owner: TBD)` en Open questions.

| Área | Objetivo | Medido por | Fuente | Estado actual observado en código |
|---|---|---|---|---|
| Disponibilidad (SLO) | TBD | TBD | TBD | Un único proceso `goals.exe` (`main.blood:679-684`); no hay supervisor ni réplicas. El lanzador arranca el servidor si el puerto 8787 no responde (`desktop/goals_launcher.blood:70-81`) |
| Latencia p95, endpoints clave | TBD | TBD | TBD | Sin mediciones en el repo. Timeouts fijos: `curl.exe` 20 s para `releases/latest` (`main.blood:93`, `:98`), 180 s para el zip (`:161`, `:166`), 30 s para `SHA256SUMS.txt` (`:182`, `:187`); `tar.exe` 60 s (`:215`); toast `powershell.exe` 15 s (`:347`) |
| Throughput / límites de escala | TBD | TBD | TBD | Un solo `Shared<Mutex<AppData>>` serializa las mutaciones (`main.blood:436`); cada mutación serializa y reescribe el JSON completo (`main.blood:saved_response`, líneas 391-398). Topes observados: 60 notificaciones (`domain.blood:push_notification`, 341-343), 200 claves en `sent` (`domain.blood:check_due`, 453-455), 300 IDs vistos en `localStorage` (`web/assets/js/app.js:30`), `events_lead` máximo 240 min (`main.blood:633`), lectura de zip hasta 300 MB (`main.blood:131`) |
| Retención de datos | TBD | TBD | TBD | `goals.json` conserva todo el histórico sin purga; notificaciones se recortan a 60 (`domain.blood:341-343`) y `sent` a 200 (`domain.blood:453-455`). Si `goals.json` no decodifica, se renombra a `data/goals.old.json` (`main.blood:288-297`) |
| Backups (RPO / RTO) | TBD | TBD | TBD | No hay backup automático. Export/import manual del `AppData` completo: `GET /api/export` (`main.blood:513-516`) y `POST /api/import` (`:613-619`); botones en Configuración (`web/assets/js/views.js:646-648`) |
| Durabilidad de escritura | TBD | TBD | TBD | Escritura atómica con `std.sys.Fs.write_atomic` (`main.blood:312`) y directorio `data/` creado antes (`:308`); si falla, responde `500 "no se pudo guardar"` (`:396`). La app nativa escribe el mismo archivo con `write_atomic` (`app/main.blood:42`) |
| Consistencia y concurrencia | TBD | TBD | TBD | Estado en memoria del servidor protegido por `Mutex` (`main.blood:436`); el `Ticker` y los handlers usan `Shared.with_mutex` (`main.blood:442`, `:499`). Sin bloqueo entre procesos: dos `goals.exe` sobre el mismo `data/goals.json` no están impedidos por código, y la app nativa lee/escribe el archivo directamente (`app/main.blood:13-49`) |
| Seguridad del transporte | TBD | TBD | TBD | El servidor escucha en `http.ANY_ADDR` sin TLS (`main.blood:682`); el acceso remoto documentado depende de `tailscale serve` (`README.md:104`). Ver [../security/auth.md](../security/auth.md) y [../security/threat-model.md](../security/threat-model.md) |
| Autenticación | TBD | TBD | TBD | PIN opcional por header `x-goals-pin` en todas las rutas `/api/*` salvo `/api/health` (`main.blood:498-506`); ver [../security/auth.md](../security/auth.md) |
| Observabilidad | TBD | TBD | TBD | Solo `stderr` (`main.blood:681`, `:277`, `:281`, `:294`, `:355`) y logs de `scripts/start.ps1` en `data/goals.out.log` / `data/goals.err.log` (`:15`); sin métricas ni trazas. Health check: `GET /api/health` devuelve `{"ok":true}` (`main.blood:508`) |
| Actualización | TBD | TBD | TBD | El actualizador valida SHA-256 del zip contra `SHA256SUMS.txt` antes de extraer (`main.blood:202-206`); la UI espera hasta 40 ciclos de 1500 ms consultando `/api/health` (`web/assets/js/app.js:368-375`) |
| Frescura de assets / offline | TBD | TBD | TBD | Estáticos con `Cache-Control: no-cache, must-revalidate` (`main.blood:425`); service worker network-first con caché de respaldo y exclusión de `/api/` (`web/sw.js:13-23`), `CACHE = 'goals-v6'` (`web/sw.js:2`); registro con `updateViaCache: 'none'` y `reg.update()` (`web/assets/js/app.js:590`) |
| Actualización de UI en vivo | TBD | TBD | TBD | Polling de `/api/state` cada 20 s (`web/assets/js/app.js:608`, `pollState` líneas 53-62) |
| Recordatorios | TBD | TBD | TBD | `Ticker` cada 15 s (`main.blood:682`, `Ticker.tick` líneas 439-452) con dedupe en `AppData.sent` (`domain.blood:check_due`, líneas 389-457) |
| Accesibilidad / movimiento | TBD | TBD | TBD | `prefers-reduced-motion` desactiva View Transitions (`web/assets/js/app.js:124`) y reduce animaciones por CSS (`web/assets/css/app.css:656-658`) |
| Calidad automatizada | TBD | TBD | TBD | 8 tests de Blood en `main_tests.blood` (líneas 3, 38, 85, 103, 125, 139, 163, 187) y 3 en `app/app_tests.blood` (líneas 90, 215, 275), todos en el mismo paquete `pumpum`; `scripts/build-release.ps1:22-30` corre `blood check`, `blood lint` y `blood test` antes de compilar. No hay tests E2E ni CI versionados en el repo |

## Open questions

- Objetivo de disponibilidad (SLO) para la app local: `TBD (owner: TBD)`
- Latencia p95 objetivo de `/api/state` y de las mutaciones: `TBD (owner: TBD)`
- Volumen máximo de datos soportado (cantidad de metas, hábitos, transacciones, tamaño de `goals.json`) y si el JSON completo por mutación es aceptable a ese volumen: `TBD (owner: TBD)`
- Política de retención de notificaciones, `sent`, `data/goals.old.json` y `data/updates/<ver>/`: `TBD (owner: TBD)`
- Política de backup del usuario y RPO/RTO esperados: `TBD (owner: TBD)`
- Si se requiere cifrado en reposo de `data/goals.json` (hoy texto plano) o TLS propio en `goals.exe`: `TBD (owner: TBD)`
- Objetivos de observabilidad (métricas, logs estructurados, alertas): `TBD (owner: TBD)`
- Versión mínima soportada de Windows, Edge/Chrome y Blood: `TBD (owner: TBD)`
- Qué garantía de consistencia se espera si `goals.exe` y `GoalsApp.exe` escriben el mismo `data/goals.json` a la vez: `TBD (owner: TBD)`
