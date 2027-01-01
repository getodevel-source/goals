---
title: Actualizaciones — flujos
owner: TBD
sources:
  - domain.blood
  - main.blood
  - app/main.blood
verified: 74c49c4
status: current
---

# Flows

## Buscar actualización

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant APP as GoalsApp.exe (Configuración → on)
    participant DOM as domain.blood
    participant GH as GitHub (curl.exe)

    U->>APP: pulsa "Buscar actualización" (Msg.CfgUpdateCheck)
    APP->>DOM: check_update()
    DOM->>GH: curl.exe -fsSL -H "Cache-Control: no-cache" releases/latest (-o NUL -w %{url_effective})
    alt redirect a /releases/tag/vX.Y.Z
        GH-->>DOM: URL efectiva
        DOM->>DOM: release_tag_from_url → latest (sin la v)
        DOM-->>APP: UpdateInfo {current, latest, available: version_newer(latest, current), url, notes: "", error: ""}
        APP->>U: card: "Nueva versión vX.Y.Z disponible" o "Estás en la última versión"
    else curl falla, timeout (20 s) o URL inesperada
        GH-->>DOM: error
        DOM-->>APP: UpdateInfo {available: false, error: "No se pudo consultar GitHub (revisá la conexión)."}
        APP->>U: card en estado error con el mensaje
    end
```

- La misma consulta está disponible por HTTP: `GET /api/update/check` → `UpdateInfo` (`main.blood:handle`). Si el PIN está activo, esa ruta lo exige (sólo `/api/health` está exenta).
- `notes` siempre viene vacío; ver [Datos](data.md).

## Instalar actualización

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant APP as GoalsApp.exe (on → CfgUpdateInstall)
    participant DOM as domain.blood install_update_restarting
    participant GH as GitHub (curl.exe)
    participant TAR as tar.exe
    participant PS as powershell.exe (aplicador inline)

    U->>APP: pulsa "Instalar" (sólo si upd_state == available)
    APP->>DOM: install_update_restarting("GoalsApp.exe")
    DOM->>GH: check_update() (repite la consulta)
    alt no hay versión nueva
        DOM-->>APP: UpdateInfo {available: true} → la app muestra "No hay una actualización disponible para instalar"
    else hay versión nueva
        DOM->>DOM: make_dir_all data/updates/<latest>/
        DOM->>GH: curl.exe zip (Goals-<latest>-windows-x86_64.zip) → <dir>/Goals.zip
        DOM->>GH: curl.exe SHA256SUMS.txt → <dir>/SHA256SUMS.txt
        DOM->>DOM: expected_sha_for + sha256_file (std.crypto.sha256)
        alt hash no coincide
            DOM-->>APP: UpdateInfo {error: "La verificación SHA-256 falló; no se instaló."}
            APP->>U: card en estado error
        else hash ok
            DOM->>TAR: tar.exe -xf Goals.zip -C <dir>
            DOM->>DOM: update_apply_script(<dir>, <home>, "GoalsApp.exe")
            DOM->>PS: spawn_io + detach (own_group, -Command)
            DOM-->>APP: UpdateInfo {available: false, error: ""}
            APP->>U: "Actualización vX.Y.Z lista: la app se reinicia sola"
            APP->>APP: cmds.quit()
            PS->>PS: espera a que el proceso termine (10 × 100 ms) y lo mata si sigue vivo
            PS->>PS: Copy-Item -Recurse -Force <dir>/* <home>
            PS->>APP: Start-Process GoalsApp.exe oculto en <home>
        end
    end
```

- Por HTTP, `POST /api/update/install` llama a `install_update()`, que es `install_update_restarting("goals.exe")`: el aplicador cierra `goals.exe`, copia y relanza la API.
- La respuesta llega antes de que el aplicador copie nada; los errores de cada etapa viajan en `UpdateInfo.error` con HTTP 200. Catálogo completo en [../../operations/errors.md](../../operations/errors.md).
- Si la app se cierra antes de que el aplicador copie, el aplicador la relanza con el binario nuevo; si la copia falla, se relanza el binario viejo (ver [Estados](states.md)).
- `data/goals.json` no se toca: el aplicador copia `<source>/*` sobre `<dest>` y el zip no incluye `data/`.

## Open questions

- ¿Debe la app avisar al usuario si el binario relanzado sigue en la versión vieja? `TBD (owner: TBD)`
- ¿Debe la instalación por API y la de la app coordinarse (por ejemplo, instalar ambos ejecutables y reiniciar los dos)? `TBD (owner: TBD)`
