---
title: Modelo de amenazas (STRIDE)
owner: TBD
sources:
  - main.blood
  - domain.blood
  - app/main.blood
  - web/assets/js/app.js
  - web/assets/js/store.js
  - web/assets/js/util.js
  - desktop/goals_launcher.blood
  - scripts/toast.ps1
  - scripts/start.ps1
verified: 74c49c4
status: current
---

# Modelo de amenazas

Fronteras de confianza derivadas de los contenedores de Goals: navegador (UI estática) → servidor HTTP (`main.blood`), servidor → sistema de archivos local (`data/`, carpeta de `web/`), servidor → procesos externos (`powershell.exe`, `tar.exe`, `curl.exe`, navegador), servidor → red/GitHub, y app nativa (`app/main.blood`) → sistema de archivos. El servidor escucha en `http.ANY_ADDR:8787` sin TLS (`main.blood:main`, línea 682) y el acceso remoto documentado es `tailscale serve` (HTTPS en el borde de Tailscale, `README.md`).

```mermaid
flowchart LR
    B["Navegador (UI estática)"]
    T["Tailscale serve HTTPS :8444"]
    S["Servidor Blood goals.exe :8787"]
    A["App nativa GoalsApp.exe"]
    FS["data/goals.json y data/"]
    P["powershell.exe / tar.exe / curl.exe"]
    G["GitHub releases (público)"]
    B -->|"HTTP + x-goals-pin"| S
    T -->|"proxy a 127.0.0.1:8787"| S
    S -->|"lectura/escritura atómica"| FS
    A -->|"lectura/escritura atómica"| FS
    S -->|"spawn"| P
    S -->|"HTTPS saliente"| G
    P -->|"descarga zip + SHA256SUMS"| G
```

## STRIDE por frontera

S = Spoofing · T = Tampering · R = Repudiation · I = Information disclosure · D = Denial of service · E = Elevation of privilege.

| Frontera | Amenaza (STRIDE) | Ejemplo | Mitigación en el código | Brecha / acción |
|---|---|---|---|---|
| Red/tailnet → servidor HTTP | S: Spoofing | Cliente no autorizado llama `POST /api/goals/delete` | Gate PIN opcional: `req.header("x-goals-pin") != settings.pin` → `401` (`main.blood:App.Goals.handle`, 498-506); `/api/health` exento (`:498`) | El PIN es opcional y viene desactivado por defecto (`domain.blood:default_settings`: `pin_enabled: false`, `pin: ""`, líneas 231-232); sin PIN cualquier cliente de la red tiene acceso total. El header viaja en claro si no hay TLS. |
| Red/tailnet → servidor HTTP | T: Tampering | Alterar el estado vía `/api/import` o cualquier mutación | Gate PIN; `decode_body` rechaza JSON inválido con 400 (`main.blood:decode_body`, 326-331) | No hay validación de contenido más allá del tipo JSON; `/api/import` reemplaza el `AppData` completo con lo recibido (`main.blood:613-619`). No hay integridad ni firma. |
| Red/tailnet → servidor HTTP | R: Repudiation | Quien modifica datos no deja rastro | Ninguna: no hay usuarios, logs de auditoría ni identidad de cliente | El código no registra quién hizo cada cambio; `goals.err.log` solo recibe mensajes del servidor (`scripts/start.ps1:15`, `main.blood` eprintln p. ej. `:277`, `:294`, `:355`). |
| Red/tailnet → servidor HTTP | I: Information disclosure | Leer `GET /api/state` o `GET /api/export` | Gate PIN; `/api/state` y `/api/export` devuelven el `AppData` completo solo con PIN correcto (`main.blood:509-516`) | Sin PIN activo, cualquier cliente lee salud, finanzas, diario y el propio `settings.pin`. Archivos estáticos (`static_response`, 405-426) no llevan PIN. |
| Red/tailnet → servidor HTTP | D: Denial of service | Inundar de requests o agotar disco | Sin límites de tasa, tamaño de body ni timeout visible en `main.blood` | `saved_response` reescribe el archivo completo en cada mutación (`main.blood:391-398`); el `Ticker` corre cada 15 s (`main.blood:682`). |
| Red/tailnet → servidor HTTP | E: Elevation of privilege | Ejecutar código vía `/api/update/install` o `/api/system/autostart` | Ambas rutas están detrás del gate PIN (`main.blood:454-490`, 498-506) | Con el PIN (o sin PIN), `/api/update/install` descarga y ejecuta un PowerShell como el usuario (`install_update`, 148-268); `/api/system/autostart` escribe un `.vbs` en la carpeta Startup (`set_autostart`, 372-388). No hay confirmación adicional en el servidor. |
| Navegador → servidor (misma máquina, `127.0.0.1`) | S/T/I | Sitio web malicioso del navegador llama a `http://127.0.0.1:8787/api/*` (CSRF/DNS rebinding) | El servidor no emite cabeceras CORS ni CSRF; no hay verificación de `Origin`/`Host` en `main.blood` | Sin PIN activo, una petición cross-origin simple o un formulario puede alcanzar el puerto local; con PIN activo, el atacante no conoce el header. El frontend guarda el PIN en `localStorage` del perfil propio (`data/app-profile`, `desktop/goals_launcher.blood:87`), separado del navegador normal. |
| Navegador → servidor (misma máquina, `127.0.0.1`) | I: Information disclosure | XSS en la UI que lea `localStorage["goals.pin"]` | El frontend escapa el texto con `esc()` al renderizar (`web/assets/js/util.js:esc`, usado en `views.js` y `app.js`) | El PIN se guarda en `localStorage` en claro (`web/assets/js/app.js:forms['pin-set']`, `renderPin`); `localStorage` es accesible para cualquier script del mismo origen. La UI se sirve con `Cache-Control: no-cache, must-revalidate` (`main.blood:425`). |
| Servidor → sistema de archivos | T: Tampering | Editar `data/goals.json` o `web/` en disco | Escritura atómica con `write_atomic` (`main.blood:persist_encoded`, 312) y `goals.json` inválido se aparta a `goals.old.json` (`main.blood:load_data`, 288-297) | No hay permisos ni firma: cualquier proceso local del usuario puede leer o reescribir `goals.json`, `web/` (servido desde `${data_home()}/web`, `main.blood:424`) y `data/updates/`. |
| Servidor → sistema de archivos | I: Information disclosure | Otro usuario o proceso local lee `data/goals.json` | Depende de las ACL de Windows; el código no aplica permisos | El archivo está en claro (salud, finanzas, diario, PIN). `data/` está en `.gitignore` (no se versiona), pero no hay cifrado. |
| App nativa → sistema de archivos | S/T | Cualquiera con la sesión de Windows abre `GoalsApp.exe` y lee o pisa `data/goals.json` sin PIN | Ninguna: la app abre el archivo directo (`app/main.blood:load_data`, 13-29) y lo reescribe completo con `write_atomic` (`app/main.blood:save_data`, 31-49); no consulta `settings.pin` | El gate PIN sólo cubre la API HTTP (`main.blood:498-506`). La app puede pisar cambios hechos por el servidor (no hay bloqueo entre procesos). |
| Servidor → procesos externos | T: Tampering / E | Sustituir `scripts/toast.ps1` o el `apply-update.ps1` generado | `toast.ps1` se ejecuta desde `${data_home()}/scripts/toast.ps1` con `-ExecutionPolicy Bypass` (`main.blood:show_windows_toast`, 339-360); `apply-update.ps1` se escribe con `write_atomic` (`:228-235`) y se lanza con `-ExecutionPolicy Bypass` (`:239-263`) | Cualquier proceso local puede modificar esos scripts en disco; no hay verificación de integridad de `toast.ps1`. Los títulos/cuerpos de notificación se pasan como argumentos a PowerShell (`-Title`, `-Body`); `toast.ps1` escapa el XML con `SecurityElement.Escape` (`scripts/toast.ps1`). |
| Servidor → GitHub (actualizador) | S/T: Spoofing / Tampering | Servir un zip falso o un `SHA256SUMS.txt` falso | Descarga por HTTPS desde `github.com/${UPDATE_REPO}` (`main.blood:gh_latest_tag`, 90-111); compara SHA-256 del zip con `SHA256SUMS.txt` usando `std.crypto.sha256` (`sha256_file`, 130-134; `expected_sha_for`, 136-145; `install_update`, 202-206) | La confianza está en HTTPS hacia GitHub y en el propio `SHA256SUMS.txt` descargado del mismo origen: si se compromete la release, el hash coincide. El código no verifica firma ni certificate pinning. |
| Servidor → GitHub (actualizador) | D | GitHub caído o sin red | `check_update` devuelve `available: false` con `error` (`main.blood:113-128`); `install_update` devuelve errores parciales sin romper el proceso | Los artefactos parciales quedan en `data/updates/<ver>/` (`main.blood:153`, el código no los limpia). |
| Servidor → GitHub (actualizador) | E: Elevation of privilege | Zip manipulado se copia sobre la instalación y se ejecuta | Verificación SHA-256 antes de extraer (`install_update`, 202-206); `apply-update.ps1` corre como el usuario, detiene `goals`, copia con `Copy-Item -Recurse -Force` y relanza `goals.exe` (`main.blood:228-234`) | La verificación solo garantiza coincidencia con el `SHA256SUMS.txt` del mismo release; `tar.exe -xf` extrae el zip en `data/updates/<ver>/` sin validar rutas (`main.blood:208-224`). `apply-update.ps1` no valida nada más. |
| Servidor → notificaciones del SO | I: Information disclosure | Un toast de Windows muestra contenido sensible en pantalla | El toast muestra `n.title` y `n.body` (`main.blood:show_windows_toast`, 339-360; `Ticker.tick`, 439-452) | Los textos provienen de eventos, metas y recordatorios; el código no los redacta ni los oculta en pantalla de bloqueo. |
| Lanzador → navegador/servidor | S/T | Ejecutable o perfil de navegador manipulado en disco | `GoalsDesktop.exe` arranca `goals.exe` desde `${dir}/goals.exe` si el puerto no responde y abre Edge/Chrome con `--user-data-dir=${dir}/data/app-profile` (`desktop/goals_launcher.blood:main`, 66-99) | No verifica la integridad de `goals.exe` ni del perfil; `find_browser()` cae a `"msedge.exe"` si no encuentra la ruta (`goals_launcher.blood:49-64`). |

## Resumen de lo que el código sí hace y no hace

- **Sí**: gate PIN por header `x-goals-pin` en todas las rutas `/api/*` salvo `/api/health` (`main.blood:498-506`); escritura atómica del JSON (`write_atomic`, `main.blood:312` y `app/main.blood:42`); aparta JSON inválido a `goals.old.json`; verifica SHA-256 del zip de actualización; escapa HTML en la UI (`web/assets/js/util.js:esc`) y XML en `scripts/toast.ps1`; `data/` y `dist/` fuera de git (`.gitignore`).
- **No**: no hay cuentas, roles, sesiones, TLS propio, CORS/CSRF, rate limiting, hash del PIN, cifrado en reposo, auditoría, validación de contenido de los campos, firma de releases, ni límites de tamaño de body.

## Open questions

- ¿Se requiere endurecer el servidor local contra CSRF/DNS rebinding (validar `Origin`/`Host`)? (owner: TBD)
- ¿Se espera cifrado en reposo o al menos hash del PIN? (owner: TBD)
- ¿Debe el actualizador verificar una firma además del SHA-256? (owner: TBD)
- ¿Qué nivel de aislamiento se espera entre el servidor y el perfil del navegador? (owner: TBD)
- ¿Debe limitarse el acceso por `http.ANY_ADDR` a loopback + Tailscale? (owner: TBD)
- ¿La app nativa debe exigir el PIN o bloquearse si `goals.exe` está corriendo? (owner: TBD)
