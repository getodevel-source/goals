---
title: Actualizaciones — modelo de datos
owner: TBD
sources:
  - domain.blood
  - main.blood
  - app/main.blood
  - tools/release.blood
verified: 74c49c4
status: current
---

# Data model

## Struct `UpdateInfo`

Respuesta de `check_update()` / `install_update_restarting()`; en la API es el cuerpo de `GET /api/update/check` y `POST /api/update/install` (`domain.blood:UpdateInfo`).

| Campo | Tipo | Significado |
|---|---|---|
| `current` | `str` | `APP_VERSION` del binario que consulta (`"0.6.0"`) |
| `latest` | `str` | Versión del tag de la última release, sin la `v` |
| `available` | `bool` | `version_newer(latest, current)`; queda `false` cuando la instalación terminó de prepararse o cuando hubo error |
| `url` | `str` | URL del zip: `https://github.com/<UPDATE_REPO>/releases/download/v<latest>/Goals-<latest>-windows-x86_64.zip` |
| `notes` | `str` | Siempre `""`: el código no consulta notas de la release |
| `error` | `str` | Mensaje de la primera etapa que falló, o `""` |

`version_newer(a, b)` compara las tres partes numéricas (`v` opcional) y devuelve `true` si `a` es mayor que `b`.

## Artefactos y rutas

| Ruta | Tipo | Contenido | La escribe | La lee / usa |
|---|---|---|---|---|
| `${data_home()}/data/updates/<latest>/` | directorio | Carpeta de trabajo de esa versión | `install_update_restarting` con `make_dir_all` | el propio `install_update_restarting` y el aplicador |
| `.../<latest>/Goals.zip` | zip de la release | `goals.exe`, `GoalsApp.exe`, `GoalsDesktop.exe`, `README.md`, `VERSION` (`tools/release.blood:main`) | `curl.exe -o` | `sha256_file` y `tar.exe -xf` |
| `.../<latest>/SHA256SUMS.txt` | texto ASCII | Líneas `<sha256 hex 64>  <nombre>` (`tools/release.blood:main`) | `curl.exe -o` | `expected_sha_for` |
| `.../<latest>/*` | árbol extraído | Contenido del zip descomprimido | `tar.exe -xf Goals.zip -C <dir>` | el aplicador como origen del `Copy-Item` |
| aplicador inline | script PowerShell en memoria | Espera/cierra el proceso, `Copy-Item -Recurse -Force <source>/* <dest>` y relanza el exe oculto | `update_apply_script(source, dest, exe)` | `powershell.exe -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -Command …` (detached) |

## Formato de `SHA256SUMS.txt`

Una línea por archivo: hash SHA-256 en minúsculas de 64 caracteres hexadecimales + **dos espacios** + nombre de archivo. `expected_sha_for(sums, filename)` toma los primeros 64 caracteres de cada línea y compara el nombre con `filename`; si no encuentra el asset devuelve `""` (y la instalación falla con `La verificación SHA-256 falló; no se instaló.`).

## Estado de UI en la app (no persistido)

| Campo del `Model` | Tipo | Uso |
|---|---|---|
| `upd_state` | `str` | `""`, `"error"`, `"available"`, `"uptodate"` o `"installed"`; decide el color y el botón de la card |
| `upd_msg` | `str` | Texto mostrado en la card (`Nueva versión v… disponible (tenés v…)`, `Estás en la última versión (v…)`, o el `error`) |
| `upd_latest` | `str` | Versión ofrecida, si la hay |
| `upd_notes` | `str` | Notas de la release (hoy siempre vacío) |

No se persiste nada: se pierde al cerrar la app. El resultado del check no se guarda en `AppData`.

## Reglas observadas en código

- `install_update_restarting(exe)` no instala si `check_update()` no devuelve `available: true`: devuelve el `UpdateInfo` tal cual.
- El aplicador no valida el zip ni las rutas extraídas; confía en el SHA-256 verificado antes de extraer.
- No hay limpieza de `data/updates/`: cada versión instalada deja su carpeta (`<latest>/`). Política: `TBD (owner: TBD)`.

## Open questions

- ¿Debe guardarse el último resultado del check para mostrarlo al reabrir la app? `TBD (owner: TBD)`
- ¿Debe `notes` llenarse con las notas de la release? `TBD (owner: TBD)`
- ¿Qué retención se aplica a `data/updates/<ver>/`? `TBD (owner: TBD)`
