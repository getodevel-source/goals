# Privacy

Goals is a local-first desktop planner. It does not include telemetry, analytics,
advertising, crash reporting, or user accounts.

## Where your data lives

- `data/goals.json` inside the app folder (or `<GOALS_HOME>/data/goals.json` if
  `GOALS_HOME` is set) contains your planner data: profile, goals, habits, events,
  finances, health notes, monthly resets, vision board, focus tasks, settings, and
  notification history.
- `data/goals.export.json` is written only when you click **Exportar respaldo**.
- `data/goals.before-import.json` is written before importing a backup.
- `data/goals.old*.json` are timestamped copies created if `goals.json` cannot be read.
- `data/ui_dark` stores the theme preference.
- `data/update-apply.log` stores the updater result log.
- `data/updates/` is temporary space used while downloading an update and is removed
  after the update is applied.

## Network activity

Goals only contacts the network in these cases:

- **Update check / install**: HTTPS requests to `github.com` and
  `raw.githubusercontent.com` to read the latest release tag, download
  `SHA256SUMS.txt`, and download the release zip. No personal data is sent.
- **Tailscale / API access (optional)**: the local API listens on `127.0.0.1:8787` by
  default. If you set `GOALS_BIND=any` and expose it through Tailscale Serve or another
  proxy, clients you authorize can read and modify your local data. You control that
  setup and its access controls.
- **Test notification**: uses the local Windows notification system; no network.

The app does not use a browser engine or embed remote content.

## Your control

- Delete all data from **Configuración → Borrar todos los datos** (a backup is exported
  first).
- Delete the app folder to remove everything.
- No data is ever uploaded by Goals.
