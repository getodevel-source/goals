---
title: Hábitos — flujos
owner: TBD
sources:
  - domain.blood
  - main.blood
  - main_tests.blood
  - web/assets/js/views.js
  - web/assets/js/store.js
  - web/assets/js/app.js
verified: 74c49c4
status: current
---

# Flows

Las mutaciones de hábitos viven en `domain.blood` (namespace `pumpum.domain`), compartido con la app nativa (`domain.blood`, 1-5); el servidor `main.blood` decodifica el payload, toma el mutex de `AppData`, llama a la mutación y persiste con `saved_response` (`main.blood:App.Goals.handle`, 549-560).

## Marcar o desmarcar un hábito (con logros)

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant FE as SPA (todayView o habitsView + doMutate)
    participant API as App.Goals.handle
    participant DB as data/goals.json
    participant N as notifications y sent

    U->>FE: toca una celda de habito con data-id y data-date
    FE->>API: POST /api/habits/toggle con habit_id y date
    alt PIN incorrecto o JSON invalido
        API-->>FE: 401 o 400
        FE->>U: pantalla de PIN o toast de error
    else cuerpo valido
        API->>API: habit_toggle busca el titulo del habito
        alt existe log para habit_id y date
            API->>API: invierte done de todos los logs que coinciden
        else no existe log
            API->>API: crea HabitLog con done=true
        end
        alt quedo en done=true y achievements_enabled
            API->>API: cuenta logs done de esa fecha y total de habitos
            alt done igual a total y total mayor a 0
                API->>N: si no existe clave allhabits:fecha, la agrega y crea notificacion Dia completo
            else done igual a 1
                API->>N: si no existe clave firsthabit:fecha, la agrega y crea notificacion Primer paso del dia
            else otro conteo
                API->>API: no genera logro
            end
        else se desmarco o logros desactivados
            API->>API: no genera logro
        end
        API->>DB: saved_response escribe el AppData completo
        alt persistio
            API-->>FE: 200 AppData
            FE->>FE: reemplaza state.data y re-renderiza
            FE->>FE: deliverNew avisa de notificaciones nuevas si corresponde
            FE->>U: celda marcada o desmarcada y racha recalculada
        else fallo de escritura
            API-->>FE: 500 con error no se pudo guardar
            FE->>U: toast de error
        end
    end
```

- La misma ruta atiende las celdas de la matriz y las tarjetas de Hábitos (`web/assets/js/views.js:305, 326`) y la lista "Hábitos de hoy" de Hoy (`web/assets/js/views.js:133`).
- La clave de dedupe de cada logro es por fecha (`allhabits:<fecha>` / `firsthabit:<fecha>`) y se guarda en `sent` (`domain.blood:515-525`); el límite de 200 claves se recorta en `check_due` (`domain.blood:453-455`).
- El test `los hábitos se crean, se marcan y se desmarcan` verifica toggle a hecho, generación de al menos una notificación `achievement`, toggle a no hecho y borrado con sus logs (`main_tests.blood`, 3-36).
- `doMutate` ignora el envío si ya hay un guardado en curso (`web/assets/js/app.js:135-137`) y ante `401` limpia `goals.pin` y muestra el PIN (`web/assets/js/app.js:149`).
- Payloads y códigos en [la API HTTP](../../api/http-api.md); errores en [errors.md](../../operations/errors.md).

## Crear un hábito

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant FE as SPA (openHabitModal + doMutate)
    participant API as App.Goals.handle
    participant DB as data/goals.json

    U->>FE: pulsa Nuevo habito
    FE->>FE: openHabitModal con titulo, categoria y color
    U->>FE: completa el formulario habit-add y envia
    FE->>API: POST /api/habits/add con title, category y color
    alt PIN incorrecto o JSON invalido
        API-->>FE: 401 o 400
        FE->>U: pantalla de PIN o toast de error
    else cuerpo valido
        API->>API: habit_add asigna id=next_id y hace push en habits
        API->>DB: saved_response persiste el AppData
        alt persistio
            API-->>FE: 200 AppData
            FE->>U: re-render con el habito en tabla y tarjetas, toast Habito creado
        else fallo de escritura
            API-->>FE: 500 con error no se pudo guardar
            FE->>U: toast de error
        end
    end
```

- El modal limita el título a 70 caracteres y ofrece las categorías y colores fijos (`web/assets/js/app.js:199-213`); el payload se recorta con `trim()` al enviar (`web/assets/js/app.js:463`).
- `habit_add` guarda título, categoría y color tal cual llegan, sin validar (`domain.blood:481-485`); no existe ruta de edición posterior.

## Eliminar un hábito (cascada de marcas)

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant FE as SPA (habitsView + doMutate)
    participant API as App.Goals.handle
    participant DB as data/goals.json

    U->>FE: pulsa la papelera de un habito
    FE->>API: POST /api/habits/delete con id
    alt PIN incorrecto o JSON invalido
        API-->>FE: 401 o 400
        FE->>U: pantalla de PIN o toast de error
    else cuerpo valido
        API->>API: habit_delete quita el habito y los habit_logs con ese habit_id
        API->>DB: saved_response persiste el AppData
        alt persistio
            API-->>FE: 200 AppData
            FE->>U: re-render sin el habito y toast Habito eliminado
        else fallo de escritura
            API-->>FE: 500 con error no se pudo guardar
            FE->>U: toast de error
        end
    end
```

- La eliminación es inmediata y sin diálogo de confirmación (`web/assets/js/app.js:392`); el borrado de logs es completo (`domain.blood:530-533`) y no hay ruta de restauración.
- Si el `id` no existe, `habit_delete` no cambia nada y responde `200` con el estado actual (`main.blood:App.Goals.handle`, 557-560).
- El efecto en los derivados es inmediato tras el re-render: la lista de hábitos, la matriz, las rachas, los completados de hoy y el camino del mes se recalculan desde `state.data` (`web/assets/js/store.js:habitDone`, `habitStreak`, `monthProgress`, `weekMissing`).
