---
layout: default
title: Wukong Code Documentation
description: Use Wukong Code v0.2.0 to check a change, run an independent review, and see which results you can rely on.
nav_order: 1
permalink: /
---

# What did your tests actually check?

{: .fs-6 .fw-300 }
Wukong Code is an independent QA partner for developers. **Fiery Eyes**, available in v0.2.0, reruns your project checks and flags risks. Ask for a separate review to see what still needs attention.

[Install v0.2.0](#install){: .btn .btn-primary .fs-5 .mb-4 .mb-md-0 .mr-2 }
[Download Wukong Code](https://wukong.today/download){: .btn .fs-5 .mb-4 .mb-md-0 .mr-2 }
[View the release](https://github.com/wukong-code/wukong-code/releases/tag/v0.2.0){: .btn .fs-5 .mb-4 .mb-md-0 }

{: .note }
> **Planned for v0.3.0** · [72 Transformations](https://github.com/wukong-code/wukong_cli/blob/c7e6f2fc6ddab3ca1e83ac356e997ac758e8abe6/docs/design/0.3.0-72-transformations.md) would let Wukong explore different ways to reach a goal in a local web app, then replay a problem to verify the fix. The stable CLI and the [PR Gate preview](/pr-gate/) do not include this workflow.

---

## Check a change with Fiery Eyes

The login example runs three tests. Two pass. One skips the check that should lock the account after five failed attempts. The test command exits 0.

- `wukong check` flags the added `test.skip` on line 10. No model is required.
- `wukong check --strict` exits 1 for that risk. Restoring the test exposes the lockout bug.
- If you want a fresh review of a change, configure your own model provider and run `wukong gate --summary`.

[Reproduce the skipped login test](/getting-started/#catch-a-skipped-login-test)

## Install

macOS and Linux:

```bash
curl -fsSL https://wukong.today/install.sh | sh
wukong --version
```

Windows users can download the matching x64 or ARM64 ZIP from the
[release page](https://github.com/wukong-code/wukong-code/releases/tag/v0.2.0).
Download the adjacent `.sha256` file too, then follow the exact verification,
extraction, and `PATH` steps in [Getting Started](/getting-started/#windows).

## First run

In a trusted repository with dependencies installed, run `wukong init` to create settings. Review `.wukong/checks.json` before running `wukong check`. Project scripts can use the network. No independent model runs during this check.

After confirming provider settings, destination and cost, use `wukong gate --summary` for independent review and a current proof card. `wukong summary` reads history. Never use an older card to replace a failed attempt. See [Getting started](/getting-started/) for separate steps.

## Optional coding workflows

If you also want Wukong to edit code, use a bounded Loop. You can resume a local coding session, choose an experimental role or delegate a task. See [Getting Started](/getting-started/) for permissions and limits.

### Or start a bounded Loop

```bash
# Start the TUI
wukong

# Or preview and approve a headless Loop with one run-plan digest
wukong loop "finish the current change" --dry-run --plan-out .wukong/run-plan.json
wukong loop --plan .wukong/run-plan.json --approve-plan <planDigest>
```

Inside the TUI:

```text
/provider
/loop add input validation to the signup form
/resume codex
/resume kimi
```

Every completed Gate finishes as `PASS`, `NEEDS_WORK`, or `ERROR`. TUI Ctrl-C or
`/loop pause` is resumable `PAUSED`; `/loop stop` or a headless interruption
before a Gate verdict is reported separately as `STOPPED_BY_USER`. Start with the
[Getting Started guide](/getting-started/) or browse the
[Command Reference](/commands/).

## Current product boundary

The v0.2.0 release keeps all local verification gates and Loops free and
bring-your-own-key, without a Guest trial, sign-in requirement, or monthly account
limit. The default per-run Loop safety limit is 10 iterations and can be changed
explicitly. There is no public paid plan, Checkout, hosted report workflow,
hosted inference, or managed model credit.
