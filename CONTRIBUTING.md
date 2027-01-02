# Contributing to Goals

Thanks for helping improve Goals. The project is written 100% in
[Blood](https://github.com/anomalyco/blood): native Windows UI (PoraUI over `pkg/ui`),
a local JSON API, a launcher, and release tooling. There is no JavaScript, CSS, HTML,
or application PowerShell.

## Requirements

- Windows 10/11 x86-64
- Blood `0.0.28` and LLVM/Clang 16+ (see the Blood Windows install guide)
- Git

## Local development

```powershell
$env:Path = "$env:LOCALAPPDATA\Programs\LLVM\bin;$env:LOCALAPPDATA\Programs\Blood\bin;$env:Path"

blood check
blood lint
$env:BLOOD_NO_VERDICT_CACHE = '1'; blood test

blood build pumpum.main -o .\goals.exe
blood build pumpum.app.main -o .\GoalsApp.exe
blood build pumpum.launcher.main -o .\GoalsDesktop.exe
blood build pumpum.release.main -o .\release.exe
```

- Data defaults to `data/goals.json` next to the executable; set `GOALS_HOME` to use
  another folder.
- Headless screenshots: with `GOALS_HOME` pointing to an empty folder,
  `GOALS_PORA_SCREEN=<hoy|metas|calendario|habitos|reset|vision|money|health|config|notifs>`
  and optional `GOALS_PORA_DARK=1`:
  `.\GoalsApp.exe --headless-render app\screenshots\hoy.png --frames 2`.
  Headless renders never persist data or fire notifications.
- Tests must stay green and new behavior needs a test in `main_tests.blood`
  (domain/API) or `app/app_tests.blood` (app state).

## Conventions

- Keep all mutations and derived values in `domain.blood` so app, API, and tests share
  one source of truth.
- No new `.js`, `.css`, `.html`, or application `.ps1` files.
- Follow the existing style: Spanish (rioplatense) copy, snake_case JSON fields,
  tokens from the Doop palette, PoraUI components where possible.
- Source files are UTF-8 without BOM. Do not use Windows PowerShell 5.1
  `Get-Content`/`Set-Content` on them (it breaks accents); use an editor or
  `[IO.File]::ReadAllText/WriteAllText` with `UTF8Encoding($false)`.
- Do not weaken tests to make a change pass. If a test changes, explain why in the PR.

## Pull requests

- Keep changes focused and describe what changed and how it was verified.
- Include screenshots for UI changes (light and dark when relevant).
- Run `blood check`, `blood lint`, `blood test`, and builds before opening the PR.
- Do not commit `data/`, `dist/`, executables, or personal paths.

## Releasing (maintainers)

1. Update `APP_VERSION` in `domain.blood` and `version` in `package.blood` (must match;
   `release.exe` verifies parity).
2. Update `CHANGELOG.md`.
3. Run `blood build pumpum.release.main -o .\release.exe` and then `.\release.exe`.
4. Commit, tag `vX.Y.Z`, push, and publish a GitHub release with
   `dist/Goals-X.Y.Z-windows-x86_64.zip` and `dist/SHA256SUMS.txt`.
5. Verify the in-app updater from the previous release before announcing.
