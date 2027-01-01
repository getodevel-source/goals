# Goals — Diseño (Bleed)

Documento vivo en Bleed: proyecto **Goals** (`doc-89367c6970603146`). Lo que está acá es la copia
exportada para referencia y para el pase a código.

## Páginas en Bleed

| Página | Contenido |
|---|---|
| `00 · Sistema de diseño` | Fondo base |
| `01 · Branding` | Tablero de identidad: app icon 512, lockups (horizontal, vertical, dark), favicons 64/32/16, construcción, paleta y tipografía |
| `02 · Pantallas` | 9 pantallas desktop 1440×900 + 5 mobile 390×844 |

## Pantallas (desktop 1440×900)

| Archivo | Pantalla | Contenido principal |
|---|---|---|
| `today.png` | Hoy | Saludo, fecha, palabra del año, racha/puntos/nivel, camino a la cima, prioridad de hoy, quick add, hábitos de hoy |
| `calendario.png` | Calendario | Grilla mensual con puntos por tipo (meta/evento/hábito/fecha), detalle del día, próximos eventos |
| `metas.png` | Metas | 3 tarjetas de meta con progreso y próximo paso, hitos de la semana |
| `habitos.png` | Hábitos | Matriz semanal (L–D) por hábito con racha y estado de hoy |
| `reset.png` | Reset | Prompts de cierre de mes, ánimo, diario y resumen de logros |
| `vision.png` | Vision board | Collage de piezas (gradientes de marca con etiquetas y títulos) |
| `money.png` | Money | Ingresos/gastos/ahorro, movimientos recientes, categorías, meta de ahorro |
| `health.png` | Health | Métricas (agua, sueño, ánimo, peso), registro de vasos, barras de sueño semanal, notas |
| `config.png` | Configuración | Perfil, acceso por Tailscale con URL y estado, inicio automático/PIN/bandeja, datos y respaldo, idioma y color de acento |

## Pantallas (mobile 390×844)

`m1.png` Today · `m2.png` Calendario · `m3.png` Hábitos · `m4.png` Money · `m5.png` Health.
Las cinco usan tab bar inferior (Hoy, Agenda, Metas, Hábitos, Más) y las mismas cards glass.

## Sistema visual

- **Paleta** (tokens en la colección `Goals` de Bleed y en `brand/`):
  Summit Violet `#5B42D9` · Electric Lilac `#9D75FF` · Sunrise Gold `#FFB854` · Goal Emerald `#34A853` · Snow Cream `#F7F5FC` · tinta `#211546`.
- **Tipografía**: Poppins (UI, 400–800) + Fraunces (display, 500–700).
- **Material**: glassmorphism claro — superficies `rgba(255,255,255,.48–.72)`, borde blanco 1 px, blur 24–28, sombra suave `rgba(33,21,70,.10–.12)`.
- **Fondo**: degradado lavanda → rosa → salvia con halos, sol y sierras en SVG.
- **Radios**: cards 26–30, chips/pills fully rounded, inputs 12–16.
- **Iconos de UI**: línea 24 px, trazo ~2.2, puntas redondeadas (alineados con Lucide).

## Branding (`../brand/`)

- `goals-icon.svg` / `icon-512.png` … `icon-16.png` — isotipo "cima" (squircle lavanda→lila, sol dorado, pico crema con nieve, camino de puntos dorados, bandera verde).
- `goals-brand-board.png` / `.svg` — tablero de identidad completo.
- `ids.json` — IDs de nodos en Bleed.

Ver también `C:\PROYECTOS\pumpum\brand\` y la guía de diseño en `docs/` (en cuanto se cree).

## Tokens

Los tokens de color y tipografía están en `design/tokens/goals.tokens.json`.
