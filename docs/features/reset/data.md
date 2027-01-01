---
title: Reset — modelo de datos
owner: TBD
sources:
  - domain.blood
  - main.blood
  - app/main.blood
verified: 74c49c4
status: current
---

# Data model

Una entidad, `ResetEntry`, dentro de `AppData.resets` (`domain.blood`): un registro por mes (`YYYY-MM`), con upsert en `reset_save`. Se persiste en `data/goals.json`.

## `ResetEntry`

| Campo | Tipo | Significado | Reglas |
|---|---|---|---|
| `month` | `str` | Mes al que pertenece el cierre | `YYYY-MM`; clave lógica del upsert; el dominio no valida el formato |
| `worked` | `str` | Lo que funcionó este mes | Texto libre (área de texto) |
| `letting_go` | `str` | Lo que se suelta | Texto libre |
| `intention` | `str` | Intención para el mes que empieza | Texto libre |
| `mood` | `str` | Ánimo de cierre | Una de las 5 etiquetas de la app (En paz, Agradecida, Con ganas, Expectante, Cansada) o `""` |
| `diary` | `str` | Diario del mes | Texto libre |

## Valores derivados (no persistidos)

| Valor | Fórmula | Code |
|---|---|---|
| Registro del mes | `ResetEntry` con `month == mk`, o una plantilla vacía si no existe | `domain.blood:reset_for` |
| Hábitos completados (mini stat) | Marcas `done` del mes con hábito existente | `domain.blood:month_habit_marks` |
| Metas activas (mini stat) | `goals.len()` | `app/main.blood:draw_reset` |
| Días especiales (mini stat) | Eventos del mes | `domain.blood:month_event_count` |
| Etiquetas del mes | `month_name_of`, `month_label` | `domain.blood:month_name_of`, `month_label` |

## Reglas observadas en código

- `reset_save` hace upsert por `month`: si existe un registro con ese mes lo reemplaza completo (los cinco campos de texto + `mood`), si no lo agrega.
- La app precarga el formulario con `reset_for(data, rst_month)` al abrir y guarda siempre bajo `rst_month`, que es el mes en curso.
- El mes visible no se persiste: `rst_month` vive en el `Model`.
- Los campos vacíos se guardan como `""` (no se conserva el valor anterior).

## Open questions

- ¿Debe conservarse el valor anterior de los campos que se dejan vacíos? `TBD (owner: TBD)`
- ¿Debe validarse el formato de `month`? `TBD (owner: TBD)`
- ¿Debe poder guardarse un Reset de un mes pasado desde la app? `TBD (owner: TBD)`
