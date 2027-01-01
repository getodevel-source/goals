# Goals 100% Blood — app nativa con la UI de PoraUI

Objective: migrate the whole Goals app to native Blood UI (PoraUI v0.4.0 over `pkg/ui`) at the `poraui-hoy-spike` quality bar; native desktop app + Blood JSON API; remove all non-Blood code and prototypes from the repo.
Branch: `feat/blood-native-app` (contains the Hoy spike commits) · Delivery: `ask-on-risk` · Checks: `blood check`, `blood lint`, `blood test`, `blood build`, headless renders

## Specs

- **S1** — User: «quiero que el proximo goal sea con esa perfecta calidad de ui hegemonizar y trancribir toda la app a blood con esa ui»
  Every screen (Hoy, Metas, Calendario, Hábitos, Reset, Visión, Money, Health, Configuración — Doop desktop frames 1440×988) implemented in native Blood + PoraUI with the same design fidelity bar as `odd/tasks/poraui-hoy-spike.md` (Doop token palette light/dark, PoraUI components, native headless render compared against its Doop frame, deltas documented).
- **S2** — User: «quiero que todo sea 100% blood, que no haya nada mas en el rpeo» + choice "Código no-Blood y prototipos": «Se borran web/, scripts/ (.ps1) y prototype/ (la UI pasa a la app real). Se mantienen design/, brand/ y docs/ como identidad y documentación.»
  After cleanup: no `.js`/`.css`/`.html`/`.ps1` application files in the repo; app code is Blood only (plus package manifests, icon/asset files, docs, design/brand).
- **S3** — Choice "Escritorio nativo + API JSON en Blood": «Se elimina el frontend web; queda un servidor Blood mínimo sin UI (sólo JSON) para integraciones o un futuro cliente móvil.»
  The `/api/*` JSON routes stay in Blood; static web serving goes away; a future mobile client is out of scope.
- **S4** — Feature parity with the current app (README/AGENTS): 9 screens, `data/goals.json` persistence (`GOALS_HOME` or exe dir), all mutations, PIN, notifications/reminders, autostart, updater, export/import, light/dark theme, desktop launcher — all implemented in Blood without repository `.ps1` scripts.
- **S5** — Every screen ships a fresh native headless render PNG at 1440×988 (`app/screenshots/<screen>.png`), inspected by the parent against its Doop frame; fidelity deltas documented in the README.
- **S6** — Checks: `blood check`, `blood lint` 0 findings and `blood test` green for the app package and the root package.
- **S7** — Data safety: the app decodes/encodes the full `AppData`; saving the real `data/goals.json` never drops fields (events, transactions, health, reset, vision, notifications, notify settings, savings, focus, next_id).

Assumptions: mobile Doop frames stay as future reference (mobile web access is dropped); the API server and the app share one domain module if Blood allows without a data race, otherwise the app writes and the API serves JSON per T2/T10 decisions; `.refs/` (gitignored) holds Doop frames and PoraUI/`pkg/ui` sources for writers.

## Tasks

- T1 | S1,S4,S5,S7 | gentle-ai-worker | done — commit `b384da9`: `app/` package (goals_app): Hoy + Metas + placeholders, full AppData structs, real `GOALS_HOME`/exe dir data path, `app/app_tests.blood` (3 tests), renders `app/screenshots/{hoy,hoy-oscuro,metas}.png` 1440×988@2x; check ok, lint 0, test 3/3, root 8/8
- T2 | S4,S6,S7 | gentle-ai-worker | done — `domain.blood` (pumpum.domain) shared by API + app; `app/` merged into root `pumpum` package (`pumpum.app`, entry `pumpum.app.main`); `app/package.blood/lock` deleted; root `package.blood/lock` with ui+poraui deps (21 deps); root `blood test` 11/11 (8 root + 3 app); both builds ok; `hoy.png` unchanged; data sha256 unchanged
- T3 | S1,S5 | gentle-ai-worker | pending — Calendario + Hábitos screens (events, week matrix, habit mutations)
- T4 | S1,S5 | gentle-ai-worker | pending — Reset + Visión screens
- T5 | S1,S5 | gentle-ai-worker | pending — Money + Health screens
- T6 | S1,S5 | gentle-ai-worker | pending — Configuración screen (perfil, PIN, autostart, API URL, respaldo, idioma, acento)
- T7 | S4 | gentle-ai-worker | pending — notifications/reminders in Blood (in-app inbox + native notification without `.ps1`)
- T8 | S4 | gentle-ai-worker | pending — updater in Blood (check/verify/apply/restart, no `.ps1`)
- T9 | S4 | gentle-ai-worker | pending — `GoalsDesktop.exe` native launcher (opens the native app, no Edge)
- T10 | S2,S3 | gentle-ai-worker | pending — JSON API without web static + Ticker; delete `web/`, `scripts/`, `prototype/`; move icon asset; README/AGENTS/docs; Blood release build
- T11 | S5,S6 | parent | pending — final verification + close report

## Log

- L1 (2026-12-31): «me encanto , es s100% blood eso ? de ser asi quiero que el proximo goal sea con esa perfecta calidad de ui hegemonizar y trancribir toda la app a blood con esa ui , quiero que todo sea 100% blood, que no haya nada mas en el rpeo»
- L2 (answers to the two product questions): Celular → «Escritorio nativo + API JSON en Blood»; Qué borrar → «Código no-Blood y prototipos».
- L3: Doop frames exported for writers into gitignored `.refs/doop/`: 9 desktop (`hoy|metas|calendario|habitos|reset|vision|money|health|configuracion-desktop.html/.png`), 3 mobile (`hoy|metas|habitos-mobile`), `canvas.json`; PoraUI + `pkg/ui` sources copied to `.refs/poraui`, `.refs/ui`.
- L4: Branch renamed `feat/poraui-hoy-spike` → `feat/blood-native-app` (keeps 6c979f7 feat(prototype) Hoy + 3356ec2 docs(odd)).
- L5 (T1 evidence): worker created `app/` (package `goals_app`): `main.blood` ported from `prototype/ui-pora` with the full root AppData structs (Settings…AppData, events, transactions, health, resets, vision, savings, notify, notifications, sent, next_id), real data path `GOALS_HOME ?? exe_dir()` + `data/goals.json`, `app_tests.blood` (3 tests: full round-trip, habit toggle flip/create + save/load in TempDir, milestone toggle), `app/package.lock`, renders `app/screenshots/{hoy,hoy-oscuro,metas}.png`. Observed: app check ok, lint 0, test 3/3, build ok, 3 renders ok; root check ok, lint 0, test 8/8 cached; real `data/goals.json` sha256 unchanged. Parent spot-check: app `blood test` 3/3; removed stray ignored `app/.GoalsApp.exe`.
- L6 (T2 decision): share domain by merging `app/` into the root `pumpum` package (same pattern as `desktop/goals_launcher.blood` → `pumpum.launcher.main`): root `package.blood` gains the PoraUI/ui deps and root `package.lock` is regenerated; app files move to namespace `pumpum.app` with entry `pumpum.app.main`; domain (structs, default_data, mutations, derived helpers) moves to `domain.blood` (namespace `pumpum.domain`) used by `main.blood` and `app/main.blood`; `app/package.blood`/`app/package.lock` disappear.
- L7 (T2 evidence): worker created `domain.blood` (`pumpum.domain`) with all data structs + payload structs + default_data/empty_data + exe_dir/data_home/data_file + notifications engine (`check_due`) + all pure mutations + derivations; `main.blood` now routes/HTTP-only payloads/updater/autostart/toast/ticker calling `pumpum.domain.*`; `app/main.blood` namespace `pumpum.app` UI-only calling the domain; `app/app_tests.blood` rewritten to `pumpum.app`; root `package.blood` gained ui/ui.app/poraui deps, `package.lock` regenerated (21 deps); `app/package.blood` + `app/package.lock` deleted. Observed (parent spot-check): `BLOOD_NO_VERDICT_CACHE=1 blood test` 11/11, `blood check` ok, `blood lint` 0 findings; worker: both builds ok, hoy render ok unchanged, data/goals.json sha256 unchanged. Note: app toggles now go through domain so they can emit achievement notifications (intended single-source behavior); app keeps its own load/save fallbacks.
- L8 (T3 preview): screens come from Doop frames in `.refs/doop/`; T3 = Calendario + Hábitos (`.refs/doop/calendario-desktop.{html,png}`, `.refs/doop/habitos-desktop.{html,png}`), driven by real `events`, `habits`, `habit_logs`; renders `app/screenshots/calendario.png`, `app/screenshots/habitos.png`.
