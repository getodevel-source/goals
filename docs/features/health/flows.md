---
title: Health — flujos
owner: TBD
sources:
  - domain.blood
  - main.blood
  - app/main.blood
verified: 74c49c4
status: current
---

# Flows

## Abrir Health

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant APP as GoalsApp.exe (main → draw_health)
    participant DOM as domain.blood
    participant DB as data/goals.json

    U->>APP: abre Health (sidebar → Msg.Nav(.Health))
    APP->>DB: load_data() (al abrir la app)
    APP->>DOM: health_for(data, today) → precarga water, sleep, weight, mood y nota
    APP->>DOM: week_sleeps, week_sleep_avg, week_mood, weight_latest, weight_month_delta
    DOM-->>APP: valores derivados
    APP->>U: stat cards + vasos + gráfico de sueño + Registro de hoy
```

- Al abrir, el formulario se precarga con el registro de hoy (`health_for`) y `he_saved_hm` con `local_hm_or_now()`.
- Si no hay registro de hoy, la tarjeta muestra "Todavía no guardaste tu registro de hoy".

## Guardar el registro del día

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant APP as GoalsApp.exe (draw_health → on)
    participant DOM as domain.blood health_save
    participant DB as data/goals.json

    U->>APP: edita sueño, peso, ánimo y nota (Msg.HealthSleep, HealthWeight, HealthMood, HealthNote)
    U->>APP: "Guardar nota" (Msg.HealthSave)
    APP->>APP: parse_dec(sleep), parse_dec(weight)
    APP->>DOM: health_save(date = s.today, water, sleep, mood, weight, note)
    DOM-->>APP: AppData con el HealthDay reemplazado o agregado
    APP->>DB: save_data() con write_atomic
    APP->>APP: he_saved_hm = local_hm_or_now()
    APP->>U: re-render + "Guardado hoy a las HH:MM"
```

- `Msg.HealthMood` alterna el chip: tocar el ánimo activo lo deja en `""`.
- Por HTTP: `POST /api/health/save` con `{"date","water","sleep","mood","weight","note"}`; ver [la API HTTP](../../api/http-api.md).

## Marcar vasos de agua

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant APP as GoalsApp.exe (health_cup → on)
    participant DOM as domain.blood health_save
    participant DB as data/goals.json

    U->>APP: toca el vaso i (Msg.HealthCup(i))
    APP->>APP: n = si water == i entonces i-1 si no i
    APP->>DOM: health_save(date = s.today, water = n, sleep, mood, weight, note actuales)
    APP->>DB: save_data()
    APP->>U: re-render de los vasos y del stat card de Agua
```

- Cada clic guarda de inmediato: no hace falta pulsar "Guardar nota".
- El agua se guarda junto con el resto de los campos del formulario tal como estén en ese momento (sueño y peso incluidos).

## Open questions

- ¿Debe el clic en un vaso guardar sólo `water` en vez de todo el registro? `TBD (owner: TBD)`
- ¿Debe la app avisar si `save_data()` falla? Hoy sólo escribe por stderr. `TBD (owner: TBD)`
