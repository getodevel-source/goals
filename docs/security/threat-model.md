---
title: Modelo de amenazas (STRIDE)
owner: TBD
sources:
  - main.blood
  - domain.blood
  - app/main.blood
  - desktop/goals_launcher.blood
  - tools/release.blood
verified: 74c49c4
status: current
---

# Modelo de amenazas

Fronteras de confianza derivadas de los contenedores de Goals: clientes de la API (curl local, tailnet) → servidor HTTP (`main.blood`), servidor → sistema de archivos local (`data/`), servidor → procesos externos (`powershell.exe`, `tar.exe`, `curl.exe`), servidor → red/GitHub, app nativa (`app/main.blood`) → sistema de archivos, y lanzador (`desktop/goals_launcher.blood`) → app nativa. El servidor escucha en loopback:8787 por defecto (`GOALS_BIND=any` lo expone) sin TLS (`main.blood:main`) y el acceso remoto documentado es `tailscale serve` (HTTPS en el borde de Tailscale, `README.md`).

```mermaid
flowchart LR
    C["Cliente de la API (curl local / tailnet)"]
    T["Tailscale serve HTTPS :8444"]
    S["Servidor Blood goals.exe :8787"]
    L["Lanzador GoalsDesktop.exe"]
    A["App nativa GoalsApp.exe"]
    FS["data/goals.json y data/"]
    P["powershell.exe / tar.exe / curl.exe"]
    G["GitHub releases (público)"]
    C -->|"HTTP + x-goals-pin"| S
    T -->|"proxy a 127.0.0.1:8787"| S
    S -->|"lectura/escritura atómica"| FS
    A -->|"lectura/escritura atómica"| FS
    L -->|"spawn detached"| S
    L -->|"spawn detached"| A
    S -->|"spawn"| P
    S -->|"HTTPS saliente"| G
    P -->|"descarga zip + SHA256SUMS"| G
```

## STRIDE por frontera

S = Spoofing · T = Tampering · R = Repudiation · I = Information disclosure · D = Denial of service · E = Elevation of privilege.

| Frontera | Amenaza (STRIDE) | Ejemplo | Mitigación en el código | Brecha / acción |
|---|---|---|---|---|
| Red/tailnet → servidor HTTP | S: Spoofing | Cliente no autorizado llama `POST /api/goals/delete` | Gate PIN opcional: `req.header("x-goals-pin") != settings.pin` → `401` (`main.blood:App.Goals.handle`); `/api/health` exento | El PIN es opcional y viene desactivado por defecto (`domain.blood:default_settings`: `pin_enabled: false`, `pin: ""`); sin PIN cualquier cliente de la red tiene acceso total. El header viaja en claro si no hay TLS. |
| Red/tailnet → servidor HTTP | T: Tampering | Alterar el estado vía `/api/import` o cualquier mutación | Gate PIN; `decode_body` rechaza JSON inválido con 400 (`main.blood:decode_body`) | No hay validación de contenido más allá del tipo JSON; `/api/import` reemplaza el `AppData` completo con lo recibido (`main.blood:handle`). No hay integridad ni firma. |
| Red/tailnet → servidor HTTP | R: Repudiation | Quien modifica datos no deja rastro | Ninguna: no hay usuarios, logs de auditoría ni identidad de cliente | El código no registra quién hizo cada cambio; sólo hay mensajes por stderr (`main.blood`, `domain.blood`). |
| Red/tailnet → servidor HTTP | I: Information disclosure | Leer `GET /api/state` o `GET /api/export` | Gate PIN; `/api/state` y `/api/export` devuelven el `AppData` completo solo con PIN correcto (`main.blood:handle`) | Sin PIN activo, cualquier cliente lee salud, finanzas, diario y el propio `settings.pin`. |
| Red/tailnet → servidor HTTP | D: Denial of service | Inundar de requests o agotar disco | Sin límites de tasa, tamaño de body ni timeout visible en `main.blood` | `saved_response` reescribe el archivo completo en cada mutación (`main.blood:saved_response`); el `Ticker` corre cada 15 s (`main.blood:main`). |
| Red/tailnet → servidor HTTP | E: Elevation of privilege | Ejecutar código vía `/api/update/install` o `/api/system/autostart` | Ambas rutas están detrás del gate PIN (`main.blood:App.Goals.routes`, `handle`) | Con el PIN (o sin PIN), `/api/update/install` descarga y ejecuta un PowerShell inline como el usuario (`domain.blood:install_update`); `/api/system/autostart` escribe un `.vbs` en la carpeta Startup (`domain.blood:autostart_apply`). No hay confirmación adicional en el servidor. |
| Cliente local malicioso (misma máquina, `127.0.0.1`) | S/T/I | Cualquier proceso local llama a `http://127.0.0.1:8787/api/*` | Gate PIN si está activo; el servidor no emite CORS ni valida `Origin`/`Host` | Sin PIN activo, cualquier proceso local (incluido un navegador) alcanza la API completa. Con PIN activo, hace falta el header. |
| Servidor → sistema de archivos | T: Tampering | Editar `data/goals.json` en disco | Escritura atómica con `write_atomic` (`main.blood:persist_encoded`) y `goals.json` inválido se aparta a `goals.old.json` (`main.blood:load_data`) | No hay permisos ni firma: cualquier proceso local del usuario puede leer o reescribir `goals.json` y `data/updates/`. |
| Servidor → sistema de archivos | I: Information disclosure | Otro usuario o proceso local lee `data/goals.json` | Depende de las ACL de Windows; el código no aplica permisos | El archivo está en claro (salud, finanzas, diario, PIN). `data/` está en `.gitignore` (no se versiona), pero no hay cifrado. |
| App nativa → sistema de archivos | S/T | Cualquiera con la sesión de Windows abre `GoalsApp.exe` y lee o pisa `data/goals.json` sin PIN | Ninguna: la app abre el archivo directo (`app/main.blood:load_data`) y lo reescribe completo con `write_atomic` (`app/main.blood:save_data`); no pide PIN | El gate PIN sólo cubre la API HTTP (`main.blood:handle`). La app puede pisar cambios hechos por la API (no hay bloqueo entre procesos). |
| Servidor/app → procesos externos | T: Tampering / E | Interceptar el script PowerShell inline del toast o del actualizador | El script se genera en memoria (`domain.blood:toast_script`, `update_apply_script`) y se pasa por `powershell.exe -Command`, sin archivos `.ps1` en disco que se puedan sustituir; los textos van escapados (`ps_single_quote`) y el XML con `SecurityElement.Escape` | Cualquier proceso local puede igualmente lanzar PowerShell como el usuario; el script inline sólo elimina el archivo manipulable en disco. |
| Servidor → GitHub (actualizador) | S/T: Spoofing / Tampering | Servir un zip falso o un `SHA256SUMS.txt` falso | Descarga por HTTPS desde `github.com/${UPDATE_REPO}` (`domain.blood:gh_latest_tag`); compara SHA-256 del zip con `SHA256SUMS.txt` usando `std.crypto.sha256` (`sha256_file`, `expected_sha_for`, `install_update_restarting`) | La confianza está en HTTPS hacia GitHub y en el propio `SHA256SUMS.txt` descargado del mismo origen: si se compromete la release, el hash coincide. El código no verifica firma ni certificate pinning. |
| Servidor → GitHub (actualizador) | D | GitHub caído o sin red | `check_update` devuelve `available: false` con `error` (`domain.blood:check_update`); `install_update_restarting` devuelve errores parciales sin romper el proceso | Los artefactos parciales quedan en `data/updates/<ver>/` (el código no los limpia). |
| Servidor → GitHub (actualizador) | E: Elevation of privilege | Zip manipulado se copia sobre la instalación y se ejecuta | Verificación SHA-256 antes de extraer (`domain.blood:install_update_restarting`); el aplicador inline corre como el usuario, cierra el proceso, copia con `Copy-Item -Recurse -Force` y relanza el exe | La verificación solo garantiza coincidencia con el `SHA256SUMS.txt` del mismo release; `tar.exe -xf` extrae el zip en `data/updates/<ver>/` sin validar rutas. El aplicador no valida nada más. |
| Servidor/app → notificaciones del SO | I: Information disclosure | Un toast de Windows muestra contenido sensible en pantalla | El toast muestra `n.title` y `n.body` (`domain.blood:show_windows_toast`; `main.blood:tick`; `app/main.blood:on`) | Los textos provienen de eventos, metas y recordatorios; el código no los redacta ni los oculta en pantalla de bloqueo. |
| Lanzador → app/servidor | S/T | Ejecutable manipulado en la carpeta de instalación | `GoalsDesktop.exe` verifica que exista `${dir}/GoalsApp.exe`, arranca `${dir}/goals.exe` detached si `/api/health` no responde y luego abre `${dir}/GoalsApp.exe` (`desktop/goals_launcher.blood:main`) | No verifica la integridad de `goals.exe` ni de `GoalsApp.exe`; cualquiera con acceso a la carpeta puede reemplazarlos. |

## Resumen de lo que el código sí hace y no hace

- **Sí**: gate PIN por header `x-goals-pin` en todas las rutas `/api/*` salvo `/api/health` (`main.blood:handle`); escritura atómica del JSON (`write_atomic`, `main.blood:persist_encoded` y `app/main.blood:save_data`); aparta JSON inválido a `goals.old.json`; verifica SHA-256 del zip de actualización; escapa los textos de los scripts PowerShell inline (`ps_single_quote`) y el XML del toast; `data/` y `dist/` fuera de git (`.gitignore`).
- **No**: no hay cuentas, roles, sesiones, TLS propio, CORS/CSRF, rate limiting, hash del PIN, cifrado en reposo, auditoría, validación de contenido de los campos, firma de releases, ni límites de tamaño de body.

## Open questions

- ¿Se requiere endurecer el servidor local contra procesos locales no confiables (validar `Origin`/`Host`)? (owner: TBD)
- ¿Se espera cifrado en reposo o al menos hash del PIN? (owner: TBD)
- ¿Debe el actualizador verificar una firma además del SHA-256? (owner: TBD)
- Decidido en 0.6.0: el default es loopback; `GOALS_BIND=any` queda como opt-in explícito.
- ¿La app nativa debe exigir el PIN o bloquearse si `goals.exe` está corriendo? (owner: TBD)
