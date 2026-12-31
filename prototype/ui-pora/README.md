# Goals UI con PoraUI — pantalla "Hoy" 100% Blood (ecosistema)

Prototipo de UI nativa de Blood para Goals usando **[PoraUI](https://github.com/Porabuild/PoraUI)** (ex BloodHeroUI, v0.4.0) sobre `pkg/ui`: ventana GPU de Windows, sin webview, sin servidor HTTP y sin HTML/CSS/JS. Mismos structs y lógica de mutación/persistencia que `main.blood` del proyecto real.

La pantalla **Hoy** está rehecha contra el frame Doop **`Hoy — Desktop 1440`** (ventana **1440×988**, tema claro con acento Violet y variante oscura con los tokens dark del canvas): fondo aurora, sidebar glass de 248 px, header con saludo display + chips, 4 stat cards, hero "Tu camino este mes" con anillo, fila Prioridad/Agregar rápido, Hábitos de hoy y gráfico de avance de metas.

![Hoy](screenshots/hoy.png)

| Hoy (tema oscuro) | Metas |
|---|---|
| ![Hoy oscuro](screenshots/hoy-oscuro.png) | ![Metas](screenshots/metas.png) |

## Componentes del ecosistema usados

- `poraui.theme.ThemeDocument.from_theme(...).resolve()` — tema PoraUI con los tokens Doop (claro y oscuro): colores `ink/ink-2/ink-3`, `accent`, `emerald`, `gold`, `rose`, superficies, bordes, radios y escala tipográfica.
- `poraui.card` (con `level: .Transparent` sobre una superficie glass propia), `card_title`, `card_description`.
- `poraui.heading`, `poraui.text`, `poraui.description`.
- `poraui.button` (Primary, Outline), `poraui.chip` (colores semánticos + ícono), `poraui.avatar`, `poraui.separator`.
- `poraui.checkbox` — hábitos de hoy y hitos de metas (18 px, radio circular vía `t.radius`).
- `poraui.input` — campo "Agregar rápido" controlado por estado (pill de 42 pt).
- `poraui.progress_bar` y `poraui.progress_circle` — barra del hero, barra de hábitos y anillo del 42 % (con disco interior glass y leyenda "DEL AÑO" compuestos en Blood).
- `poraui.bar_chart` + `ChartData`/`ChartSeries`/`ChartState` — avance real por meta (sin ejes ni grilla, con valores).
- `poraui.theme.IconName` (`pora_icon`) — Lucide: `Sparkles`, `House`, `CalendarDays`, `Target`, `CircleCheck`, `Moon`, `Sun`, `Image`, `Wallet`, `Heart`, `SlidersHorizontal`, `Bell`, `Flag`, `Pencil`, `Plus`, `Flame`, `Star`, `Clock`.

## Helpers Blood (lo que PoraUI no trae)

- **Fondo aurora**: 2 canvases con triángulos Gouraud (`ui.canvas.Ctx.tri`): gradiente diagonal de 3 paradas (#E4D9F7 → #F7E9F2 → #DFEEE3 y sus equivalentes dark), 3 halos radiales aproximados con fans (blanco, dorado, violeta), sol cálido y las 3 sierras Bezier translúcidas del SVG del frame. Sin `backdrop-filter`: los halos son degradados radiales aproximados, no blur real.
- **Tarjeta glass** (`panel`): rect con fill translúcido (cards al 66 % blanco en claro / `--glass-strong` dark; sidebar `--glass` al 58 %), borde `--glass-border` 1 pt, radio 32 y sombra `0 18 44` (~`0 18px 44px rgba(33,21,70,.12)`); el contenido va dentro de un `poraui.card` transparente. La aurora se transparenta y el contraste medido queda AA: `ink-3` ≥ 5.3:1 en claro y ≥ 5.6:1 en oscuro sobre las tarjetas.
- **Stat card**, **nav item** con barra violeta activa + ícono Lucide + pill glass, **chip con punto** de color, **botón de ícono glass**, **anillo con leyenda**, mark de marca con gradiente accent→accent-2.
- **Fuentes de display**: registro de `FACE_USER` con `Runner.font` usando `C:/Windows/Fonts/georgia.ttf` y `C:/Windows/Fonts/georgiai.ttf` (itálica real).

## Qué hace

- **Hoy**: sidebar con las 9 secciones y estado "Todo guardado", header con fecha (día/mes calculados de la fecha local), saludo "Buenas tardes, Camila" (serif display + itálica), subtítulo con palabra del año y marcas restantes, chips de racha/puntos/nivel (calculados de `habit_logs` + hitos), botones de notificaciones y tema; 4 stat cards; hero con barra y anillo; Prioridad de hoy (botón Definir prioridad); Agregar rápido (input + botón); Hábitos de hoy con checkboxes y chips de categoría; barras de avance de metas derivadas de los hitos reales.
- **Metas**: tarjetas por meta con chips, barra de progreso e hitos como checkboxes.
- **Placeholders**: el resto de las secciones mantiene la pantalla "en construcción".
- **Tema**: botón `Sun`/`Moon` en el header para alternar claro/oscuro (tokens Doop light/dark).
- **Persistencia real**: lee y escribe `data/goals.json` (ruta `<GOALS_PORA_HOME>/data/goals.json`) con `std.json` + `std.sys.Fs.write_atomic`: toggle de hábitos/hitos, tarea nueva, definir prioridad.
- Variables de entorno: `GOALS_PORA_SCREEN=metas|calendario|habitos` y `GOALS_PORA_DARK=1`.

## Probarlo

Opción A — ejecutable (Windows x86-64):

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

Render headless a PNG (ventana 1440×988 lógica, PNG 2880×1976 @2x):

```powershell
.\GoalsPoraUI.exe --headless-render "C:\PROYECTOS\pumpum\prototype\ui-pora\screenshots\hoy.png" --frames 30
$env:GOALS_PORA_DARK='1'; .\GoalsPoraUI.exe --headless-render "...\screenshots\hoy-oscuro.png" --frames 30; Remove-Item Env:\GOALS_PORA_DARK
$env:GOALS_PORA_SCREEN='metas'; .\GoalsPoraUI.exe --headless-render "...\screenshots\metas.png" --frames 30; Remove-Item Env:\GOALS_PORA_SCREEN
```

## Fidelidad vs. frame Doop ("Hoy — Desktop 1440")

Qué **sí** coincide (verificado por píxel contra el render Doop):

- Estructura y medidas: ventana 1440×988, padding 18, sidebar 248, gap 18/12, filas de stats 4×274, hero 177 pt de alto, fila media de dos tarjetas iguales 560 pt, fila inferior 1.3fr/1fr (633/487 pt), margen inferior 18.
- Colores: tokens Doop exactos (fondo aurora, superficies glass, accent #5B42D9 / #A98BFF, emerald, gold, rose, ink/ink-2/ink-3, dark equivalents del canvas).
- Jerarquía: eyebrow uppercase accent-deep ("JUEVES, 31 DE DICIEMBRE", con coma), saludo serif 36 con "Camila" en itálica accent-deep, subtítulo, chips con punto de color, stat cards (ícono + label + valor serif + nota coloreada), hero con kicker/ título serif/ barra/ meta Enero-Metas-Diciembre y anillo de 108 pt con disco interior de 82 pt, mid cards, hábitos con checkboxes circulares + chips, gráfico de barras sin ejes con valores y labels.
- Datos: % del año y marcas restantes derivados de hitos (3/7 → 42 %, faltan 4), hábitos 0 de 5, metas 3, palabra Optimista/2027, chevron de barras 33/50/50 %, racha 5 días, 250 puntos, Nivel 2 (racha y puntos calculados de `habit_logs`/hitos).
- Sombras: `shadow_blur/dy/alpha` de `ui.Style` reproducen la sombra `0 18px 44px rgba(33,21,70,.12)` y la de los chips/botones de ícono.

Qué **difiere** y por qué:

- **Glass blur**: `pkg/ui` en Windows no expone blur de fondo (frost es solo macOS); las tarjetas usan fill translúcido + borde blanco + sombra. La aurora se ve a través, pero sin desenfoque.
- **Tipografías**: `web/assets/fonts/*.woff2` (Poppins/Fraunces) no las puede cargar DirectWrite (solo `.ttf/.otf/.ttc` por `Window.font`), así que el display usa **Georgia** + **Georgia Italic** (serif de sistema con itálica real: "Camila" sí va en itálica) y la UI usa la sans del sistema (Segoe UI Variable, vía los slots `FACE_*` de PoraUI). La UI no es Poppins; el display no es Fraunces. Letra-spacing del eyebrow (`0.1em`) no se aplica (no hay tracking en Windows).
- **Halos y sol**: sin blur real, se aproximan con degradados radiales Gouraud (fans de 10/18 triángulos). El sol reproduce el `radial-gradient(circle at 40% 38%, #FFE7BA 0%, #FFB854 56%, transparent 72%)` con caída a transparente (sin borde duro) a opacity 0.8 en claro; en oscuro baja a ~0.30/0.22; los halos dark son violeta/dorado de baja alpha (`halo1` violeta `0x9D75FF14` en vez de blanco, `halo2` dorado `0xFFB8540D`, `halo3` violeta `0x9D75FF1A`) para que el sector superior derecho muestre solo brillos suaves sobre la aurora oscura, sin disco gris ni borde visible. La caída es lineal, no gaussiana.
- **Sierras**: se dibujan como polígonos triangulados bajo las curvas Bezier exactas del SVG, con antialiasing solo en el borde superior (`TRI_SHARP_*` en bordes internos para evitar costuras).
- **Gradientes de barras**: `poraui.progress_bar` y `poraui.bar_chart` solo aceptan un color de rol sólido, así que las barras quedan planas (accent / emerald); el frame Doop usa `linear-gradient(90deg, accent, accent-2)` en la barra del hero y `linear-gradient(180deg, accent-2, accent)` + sombra violeta en las barras del gráfico. No se peleó contra el componente: queda como gap documentado. El logo de marca sí usa `ui.Gradient` accent→accent-2.
- **Gráfico de metas**: usa `poraui.bar_chart` (mismo alto/valores/labels, sin ejes ni grilla) pero barras sólidas y labels derivados de la primera palabra del título de cada meta ("Correr", "Abrir", "Leer"; el frame muestra "Emprender" para la meta de emprendimiento). Tooltip/crosshair siguen disponibles al pasar el mouse.
- **Botón Outline "Definir prioridad"**: `poraui.button` Outline usa borde `line` (hairline oscuro) en vez del relleno glass blanco con sombra del frame.
- **Checkboxes**: `poraui.checkbox` de 16–18 px circulares (radio theme 14×0.75) vs. círculos de 20 px del frame.
- **Botones de ícono y chips**: el chip con punto y el icon-button glass son helpers Blood (PoraUI chip no tiene slot de punto ni botón glass con sombra custom).

## Qué demuestra y qué falta

Demuestra que con Blood + PoraUI se puede llevar un frame de diseño Doop a una app nativa GPU con persistencia real, tema claro/oscuro y datos vivos, midiendo la fidelidad por comparación de píxeles.

Es un prototipo de pantalla, no la app completa. Faltan las demás pantallas (Calendario, Hábitos semanal, Reset, Vision board, Money, Health, Configuración) — hoy muestran un placeholder —, notificaciones, autostart, PIN, actualizador y el acceso móvil por Tailscale.
