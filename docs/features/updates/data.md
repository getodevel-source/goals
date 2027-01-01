---
title: Actualizaciones — data model
owner: TBD
sources:
  - domain.blood
  - main.blood
  - scripts/build-release.ps1
  - web/assets/js/app.js
verified: 74c49c4
status: current
---

# Data model — Actualizaciones

La feature no persiste ninguna entidad en `data/goals.json`: `UpdateInfo` es una respuesta transitoria (`main.blood:80-88`) y lo que queda en disco son archivos de trabajo bajo `${data_home()}/data/updates/`. No hay `erDiagram` de entidades porque no existe relación persistida que dibujar; los datos se describen como diccionario.

## Data dictionary — `UpdateInfo` (`main.blood:80-88`)

| Campo | Type | Meaning | Valid values | Escrito por |
|---|---|---|---|---|
| current | `str` | Versión del servidor que responde | `const VERSION` = `"0.3.2"` (`main.blood:9`) | `check_update` (`main.blood:118,126`), `install_update` (mismo `current`, 267) |
| latest | `str` | Última versión según GitHub, sin el prefijo `v` | tag de la release sin `v` inicial (`main.blood:116`); si la consulta falla, igual a `VERSION` (`main.blood:126`) | `check_update` |
| available | `bool` | Hay algo que instalar | `true` cuando la consulta ok y `latest != VERSION` (`main.blood:120`); `false` en éxito de `install_update` (`main.blood:267`) y en el error de consulta (`main.blood:126`) | `check_update`, `install_update` |
| url | `str` | URL de descarga del zip | `https://github.com/getodevel-source/goals/releases/download/v<latest>/Goals-<latest>-windows-x86_64.zip` (`main.blood:121`) | `check_update`, `install_update` |
| notes | `str` | Notas de la release | siempre `""` en el código actual (`main.blood:122,126`) | `check_update` |
| error | `str` | Mensaje de error legible; vacío si no hay error | ver catálogo abajo | `check_update`, `install_update` |

### Errores que devuelve `install_update` en `UpdateInfo.error` (con `available: true`)

| Etapa que falla | `error` | Línea |
|---|---|---|
| Crear la carpeta de trabajo | `"No se pudo preparar la carpeta de la actualización."` | `main.blood:156` |
| Descargar el zip (`curl.exe`) | `"No se pudo descargar la actualización."` | `main.blood:174` |
| Descargar `SHA256SUMS.txt` | `"No se pudo verificar la actualización (falta SHA256SUMS)."` | `main.blood:195` |
| Leer `SHA256SUMS.txt` | `"No se pudo verificar la actualización (no se pudo leer SHA256SUMS)."` | `main.blood:200` |
| SHA-256 ausente o distinto | `"La verificación SHA-256 falló; no se instaló."` | `main.blood:205` |
| Extraer con `tar.exe` | `"No se pudo descomprimir la actualización."` | `main.blood:223` |
| Escribir `apply-update.ps1` | `"No se pudo preparar el instalador de la actualización."` | `main.blood:237` |
| Lanzar PowerShell | `"No se pudo iniciar la instalación."` | `main.blood:265` |
| Consultar GitHub (en `check_update`) | `"No se pudo consultar GitHub (revisá la conexión)."` | `main.blood:126` |

## Archivos en disco

| Ruta | Formato | Meaning | Quién lo escribe | Quién lo lee |
|---|---|---|---|---|
| `${data_home()}/data/updates/<latest>/` | directorio | Carpeta de trabajo de esa versión | `install_update` con `make_dir_all` (`main.blood:153-154`) | el propio `install_update` y `apply-update.ps1` como `$Source` |
| `.../<latest>/Goals.zip` | zip de la release | Ejecutables, `web/`, `scripts/`, `README.md`, `VERSION`, `install.ps1` (`scripts/build-release.ps1:46-55,58-78`) | `curl.exe -o` (`main.blood:158-168`) | `sha256_file` y `tar.exe -xf` (`main.blood:203,208-217`) |
| `.../<latest>/SHA256SUMS.txt` | texto ASCII | Líneas `<sha256 hex 64>  <nombre>` (`scripts/build-release.ps1:84-90`) | `curl.exe -o` (`main.blood:177-189`) | `expected_sha_for` (`main.blood:136-145,202`) |
| `.../<latest>/*` | árbol extraído | Contenido del zip descomprimido | `tar.exe -xf Goals.zip -C <dir>` (`main.blood:208-217`) | `apply-update.ps1` como origen del `Copy-Item` |
| `${data_home()}/data/updates/apply-update.ps1` | script PowerShell | Aplicador: mata `goals`, copia `$Source\*` a `$Dest` y relanza `goals.exe` oculto (`main.blood:228-234`) | `write_atomic` en `install_update` (`main.blood:227,235`) | `powershell.exe -File apply-update.ps1 -Dest <home> -Source <dir>` (`main.blood:239-248`) |

### Formato de `SHA256SUMS.txt`

- Una línea por archivo: hash SHA-256 en minúsculas de 64 caracteres hexadecimales + **dos espacios** + nombre de archivo (`scripts/build-release.ps1:87-88`, `Get-FileHash` → `.Hash.ToLower()`).
- `expected_sha_for` no parsea separadores: toma `t[0..64]` como hash y `t[66..]` como nombre, y exige `t.len() > 66` (`main.blood:136-145`). El nombre buscado es `Goals-<latest>-windows-x86_64.zip` (`main.blood:178`).
- `sha256_file` lee hasta 300 MB (`read_regular_bounded`); si la lectura falla usa bytes vacíos, cuyo hash no coincide con un hash de 64 caracteres → error de verificación (`main.blood:130-134,204-205`).

### Estado del cliente

| Campo | Tipo | Meaning | Escrito por |
|---|---|---|---|
| `state.ui.update` | `UpdateInfo \| {error} \| null` | Último resultado de check/install para renderizar `updateCard`; se pierde al recargar | `actions['update-check']` (`web/assets/js/app.js:354-361`), `actions['update-install']` (380) |

## Retention

No hay limpieza de `data/updates/`: cada versión instalada deja su carpeta (`<latest>/`) y `apply-update.ps1` queda en la raíz de `updates/` (`main.blood:153,227`). Política: `TBD (owner: TBD)`.

## Open questions

- ¿Cuánto tiempo deben conservarse `data/updates/<ver>/` y el zip descargado?: `TBD (owner: TBD)`.
- ¿Debe validarse que el zip descargado corresponda a un asset publicado por la release (hoy el nombre del asset se deriva de `latest`, `main.blood:178`)?: `TBD (owner: TBD)`.
- ¿Debe registrarse en algún lado (log o estado) el resultado del aplicador además del `UpdateInfo` de la petición?: `TBD (owner: TBD)`.
