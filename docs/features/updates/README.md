---
title: Actualizaciones — chequeo e instalación
owner: TBD
sources:
  - domain.blood
  - main.blood
  - web/assets/js/app.js
  - web/assets/js/views.js
  - scripts/build-release.ps1
verified: 74c49c4
status: current
---

# Actualizaciones

Chequeo e instalación de una release nueva de Goals desde la tarjeta **Actualizaciones** de Configuración. El servidor consulta la última release del repo público `getodevel-source/goals`, descarga el zip y su `SHA256SUMS.txt`, verifica el SHA-256, extrae con `tar.exe` y lanza un script de PowerShell en segundo plano que detiene `goals.exe`, copia los archivos y lo reinicia; la UI espera a que `/api/health` vuelva a responder y recarga sola.

Casos de uso (uno por línea):

- Buscar si hay versión nueva (`actions['update-check']`, `web/assets/js/app.js:352-362`; `GET /api/update/check`, `main.blood:669`).
- Instalar la versión nueva desde la UI (`actions['update-install']`, `web/assets/js/app.js:363-386`; `POST /api/update/install`, `main.blood:670-673`).
- Publicar una release compatible con este mecanismo: la arma `scripts/build-release.ps1` (zip `Goals-<ver>-windows-x86_64.zip` y `SHA256SUMS.txt`, `scripts/build-release.ps1:80-90`).

## Components (C4 level 3)

```mermaid
flowchart TB
    subgraph web["SPA web (web/assets/js)"]
        card["updateCard<br/>tarjeta de Configuración"]
        actCheck["actions['update-check']"]
        actInstall["actions['update-install']<br/>waitAndReload"]
    end
    subgraph srv["Servidor Blood (main.blood)"]
        hCheck["ROUTE_UPDATE_CHECK"]
        hInstall["ROUTE_UPDATE_INSTALL"]
        chk["check_update"]
        tag["gh_latest_tag"]
        inst["install_update"]
        sha["sha256_file · expected_sha_for"]
    end
    subgraph ext["Externos y disco"]
        curl["curl.exe"]
        tar["tar.exe"]
        gh["GitHub releases<br/>getodevel-source/goals"]
        dir[("data/updates/&lt;ver&gt;/<br/>Goals.zip · SHA256SUMS.txt")]
        ps["powershell.exe<br/>apply-update.ps1"]
    end
    card --> actCheck -->|"GET /api/update/check"| hCheck --> chk --> tag --> curl --> gh
    card --> actInstall -->|"POST /api/update/install"| hInstall --> inst
    inst --> chk
    inst --> curl
    inst --> sha
    inst --> dir
    inst --> tar
    inst --> ps
    actInstall -->|"poll /api/health"| hCheck
```

| Component | Responsibility | Code |
|---|---|---|
| `updateCard` | Tarjeta en Configuración: versión actual, botón "Buscar actualización" y estado (`error`, `available` con botón instalar, o "última versión") | `web/assets/js/views.js:updateCard` (670-685) |
| `actions['update-check']` | Llama a `GET /api/update/check`, guarda la respuesta en `state.ui.update`, re-renderiza y avisa por toast | `web/assets/js/app.js` (352-362) |
| `actions['update-install']` | Avisa "Instalando actualización…", llama a `POST /api/update/install`; si no hay `error`, ejecuta `waitAndReload` que consulta `/api/health` cada 1500 ms hasta 40 veces y recarga | `web/assets/js/app.js` (363-386) |
| `ROUTE_UPDATE_CHECK` | Gate PIN y devuelve `check_update()` como JSON `200` | `main.blood:handle` (669) |
| `gh_latest_tag` | Ejecuta `curl.exe -fsSL --max-time 20 -H Cache-Control:no-cache -o NUL -w %{url_effective}` contra `https://github.com/<repo>/releases/latest`, exige que la URL efectiva empiece con `.../releases/tag/` y devuelve el tag | `main.blood:gh_latest_tag` (90-111) |
| `check_update` | Quita el prefijo `v` del tag, arma `UpdateInfo` (incluida la URL del zip) y mapea el fallo a un `error` legible | `main.blood:check_update` (113-128) |
| `ROUTE_UPDATE_INSTALL` | Gate PIN, decodifica `EmptyPayload` y responde `install_update()` | `main.blood:handle` (670-673) |
| `install_update` | Repite `check_update`, descarga zip y `SHA256SUMS.txt`, verifica SHA-256, extrae con `tar.exe`, escribe y lanza `apply-update.ps1` | `main.blood:install_update` (148-268) |
| `sha256_file` | SHA-256 del zip con `std.crypto.sha256`, leyendo hasta 300 MB (`read_regular_bounded`) | `main.blood:sha256_file` (130-134) |
| `expected_sha_for` | Busca en `SHA256SUMS.txt` la línea cuyo nombre coincida con el asset y devuelve los primeros 64 caracteres | `main.blood:expected_sha_for` (136-145) |
| `apply-update.ps1` | Script generado por `install_update`: espera 700 ms, mata el proceso `goals`, espera 900 ms, copia `$Source\*` sobre `$Dest` y arranca `goals.exe` oculto | `main.blood:install_update` (228-234) |
| `scripts/build-release.ps1` | Construye ambos ejecutables, arma el zip y `SHA256SUMS.txt` con el formato que consume `expected_sha_for` | `scripts/build-release.ps1` (80-90) |

## Depends on / used by

- Constantes: `VERSION` (`main.blood:9`) y `UPDATE_REPO = "getodevel-source/goals"` (`main.blood:11`).
- `pumpum.domain.data_home()` para la carpeta de trabajo (`domain.blood:216-218`); ver [operations/config.md](../../operations/config.md).
- La tarjeta vive dentro de la pantalla de Configuración ([settings](../settings/README.md)); el header `x-goals-pin` y el gate PIN están en [security/auth.md](../../security/auth.md); los contratos de `GET /api/update/check` y `POST /api/update/install` en [api/http-api.md](../../api/http-api.md#actualizaciones).
- Dependencias externas: `curl.exe` (3 ejecuciones: latest 20 s, zip 180 s, sums 30 s), `tar.exe` (extracción, 60 s), `powershell.exe` (aplicador, sin timeout) y el repo público de GitHub; ver también [architecture/nfr.md](../../architecture/nfr.md) y [architecture/deployment.md](../../architecture/deployment.md).
- `/api/health` es la única ruta sin PIN (`main.blood:498`) y la usa el polling de la UI (`web/assets/js/app.js:371`).

## Findings

- **`notes` siempre viene vacío.** `check_update` arma `notes: ""` y no consulta notas de la release (`main.blood:122,126`), aunque `updateCard` tiene código para mostrarlo si existiera (`web/assets/js/views.js:676`).
- **La detección de versión es desigualdad de strings, no comparación de versiones.** `available: latest.len() > 0 && latest != VERSION` (`main.blood:120`): un tag más viejo o con otro formato también aparece como "nueva versión" y se descarga su zip.
- **El aplicador no reporta fallos.** `apply-update.ps1` no define `$ErrorActionPreference` ni `try/catch` ni escribe log (`main.blood:228-234`); si `Copy-Item` o `Start-Process` fallan, la UI solo ve que `/api/health` no vuelve y recarga igual tras agotar los intentos (ver [flows](flows.md)).
- **`install_update` bloquea el handler HTTP durante la descarga y extracción** (llamadas `run_status` con timeouts de hasta 200 s + 60 s, `main.blood:166,215`); el efecto sobre otras peticiones concurrentes no está definido en el código leído (ver Open questions).
- **No se limpia `data/updates/<ver>/`.** Quedan `Goals.zip`, `SHA256SUMS.txt` y lo extraído; `apply-update.ps1` se sobrescribe en cada instalación (`main.blood:153,227`). Retención: `TBD (owner: TBD)`.

## See also

[Data](data.md) · [States](states.md) · [Flows](flows.md) · [API HTTP](../../api/http-api.md#actualizaciones) · [Configuración](../settings/README.md) · [Despliegue](../../architecture/deployment.md) · [NFR](../../architecture/nfr.md)

## Open questions

- ¿Debe usarse comparación semver para decidir `available` y evitar "actualizar" a una versión anterior?: `TBD (owner: TBD)`.
- ¿Se quieren mostrar las notas de la release (requiere leerlas de algún lado, hoy `notes` queda vacío)?: `TBD (owner: TBD)`.
- ¿Debe el aplicador registrar sus errores en un log o abortar si la copia falla?: `TBD (owner: TBD)`.
- ¿Se espera una firma adicional (por ejemplo Authenticode o minisign) además del SHA-256 tomado del mismo repo HTTPS?: `TBD (owner: TBD)`.
- ¿Debe la instalación correr fuera del handler HTTP (trabajo en segundo plano) para no bloquear otras peticiones durante minutos?: `TBD (owner: TBD)`.
- ¿Qué debe pasar con `data/updates/` después de aplicar (limpieza, retención)?: `TBD (owner: TBD)`.
- ¿Debe poder instalarse una actualización cuando Goals corre con PIN activo y el usuario no lo tiene guardado?: `TBD (owner: TBD)`.
