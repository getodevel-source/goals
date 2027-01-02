# UI/UX producción — plan maestro

Objective: llevar la app nativa de Goals (PoraUI sobre `pkg/ui`) de "funciona y se ve prolijo" a **calidad de producción**: sistema de diseño consistente, todas las pantallas y componentes al mismo nivel, estados completos (vacío/carga/error/validación/confirmación/undo), accesibilidad real, responsive, y animaciones en todo lugar donde aporten.
Branch: `feat/ui-ux` (a crear) · Delivery: `ask-on-risk` · Checks: `blood check`, `blood lint`, `blood test`, renders headless claros/oscuros por pantalla y tamaño, tests de interacción con `ui.FakeShell`.

## Specs

- **S1** — "la uui ux esta en un piso , de ahora en mas hay que mejorarlo , hay mucho AI SLOP mucha basura de creacion que la ia creo sin criterio de UI , hay que pulir mas la ui y las animaciones".
- **S2** — "hacer un super plan detallado de que le hace falta a cada pagina a cada componente para que se vea mucho mejor , debemos esforzarnos en cada pagina y componente por igual osea al maximo debemos contemplar todo y sobre todo que necesita y falta".
- **S3** — "ANIMACIOENS DE TODO TIPO SON REQUERIDO AL IGUAL QUE LAS IMPLEMENTACIONES DE UI QUE HARAN VER MEJOR Y MAS PULIDA LA APP".
- **S4** — "ARMA UN PLAN QUE CONTEMPLE TODO PARA UNA APP CON RESPECTOA UI UX QUE IRIA A PRODUCCION".
- **S5** — Sin romper la regla del repo: 100% Blood, sin JS/CSS/HTML/PS1 de aplicación; sin rediseñar identidad (Bleed/PoraUI se mantienen).
- **S6** — Determinismo: `--headless-render` sigue produciendo capturas estables (sin animaciones a mitad de camino) y `MotionPref` (Full/Reduced/Instant) se respeta en todo.
- **S7** — Rendimiento: no empeorar el arranque ni la memoria actuales (UI ~163 MB WS, arranque completo ~3 s); el plan incluye medir y reducir ambos.

## Diagnóstico: de dónde viene el "piso" y el AI slop

Problemas transversales observados en `app/main.blood` (3.2k líneas, un solo archivo) y sus screenshots:

1. **Layout rígido a 1440×988**: anchos mágicos (`952.0`, `584.0`, `432.0`, `380.0`, `532.0`, `428.0`, `320.0`, `248.0`), alturas fijas (`160.0`, `150.0`, `146.0`, `84.0`), sin scroll en el contenido principal y sin comportamiento responsive. En ventanas chicas o con muchos ítems se corta o desborda.
2. **Tokens duplicados y colores sueltos**: `Pal`/`pal_acc` repiten hex (`0xFFFFFFB3`, `0x241E3DFF`, `0x9D75FFFF`, etc.) por pantalla; radios (12/14/16/18/22/24/32), paddings y sombras cambian sin escala; los tokens reales están en `design/tokens/goals.tokens.json` pero la app no los consume.
3. **Componentes propios duplicando PoraUI**: `stat_card`, `dot_chip`, `icon_button`, `round_icon_button`, `cfg_select`, `cfg_switch_row`, `color_pick`, `accent_swatch`, `vis_tone_pick`, `mood_row`, `habit_cell`, `cal_cell`, `tx_row`, `category_row`, `mini_stat`, `tone_bar`, `panel`/`panel_tall` reimplementan cards/chips/buttons/inputs con medidas y estados distintos entre sí (hover, pressed, focus, disabled ausentes o dispares).
4. **Tipografía degradada**: se usa Georgia del sistema (fallback de Fraunces) y la sans del sistema (fallback de Poppins) porque DirectWrite no carga `.woff2`; no se probó cargar TTF. El resultado se aleja del diseño y mezcla pesos/medidas sin escala.
5. **Header equivocado**: `header()` cae en `_ => header_hoy` y **Metas muestra el saludo "Buenas tardes"** en vez de su propio header (bug visible en `metas.png`). Además "Buenas tardes" está hardcodeado (no varía por hora).
6. **Datos falsos / copy viejo**: en Configuración la card de Tailscale muestra siempre **"Conectado · solo visible en tu tailnet"** y chip "Conectado" sin consultar nada. El screenshot `configuracion.png` todavía muestra "Acceso desde el celular / Abrir" (versión 0.3.2) y las capturas están desactualizadas.
7. **Acciones faltantes (UI vs dominio)**: el dominio soporta `goal_add/update/delete`, `milestone_add/delete`, `habit_delete`, `focus_toggle/delete/set`, `transaction_delete` (sí), pero la UI no ofrece:
   - **Hoy**: lista de tareas del día (marcar hecha, borrar, editar, elegir prioridad entre tareas); sólo hay texto de prioridad y quick add.
   - **Metas**: crear/editar/borrar meta, agregar/borrar hitos, filtro por categoría (el README lo promete y no existe).
   - **Hábitos**: editar/borrar hábito.
   - **Money**: navegar meses, editar movimiento, categorías consistentes.
   - **Health**: navegar días/historial.
   - **Reset**: navegar meses/historial.
   - **Notificaciones**: editar hora diaria y anticipación (hoy son texto fijo), filtros, borrar una, marcar no leída.
   - **Calendario**: editar evento, validar hora.
   - **Visión**: editar pieza, reordenar, imagen real (hoy son gradientes).
   - **Configuración**: estado real de Tailscale, validación de perfil/PIN, confirmación de import, selector de idioma que no traduce nada, tema oscuro que no persiste.
8. **Sin estados**: no hay empty states con CTA en Metas/Hábitos/Calendario/Health/Money/Reset; no hay loading/skeleton; no hay error de guardado visible (`let _ = save_data(...)` ignora el resultado en casi todas las mutaciones); no hay confirmación ni undo en borrados; los formularios fallan en silencio (monto inválido, título vacío, año inválido).
9. **Sin feedback global**: no hay toasts, diálogos, tooltips, menús contextuales, badges (la campana no muestra sin leer), barra de estado real ("Todo guardado" es estático), atajos de teclado, ni onboarding para el arranque vacío.
10. **Accesibilidad**: los clickeables custom usan `v.on_click` + `v.describe(ui.READ_ONLY, ...)` (se anuncian como sólo lectura), sin foco de teclado ni focus ring; targets chicos (trash 28–30 px, swatches 18–20 px, celdas 36 px); sin roles de grilla/diálogo/switch; sin trampa de foco en overlays; contraste no auditado en glass claro/oscuro.
11. **Animaciones**: sólo T1/T2 de `odd/tasks/ui-animations.md` están hechas (sidebar deslizante, transición de página/header, count-up de números). Falta todo T3–T6 (progreso, charts, formularios, listas, selección, tema, feedback, celebración) y las micro-interacciones.
12. **Ventana/plataforma**: título "Goals — PoraUI (Blood nativo)" (parece demo), `WindowSpec.theme` siempre `.Light` (barra de título clara en tema oscuro), sin tamaño mínimo, sin persistir tamaño/posición, sin ícono en la barra de tareas verificado, sin scroll general.
13. **Rendimiento**: `GoalsApp.exe` ~163 MB WS en reposo (similar a Electron), arranque completo ~3 s porque el lanzador tarda ~2 s de más (API sola ~0.53 s, ventana ~0.4 s); re-render completo del árbol en cada mensaje/frame de spring; `capacity: 2048` y superficies 2x.
14. **Contenido/copy**: mezcla de voseo y tuteo ("Tocá" vs "Toca"), mayúsculas inconsistentes, textos de demo ("Ej. Caminar 20 minutos", "62,4"), nombres de pantalla mezclados en inglés (Money/Health/Reset) y español, placeholders que repiten el título.
15. **Testing**: 24 tests de dominio/app; sin tests de interacción de UI (FakeShell), sin tests de accesibilidad, sin CI, sin capturas de tema oscuro para todas las pantallas, sin matriz de tamaños.

## Sistema de diseño objetivo

### Tokens (única fuente: `design/tokens/goals.tokens.json` → `app/theme.blood`)

- **Color semántico**: `bg`, `surface`, `surface-raised`, `glass`, `glass-strong`, `glass-border`, `text`, `text-2`, `text-3`, `text-4`, `accent`, `accent-2`, `accent-deep`, `accent-soft`, `success`, `warning`, `danger`, `info` + variantes dark. Cero hex sueltos fuera de tokens (los únicos hex viven en `theme.blood`).
- **Espaciado**: escala 4/8/12/16/20/24/32/40/48 (`space-1..10`), reemplazando paddings ad-hoc.
- **Radios**: `sm 8`, `md 12`, `lg 16`, `xl 20`, `2xl 24`, `3xl 32`, `pill`, `circle`.
- **Elevación**: `e0` plano, `e1` card, `e2` hover/float, `e3` modal/popover (blur/dy/alpha consistentes).
- **Tipografía**: escala display 36/30/24/22 (Fraunces TTF + itálica), título 19/16, body 14/13/12.5, caption 11.5/11, kicker 10.5 (Poppins TTF 400/500/600/700/800). Números tabulares para métricas (`FACE_TABULAR` o feature tnum si DirectWrite lo permite).
- **Motion**: tokens `motion.*` de `pkg/motion` (`SWIFT`, `SNAP`, `SETTLE`, `REFLOW`, `GLIDE`, `MORPH`, `POP`, `DRIFT`) + aliases de la app (`fast=SWIFT`, `base=SETTLE`, `slow=GLIDE`, `pop=POP`) y duraciones de salida ~0.75× de entrada.
- **Fuentes**: incluir TTF de Fraunces y Poppins en `assets/fonts/` (licencias OFL incluidas) y registrarlas con `r.font(face, path, weight)`; fallback Georgia/sistema sólo si falla la carga. Verificar en headless y en Windows real.

### Kit de componentes de la app (`app/ui_kit.blood`)

Cada componente: estados default/hover/pressed/focus-visible/disabled/loading/error, tamaños `sm/md/lg`, sólo tokens, accesible (rol/teclado/foco).

| Componente actual | Destino | Estados/notas |
|---|---|---|
| `panel`, `panel_tall` | `GlassPanel` (custom sobre tokens) | variantes strong/soft, padding scale, radio 24/32, hover opcional |
| `stat_card` | `StatCard` | icono en tile, label, valor animado, delta/nota, tendencia, loading skeleton, hover/press, tooltip |
| `dot_chip` | `Chip` (PoraUI `poraui.chip` donde aplique) | tamaños, colores semánticos, icono opcional, interactivo o read-only |
| `icon_button`, `round_icon_button` | `IconButton` (PoraUI `poraui.button` icon-only) | hit target ≥40–44, tooltip, pressed scale, focus ring, badge opcional |
| `nav_item` | `NavItem` | indicador deslizante, badge, tooltip, atajo, foco teclado, rail colapsado |
| `label/display/display_italic` | helpers tipográficos del kit | sólo tokens de escala, sin tamaños mágicos |
| `color_pick`, `vis_tone_pick`, `accent_swatch` | `SwatchPicker` | selección con spring, focus ring, tamaño ≥28 visual / ≥40 hit |
| `cal_cell` | `CalendarCell` | hoy/seleccionado/hover/fuera de mes/disabled, foco, eventos como pills |
| `habit_cell` | `HabitCell` | done/pending/hoy/futuro/disabled, pop+check, foco de grilla |
| `mood_row` | `MoodOption` | radio accesible, selección spring, icono/color |
| `event_row`, `tx_row`, `notif_row` | `ListRow` unificado | hover, acciones (editar/borrar) en hover/focus, swipe no (desktop), menú kebab |
| `category_row`, `tone_bar` | `ProgressRow` + `Bar` | barra spring, valor animado, click para filtrar |
| `prompt_card`, `mini_stat` | `PromptCard`, `MiniStat` | tokens, estados de foco/error |
| `cfg_switch_row`, `cfg_select`, `cfg_link_box` | PoraUI switch/select/input + `SettingRow` | label/description, disabled, error, foco, tooltip |
| `vision_tile` | `VisionTile` | imagen/gradiente, hover lift, acciones contextuales, edición |
| `health_cup` | `WaterCup` | llenado spring, hover, foco, tooltip |
| `progress_bar`, `progress_circle`, charts | PoraUI directo | `animate: true`, tooltips, empty/loading |

### Layout, ventana y responsive

- **Ventana**: título `Goals`; `WindowSpec` con tamaño mínimo (p. ej. 1080×720), tema de barra según tema activo, ícono de app, persistir tamaño/posición y último tema.
- **Breakpoints**: `compact < 1200` (sidebar rail 72 px con tooltips, columnas apiladas, grids 1–2 col), `regular 1200–1599` (layout actual adaptado), `wide ≥ 1600` (más aire). Todo el contenido en `Scroll` vertical por pantalla con scroll shadows; sidebar fija.
- **Grid**: reemplazar anchos fijos por `Fill`/`fr`; máximo de contenido legible; tablas con scroll horizontal en compact.
- **Densidad**: unificar padding de cards (24), gap de grid (16), altura de filas (48–56), hit targets ≥40 (ideal 44).

### Feedback global

- **Toasts** (PoraUI `poraui.toast` o capa propia): éxito (guardado, exportado, actualización), error (no se pudo guardar, import inválido), info; auto-dismiss 3–4 s, acción opcional "Deshacer" 5 s.
- **Diálogos**: confirmación para acciones destructivas (borrar meta/hábito/movimiento/evento/pieza, importar respaldo, limpiar notificaciones, resetear datos) con foco atrapado, Esc cancela, Enter confirma.
- **Undo**: borrados reversibles (toast con Deshacer) usando snapshots del `AppData`.
- **Estado de guardado real**: `save_data` devuelve bool → `Model.save_state = saved/saving/error`; sidebar muestra "Guardado hace X" / "Guardando…" / "Error al guardar · Reintentar" (banner si falla); nunca más `let _ = save_data(...)` silencioso.
- **Error de datos**: si `load_data` no decodifica, banner "No se pudo leer goals.json; se guardó como goals.old.json" con acción "Abrir carpeta / Importar respaldo".
- **Tooltips** en icon buttons, chips métricos, celdas de gráficos.
- **Atajos**: `Ctrl+1..9` navegación, `Ctrl+0` Notificaciones, `Ctrl+K` búsqueda/command palette (opcional P2), `Esc` cierra modal/form, `Enter` envía en inputs, `Ctrl+N` nueva entidad de la pantalla, `?` ayuda de atajos.

### Accesibilidad (WCAG 2.1 AA)

- Todo clickeable = botón/checkbox/switch/tab con rol correcto (`v.button_box`/PoraUI o `v.describe` con rol y label; **nunca** `READ_ONLY` en interactivos), activable con Enter/Espacio.
- Focus ring visible (2 px accent + offset 2) en todos los controles; orden de tab lógico; foco inicial y trampa en modales; retorno de foco al cerrar.
- Grids (calendario, hábitos) navegables con flechas + Home/End/PageUp/PageDown y anuncio de fecha/estado.
- Contraste AA verificado en claro y oscuro (especialmente `ink3/ink4` sobre glass, texto sobre acentos, chips); no comunicar sólo con color (dots + label/icono).
- Targets ≥40×40 (44 recomendado); tooltips también accesibles.
- `MotionPref.Reduced/Instant` respetado (springs ya lo hacen; canvas drift sólo en Full); `--headless-render` sin animaciones en curso.
- Textos de error asociados al campo, anunciados al foco; labels en todos los inputs (no sólo placeholder).

### Contenido y copy

- Guía de estilo: español rioplatense con voseo consistente ("Configurá", "Marcá", "Elegí", "Sumá", "Tenés", "Tocá"), sentence case en cuerpos, MAYÚSCULAS sólo en kickers de 10.5, sin "—" decorativos innecesarios.
- Nombres de pantalla: decidir si Money/Health/Reset se mantienen como marca o pasan a Dinero/Salud/Reset (recomendado: mantener nombres actuales por identidad, con subtítulo en español claro).
- Eliminar textos de demo; placeholders con ejemplos reales; mensajes de error concretos y accionables; estados vacíos con una acción primaria.

## Plan por página

### Shell global (sidebar, header, ventana, capas)

**Ahora**: sidebar con indicador deslizante (T1), perfil con "Todo guardado" fijo, sin badge de notificaciones, sin atajos ni rail; header por pantalla pero Metas usa el de Hoy; sin toasts/diálogos/tooltips; sin scroll general; sin responsive; título de ventana de demo; sin tema de barra oscuro.

**Plan UI/UX**:
- Sidebar: navegación con secciones (Día / Crecimiento / Dinero y salud / Sistema), badge de sin leer en Notificaciones, estado de guardado real, menú de perfil (popover con Configuración, tema claro/oscuro/sistema, atajos, acerca de), colapso a rail con tooltips en compact, atajos visibles.
- Header: componente único `PageHeader` (kicker, título, subtítulo, acciones primarias/secundarias, slot de filtros); **corregir Metas** con su propio header ("METAS", "Tus metas", subtítulo) y CTA "Nueva meta"; campana con badge de no leídas; toggle de tema con icono animado (sol/luna) y tooltip; saludo horario real (Buenos días/tardes/noches) en Hoy.
- Ventana: título `Goals`; tamaño mínimo; tema de barra sincronizado; persistir tamaño/posición; icono correcto; quizá `Ctrl+Q`/cierre normal.
- Capas globales: `ToastHost`, `DialogHost`, `TooltipHost`, `CommandPalette` (P2), `ErrorBanner`.
- Responsive: rail + stack en compact; scroll por pantalla con sombras; probar 1024×768, 1280×800, 1440×988, 1920×1080, 2560×1440; 1x/1.5x/2x DPI.

**Animaciones**: transición de página direccional (según orden del sidebar, slide ±12 px + fade, `GLIDE`), header crossfade, indicador deslizante del sidebar, badge pop al cambiar no leídas (`POP`), toast slide+fade, diálogo scale 0.96→1 + backdrop fade (`MORPH`/`SETTLE`), tooltip fade (`SWIFT`), focus ring fade, cambio de tema con interpolación de color (`animate: true` en superficies/textos/iconos), perfil popover con `SWIFT`.

**A11y/teclado**: foco visible en nav/header/acciones; landmarks y labels; atajos `Ctrl+1..9`, `Ctrl+0`, `Esc`; tooltips con delay; anuncio de cambio de pantalla.

**Aceptación**: cualquier pantalla usable con teclado de punta a punta; sin overflow a 1024×768; capturas claras/oscuras en 3 tamaños; sidebar colapsable; guardado y errores visibles.

### Hoy

**Ahora**: 4 stat cards, hero con % + anillo + barra (ancho fijo 952), prioridad + quick add, hábitos de hoy + bar chart (animate:false). Sin lista de tareas, saludo fijo "Buenas tardes", sin onboarding, sin scroll, chart sin animación, cards sin tendencia.

**Falta / AI slop**: no se ven las tareas del día (sólo la prioridad y quick add); "Definir prioridad" crea "Mi prioridad de hoy" en vez de pedir texto/elegir tarea; quick add sin validación/feedback; saludo fijo; empty state inexistente (0 metas/hábitos → pantalla muerta); barra de 952 px; card "Palabra del año" con "—" sin CTA; sin badge en campana.

**Plan UI/UX**:
- Onboarding primer arranque: card "Empezá por acá" con 3 pasos (nombre/palabra → primera meta → primer hábito) y CTAs directos; desaparece al completar.
- **Tareas de hoy**: lista real debajo de Prioridad (checkbox done, estrella para prioridad, editar inline, borrar con undo, agregar tarea con Enter); `focus_toggle`/`focus_delete`/`focus_set` ya existen en dominio.
- Stat cards: icono en tile, label, valor animado, nota/delta, hover/tooltip; "Camino del mes" con tendencia vs mes anterior; "Hábitos de hoy" con anillo mini o dots; "Metas activas" clickeable → Metas; "Palabra del año" con CTA a Configuración si está vacía.
- Hero: ancho Fill; barra de progreso + anillo sincronizados con el número; hitos del año como marcadores; celebración sutil al 100%.
- Chart de metas: `animate: true`, tooltips, estado vacío con CTA "Crear meta"; barras clickeables → Metas.
- Hábitos de hoy: scroll interno si hay más de N, CTA "Ver hábitos"; checkbox nativo PoraUI; estado vacío "Todavía no tenés hábitos" + CTA.
- Quick add: input con clear, validación, Enter, animación de éxito; foco con `Ctrl+K`/`/`.

**Animaciones**: stagger de secciones al entrar; count-up en todos los números; springs de barras/anillo; checkbox pop; tareas add/remove/toggle con FLIP; chart entrance/morph; pulso de guardado; celebración al completar todos los hábitos; hover lift en cards.

**A11y**: lista de tareas con roles checkbox/botón; foco y Enter; labels en inputs; contraste chips; shortcut para quick add; anuncios de logros.

**Aceptación**: crear/marcar/borrar tareas y prioridad; empty state con onboarding; chart animado; layout fluido 1024–2560; capturas claro/oscuro.

### Calendario

**Ahora**: grilla mensual grande con celdas vacías y sólo dots; detalle del día con eventos y borrar; "Próximos"; formulario inline; dos CTAs "Nuevo evento" duplicados; sin editar evento; sin validación de hora; sin navegación por teclado; celdas de 84 px fijas; sin scroll.

**Falta / AI slop**: celdas gigantes vacías que no muestran eventos (sólo dots), doble CTA, título del mes repetido (header + card), formulario que aparece sin contexto, colores de 18 px, sin edición, sin validación, sin picker de mes/año, sin estado vacío del día/mes, sin foco/teclado.

**Plan UI/UX**:
- Grilla: celdas más densas y adaptativas (min 64 px, crecen con la ventana); mostrar hasta 2 eventos como pills con hora/color + "+N"; dots sólo como resumen en compact; hover/focus; hoy y seleccionado diferenciados; números de semana opcional; cabecera con mes/año clickeable (picker) y controles Hoy/‹/›; eliminar CTA duplicado (uno primario en header, uno contextual en panel derecho vacío).
- Panel del día: título grande, chips de resumen (N eventos), lista con editar/borrar, agregar evento con formulario validado (título requerido, hora HH:MM válida o selector, color picker ≥28 visual/40 hit), fecha preseleccionada; "Próximos" clickeable navega al día; estado vacío con CTA.
- Eventos: editar (mismo form precargado), borrar con confirm/undo; duplicar? (P2).
- Navegación: teclado (flechas mueven día, PageUp/Down mes, Home/End semana, T hoy, Enter abre detalle), foco visible.

**Animaciones**: cambio de mes direccional (slide ±16 px + fade, `GLIDE`), selección de día spring (`SNAP`), aparición de dots/pills con pop, formulario reveal con `spring_size`+fade, filas de eventos add/remove FLIP, próxima fecha hover, hoy con pulso muy sutil sólo al entrar.

**A11y**: grid con roles/filas/columnas y navegación por teclado; labels de fecha completa; botones con aria-label; contraste de pills.

**Aceptación**: crear/editar/borrar evento con validación; ver eventos en la grilla; navegación completa por teclado; responsive con panel debajo en compact; capturas claro/oscuro.

### Metas

**Ahora**: cards con título, chip categoría, chip %, barra de progreso (ancho 900) e hitos checkbox. **Header equivocado (saludo de Hoy)**; sin crear/editar/borrar meta; sin agregar/borrar hitos; sin filtro; sin empty state; sin scroll.

**Falta / AI slop**: CRUD completo ausente, header incorrecto, barra 900 px, sin orden/filtro, sin notas/vencimiento visible, sin estado vacío, sin menú de acciones.

**Plan UI/UX**:
- Header propio: "METAS / Tus metas / …" + CTA "Nueva meta"; barra de herramientas con filtro por categoría (chips), búsqueda (P2), orden (progreso/alfabético/vencimiento).
- Card de meta: cabecera con título editable, chip categoría con color, chip due, menú kebab (Editar, Eliminar), `%` animado y barra; hitos como lista con checkbox, editar/borrar (hover), agregar hito inline; notas colapsables; estado completada (100%) con celebración sutil; card colapsable.
- Formulario modal "Nueva meta / Editar meta": título, categoría (sugerencias + libre), horizonte/due, nota, hitos iniciales; validación inline; guardar/cancelar; confirmación al descartar cambios.
- Eliminar meta con diálogo/undo; milestone add/delete.
- Empty state ilustrado con CTA "Crear mi primera meta" y ejemplos.

**Animaciones**: entrada stagger de cards; barra spring + count-up del %; check pop; collapse/expand con `spring_size`; alta/baja de hitos FLIP; form reveal; chip de filtro seleccionado spring; eliminar card fade/scale.

**A11y**: formulario con labels y errores; kebab accesible; hitos checkbox; foco atrapado en modal; contraste chips.

**Aceptación**: CRUD de metas e hitos; filtro funcional; header correcto; empty state; responsive 1–2 columnas; capturas claro/oscuro.

### Hábitos

**Ahora**: chips resumen, matriz semanal (hábito + 7 celdas + racha), toggle Hoy/Semana, form de alta. Sin editar/borrar hábito; sin empty state; sin scroll; celdas 36 px; sin foco/teclado; estado del toggle no persiste; permite marcar días futuros.

**Falta / AI slop**: CRUD incompleto (falta editar/borrar), sin estados de celda (futuro/disabled), sin leyenda, filas con aire irregular, sin scroll para muchos hábitos, sin feedback al marcar, sin resumen visual de rachas.

**Plan UI/UX**:
- Header con CTA "Nuevo hábito"; resumen en cards/chips: completados hoy, mejor racha, consistencia semanal; segmented control Hoy/Semana/Mes con indicador deslizante.
- Matriz: cabecera sticky, columna de hoy resaltada, celdas 40–44 px con estados done (color+check), pending (outline), hoy (anillo accent), futuro (disabled atenuado, no clickeable), hover; tooltips fecha+estado; racha con llama si >0; fila con menú (editar nombre/categoría/color, borrar con confirm/undo).
- Modal alta/edición: título, categoría, color (5 swatches con nombre), preview; validación.
- Vista "Hoy": lista grande con checkbox y racha; "Semana": matriz; "Mes": heatmap mensual (P2).
- Empty state con CTA; scroll vertical/horizontal en compact; leyenda.

**Animaciones**: celda pop/check al marcar (`POP`), racha count-up, cambio de vista con slide/fade, filas stagger, form reveal, eliminar fila fade/collapse, hover lift.

**A11y**: matriz navegable con flechas, checkbox por celda con label fecha+hábito; foco visible; no sólo color (check).

**Aceptación**: alta/edición/borrado; estados de celda correctos; teclado completo; empty state; capturas claro/oscuro y compact.

### Reset

**Ahora**: header "Reset de <mes>" + chip mes + Guardar; 3 prompt cards con textareas; card ánimo (5 filas); card diario + textarea + 3 mini stats. Sin navegar meses/historial; sin feedback al guardar; textareas 150–160 px fijos; sin estados vacíos/error; sin autosave/dirty.

**Falta / AI slop**: mes fijo (no se puede ver otro), guardar silencioso, sin historial, placeholders repetidos, sin validación/contador, sin CTA a otros meses, mini stats estáticos.

**Plan UI/UX**:
- Navegación de mes (‹ › + "Mes actual") y lista/drawer de resets guardados para consultar/editar.
- Prompt cards: textareas auto-grow con contador suave, foco claro, placeholder de ayuda real; estado guardado por campo (dirty).
- Ánimo: tarjetas/opciones con icono+color, radio accesible, selección animada; permitir deseleccionar.
- Diario: textarea con más aire, contador; mini stats clickeables (eventos → Calendario, hábitos → Hábitos, metas → Metas).
- Guardar: botón con estado loading/success, toast "Reset de enero guardado", indicador de cambios sin guardar; confirmación al salir con cambios (P2); reset del formulario (limpiar) con confirm.
- Empty state cuando no hay reset del mes: invitación a escribirlo; estado guardado con fecha.

**Animaciones**: entrada stagger de cards; selección de ánimo spring+check; guardar → check/pulso + toast; cambio de mes slide/fade; textarea focus glow; mini stats count-up.

**A11y**: labels por textarea, mood radio group, foco, contraste, anuncio de guardado.

**Aceptación**: navegar meses, guardar con feedback, historial; validación/estados; responsive; capturas claro/oscuro.

### Visión

**Ahora**: grid 3 columnas de tiles degradados con círculos, tag, título y trash; header "Vision board 2027" + chip año + Agregar; form inline (título, tag, 6 tonos); sin editar/reordenar; sin imagen real; trash siempre visible; altura de tile calculada con fórmula frágil.

**Falta / AI slop**: "vision board" sin imágenes (sólo gradientes), acciones siempre visibles, sin edición/reorden, sin estado vacío con CTA (sólo texto), medidas calculadas a mano, sin hover.

**Plan UI/UX**:
- Tiles: imagen opcional (picker de archivo local → copiar a `data/vision/` y renderizar con `ui` imagen; si no hay imagen, gradiente del tono) con overlay degradado para legibilidad; tag chip, título; acciones (editar/borrar) en hover/focus o menú kebab; hover lift; click abre detalle/lightbox (P2).
- Formulario modal alta/edición: título, etiqueta, tono (6 swatches), imagen opcional con preview y quitar; validación.
- Reordenar: drag & drop con FLIP (si `ui` lo permite) o botones mover izq/der (fallback); persistir orden en `VisionItem` (requiere campo/orden en dominio; evaluar).
- Grid responsive 2–3–4 columnas; masonry simple si hay imágenes; empty state con CTA y ejemplo visual.

**Animaciones**: tiles entrada stagger + scale 0.96→1; hover lift; eliminar fade/scale; reordenar FLIP; form reveal; selección de tono spring; imagen fade-in.

**A11y**: tile como botón/acción con label; acciones con foco; picker accesible; contraste del overlay.

**Aceptación**: alta/edición/borrado, reorden, imagen opcional; responsive; capturas claro/oscuro.

### Money

**Ahora**: 3 stat cards, lista de movimientos del mes con borrar, card "Por categoría" con barras, card meta de ahorro con editar; form inline de movimiento. Sin navegar meses; `money_month` elige el mes con bug (compara día del mes entre meses); sin editar movimiento; categorías libres con color por 5 nombres; monto entero sin decimales; ahorro = ingresos-gastos; sin filtros/búsqueda; listas sin scroll; sin empty state con CTA.

**Falta / AI slop**: mes fijo/bug, sin edición, sin filtros, categorías inconsistentes, formulario pobre (sin validación ni formato), sin gráfico histórico, sin estado vacío, trash siempre visible.

**Plan UI/UX**:
- Navegación de mes (‹ › + "Mes actual") con `Model.money_month` explícito y corregir `money_month` en dominio; comparativa vs mes anterior en stat cards (delta %).
- Stat cards: Ingresos, Gastos, Ahorro con count-up, delta vs mes anterior, tooltips; colores semánticos.
- Movimientos: agrupados por fecha, con búsqueda/filtro por categoría/flow (chips), editar/borrar (confirm/undo), paginación/scroll; estado vacío con CTA "Agregar primer movimiento".
- Formulario modal alta/edición: título, categoría con sugerencias + crear, flow segmented (Ingreso/Gasto), monto con input formateado (validación, decimales opcionales), fecha (picker), nota; validación inline.
- Categorías: paleta determinística por nombre (hash → color de paleta) o selector de color por categoría; click en categoría filtra movimientos; barras spring; mostrar % y monto.
- Ahorro: card con anillo/barra, monto objetivo editable en modal, faltante, proyección; aclarar definición (ahorro del mes vs saldo) o renombrar "Ahorro del mes".
- Gráfico histórico ingresos/gastos por mes (PoraUI bar/line) (P1).
- Moneda/locale desde settings (ARS por defecto).

**Animaciones**: count-up montos/%, barras spring, lista stagger/add/remove, cambio de mes slide/fade, form reveal, selección flow spring, toast de guardado.

**A11y**: inputs con labels, montos anunciados, foco en modal, contraste de verde/rosa, tabla/lista semántica.

**Aceptación**: navegar meses, CRUD movimientos con validación, filtros, categorías consistentes, empty states; responsive; capturas claro/oscuro.

### Health

**Ahora**: 4 stat cards (agua, sueño, ánimo, peso); panel "Registro de hoy" con 8 vasos clickeables, barras de sueño semanales (custom, sin ejes/valores), inputs peso/sueño, Guardar; panel "Cómo me siento" con 4 filas ánimo, nota, Guardar. Sin navegar fechas/historial; sin validación; barras sin tooltips; sin empty state; sin tendencias.

**Falta / AI slop**: sólo hoy (no se puede ver ayer ni historial), gráfico pobre sin contexto, validación ausente (sueño >24, peso irreal), sin animación de llenado, sin estado vacío, sin unidades consistentes, sin objetivo de agua configurable.

**Plan UI/UX**:
- Selector de fecha (hoy + días con registro, ‹ ›) y accesos a historial; stat cards con tendencia/sparkline (peso, sueño 7 días, agua hoy, ánimo).
- Agua: tracker con 8 vasos animados (llenado/vaciado), +/− accesibles, objetivo configurable (Settings o Health meta), celebración al completar.
- Sueño: gráfico real (PoraUI bar/line) con eje, valores, promedio, línea de objetivo, tooltips por día; editar horas del día seleccionado.
- Peso: input con validación (rango razonable, decimales con coma), delta mensual, mini gráfico de tendencia (P2).
- Ánimo: opciones con icono/color (radio), selección spring; nota rápida con contador.
- Guardar: estado loading/success, toast, feedback "Guardado hoy a las HH:MM"; validación inline; deshacer/cancelar cambios.
- Empty state cuando no hay registros: CTA "Registrar hoy".

**Animaciones**: vasos fill/unfill spring + pop; barras de sueño grow/morph; count-up stats; selección ánimo spring; guardado pulso/check; cambio de fecha slide/fade.

**A11y**: vasos como botones con label "Vaso N de 8"; gráfico con descripción accesible; inputs con labels; foco; contraste.

**Aceptación**: navegar fechas, validar inputs, guardar con feedback, gráfico con contexto; responsive; capturas claro/oscuro.

### Configuración

**Ahora**: cards Tu perfil, Inicio y segundo plano, Actualizaciones, API por Tailscale (estado falso "Conectado"), Datos y respaldo, Idioma, Color de acento. Sin validación/feedback claro; import sin confirmación; export a ruta fija; idioma no traduce; tema oscuro no persiste; PIN en claro sin validación; sin acerca de/legal; card de Tailscale con datos hardcodeados.

**Falta / AI slop**: estado de Tailscale falso, copy/screenshot viejo, sin validación, import destructivo sin confirmar, export/import sin selector de archivo, idioma no funcional, tema no persistido, actualizador sin progreso/estados, sin sección "Acerca de".

**Plan UI/UX**:
- Layout en secciones claras (Perfil, Apariencia, Sistema, Datos, Acerca de) con navegación lateral interna o anchors (P2).
- Perfil: avatar (inicial o color), nombre, palabra, año; validación inline (año 2000–9999, longitud), botón Guardar con dirty/enabled/disabled + spinner + toast; "Cambios sin guardar".
- Apariencia: tema Claro/Oscuro/Sistema (persistir en `Settings`/preferencia UI; requiere campo nuevo con compatibilidad), acento con preview en vivo y transición suave, fuente (si aplica).
- PIN: switch + campo tipo password (mostrar/ocultar), validación (4+ dígitos), confirmación, nota de seguridad; el switch no permite activar vacío (o pide PIN al activar); documentar que es PIN de API.
- Inicio con Windows: switch con estado real (leer si existe `Goals.vbs`), error visible si falla.
- Actualizaciones: estado (sin comprobar/buscando/al día/disponible/instalando/error) con spinner y botón disabled durante la operación; notas de versión en modal/expander; confirmación antes de instalar; enlace a release.
- Tailscale/API: estado **real** (consultar `tailscale status --json` o al menos `http` local; estados: conectado/desconectado/no instalado/error), última verificación, botón "Actualizar estado", URL, Copiar/Probar API con feedback toast; quitar "Conectado" hardcodeado.
- Datos: Exportar con diálogo de guardar archivo (o ruta visible + abrir carpeta), Importar con selector de archivo + confirmación destructiva + preview (fecha/tamaño), "Abrir carpeta de datos", zona peligrosa "Borrar todos los datos" con confirmación escribiendo/confirm y backup previo.
- Idioma: implementar i18n real es-LA/es-ES/en-US o renombrar a "Formato regional" si sólo cambia fechas/números (decisión de producto; recomendado i18n real por fases o quitar promesa).
- Acerca de: versión, links (GitHub, docs, Bleed/PoraUI/Lucide/Blood), licencias.

**Animaciones**: switches PoraUI; cambio de tema/acento con transición global; toast/check al guardar; spinner de actualización; reveal de secciones; swatch seleccionado spring; PIN row expand; estado Tailscale con crossfade/spinner.

**A11y**: labels, errores anunciados, foco, diálogo de confirmación, contraste, targets.

**Aceptación**: todo estado real (sin datos falsos), validaciones visibles, persistencia de tema, import/export seguros, estados de actualización; capturas claro/oscuro.

### Notificaciones

**Ahora**: header con chip sin leer, Marcar leídas, Limpiar, Probar; bandeja scrolleable con filas (icono, título, cuerpo, hora, dot, "Sin leer · tocá para marcar leída"); panel Recordatorios con 5 switches y textos fijos ("Cada día a las 09:00", "Avisar 30 min antes"); sin filtros/borrar individual/editar horarios; sin badge en campana.

**Falta / AI slop**: horarios/lead no editables (aunque dominio y API lo soportan), sin filtros/orden por fecha, sin borrar individual, sin marcar no leída, sin agrupación, campana sin badge, textos fijos, empty state básico.

**Plan UI/UX**:
- Header: chip contador, filtro segmented Todas/Sin leer, Marcar todas leídas, Limpiar con confirmación (o undo), Probar notificación.
- Lista: agrupada por día (Hoy/Ayer/fecha), no leídas destacadas (fondo/borde/dot), click marca leída; acciones en hover/focus: marcar no leída, borrar; animación de lectura; scroll con sombras; empty state con CTA "Probar notificación" y "Activar recordatorios".
- Recordatorios: switches + campos editables: hora diaria (time input HH:MM validado), anticipación de eventos (stepper/input 0–240 min), textos dinámicos ("Cada día a las {time}", "Avisar {lead} min antes"); guardar con feedback; explicación de canales (bandeja vs toast Windows).
- Badge de no leídas en campana del header y en sidebar (Notificaciones no está en sidebar; campana sí).
- Historial: retención 60 visible; opción "Limpiar leídas".

**Animaciones**: filas entrada stagger; marcar leída (dot fade/scale, bg transition); borrar fade/collapse; contadores count-up + pop; switch; toast slide; limpiar con fade.

**A11y**: filas como botones/checkbox con estado leída; foco; labels de switches y campos; contraste.

**Aceptación**: editar hora/lead y persistir; filtros y acciones por fila; badge; empty state; capturas claro/oscuro.

## Catálogo de animaciones (además de `odd/tasks/ui-animations.md`)

Principios: springs siempre interrumpibles (`ui` ya lo hace), salida ~0.7× entrada, stagger máx. 6 ítems × 40 ms, nada bloquea input, `MotionPref` respetado, `--headless-render` con valores finales.

| Tipo | Dónde | Implementación |
|---|---|---|
| Navegación | sidebar, páginas, header, meses/días | `v.spring` (indicador), `fade_enter/fade_exit/enter_dy` + `motion.GLIDE`, dirección por índice |
| Números | stats, %, montos, rachas, contadores, fechas | `anim_u64/anim_i64/anim_f64` con `SETTLE`; odómetro `ui.kit.rolling_number` para montos grandes (evaluar) |
| Progreso | barras, anillos, vasos, sueño, ahorro, metas | `v.spring` sobre fracción/altura, `spring_size`, `POP` al completar |
| Gráficos | Hoy, Money histórico, Health sueño/peso | PoraUI charts `animate: true` (entrada + morph), tooltips, hover |
| Listas | tareas, metas, hitos, eventos, movimientos, notificaciones, vision | stagger `fade_enter`/`enter_dy`, add/remove FLIP + `fade_exit`, reorder FLIP |
| Formularios | todos los modales/inline forms | `spring_size` + fade, validación shake sutil, éxito check/pulso, foco |
| Selección | mood, swatches, tonos, celdas calendario/hábitos, tabs/segmented | `scale`/`opacity`/`bg` con `animate: true` + `SWIFT/SNAP/POP`, check pop |
| Overlays | modales, popovers, menús, tooltips, toasts | backdrop fade, contenido scale 0.96→1 + `MORPH/SETTLE`, salida `SWIFT.exit` |
| Feedback | guardar, exportar, importar, actualizar, probar notificación | toast slide+fade, botón spinner→check, pulso "Todo guardado", banner de error |
| Tema/acento | cambio de tema/acento | `animate: true` en superficies/textos/iconos (interpolación color) |
| Fondo | aurora/halos/sierras | `Drift.Breathe/Slide` lento sólo en `Full`, pausado en Reduced/Instant/headless (evaluar FPS) |
| Celebración | día completo, meta 100%, racha récord | pulso/glow + partículas canvas sutiles (P2, respeta Reduced) |
| Carga | actualizador, import/export, carga inicial | spinner PoraUI / skeleton |

## Roadmap y tareas

### Fase 0 — Fundaciones (P0)
- **T1** Tokens y tema: `app/theme.blood` generado/derivado de `goals.tokens.json`; paleta semántica clara/oscura, escala de espaciado/radios/elevación/tipografía; eliminar hex sueltos.
- **T2** Fuentes TTF: agregar Fraunces/Poppins TTF + licencias, registrarlas en `r.font`, verificar DirectWrite y fallback; capturas comparadas.
- **T3** Kit de componentes (`app/ui_kit.blood`): implementar tabla de componentes con estados y tamaños; migrar pantallas existentes; tests visuales.
- **T4** Shell y ventana: título `Goals`, tamaño mínimo, tema de barra, persistir ventana/tema, header `PageHeader` (corregir Metas, saludo horario), sidebar con badge/estado de guardado/rail, scroll por pantalla, responsive base.
- **T5** Feedback global: `ToastHost`, `DialogHost`, `TooltipHost`, confirmaciones, undo, estado real de guardado (bool de `save_data`), banner de error de datos, atajos de teclado.
- **T6** Sistema de motion: helpers de animación en `app/motion.blood`, tokens de duración, wrapper de página direccional, `MotionPref`/headless, tests de que headless no anima.
- **T7** Modularizar `app/main.blood` en `app/theme.blood`, `app/ui_kit.blood`, `app/motion.blood`, `app/state.blood`, `app/screens/*.blood` (o sub-namespaces Blood), sin cambiar comportamiento; tests verdes.
- **T8** A11y baseline: focus ring global, roles/labels en componentes del kit, hit targets, contraste auditado, tests de teclado.

### Fase 1 — Páginas (P0/P1)
- **T9** Hoy: onboarding, tareas del día CRUD + prioridad, quick add validado, stats/hero/chart animados, empty states, responsive.
- **T10** Metas: header correcto, CRUD metas/hitos, filtros/orden, modal, empty state, animaciones.
- **T11** Calendario: eventos en grilla, editar evento, validación, teclado, picker mes/año, animaciones direccionales, empty states.
- **T12** Hábitos: editar/borrar, estados de celda (futuro/disabled), vistas Hoy/Semana/Mes, modal, teclado, empty state.
- **T13** Money: navegación de meses (+ corregir `money_month`), CRUD/edición movimientos, validación de monto/fecha, categorías consistentes, filtros, ahorro, gráfico histórico, empty states.
- **T14** Health: selector de fecha/historial, tracker de agua animado, gráfico de sueño con ejes/tooltips, validación, guardado con feedback.
- **T15** Reset: navegación de meses/historial, autosave/dirty, guardar con feedback, ánimo accesible, empty state.
- **T16** Visión: editar, reordenar, imagen opcional, acciones contextuales, modal con preview, empty state.
- **T17** Notificaciones: badge, filtros, acciones por fila, edición de hora/lead, agrupación por día, empty state.
- **T18** Configuración: estado real de Tailscale, validaciones, PIN seguro, tema persistido, idioma (i18n o relabel), actualizador con estados/progreso, export/import con diálogos y confirmación, acerca de.

### Fase 2 — Movimiento total (P0/P1)
- **T19** T3–T6 de `ui-animations.md`: progreso/vasos/barras de sueño/chart de Hoy, formularios/listas, selección/feedback, tema/acento, celebración, aurora opcional.
- **T20** Micro-interacciones en todos los componentes del kit (hover/press/focus/loading/success/error) y transiciones de estado.

### Fase 3 — QA de producción (P0)
- **T21** Responsive: matriz 1024×768, 1280×800, 1440×988, 1920×1080, 2560×1440; DPI 1x/1.5x/2x; capturas claro/oscuro de las 10 pantallas por tamaño; corregir overflows.
- **T22** Accesibilidad WCAG 2.1 AA: auditoría con teclado y lector de pantalla, contraste, foco, roles, labels; tests de a11y con `ui` (`FakeShell`/a11y tree).
- **T23** Tests de interacción UI con `ui.FakeShell`: navegación, altas/bajas/ediciones, validaciones, undo/confirm, persistencia; sumar a `blood test`.
- **T24** Rendimiento: perfilar memoria/arranque (objetivo: reducir RAM UI y quitar el retardo de ~2 s del lanzador), medir de nuevo y actualizar README con números reales.
- **T25** Documentación y capturas: regenerar `app/screenshots/` (claro/oscuro, datos de ejemplo, sin textos viejos), actualizar README/docs y `odd/tasks/ui-animations.md`.
- **T26** CI (si el repo lo adopta): workflow Blood check/lint/test + renders; o script local `release.exe` extendido.

## Definition of Done (producción)

- [x] 0 hex sueltos nuevos fuera de tokens en pantallas (paleta centralizada en `pal`/`pal_acc`/`tone_of`/`tile_tone`); anchos mágicos de layout reemplazados por `Fill`/`v.width()`/columnas adaptativas donde aplica (quedan anchos de panel derecho con variante compacta); tipografía Fraunces TTF empaquetada en `assets/fonts/` con fallback Georgia documentado (la sans sigue siendo la del sistema).
- [x] Todas las pantallas: header propio (Metas corregido), acciones primarias claras, empty states, validación inline, confirmación/undo en destructivos, guardado con feedback real (`save_err`/`save_hm`, toast, Deshacer).
- [x] CRUD completo según dominio en Hoy/Metas/Hábitos/Calendario/Money/Health/Reset/Visión/Notificaciones/Config (Visión con reordenar; falta selector de imágenes).
- [x] Sin datos falsos/hardcodeados: Tailscale real (`tailscale status`), estado de guardado real, saludo horario real, idioma honesto de sólo lectura.
- [x] Animaciones en navegación, números, progreso, gráficos, listas, formularios, selección, overlays, feedback y tema; `MotionPref` y headless respetados (aurora animada queda opcional).
- [x] Navegación completa por teclado en lo esencial: clickeables con rol botón/foco (sin `READ_ONLY` en interactivos), flechas en Calendario, `Ctrl+1..9`/`Ctrl+0`, `Esc` cierra formularios/diálogo, hit targets ≥34–44 px; falta auditoría formal con lector de pantalla.
- [~] Responsive 1024→2560 sin overflow: ajustes compactos en sidebar/columnas y scroll en Hoy/Metas; falta matriz de capturas por tamaño/DPI y apilado completo en compact.
- [x] Tests de dominio/app + `on` (validaciones/undo/confirmación/tema) en verde; `blood check`, `blood lint` 0, `blood test` 28/28.
- [x] Arranque y memoria medidos y sin regresión (mismos binarios nativos; fuentes TTF +400 KB en el zip).
- [x] README/docs actualizados con estado real y limitaciones conocidas.

## Log

- L1: pedido del usuario (verbatim): "sigamos mejorando la app , creo que la uui ux esta en un piso , de ahora en mas hay que mejorarlo , hay mucho AI SLOP mucha basura de creacion que la ia creo sin criterio de UI , hay que pulir mas la ui y las animaciones . hacer un super plan detallado de que le hace falta a cada pagina a cada componente para que se vea mucho mejor , debemos esforzarnos en cada pagina y componente por igual osea al maximo debemos contemplar todo y sobre todo que necesita y falta . ANIMACIOENS DE TODO TIPO SON REQUERIDO AL IGUAL QUE LAS IMPLEMENTACIONES DE UI QUE HARAN VER MEJOR Y MAS PULIDA LA APP ! ,  ARMA UN PLAN QUE CONTEMPLE TODO PARA UNA APP CON RESPECTOA UI UX QUE IRIA A PRODUCCION".
- L2 (implementación v0.5.0): se implementó el plan sobre `app/main.blood` + `domain.blood` (mutaciones `event_update`, `transaction_update`, `focus_update`, `focus_for_day`, `vision_move`, `reset_has/reset_months`, `health_dates`, `habit_best_streak`), CRUD/validaciones/empty states en las 10 pantallas, onboarding, tareas del día, filtros, historial de meses/días, Tailscale real, tema oscuro persistido en `data/ui_dark`, PIN/año validados, import/borrar con confirmación + undo, toasts con Deshacer, diálogo modal PoraUI, badge de no leídas, Fraunces TTF en `assets/fonts/` + release que la empaqueta, 28 tests verdes y 20 renders claro/oscuro. Límites documentados en README: i18n real, imágenes en Visión, matriz responsive/DPI formal y aurora animada.
- L3 (pulido v0.5.3): ronda de corrección visual tras capturas del usuario — indicador del sidebar con ancho real (`side_w - 12`, ya no se sale del panel), `fill_bar` con grid fr para hero/hábitos/metas/categorías/ahorro (elimina barras de 1436 px que pisaban el anillo y se salían de las tarjetas), scroll de página uniforme con padding inferior en las 10 pantallas y raíces Hug (sin recortes ni tarjetas gigantes vacías), estados vacíos compactos y centrados (Hoy primer arranque sin stats/hero en cero, Money/Notifs compactos, Health sin gráfico vacío), campana+badge y toggle de tema en todas las cabeceras, contraste de `ink4` y tiles de Visión, celdas de calendario (hoy más oscuro, flags SELECTED correctos, leyenda Eventos/Hoy, huecos tenues), filas Hug con títulos largos y checkboxes compactos (tareas/hitos), grilla de vasos flexible, fila de horario de Notifs en dos filas, footer de guardado de Health, configuración sin CTA duplicado, historial/filtros acotados, quitar chips duplicados en Reset/Visión, header compacto <1180 px. `blood check` ok, `blood lint` 0, `blood test` 28/28.
