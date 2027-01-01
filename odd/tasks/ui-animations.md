# UI motion — auditoría de animaciones por pantalla y función

Objective: llevar la UI nativa de Goals (PoraUI sobre `pkg/ui`) de "estática y correcta" a "viva y detallada": animaciones donde aporten (sidebar, cambio de página, números, progreso, listas, formularios, selección), respetando `MotionPref` (Full/Reduced/Instant) y renders headless deterministas.
Branch: `feat/ui-motion` · Delivery: `ask-on-risk` · Checks: `blood check`, `blood lint`, `blood test`, renders headless por pantalla.

## Specs

- **S1** — "esto debe ser un piso , ahora hay que detallar y evolucionar lo que ya tenemos": la UI actual es la base; las animaciones se agregan sin rediseñar layout ni romper paridad funcional.
- **S2** — "meter animaciones en muchos mas sitios , en todos donde quepan , sidebar cambio entre paginas , cuando cambian los numeros y muchas mas animaciones": cubrir shell (sidebar + transición de páginas), números, progreso, gráficos, listas, formularios, selección y estados de guardado.
- **S3** — "auditemos en las paginas cuales debemos integrar para cada funcion": cada animación de este documento está mapeada a una pantalla/función concreta y a una primitiva existente de `pkg/ui`/PoraUI.
- **S4** — Accesibilidad y determinismo: respetar `ui.MotionPref` (los springs/transitions ya lo hacen; los `Drift` de canvas se condicionan a `v.springs.pref == .Full`), no animar en `--headless-render` (capturas estables) y no bloquear input/foco.
- **S5** — Sin dependencias nuevas salvo `motion` directa en `package.blood` si se usan tokens en `app/main.blood` (ya está en `package.lock` como dep transitiva de PoraUI).

## Primitivas disponibles (ya en el stack)

- **Estilo reactivo**: `ui.Style { animate: true }` (FLIP X/Y + transiciones de estilo), `transition: .Curve(motion.TOKEN)`, `fade_enter`, `fade_exit`, `enter_dy`, `scale`, `opacity`, `shadow_*`, `bg`, `border`; `v.spring_size()` para alto/ancho fijo; `v.spring(name, target, token)` para valores en `draw` (devuelve el valor actual del spring; se puede usar para interpolar números y tamaños).
- **Comandos**: `ui.app.Cmds.animate(key, prop, to, token)` (`ui.Prop`: `X`, `Y`, `Alpha`, `Scale`, `Width`, `Height`, `Radius`, `Rotation`, colores, etc.) y `cmds.after(delay, msg)` para secuencias.
- **Tokens** (`motion.*`): `INSTANT`, `SNAP` (0.25s, controles), `SETTLE` (0.3s, cambio de estado), `REFLOW` (0.4s, layout), `GLIDE` (0.28s, superficies grandes), `MORPH` (0.3s, con rebote), `POP` (0.25s, confirmaciones), `DRIFT` (0.85s, reveals), `SWIFT` (0.2s, superficies chicas), `LEAD`/`TRAIL` (indicadores), `CAMERA` (1.2s, no usar en UI).
- **Odometer**: `ui.kit.rolling_number` + `motion.Odometer` (ruedas de dígitos con física); alternativa liviana: `v.spring` + formateo del número (count-up).
- **Canvas**: `ui.canvas.Drift` (`Spin`, `Breathe`, `Slide`, `Fill`) para spinners/skeletons; condicionar a `v.springs.pref == .Full`.
- **Ya animado por PoraUI** (no duplicar): botones (`scale` en press con `SNAP`), checkbox/switch/radio (thumb/check con `SWIFT`), `progress_bar` y `progress_circle` (spring `SETTLE` sobre `amount`), tabs (indicador con `SWIFT`), disclosure/accordion, charts (`animate: true` por defecto: entrada + morph entre datos), overlays/popovers/drawers/toasts (fade + spring), avatar/empty states.
- **Falta agregar dep directa** `motion` en `package.blood` para nombrar `motion.SETTLE`, etc. en `app/main.blood` (o exponer helpers en un módulo `ui` local).

## Estado actual (lo que hoy no se mueve)

- `draw()` hace `match s.screen` directo: el cambio de pantalla es un corte seco; el header cambia de texto sin transición.
- Sidebar (`nav_item`): la barra activa y el fondo del pill aparecen/desaparecen por `if active`; sin slide del indicador ni transición de color/hover.
- Números: todos los valores son strings estáticos (`stat_card`, chips de racha/puntos/nivel, `ring_pct`, `hero-title`, montos de Money, mini stats, promedios de Health, rachas de Hábitos, `me-sub` del sidebar).
- Progreso propio: `tone_bar` (Money categorías/ahorro), `habit_cell` (matriz Hábitos), `health_cup` (vasos), barras de sueño (Health) y `ring_pct` (el arco sí anima, el número no).
- Charts: el `bar_chart` de Hoy tiene `animate: false` (se apagó la animación nativa de PoraUI).
- Formularios inline: `cal_form`, `hab_form`, `vis_form`, `mny_form`, `sav_form`, PIN row y chip de `cfg_msg` aparecen/desaparecen sin transición.
- Listas: metas/hitos, hábitos, eventos, próximos, movimientos, categorías, vision tiles y notificaciones montan/desmontan sin entrada/salida.
- Selección custom: celdas de calendario, mood rows (Reset/Health), swatches de color/acento/tono, chips de color de evento — el estado activo salta sin spring.
- Tema/acento: `make_theme` cambia colores de golpe (sin transición de superficies/textos).
- Sin toast/feedback animado al guardar (solo texto `cfg_msg`/`he_saved_hm`).

## Auditoría por pantalla / función

Prioridad: **P0** = pedido explícito + alto impacto percibido; **P1** = alto valor, bajo riesgo; **P2** = pulido.

### Shell global (todas las pantallas)

| Función / elemento | Animación propuesta | Cómo | Prio |
|---|---|---|---|
| Sidebar: ítem activo | Indicador deslizante vertical (pill/barra) entre ítems; icono y label con cambio de color suave | Un solo indicador posicionado por `v.spring("nav-y", target_y, motion.SETTLE)` (o `Shared`/`Prop.Y`+`Height` vía `Cmds.animate`), estilo pill con `animate: true`; hover con `hover_bg` + `transition: .Curve(motion.SWIFT.enter)` | P0 |
| Sidebar: hover/press ítems | Escala sutil 0.98–1.0 en press y fondo hover con transición | `ui.Style { scale: if pressed { 0.98 } else { 1.0 }, animate: true }` + `transition: .Curve(motion.SNAP)` | P1 |
| Sidebar: avatar/perfil | Pulso al cambiar nivel/puntos; avatar con `animate: true` | `v.spring` en puntos/nivel + `scale`/`opacity` con `POP` | P2 |
| Cambio de pantalla | Fade + slide vertical corto (8–12 px) del contenido; header con crossfade; salida rápida y entrada con `GLIDE` | Wrapper por pantalla con `key` por `Screen`, `fade_enter`/`fade_exit` + `enter_dy` + `transition: .Curve(motion.GLIDE)`; o `Cmds.animate` `.Alpha`/`.Y` al cambiar `Msg.Nav` | P0 |
| Header (título/kicker/sub) | Crossfade al cambiar de pantalla; chips de racha/puntos/nivel con pop al actualizarse | `fade_enter`/`fade_exit` con key por pantalla; chips con `v.spring` escala o `POP` | P1 |
| Tema claro/oscuro y acento | Transición de colores de superficies/bordes/textos (~200–300 ms) | `animate: true` + `transition: .Curve(motion.SETTLE)` en paneles/glass/textos principales; evitar animar el canvas aurora cuadro a cuadro | P2 |
| Guardado | Pulso del punto verde "Todo guardado" + toast inline breve al guardar | `v.spring` escala/alpha del dot; toast PoraUI o chip temporal con `fade_enter/exit` | P2 |
| Fondo aurora | Deriva muy lenta de halos (opcional, bajo costo) | `Drift.Breathe`/`Slide` en canvas solo si `pref == .Full`; apagado por defecto si afecta FPS | P2 |

### Hoy

| Función / elemento | Animación propuesta | Cómo | Prio |
|---|---|---|---|
| 4 stat cards (Camino, Hábitos, Metas, Palabra) | Count-up al entrar y al cambiar el valor; pop sutil de la card al actualizarse | `stat_card` con `v.spring` numérico + `transition: .Curve(motion.SETTLE)` en `scale`/`opacity` | P0 |
| Hero "X% del camino recorrido" + anillo | Número sincronizado con el arco (hoy el arco anima y el texto no); barra ya anima | `v.spring("hero-pct", pct, motion.SETTLE)` formateado a entero; `ring_pct` usa el mismo valor | P0 |
| Barra de hábitos de hoy | Ya anima (`progress_bar`); agregar transición del contador `X de Y` | count-up con `v.spring` | P1 |
| Lista de hábitos de hoy | Checkbox ya anima; agregar entrada escalonada de filas y pop del chip categoría | `fade_enter` + `enter_dy` por `row_ix` con delay/índice o `transition` | P1 |
| Prioridad de hoy | Cambio de estado "Sin definir" → prioridad con fade/scale; botón Definir con press ya animado | `fade_enter`/`fade_exit` en el bloque; `POP` en el chip | P2 |
| Quick add | Al agregar: limpiar input + aparición de la tarea (si se muestra) y pulso del botón | `POP` en botón/confirmación; `fade_enter` del nuevo ítem | P2 |
| Avance de metas (bar_chart) | **Activar `animate: true`** (entrada y glide entre datos ya implementados por PoraUI) | `poraui.Chart { animate: true }`; verificar headless/reduced | P0 |
| Paneles/cards al entrar a Hoy | Stagger suave (fade + 8px slide) de las secciones stats → hero → mid → bottom | `fade_enter` + `enter_dy` + `transition: .Curve(motion.GLIDE)` con delays por sección | P1 |

### Metas

| Función / elemento | Animación propuesta | Cómo | Prio |
|---|---|---|---|
| Cards de meta | Entrada escalonada; al tocar un hito, pop de la card y count-up del `%` | `fade_enter`/`enter_dy`; chip `%` con `v.spring`/`POP` | P1 |
| Barras de progreso por meta | Ya animan (`progress_bar`); el chip `%` debe acompañar con count-up | `v.spring` sobre `goal_progress` | P1 |
| Hitos (checkbox) | Ya animan (PoraUI `SWIFT`); agregar stagger de entrada | `fade_enter` por fila | P2 |
| Eliminar meta / estado vacío | Salida con `fade_exit`; empty state con fade | `fade_exit` en card; `empty_state` de PoraUI | P2 |

### Calendario

| Función / elemento | Animación propuesta | Cómo | Prio |
|---|---|---|---|
| Cambio de mes (prev/next/Hoy) | Slide direccional del grid (izq/der) + fade; el título del mes con crossfade | `Cmds.animate` `.X`/`.Alpha` o wrapper con `key` por mes + `enter_dy`/`fade_enter`/`fade_exit` + `GLIDE`; dirección según `CalPrev/CalNext` | P0 |
| Selección de día | El borde/fondo seleccionado con spring; el número con pop | Estilo de celda con `animate: true` + `transition: .Curve(motion.SNAP)`; `scale` con `v.spring` en el día seleccionado | P1 |
| Día HOY | Brillo/pulso muy sutil del degradado o del badge HOY | `v.spring` sobre `opacity`/`shadow_alpha` con `SETTLE` (sin loop infinito) | P2 |
| Formulario "Nuevo evento" | Reveal con altura+fade (no aparece de golpe); colores con selección spring | `v.spring_size()` + `fade_enter` + `transition: .Curve(motion.SWIFT)`; color pick con `scale`/`border_w` spring | P1 |
| Lista de eventos del día / Próximos | Entrada/salida animada; al agregar evento, pop del nuevo row | `fade_enter`/`fade_exit` por row key; stagger por índice | P1 |
| Borrar evento | Fade/colapso de la fila antes de desaparecer | `fade_exit` + `v.spring_size()` (o `cmds.after` para confirmar) | P2 |
| Dots de eventos en celdas | Aparición con scale al cambiar de mes/agregar evento | `v.spring`/`fade_enter` | P2 |

### Hábitos

| Función / elemento | Animación propuesta | Cómo | Prio |
|---|---|---|---|
| Toggle Hoy/Semana | Indicador deslizante + crossfade de columnas (los botones ya cambian variante) | Reutilizar patrón `poraui.tabs`/indicador spring (`LEAD`/`TRAIL`) o `animate: true` en botones; grid con `fade_enter`/`fade_exit` | P1 |
| Celda de hábito (`habit_cell`) | Pop/scale al marcar/desmarcar + check con fade/scale; la matriz ya no salta seca | `scale` con `v.spring` (`POP`), `bg`/`border` con `transition: .Curve(motion.SWIFT)`, check con `fade_enter` | P0 |
| Fila de hábito | Stagger de entrada; racha con count-up al cambiar | `fade_enter` + `enter_dy`; `v.spring` en la racha | P1 |
| Nuevo hábito (form) | Reveal animado (altura + fade) y colapso al guardar/cancelar | `v.spring_size()` + `fade_enter`/`fade_exit` + `SWIFT` | P1 |
| Chips superiores (completados hoy / semana) | Count-up del `X de Y` y pop al cambiar | `v.spring` + `POP` | P2 |

### Reset

| Función / elemento | Animación propuesta | Cómo | Prio |
|---|---|---|---|
| 3 prompt cards + ánimo/diario | Entrada escalonada (fade + slide) al abrir la pantalla | `fade_enter` + `enter_dy` + `GLIDE` por sección | P1 |
| Filas de ánimo (`mood_row`) | Selección con spring: borde/fondo + check con pop | Estilo `animate: true` + `transition: .Curve(motion.SWIFT)`; check con `scale` spring `POP` | P1 |
| Mini stats | Count-up de eventos/marcas/metas del mes | `v.spring` numérico | P1 |
| Guardar reset | Confirmación visual (chip/badge con fade+pop, pulso del botón) | `POP` en botón + chip `fade_enter`; opcional toast | P2 |
| Textareas | Focus ring ya de PoraUI; sin cambios | — | — |

### Visión

| Función / elemento | Animación propuesta | Cómo | Prio |
|---|---|---|---|
| Grid de vision tiles | Entrada escalonada con fade+scale (0.96→1); hover lift (scale 1.02 + sombra) | `fade_enter` + `enter_dy` + `transition: .Curve(motion.SETTLE)`; `scale` con `v.spring` en hover (o `hover_*` + `animate: true`) | P1 |
| Agregar pieza | La nueva tile aparece con `POP`; formulario con reveal (altura+fade) | `fade_enter` + `scale` spring; `v.spring_size()` en el form | P1 |
| Borrar pieza | Salida con fade/scale antes de desaparecer | `fade_exit` + `transition: .Curve(motion.SWIFT.exit)` | P1 |
| Swatches de tono | Check/scale spring al seleccionar | `scale` + `border_w` con `animate: true` | P1 |
| Estado vacío | Fade + leve slide del mensaje | `fade_enter` + `enter_dy` | P2 |

### Money

| Función / elemento | Animación propuesta | Cómo | Prio |
|---|---|---|---|
| Stats Ingresos/Gastos/Ahorro | Count-up de montos formateados (`money_ar` sobre valor interpolado) | `v.spring` sobre el monto + formateo en `draw` | P0 |
| Barras por categoría (`tone_bar`) | Ancho animado (spring) al entrar y al cambiar datos | `v.spring("bar-${key}", frac, motion.SETTLE)` * track (o `v.spring_size`); mantener el mínimo de 6px | P1 |
| Barra y monto de ahorro | Ancho spring + count-up del monto y del `%`/faltante | Igual que arriba; `v.spring` para `saved`/`sav_pct` | P1 |
| Lista de movimientos | Entrada escalonada; nuevo movimiento con pop; borrar con fade_exit | `fade_enter`/`fade_exit` por `tx-${id}`; stagger por índice | P1 |
| Formulario Movimiento | Reveal altura+fade; botones Ingreso/Gasto con indicador/transición | `v.spring_size()` + `fade_enter`; `transition: .Curve(motion.SWIFT)` en botones | P1 |
| Formulario meta de ahorro | Reveal animado (hoy aparece de golpe) | `v.spring_size()` + `fade_enter` | P2 |
| Monto grande de ahorro | Count-up al cambiar | `v.spring` | P2 |

### Health

| Función / elemento | Animación propuesta | Cómo | Prio |
|---|---|---|---|
| Stats Agua/Sueño/Ánimo/Peso | Count-up del agua (`X / 8`), promedio de sueño, peso; pop al guardar | `v.spring` numérico; `POP` en card al cambiar | P0 |
| Vasos de agua (`health_cup`) | Llenado con pop/spring (escala + color + dot); el vaso nuevo "late" | `scale` con `v.spring` (`POP`), `bg`/`border` con `animate: true` + `SWIFT`; dot con scale | P0 |
| Gráfico de sueño (barras custom) | Barras crecen con spring al entrar y al cambiar de semana/datos | `v.spring("sleep-${i}", hpx, motion.REFLOW)` o `v.spring_size()` | P1 |
| Filas de ánimo | Igual que Reset: selección spring + check pop | `animate: true` + `transition: .Curve(motion.SWIFT)` | P1 |
| Guardar registro / nota | Pulso del botón y aparición del `Guardado hoy a las ...` con fade | `POP` + `fade_enter` en `note-meta` | P2 |
| Campos peso/sueño | Sin cambios (focus de PoraUI) | — | — |

### Configuración

| Función / elemento | Animación propuesta | Cómo | Prio |
|---|---|---|---|
| Switches | Ya animan (PoraUI `SWIFT`); agregar transición de fila/separadores si cambia el layout (PIN row) | `fade_enter`/`v.spring_size()` en `pin-row` | P1 |
| Avatar/perfil | Inicial con pop al guardar; `cfg_msg` con fade+slide (hoy aparece seco) | `v.spring` escala; `fade_enter`/`fade_exit` en chip de mensaje | P1 |
| Swatches de acento | Anillo/selección con spring + escala del punto | `scale`/`border_w` con `animate: true` + `transition: .Curve(motion.SWIFT)` | P1 |
| Cambio de tema/acento | Transición de colores en toda la app (ver Shell) | `animate: true` en superficies; opcional `cmds.animate` global | P2 |
| Estado de actualización | Crossfade entre "Sin comprobar" / "Nueva versión" / "Al día" / error; spinner mientras busca | `fade_enter` con key por estado; `poraui.spinner` durante la búsqueda | P1 |
| Card API por Tailscale | Botón Copiar/Probar con feedback animado (chip de éxito/error) | `fade_enter` + `POP`; copiar link muestra chip temporal | P2 |
| Exportar/Importar | Feedback animado (chip) al terminar; opcional pulso | `fade_enter` + `POP` | P2 |

### Notificaciones

| Función / elemento | Animación propuesta | Cómo | Prio |
|---|---|---|---|
| Bandeja: filas | Entrada escalonada al abrir; al marcar leída, transición de fondo/borde/dot y el dot desaparece con scale/fade | `fade_enter` por `row_ix`; `animate: true` + `transition: .Curve(motion.SWIFT)`; dot con `v.spring` scale/alpha | P1 |
| Limpiar bandeja | Salida con fade de las filas y aparición del empty state con fade | `fade_exit` + empty `fade_enter` | P2 |
| Contador "X sin leer" / total | Count-up + pop al cambiar | `v.spring` + `POP` | P1 |
| Probar notificación | La nueva fila entra con pop y el chip de unread pulsa | `fade_enter`/`POP` | P2 |
| Switches de recordatorios | Ya animan (PoraUI) | — | — |

## Patrones transversales a implementar

1. **Helper de números animados** en `app/main.blood`:
   - `spring_i64(v, key, value, token) -> i64`, `spring_f32(v, key, value, token) -> f32`, `spring_money(v, key, value, token) -> str` (formatea `money_ar(round(spring))`).
   - Usar `v.spring(name, target.to_f32(), token)`; `key` único por elemento; en headless devolver el valor final (ver S4).
2. **Reveal de secciones/listas**: estilo común `ui.Style { fade_enter: true, enter_dy: 8.0, transition: .Curve(motion.GLIDE) }` en wrappers con key estable; para salidas `fade_exit: true`; stagger con `delay` por índice solo si no retrasa la interacción (máx ~40 ms por fila, tope 6 filas).
3. **Reveal de formularios inline**: `v.spring_size()` en el contenedor + `fade_enter`/`fade_exit` + `transition: .Curve(motion.SWIFT)`; no bloquear el foco del input (enfocar al abrir).
4. **Selección**: unificar `mood_row`, `accent_swatch`, `color_pick`, `vis_tone_pick`, celdas de calendario y `habit_cell` con `animate: true` + `transition: .Curve(motion.SWIFT)` y escala `v.spring` (`POP`/`SNAP`) para el check/dot activo.
5. **Page transition**: envolver el `match s.screen` en un contenedor con key por pantalla; el header y el contenido usan `fade_enter`/`fade_exit` + `enter_dy` (dirección según índice de pantalla en el sidebar si se quiere slide lateral).
6. **Headless / reduced**: en `--headless-render`, forzar valores finales (sin springs en 0) y `animate:false` en charts; con `MotionPref.Instant`/`Reduced` los springs/transitions de `ui` ya colapsan; los `Drift` de canvas solo con `pref == .Full`.

## Tasks propuestas

- T1 | S2,S4 | Shell: sidebar activo deslizante + hover/press + page transition + header crossfade | P0 | **done** — indicador canvas con `v.spring("nav-y", ...)` (SETTLE) + `nav-vis` (fade en Notifs), pill hover con `transition: .Curve(motion.SWIFT.enter)`, página y header con `fade_enter`/`fade_exit` + `enter_dy` + `motion.GLIDE.enter`; `Model.nav_last` recuerda el último ítem.
- T2 | S2 | Números animados (helper + stat cards Hoy/Money/Health, chips, ring, `%` de metas, rachas, mini stats, sidebar) | P0 | **done** — helpers `anim_u64/anim_i64/anim_f64` con `v.spring(..., motion.SETTLE)`; aplicados en Hoy (stats, hero, ring, hábitos, header chips, sidebar), Metas (`%`), Hábitos (contador y rachas), Reset (mini stats), Money (stats, tx count, ahorro, categorías), Health (agua/sueño/peso/caption) y Notificaciones (contadores). En el primer render cada spring arranca en el valor final; anima al cambiar el dato.
- T3 | S2 | Progreso y charts: `tone_bar` spring, `habit_cell` pop, vasos Health, barras de sueño, `animate: true` en `bar_chart` de Hoy | P0/P1 | **done** - `tone_bar` usa `v.spring("${key}-frac", ...)` (categorías Money y ahorro); `habit_cell` escala con `v.spring(..., motion.POP)` y `animate/transition POP`; `health_cup` pop con spring; barras de sueño con `v.spring("sleep-bar-i", ...)` + etiquetas de valor; `bar_chart` de Hoy con `animate: !s.headless` (valores finales en headless).
- T4 | S2 | Formularios inline + listas: reveals, entradas/salidas y stagger en Metas, Calendario, Hábitos, Visión, Money, Notifs | P1 | **done** - paneles de formulario con `poraui.field_error` y campos `invalid`; listas de tareas/hitos/eventos/movimientos/notificaciones con `fade_enter`/`enter_dy` + `transition GLIDE`; toasts con `fade_enter`/`enter_dy` + `SWIFT`; diálogo de confirmación con `poraui.alert_dialog` (MORPH/SETTLE + backdrop).
- T5 | S2 | Selección y feedback: mood rows, swatches, celdas de calendario, `cfg_msg`, guardados, estado de actualización | P1 | **done** - `mood_row`/`health_mood_row` con `animate: true` + `SWIFT` y `describe(CHECKED)`; swatches con `SELECTED` y check; celdas de hábitos con pop y futuros atenuados; `cfg_msg` con color de error/éxito; toasts de guardado/error + estado real de guardado en sidebar (`save_err`/`save_hm`) y acción Deshacer.
- T6 | S2,S4 | Pulido: tema/acento con transición, aurora opcional, auditoría headless/reduced motion, renders por pantalla | P2 | **parcial** - paneles/sidebar con `animate: true` (interpolación al cambiar tema/acento), tema oscuro persistido en `data/ui_dark`, 20 renders claro/oscuro; la aurora animada con `Drift` y la matriz de tamaños/DPI quedan como límite conocido (no se anima el fondo para no comprometer FPS en `Full`).

## Log

- L1: pedido del usuario (verbatim): "okay busquemos huecos o contradicicones en el codigo/documentacion . no deberia arrancar de 0 ? . me gusta la ui , pero esto debe ser un piso , ahora hay que detallar y evolucionar lo que ya tenemos y no un paso menos importante es meter aniamciones en muchos mas sitios , en todos donde quepan , sidebar cambio entre paginas , cuando cambian los numeros y muchas mas animaciones , auditemos en las paginas cuales debemos integrar para cada funcion".
- L2 (auditoría): inventario de primitivas y estado actual relevado sobre `app/main.blood` (0 usos de `v.spring`/`animate: true`/`fade_enter` en la app; `bar_chart` con `animate: false`; PoraUI ya anima botones/checkbox/switch/progress/tabs/charts). Matriz por pantalla agregada arriba.
- L3 (T1+T2 evidence): `package.blood` gana `Dep { name: "motion", source: .Blood }`; `app/main.blood` suma `anim_u64/anim_i64/anim_f64`, `rr_fill` (canvas), `screen_key/nav_index`, `Model.nav_last`, indicador deslizante del sidebar en canvas y wrappers `header-<screen>`/`page-<screen>` con `fade_enter`/`fade_exit`/`enter_dy`. Verificado: `blood check` ok, `blood lint` 0 findings, `blood test` 24/24, builds ok, renders headless de hoy/metas/money/notifs/habitos con indicador en el ítem correcto (oculto en Notificaciones) y números en su valor final.
- L4 (v0.5.0, T3–T6): `tone_bar`/`habit_cell`/`health_cup`/barras de sueño con springs, chart de Hoy animado salvo headless, formularios/listas con reveals, selección con `animate: true` + checks, paneles/sidebar con interpolación de tema, toasts slide+fade y diálogo modal PoraUI. Verificado: `blood check` ok, `blood lint` 0 findings, `blood test` 28/28, 20 renders claro/oscuro en `app/screenshots/`.
