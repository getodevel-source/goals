---
title: Notificaciones — modelo de datos
owner: TBD
sources:
  - domain.blood
  - main.blood
  - app/main.blood
verified: 74c49c4
status: current
---

# Data model

Tres estructuras en `AppData` (`domain.blood`): `notifications` (bandeja), `sent` (claves de dedupe) y `notify` (`NotifySettings`).

## `Notification`

| Campo | Tipo | Significado |
|---|---|---|
| `id` | `u64` | `next_id` al crear (`push_notification`) |
| `kind` | `str` | `daily`, `event`, `reset`, `achievement` o `test` |
| `title` | `str` | Título mostrado en la bandeja y en el toast |
| `body` | `str` | Texto del aviso |
| `at` | `str` | `"YYYY-MM-DD HH:MM"` local (o `"ahora"` si la fecha no se pudo leer) |
| `route` | `str` | Pantalla sugerida (`hoy`, `notifs`, …) |
| `read` | `bool` | `false` al crear; `notification_read(id)` lo pasa a `true` (`id: 0` = todas) |

Reglas: `push_notification` recorta la bandeja a **60** avisos (descarta los más viejos); `notifications_newest` los ordena por `id` descendente; `unread_count` cuenta los `read == false`.

## `NotifySettings` (`AppData.notify`)

| Campo | Tipo | Default | Efecto |
|---|---|---|---|
| `daily_enabled` | `bool` | `true` | Habilita el recordatorio diario |
| `daily_time` | `str` | `"09:00"` | Hora local del recordatorio diario; la API la valida con `hhmm_minutes` |
| `events_enabled` | `bool` | `true` | Habilita el aviso de eventos próximos |
| `events_lead` | `u64` | `30` | Minutos de anticipación; máximo 240 |
| `reset_enabled` | `bool` | `true` | Aviso de cierre de mes el último día desde las 18:00 (1080 minutos) |
| `achievements_enabled` | `bool` | `true` | Avisos de logros (`habit_toggle`, `milestone_toggle`) |
| `system_toasts` | `bool` | `true` | Dispara toasts nativos de Windows además de la bandeja |

## `sent` (dedupe)

Claves emitidas, `Vec<str>`, recortada a **200** en `check_due`:

| Clave | Lo emite |
|---|---|
| `daily:<YYYY-MM-DD>` | recordatorio diario |
| `event:<id>:<YYYY-MM-DD>` | aviso de evento próximo |
| `reset:<YYYY-MM>` | cierre de mes |
| `allhabits:<YYYY-MM-DD>` | logro «¡Día completo!» |
| `firsthabit:<YYYY-MM-DD>` | logro «Primer paso del día» |

Los avisos de `achievement` de hito no llevan clave: se emiten una vez porque el hito queda `done: true`.

## Reglas observadas en código

- `check_due(d, today, hm)` es puro sobre `AppData` (mutación del struct) y devuelve las notificaciones nuevas; quien lo llama decide si persiste y si dispara toasts.
- Un aviso con clave ya presente en `sent` no se vuelve a emitir (`already_sent`).
- `notification_read(id)` con `id == 0` marca todas; `notification_clear` vacía `notifications` pero **no** limpia `sent` (los recordatorios ya emitidos no se repiten).
- La app guarda el estado de la pantalla (por ejemplo el texto de un aviso) sólo en su `Model`; nada de eso se persiste.

## Open questions

- ¿Debe `notification_clear` limpiar también `sent` para permitir repetir recordatorios? `TBD (owner: TBD)`
- ¿Deben los topes (60 avisos, 200 claves) ser configurables? `TBD (owner: TBD)`
- ¿Debe `at` guardarse en UTC en vez de hora local? `TBD (owner: TBD)`
