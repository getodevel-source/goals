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
  - tools/release.blood
  - package.blood
verified: 74c49c4
status: current
---

# Requisitos no funcionales

Goals es una app local monousuario (`README.md`, `domain.blood:AppData`): no hay SLOs, presupuestos de latencia ni políticas de retención declarados en el código ni en el repo. Esta tabla registra solo lo que el código muestra; los objetivos desconocidos quedan como `TBD (owner: TBD)` en Open questions.

| Área | Objetivo | Medido por | Fuente | Estado actual observado en código |
|---|---|---|---|---|
| Disponibilidad (SLO) | TBD | TBD | TBD | Un único proceso `goals.exe` (`main.blood:main`); no hay supervisor ni réplicas. El lanzador arranca el servidor si `/api/health` no responde y espera hasta 15 s (`desktop/goals_launcher.blood:wait_api_up`) |
| Latencia p95, endpoints clave | TBD | TBD | TBD | Sin mediciones en el repo. Timeouts fijos del actualizador: `curl.exe` para `releases/latest`, el zip y `SHA256SUMS.txt`, `tar.exe` y el toast `powershell.exe` (`domain.blood:check_update`, `install_update_restarting`, `show_windows_toast`) |
| Throughput / límites de escala | TBD | TBD | TBD | Un solo `Shared<Mutex<AppData>>` serializa las mutaciones (`main.blood:new_state`); cada mutación serializa y reescribe el JSON completo (`main.blood:saved_response`). Topes observados: 60 notificaciones (`domain.blood:push_notification`), 200 claves en `sent` (`domain.blood:check_due`), `events_lead` máximo 240 min (`main.blood:handle`), lectura de zip hasta 300 MB (`domain.blood:install_update_restarting`) |
| Retención de datos | TBD | TBD | TBD | `goals.json` conserva todo el histórico sin purga; notificaciones se recortan a 60 (`domain.blood:push_notification`) y `sent` a 200 (`domain.blood:check_due`). Si `goals.json` no decodifica, se renombra a `data/goals.old.json` (`main.blood:load_data`) |
| Backups (RPO / RTO) | TBD | TBD | TBD | No hay backup automático. Export/import manual del `AppData` completo: en la app (`domain.blood:export_backup`, `import_backup`, botones en Configuración) y por HTTP (`GET /api/export`, `POST /api/import`) |
| Durabilidad de escritura | TBD | TBD | TBD | Escritura atómica con `std.sys.Fs.write_atomic` (`main.blood:persist_encoded`, `app/main.blood:save_data`) y directorio `data/` creado antes; si falla, la API responde `500 "no se pudo guardar"` (`main.blood:saved_response`) |
| Consistencia y concurrencia | TBD | TBD | TBD | Estado en memoria del servidor protegido por `Mutex` (`main.blood:new_state`); el `Ticker` y los handlers usan `Shared.with_mutex`. Sin bloqueo entre procesos: dos `goals.exe` sobre el mismo `data/goals.json` no están impedidos por código, y la app nativa lee/escribe el archivo directamente (`app/main.blood:load_data`, `save_data`) |
| Seguridad del transporte | TBD | TBD | TBD | El servidor escucha en loopback por defecto (`GOALS_BIND=any` para exponer en la red) sin TLS (`main.blood:main`); el acceso remoto documentado depende de `tailscale serve` (`README.md`). Ver [../security/auth.md](../security/auth.md) y [../security/threat-model.md](../security/threat-model.md) |
| Autenticación | TBD | TBD | TBD | PIN opcional por header `x-goals-pin` en todas las rutas `/api/*` salvo `/api/health` (`main.blood:handle`); ver [../security/auth.md](../security/auth.md) |
| Observabilidad | TBD | TBD | TBD | Solo `stderr` (mensajes de arranque, JSON inválido y errores del actualizador/toast); sin métricas ni trazas. Health check: `GET /api/health` devuelve `{"ok":true}` (`main.blood:handle`) |
| Actualización | TBD | TBD | TBD | El actualizador valida SHA-256 del zip contra `SHA256SUMS.txt` antes de extraer (`domain.blood:expected_sha_for`, `install_update_restarting`); la app consulta `/api/health` hasta que la API vuelve tras el reinicio (`app/main.blood`, `CfgUpdateInstall`) |
| Offline | TBD | TBD | TBD | La app y la API son binarios locales: todo funciona sin red salvo `GET /api/update/check` y `POST /api/update/install` |
| Actualización de UI en vivo | TBD | TBD | TBD | La app mantiene su propio `Model.data`; no relee cambios hechos por la API mientras está abierta. Los recordatorios corren cada 15 s (`app/main.blood:app_shell`, `Shell.every`) |
| Recordatorios | TBD | TBD | TBD | `Ticker` cada 15 s en la API (`main.blood:tick`, `http.serve_with` con `tick_ms: 15_000`) y `Shell.every` cada 15 s en la app, ambos con `domain.blood:check_due` y dedupe en `AppData.sent` |
| Accesibilidad / movimiento | TBD | TBD | TBD | Lo que aporta `pkg/ui` + PoraUI (foco, teclado, lector de pantalla); el render headless (`--headless-render`) permite revisar cada pantalla sin ventana |
| Calidad automatizada | TBD | TBD | TBD | 28 tests de Blood en el paquete `pumpum`: 10 en `main_tests.blood` (dominio/API) y 18 en `app/app_tests.blood` (app, incluido `on` con validaciones/undo/confirmación); `release.exe` (`tools/release.blood`) corre `blood check`, `blood lint` y `blood test` antes de compilar. No hay tests E2E ni CI versionados en el repo |

## Open questions

- Objetivo de disponibilidad (SLO) para la app local: `TBD (owner: TBD)`
- Latencia p95 objetivo de `/api/state` y de las mutaciones: `TBD (owner: TBD)`
- Volumen máximo de datos soportado (cantidad de metas, hábitos, transacciones, tamaño de `goals.json`) y si el JSON completo por mutación es aceptable a ese volumen: `TBD (owner: TBD)`
- Política de retención de notificaciones, `sent`, `data/goals.old.json` y `data/updates/<ver>/`: `TBD (owner: TBD)`
- Política de backup del usuario y RPO/RTO esperados: `TBD (owner: TBD)`
- Si se requiere cifrado en reposo de `data/goals.json` (hoy texto plano) o TLS propio en `goals.exe`: `TBD (owner: TBD)`
- Objetivos de observabilidad (métricas, logs estructurados, alertas): `TBD (owner: TBD)`
- Versión mínima soportada de Windows y Blood: `TBD (owner: TBD)`
- Qué garantía de consistencia se espera si `goals.exe` y `GoalsApp.exe` escriben el mismo `data/goals.json` a la vez: `TBD (owner: TBD)`
