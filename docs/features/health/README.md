---
title: Health
owner: TBD
sources:
  - domain.blood
  - main.blood
  - app/main.blood
  - main_tests.blood
verified: 74c49c4
status: current
---

# Health

Pantalla `Screen.Health` de la app (`app/main.blood:draw_health`): registro diario de bienestar con agua (8 vasos clickeables), sueño, ánimo, peso y nota, más el gráfico de sueño de la semana y las stat cards derivadas. Todo vive en `AppData.health` (`HealthDay` por fecha) y los derivados en `pumpum.domain`.

Casos de uso (uno por línea):

- Ver agua de hoy, promedio de sueño de la semana, ánimo y último peso (`week_sleep_avg`, `week_mood`, `weight_latest`).
- Marcar vasos de agua con un clic (`Msg.HealthCup`): cada clic guarda el registro del día.
- Guardar sueño, peso, ánimo y nota del día (`Msg.HealthSave` → `health_save`).
- Ver el gráfico de sueño de los últimos 7 días (`week_sleeps`, `sleep_label`).

## Components (C4 level 3)

```mermaid
flowchart TB
    subgraph app["App nativa (app/main.blood)"]
        view["draw_health<br/>stat cards + 8 vasos + chart de sueño + Registro de hoy"]
        cups["health_cup (vasos clickeables)"]
        mood["health_mood_row (chips de ánimo)"]
        msgs["Msg: HealthCup, HealthMood, HealthSleep, HealthWeight, HealthNote, HealthSave"]
    end
    subgraph dom["Dominio Blood (domain.blood)"]
        der["health_for · week_sleeps · week_sleep_avg · week_mood · weight_latest · weight_month_delta · sleep_label"]
        mut["health_save (upsert por fecha)"]
    end
    subgraph api["API JSON (main.blood)"]
        routes["POST /api/health/save"]
    end
    store[("data/goals.json<br/>AppData.health")]
    view --> cups
    view --> mood
    msgs --> mut --> store
    msgs --> der --> store
    routes --> mut
```

| Component | Responsibility | Code |
|---|---|---|
| `draw_health` | Stat cards (Agua, Sueño, Ánimo, Peso), tarjeta de vasos "Tocá para sumar", gráfico de sueño de la semana y tarjeta "Registro de hoy" con campos de sueño/peso, ánimo y nota | `app/main.blood:draw_health` |
| `health_cup` | Vaso clickeable: `Msg.HealthCup(i)`; tocar el vaso ya lleno resta uno | `app/main.blood:health_cup`, `on` |
| `health_mood_row` | Chips de ánimo (Con energía, Tranquila, Un poco cansada, Con dolor de cabeza); tocar el activo lo deselecciona | `app/main.blood:health_mood_row`, `on` |
| `Msg.HealthSave` | Arma `HealthSave` con `s.today`, `water`, `sleep`, `mood`, `weight`, `note` y llama a `health_save` | `app/main.blood:on`, `domain.blood:health_save` |
| `parse_dec` / `comma1` | La app parsea decimales escritos con coma o punto y formatea con un decimal | `app/main.blood:parse_dec`, `domain.blood:comma1` |
| `App.Goals` ruta `/api/health/save` | Gate de PIN, decodifica `HealthSave` y persiste | `main.blood:App.Goals.routes`, `handle`; ver [API HTTP](../../api/http-api.md) |

## Depends on / used by

- `AppData.health` (`domain.blood:HealthDay`) en `data/goals.json`; un registro por fecha (upsert).
- No emite notificaciones ni participa de puntos/logros: es una pantalla de registro.
- La nota del día es independiente del diario de [Reset](../reset/README.md).

## Findings

- **Cada clic en un vaso escribe el archivo**: `Msg.HealthCup` hace `health_save` + `save_data` con el resto de los campos tal como están en el formulario (incluidos sueño/peso si tienen texto).
- **Los vasos son 8 fijos**: el máximo es 8; tocar el vaso 8 cuando ya está lleno deja 7.
- **`sleep` y `weight` son `f64`**: un texto no numérico se guarda como `0.0` (`parse_dec`).
- **La fecha es siempre hoy**: no hay forma de editar un día pasado desde la app (`s.today`).
- **El gráfico de sueño no tiene eje**: `week_sleeps` devuelve los 7 valores y la app los dibuja relativos al máximo.

## See also

[Datos](data.md) · [Flujos](flows.md) · [API HTTP](../../api/http-api.md) · [Reset](../reset/README.md)

## Open questions

- ¿Debe poder editarse un día pasado? `TBD (owner: TBD)`
- ¿Debe guardarse el agua sin reescribir el resto de los campos? `TBD (owner: TBD)`
- ¿Debe haber objetivos de agua/sueño/peso? `TBD (owner: TBD)`
