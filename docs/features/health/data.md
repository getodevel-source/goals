---
title: Health — modelo de datos
owner: TBD
sources:
  - domain.blood
  - main.blood
  - app/main.blood
verified: 74c49c4
status: current
---

# Data model

Una entidad, `HealthDay`, dentro de `AppData.health` (`domain.blood`): un registro por fecha, con upsert en `health_save`. Se persiste en `data/goals.json`.

## `HealthDay`

| Campo | Tipo | Significado | Reglas |
|---|---|---|---|
| `date` | `str` | Día del registro | `YYYY-MM-DD`; clave lógica del upsert |
| `water` | `u64` | Vasos de agua | La app dibuja 8 vasos clickeables (`0..8`) |
| `sleep` | `f64` | Horas de sueño | La app acepta coma o punto (`parse_dec`); muestra con un decimal (`comma1`) |
| `mood` | `str` | Ánimo del día | Etiqueta elegida entre los chips (Con energía, Tranquila, Un poco cansada, Con dolor de cabeza); vacío = sin ánimo |
| `weight` | `f64` | Peso en kg | `parse_dec`; `0.0` si el campo está vacío o no es número |
| `note` | `str` | Nota rápida del día | Texto libre (área de texto) |

## Valores derivados (no persistidos)

| Valor | Fórmula | Code |
|---|---|---|
| Registro de hoy | `HealthDay` con `date == today`, o uno vacío si no existe | `domain.blood:health_for` |
| Sueño de la semana | 7 valores de `sleep` de los últimos días (0 si no hay registro) | `domain.blood:week_sleeps` |
| Promedio de sueño | Media de los valores con registro; etiqueta con `sleep_label` | `domain.blood:week_sleep_avg`, `sleep_label` |
| Ánimo de la semana | Etiqueta de ánimo más reciente de la semana | `domain.blood:week_mood` |
| Último peso | Registro con `weight > 0` más reciente | `domain.blood:weight_latest` |
| Delta de peso del mes | Diferencia contra el primer registro del mes, con signo | `domain.blood:weight_month_delta`, `signed_comma1` |

## Reglas observadas en código

- `health_save` hace upsert por `date`: si existe un `HealthDay` con esa fecha lo reemplaza completo, si no lo agrega.
- El registro es todo-o-nada: cada guardado (incluido cada clic en un vaso) escribe los seis campos juntos.
- `health_for` devuelve un `HealthDay` vacío cuando no hay registro de esa fecha; la app lo usa para precargar el formulario al abrir.
- La app guarda la hora del último guardado sólo en memoria (`he_saved_hm`, con `local_hm_or_now`) para mostrar "Guardado hoy a las HH:MM".

## Open questions

- ¿Debe guardarse el peso en otra unidad o con más decimales? `TBD (owner: TBD)`
- ¿Debe conservarse histórico de ánimo/agua por separado? `TBD (owner: TBD)`
- ¿Debe `health_save` validar rangos (por ejemplo `water <= 8`)? `TBD (owner: TBD)`
