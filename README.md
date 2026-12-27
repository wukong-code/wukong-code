# Wukong Code

> Wukong Code is your independent QA partner. Check what ran, what failed, and what still needs a test.

**[Fiery Eyes · v0.2.0](docs/releases/0.2.0.md), available now.** Run your project's checks, inspect risks in a change, and request a fresh review. Wukong gives you a summary you can check against the results.

**[72 Transformations · v0.3.0](https://github.com/wukong-code/wukong_cli/blob/c7e6f2fc6ddab3ca1e83ac356e997ac758e8abe6/docs/design/0.3.0-72-transformations.md), planned.** Give Wukong a local web app and a user goal. The plan is to try different paths, reproduce problems and test the fix under the same conditions. Browser exploration is not in the stable download.

Free, local-first, bring-your-own-key CLI for macOS, Linux, and Windows.

## Install

```bash
curl -fsSL https://wukong.today/install.sh | sh
wukong --version
```

## Start

Start in a trusted project with its dependencies installed. Initialization writes settings. Provider tests require an explicit `--test-provider`.

```sh
cd your-project
wukong init
```

Inspect the commands in `.wukong/checks.json`. Scripts can access the network. This step runs without an AI reviewer.

```sh
wukong check
```

Try the [skipped login test](docs/getting-started.md#catch-a-skipped-login-test) to see how a test run can exit 0 and still miss a bug.

Confirm your model provider, data destination and cost before requesting independent review. Never substitute a previous card if this run fails.

```sh
wukong gate --summary
```

Or configure your model provider directly and open the TUI:

```bash
wukong provider
wukong
```

Inside the TUI:

```text
/loop add input validation to the signup form
```

Loop writes the change, runs your repository's checks, reviews the result, and
fixes blocking findings. A Gate or Loop ends with a clear `PASS`, `NEEDS_WORK`, or
`ERROR` result.

## Headless mode

Preview a single-confirm headless Loop run-plan first:

```bash
wukong loop "add input validation to the signup form" --dry-run --plan-out .wukong/run-plan.json
```

Review the saved plan, then approve and start with one command:

```bash
wukong loop --plan .wukong/run-plan.json --approve-plan <planDigest>
```

Missing decisions fail closed instead of starting silently.

## What's new in v0.2.0

`0.2.0` launches the Standalone Gate & Proof Foundation: `wukong init`,
`wukong provider test`, model-free `wukong check`, standalone
fresh-context `wukong gate`, sanitized PR proof cards via `wukong summary`,
tiered CLI/TUI command discovery (`wukong help --all`), and single-confirm
headless run-plans. See the
[v0.2.0 release notes](https://github.com/wukong-code/wukong-code/releases/tag/v0.2.0)
for the complete release record.

## Privacy

Your workspace data and Loop evidence stay on your machine. Model requests go
to the provider you configure. Wukong does not commit, push, or publish changes
for you.

## License

The local CLI and its source are available under the [MIT License](https://github.com/wukong-code/wukong_cli/blob/main/LICENSE).
The website and operations backend are separate private products.
