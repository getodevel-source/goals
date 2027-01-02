# Changelog

All notable changes to Goals are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/) and the project uses semantic
versioning.

## [0.7.0] — 2026-01-02

### Added

- **Foto de perfil / avatar**: en Configuración → Tu perfil se puede elegir una imagen
  (PNG/JPG/BMP/GIF), se recorta en cuadrado y se guarda a 128×128 en `data/avatar.rgba`;
  se muestra en el sidebar y en Configuración, con botones Cambiar/Quitar y fallback de
  iniciales. El avatar del sidebar abre Configuración.
- **Logo real dentro de la app**: el icono de Goals (montañas, sol y bandera) se empaqueta
  como `assets/logo-128.rgba` y se dibuja en el sidebar, en el onboarding y en Acerca de,
  reemplazando el icono genérico de destellos.
- **Doop**: nuevo componente `BrandMark` con el logo real y `AvatarPhoto` con anillo y
  slot de foto; frames del canvas actualizados con la marca real. Componentes del sistema
  (Button, IconButton, Chip, FilterPill, NavItem, StatCard, Card, HabitCell, WaterCup,
  TxRow, VisionTile, Switch, CategoryRow, HabitRow, MilestoneRow, MoodOption, PromptCard,
  MiniStat, AccentSwatch) mejorados con transiciones, hover y estados activos.
- **Animaciones y micro-interacciones**: badge animado de no leídas en el sidebar,
  píldoras de filtro con spring, vasos de agua con llenado animado, borde de hover en
  paneles, tiles de stat redondeados y avatar clickeable.
- Instalaciones actualizadas reciben `licenses/` y limpian `data/updates/` tras aplicar
  la actualización (el actualizador nuevo se ejercita de punta a punta desde v0.6.0).

### Fixed

- El avatar vacío del sidebar y Configuración usa la inicial `?` de forma consistente.

## [0.6.0] — 2026-01-02

### Added

- Production/open-source baseline: MIT license, third-party notices and bundled
  license files, privacy and security policies, contributing guide, code of conduct,
  changelog, GitHub issue/PR templates, and a Windows CI workflow.
- Release tooling verifies `APP_VERSION` matches `package.blood` and bundles
  `LICENSE`, `THIRD_PARTY_NOTICES.md`, `CHANGELOG.md`, `PRIVACY.md`, and `licenses/`
  in the release zip.
- App: quick-add suggestion chips on Hoy, true best habit streaks, progress rounding,
  clearer empty/onboarding states, and a 10th sidebar entry for Notifications.
- In-app diagnostics: copy system info from Configuración.

### Changed

- The API now reloads `data/goals.json` on every request and tick and persists inside
  the mutex, so it can no longer serve or write stale state over app changes.
- The API binds to loopback by default (`GOALS_BIND=any` exposes it on the LAN);
  request bodies are capped at 2 MiB; PIN checks are constant-time, validate digits,
  and the PIN is omitted from `/api/state` and `/api/export`.
- Imports are sanitized (IDs, flows, orphan habit logs) and write a
  `data/goals.before-import.json` backup first. Corrupt data is moved to timestamped
  `goals.old*.json` backups without overwriting previous ones.
- Updater: validates release tags, downloads over HTTPS only, installs into the
  executable folder (not the data folder), aborts on copy failures, waits for running
  processes, and only relaunches processes that were running.
- PowerShell helpers normalize typographic quotes and control characters; autostart
  writes UTF-16LE VBS and handles existing `.off` files; launcher uses its own folder
  and a bounded wait; settings PIN validation rejects empty/short PINs.
- UI polish: moved the decorative sun away from header actions, fixed Health's
  duplicate "Hoy" control and mood sync, improved calendar neighbors/event pills,
  segmented controls, contrast for light habit cells and future days, Vision dark
  tiles/action scrim, Money comparison copy, Reset placeholders, Config copy and
  version redundancy, notification primary action hierarchy, and micro-typography.

### Fixed

- Stale API state could overwrite app edits on every tick or request.
- Corrupt/schema-mismatched `goals.json` could be overwritten if `goals.old.json`
  already existed.
- `habit_best_streak` reported the current streak instead of the historical best.
- Invalid times such as `zz:zz` passed validation; future habit toggles were accepted
  via the API.
- `sha256_file` could return the hash of empty bytes on read failure.

## [0.5.3] — 2026-01-02

### Fixed

- Sidebar active indicator width; progress bars using a `fr` grid (`fill_bar`) instead
  of overflowing fixed widths; uniform page scrolling with bottom padding; compact
  empty states; header bell/theme controls on every screen; contrast adjustments;
  calendar today/selected flags and legend; long-title rows; flexible water cups;
  notifications schedule rows; health save footer; duplicated CTAs/chips removed;
  compact header under 1180 px.

## [0.5.2] — 2026-01-01

### Fixed

- Window could stay hidden after updating from the old updater; new updater launches
  the app normally and the app forces a second `ShowWindow` on first frame.

## [0.5.1] — 2026-01-01

### Fixed

- Updater could not replace running executables; now closes app/API, copies per file
  with retries, supports the transitional `api/goals.exe` layout, logs to
  `data/update-apply.log`, and relaunches.

## [0.5.0] — 2026-01-01

### Added

- Full CRUD, validations, undo/confirmations, empty states, onboarding, real Tailscale
  status, persisted dark theme, bundled Fraunces TTF, 20 light/dark screenshots, and
  28 tests.

[0.7.0]: https://github.com/getodevel-source/goals/compare/v0.6.0...v0.7.0
[0.6.0]: https://github.com/getodevel-source/goals/compare/v0.5.3...v0.6.0
[0.5.3]: https://github.com/getodevel-source/goals/releases/tag/v0.5.3
[0.5.2]: https://github.com/getodevel-source/goals/releases/tag/v0.5.2
[0.5.1]: https://github.com/getodevel-source/goals/releases/tag/v0.5.1
[0.5.0]: https://github.com/getodevel-source/goals/releases/tag/v0.5.0
