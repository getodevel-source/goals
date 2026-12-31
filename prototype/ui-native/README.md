# Goals UI nativo — prototipo 100% Blood

Prueba de cómo se vería Goals con la UI nativa de Blood (`pkg/ui`): una ventana GPU de Windows, sin navegador, sin servidor HTTP y sin HTML/CSS/JS. Todo el código es Blood (`main.blood`, ~520 líneas) y usa los mismos structs y la misma lógica de mutación que `main.blood` del proyecto real.

![Hoy](screenshots/hoy.png)

| Metas | Prioridad agregada |
|---|---|
| ![Metas](screenshots/metas.png) | ![Hoy con prioridad](screenshots/hoy-prioridad.png) |

## Qué hace el prototipo

- Ventana nativa de 1280×860 con sidebar (Hoy / Metas), header con saludo, palabra del año, fecha y pills de racha/puntos/nivel.
- Tarjeta "Tu camino este mes" con barra de progreso, "Prioridad de hoy", "Agregar rápido" (campo de texto nativo con `ui.TextField`) y "Hábitos de hoy" con toggles.
- Pantalla **Metas** con progreso e hitos de cada meta.
- **Persistencia real**: lee y escribe `data/goals.json` con `std.json` + `std.sys.Fs.write_atomic` (misma lógica que la app). Los clics en hábitos y las tareas nuevas se guardan.
- Paleta de Goals (Summit Violet `#5B42D9`, Electric Lilac `#9D75FF`, Goal Emerald `#34A853`, Snow Cream `#F7F5FC`, tinta `#211546`).

## Probarlo

Opción A — ejecutable ya compilado (Windows x86-64):

```powershell
cd prototype\ui-native
.\GoalsUI.exe
```

Opción B — compilarlo vos mismo (Blood 0.0.28 + LLVM en el PATH):

```powershell
cd prototype\ui-native
blood pkg lock
blood check
blood build goals_ui.main -o .\GoalsUI.exe
.\GoalsUI.exe
```

El ejecutable busca los datos en `data/goals.json` dentro de la carpeta actual (o en `%GOALS_UI_HOME%` si está definida). Se incluye una copia de los datos de ejemplo.

## Qué demuestra y qué falta

Demuestra que el enfoque es viable hoy en Windows: ventana nativa, layout, tipografía, tarjetas con sombra, colores de marca, botones, campos de texto, scroll, navegación entre pantallas y persistencia JSON, todo en Blood y en un binario de ~1,7 MB.

Es un prototipo, no la app completa. Faltan:

- Las otras 7 pantallas (Calendario, Hábitos semanal, Reset, Vision board, Money, Health, Configuración) y sus formularios.
- Fuentes Poppins/Fraunces propias (hoy usa la fuente del sistema; `ui` permite registrar fuentes).
- Glassmorphism real: `ui` no tiene backdrop-filter; se imita con fondos semitransparentes, bordes y sombras.
- Notificaciones del sistema, autostart, PIN, actualizador y el acceso móvil por Tailscale (`ui.web` o el server HTTP actual como companion).
- Pulido de Windows experimental de `ui` (DPI, atajos, foco, accesibilidad).

## Notas técnicas

- `ui.run` abre la ventana con tema oscuro; el prototipo pinta su propio fondo claro con un `stack` + `rect` a pantalla completa.
- El estado es un struct grande no-`Copy` (`Model` con `AppData` y `Vec`), soportado por `ui.run`; `draw` recibe `Model` por préstamo y `on` lo muta.
- El campo de texto usa `ui.TextField` + `ui.FieldSpec` y `View.text_field`; el mensaje lleva `ui.FieldChange`.
- Los `needs` de `draw`/`on` se resuelven con `provide { ui.WindowHost, std.sys.Host }` en `main`.
