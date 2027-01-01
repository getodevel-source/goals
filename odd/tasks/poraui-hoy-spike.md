# PoraUI Hoy desktop spike

Objective: rebuild the Goals "Hoy" desktop screen in Blood with PoraUI v0.4.0 so it matches the Doop frame `Hoy — Desktop 1440` as closely as current `pkg/ui` allows, judged by native screenshots.
Branch: `feat/poraui-hoy-spike` · Delivery: `ask-on-risk` · Checks: `blood check`, `blood lint`, `blood build`, headless render

## Specs

- **S1** — User: «si trata de hacer el mejor diseño posible con lo que realmente ahora tenes y luego si implementalo a hoy , eso seria mejor o como prefieras.»
  Build the best possible design with what exists today (Blood 0.0.28 + PoraUI v0.4.0 over `pkg/ui`) and implement it now in `prototype/ui-pora`. Native GPU window: no webview, no HTML/CSS/JS.
  Check: `prototype/ui-pora/main.blood` composes Hoy from PoraUI components (`poraui.card`, `chip`, `button`, `checkbox`, `progress_circle`, `progress_bar`, `bar_chart`, `input`, `avatar`, `separator`, `theme.IconName`…) plus Blood code only where PoraUI has no piece.
- **S2** — User: «siga» (approving the proposal: PoraUI v0.4.0 base, spike = Hoy desktop with the real system, native screenshot vs Doop frame, documented fidelity gaps).
  Check: `prototype/ui-pora/screenshots/hoy.png` is a native render of the 1440×988 frame; `prototype/ui-pora/README.md` lists what matches and what differs (glass blur, Fraunces italic, halos, shadows).
- **S3** — User: «el tema de fuego es si vas a poder lograr esa calidad en blood .»
  Quality is judged by comparing the native screenshot against the Doop frame, not by promises.
  Check: parent compares native PNG vs `C:\Users\juans\AppData\Local\Temp\doop-goals\hoy-desktop.png` and records verdict + concrete gaps.
- **S4** — Existing behavior preserved: real persistence to `data/goals.json` (habit toggle, milestone toggle, quick add, set priority), light/dark theme toggle, `blood check` ok, `blood lint` 0 findings, headless render (`--headless-render <png> --frames N`) still writes a PNG.
- **S5** — Docs and screenshots: `prototype/ui-pora/README.md` updated (what it is now, components used, fidelity notes, how to run/render, env vars); `screenshots/` regenerated (`hoy.png`, `hoy-oscuro.png`, `metas.png`).

Assumptions: spike scope is the Hoy desktop frame only; Metas and placeholder screens keep working, not redesigned. Root app (`main.blood`, `web/`, `desktop/`, `scripts/`) untouched. Design reference paths live in the OS temp dir (`doop-goals/`) and are not committed.

## Tasks

- T1 | S1-S5 | gentle-ai-worker | done — Hoy desktop 1440×988 + README + screenshots; `blood check` ok, `blood lint` 0 findings, `blood build` ok, 3 headless renders ok (viewport 1440×988@2x); uncommitted
- T2 | S2-S3 | gentle-ai-worker | done — fidelity pass: eyebrow comma "JUEVES, 31 DE DICIEMBRE", sun is a radial fade (no hard disc), dark halos violet/no grey disc, light glass 66% (sidebar 58%), contrast AA measured; flat bar fills kept as documented gap
- T3 | S4-S5 | parent | done — work-unit commit `6c979f7` on `feat/poraui-hoy-spike`

## Log

- L1 (2026-12-31, opencode2 session `d2e50d66`): «si trata de hacer el mejor diseño posible con lo que realmente ahora tenes y luego si implementalo a hoy , eso seria mejor o como prefieras.»
- L2 (2026-12-31): «siga» — approved the proposal: PoraUI v0.4.0 base, spike = Hoy desktop with the real system, native screenshot vs Doop frame.
- L3 (2026-12-31, this session): «orcaTabId: structured-agent-session-d2e50d66-4937-42fc-bf7c-37809df48647 … segui esta sesion»
- L4: Design references copied for writers: `C:\Users\juans\AppData\Local\Temp\doop-goals\hoy-desktop.html` (Doop frame HTML), `hoy-desktop.png` (Doop render 2880×1976), `canvas.json` (61 tokens light/dark + components).
- L5: Baseline observed: `prototype/ui-pora/main.blood` (502 lines) — `blood check` ok; `GoalsPoraUI.exe --headless-render <png> --frames 30` writes a 1280×920@2x PNG.
- L6: PoraUI v0.4.0 package sources in the Blood cache: components `C:\Users\juans\AppData\Local\Blood\cache\v1\pkgs\87476b4db04c8c387ec39f2028db618e3760a2333d2d89dc5a10f7598e54930e`, theme `...\dcb8b26fa7a0821578a620470f4ef8f6a5009dacfd57cd2a3142b6034acfcc92`, core `...\7bc714710155a22a4818c5eec6822e57d8de42f61c11a711bc8b6bea1c937c6b`, ui `...\7cda25d0f2e611193ac7998adc1b53ac2fc0fe71621ee56f2705c575b18e3605`. Copies for writers (gitignored): `prototype/ui-pora/.blood/ref/{doop,poraui/{components,theme,core},ui}` — child file tools cannot read outside the worktree.
- L7 (T1 evidence): worker reworked `prototype/ui-pora/main.blood` (Doop light/dark palette via ThemeDocument, canvas aurora/halos/sun/ridge, 248px glass sidebar with 9 Lucide nav items, header with Georgia italic greeting, dot chips, 4 stat cards, hero ring + bar, Prioridad/Agregar rápido, Hábitos checkboxes/chips, data-driven bar_chart), regenerated `screenshots/{hoy,hoy-oscuro,metas}.png` at 1440×988@2x. `blood check` ok; `blood lint` 0 findings; `blood build` ok; renders `saved PNG ... (ok)`. Parent spot-check confirmed check/lint and inspected the renders vs Doop frame: close match; gaps: sun is a crisp disc (Doop is soft radial fade), chart/progress bars flat accent (Doop gradient accent→accent-2), eyebrow lacks comma, dark-mode sun/halo reads as a dull brown disc.
- L8 (T2 evidence): parent re-inspected `hoy.png`/`hoy-oscuro.png`: light matches the Doop frame (soft sun glow, translucent cards, comma in eyebrow); dark had a grey disc from white `halo1` at 0x0D → worker changed dark palette to violet `halo1` 0x9D75FF14, `halo2` 0xFFB8540D, `halo3` 0x9D75FF1A, kept warm sun; re-render shows only soft violet/warm glows. `blood check` ok, `blood lint` 0 findings (parent spot-check), build + 3 renders ok (worker). Remaining documented gaps: flat PoraUI bar/chart fills (no accent→accent-2 gradient), Georgia/Georgia Italic + Segoe UI instead of Fraunces/Poppins (WOFF2 not registrable with DirectWrite), no backdrop blur on Windows, linear radial falloff, chart label from goal title first word ("Abrir").
- L9 (T3): work unit committed as `6c979f7` on `feat/poraui-hoy-spike` (main.blood, README, 3 screenshots, feature doc); RDD on → assess the committed range before reporting complete.
