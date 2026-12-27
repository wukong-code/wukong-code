# Wukong Code Documentation

Wukong Code is an independent QA partner for developers. These docs describe the current public release, **v0.2.0**, with a free, local-first CLI and your choice of model provider.

- **[Fiery Eyes](./releases/0.2.0.md)** is available now. `wukong check` runs project checks and scans for risks. A full Gate also requires a fresh review. Inspect a sanitized summary before sharing it.
- **[72 Transformations](https://github.com/wukong-code/wukong_cli/blob/c7e6f2fc6ddab3ca1e83ac356e997ac758e8abe6/docs/design/0.3.0-72-transformations.md)** is the v0.3.0 plan. Wukong would explore different paths through a local web app, then use Fiery Eyes to check whether the same steps still fail after a fix.
- The [PR Gate preview](./pr-gate.md) works with committed changes in a development build. Browser exploration is still planned.

Maintain public documentation in English. Keep translations and internal planning material in the private documentation workspace.

## Contents

| Document | Description |
|---|---|
| [Getting Started](./getting-started.md) | Install, initialize `.wukong/`, verify changes with `check`/`gate`/`summary`, and run Loops |
| [Commands](./commands.md) | Current CLI/TUI reference for `init`, `check`, `gate`, `summary`, `loop`, Preflight, and `help --all` |
| [Configuration](./configuration.md) | Providers, `.wukong/` project config, permissions, Resume, updates, and privacy |
| [Updates and announcements](./updates-and-announcements.md) | Native upgrades, package-manager updates, and TUI announcements |
| [Changelog](../CHANGELOG.md) | Public release history |

## Quick links

- [Download Wukong Code](https://wukong.today/download)
- [Wukong Code v0.2.0](https://github.com/wukong-code/wukong-code/releases/tag/v0.2.0)
- [Live documentation](https://docs.wukong.today)
- [Report a bug](https://github.com/wukong-code/wukong-code/issues)

The current release is free and BYOK.
