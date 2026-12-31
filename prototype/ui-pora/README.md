# Goals UI con PoraUI — pantalla de prueba 100% Blood (ecosistema)

Segunda prueba de cómo se vería Goals con **UI nativa de Blood**, ahora usando **[PoraUI](https://github.com/Porabuild/PoraUI)** (ex BloodHeroUI, v0.4.0): el sistema de componentes nativo de la comunidad para Blood 0.0.28 sobre `pkg/ui` — 82 componentes, cientos de íconos Lucide y temas con presets (acá usamos **Light + Violet** y **Dark + Violet**).

Ventana GPU nativa de Windows, sin navegador, sin servidor HTTP y sin HTML/CSS/JS. Mismos structs y lógica de mutación que `main.blood` del proyecto real.

![Hoy](screenshots/hoy.png)

| Metas | Hoy (tema oscuro) |
|---|---|
| ![Metas](screenshots/metas.png) | ![Hoy oscuro](screenshots/hoy-oscuro.png) |

## Componentes del ecosistema usados

- `poraui.theme.Theme.skin(.Light/.Dark, .Violet)` — tema claro/oscuro con preset Violet.
- `poraui.page` / `poraui.surface` — fondo y superficies.
- `poraui.card`, `card_title`, `card_description`, `card_content` — tarjetas.
- `poraui.heading` (H1–H4), `poraui.text`, `poraui.description`.
- `poraui.button` (Primary, Outline, Secondary, Ghost; con ícono, `icon_only`, estados hover/focus).
- `poraui.chip` (colores semánticos + ícono), `poraui.avatar`, `poraui.separator`.
- `poraui.checkbox` — hábitos de hoy y hitos de metas.
- `poraui.input` — campo "Agregar rápido" controlado por estado.
- `poraui.progress_bar` y `poraui.progress_circle` — camino del mes y avance de metas.
- `poraui.bar_chart` — gráfico de avance de metas (con tooltip/crosshair y valores).
- `poraui.theme.IconName` — íconos Lucide (`House`, `CalendarDays`, `Target`, `CircleCheck`, `Moon`, `Image`, `Wallet`, `Heart`, `Settings`, `Bell`, `SunMoon`, `Flame`, `Star`, `Plus`, `Pencil`, `Clock`…).

## Qué hace

- **Hoy**: sidebar con las 9 secciones, header con saludo/palabra del año/chips/botones de ícono, 4 tarjetas de stats, hero "Tu camino este mes" con anillo y barra, "Prioridad de hoy" (botón Definir prioridad), "Agregar rápido" (input + botón), "Hábitos de hoy" (checkboxes + chips de categoría) y gráfico de barras con el avance real de las metas.
- **Metas**: tarjetas por meta con chips, barra de progreso e hitos como checkboxes.
- **Tema**: botón con ícono `SunMoon` para alternar claro/oscuro.
- **Persistencia real**: lee y escribe `data/goals.json` con `std.json` + `std.sys.Fs.write_atomic` (toggle de hábitos/hitos, tareas nuevas).
- Variables de entorno para abrir escenas: `GOALS_PORA_SCREEN=metas|calendario|habitos` y `GOALS_PORA_DARK=1`.

## Probarlo

Opción A — ejecutable (Windows x86-64), incluido en el zip de la release:

```powershell
cd prototype\ui-pora
.\GoalsPoraUI.exe
```

Opción B — compilar (Blood 0.0.28 + LLVM en el PATH; descarga PoraUI v0.4.0 desde GitHub):

```powershell
cd prototype\ui-pora
blood pkg lock
blood check
blood build goals_pora.main -o .\GoalsPoraUI.exe
.\GoalsPoraUI.exe
```

## Qué demuestra y qué falta

Demuestra que con el ecosistema de componentes de Blood se puede armar una pantalla de nivel producto: tarjetas, gráficos, íconos, tema claro/oscuro y persistencia, todo en Blood y en un binario de ~2,2 MB.

Es una pantalla de prueba, no la app completa. Faltan las demás pantallas (Calendario, Hábitos semanal, Reset, Vision board, Money, Health, Configuración) — por ahora muestran un placeholder —, notificaciones, autostart, PIN, actualizador y el acceso móvil por Tailscale. El glass con blur se cambia por el estilo sólido de PoraUI (sin backdrop-filter).
