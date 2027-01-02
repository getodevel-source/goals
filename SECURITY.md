# Security Policy

## Supported versions

Security fixes are provided for the latest published release on
[GitHub Releases](https://github.com/getodevel-source/goals/releases).

## Reporting a vulnerability

Please do **not** open a public issue for security problems. Report them privately
through GitHub's **Security → Report a vulnerability** form in the repository, or
contact the maintainer listed on the repository profile. Include:

- Goals version (visible in Configuración or `VERSION`)
- Windows version
- Steps to reproduce
- Impact and any proof of concept

You can expect an acknowledgement within a few days. Please give the maintainer a
reasonable window to ship a fix before public disclosure.

## Security model

- **Local data**: `data/goals.json` is stored unencrypted on your machine. Anyone with
  access to your Windows account or the app folder can read it. Do not store secrets
  in Goals notes.
- **Local API**: `goals.exe` binds to `127.0.0.1:8787` by default. Set
  `GOALS_BIND=any` only if you intentionally want other devices (for example over
  Tailscale) to reach it. Tailscale Serve is the recommended remote access path.
- **PIN**: an optional PIN (`x-goals-pin` header) gates all API routes except
  `/api/health`. The PIN is stored locally in `goals.json` and is not returned by
  `/api/state` or `/api/export`. It is not a substitute for transport security; do not
  expose the API to the public internet.
- **Updates**: the updater downloads releases over HTTPS from this repository,
  verifies the zip SHA-256 against `SHA256SUMS.txt`, and applies files only after
  verification. Releases are not code-signed yet, so Windows SmartScreen may warn.
  Verify `SHA256SUMS.txt` from the release page if you want to check a download
  manually.
- **No secrets in the repository**: never commit `data/`, backups, tokens, or personal
  paths. `.gitignore` excludes runtime data and build artifacts.
- **Reporting other bugs**: use GitHub Issues with the bug report template.
