---
layout: default
title: PR Gate preview
description: Run Wukong on committed GitHub pull request changes and review the proof card.
permalink: /pr-gate/
nav_order: 4
---

# Verify a pull request with Wukong

This guide covers an **experimental extension of Fiery Eyes** for committed changes. The v0.2.0 stable CLI supports local Gate. For this preview you need a development build that exposes `gate --ci` and the Action source in this repository. Live Check and comment updates still need verification.

The [v0.3.0 plan for 72 Transformations](https://github.com/wukong-code/wukong_cli/blob/c7e6f2fc6ddab3ca1e83ac356e997ac758e8abe6/docs/design/0.3.0-72-transformations.md) focuses on exploring web apps. This PR workflow reports evidence from project checks and review. It does not explore the app for you.

## Try a manual report first

The v0.2.0 download has no initialization preview or per-item checklist. With a preview build, inspect `wukong init --dry-run` before writing settings. Follow the [checklist guide](https://github.com/wukong-code/wukong_cli/blob/main/docs/user-guide.md) to bind required items to the current check output. A zero script exit alone cannot verify an omitted item.

For an invited trial, use the current `gate --summary` output. Inspect the card, remove private names or paths, and manually attach it to the matching PR head. Identify the objective, check configuration, execution time, reviewer status, gaps and next action. After any push, mark the old card stale and rerun against the new head. A local check without independent review cannot grant a Gate PASS.

## Review the exact head locally

Fetch the base and head histories. In a clean, full checkout of the PR head, set
`BASE_SHA` and `HEAD_SHA` to the full commit IDs from the PR event. Configure a
reviewer and your project's checks first.

```sh
WUKONG_CODE_EXPERIMENTAL_PR_GATE=1 wukong gate --ci \
  --base "$BASE_SHA" --head "$HEAD_SHA" --summary
```

The diff starts at the unique merge base and ends at the PR head. Changes made
only on the target branch stay outside the review. The runner executes checks
at the head. A missing commit, shallow clone, dirty checkout, empty range, or
incomplete text diff prevents a pass. Use `--json` for structured output or
`--save-summary` with a path outside the checkout for a local Markdown report.

| Exit | Verdict | Meaning |
|---|---|---|
| 0 | PASS | Project checks, risk policy and fresh review passed for this head. |
| 1 | NEEDS_WORK | Missing or failed checks, blocking risks or reviewer findings require attention. |
| 2 | ERROR | Verification could not finish. Inspect the reason and rerun. |

## Connect GitHub Actions

Use a trusted runner with a preview CLI on PATH, a configured reviewer, and the
project's dependencies available. Only run this job for trusted branches.
Project checks execute code from the PR with access to the runner's environment.
Use a protected environment with approval if contributors can push untrusted
code to this repository. The Action rejects forks and `pull_request_target`.

Replace `ACTION_COMMIT_SHA` with the reviewed full SHA of the distribution
repository containing `action.yml`. The example serializes runs per PR so
concurrent jobs cannot create competing comments. Keep this concurrency group
for every workflow posting the same card.

{% raw %}
```yaml
name: PR verification
on: pull_request
concurrency:
  group: wukong-pr-${{ github.event.pull_request.number }}
  cancel-in-progress: false
jobs:
  verify:
    if: github.event.pull_request.head.repo.full_name == github.repository
    runs-on: [self-hosted, wukong]
    timeout-minutes: 20
    permissions:
      contents: read
      checks: write
      pull-requests: write
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1
        with:
          ref: ${{ github.event.pull_request.head.sha }}
          fetch-depth: 0
          persist-credentials: false
      - uses: wukong-code/wukong-code@ACTION_COMMIT_SHA
        with:
          command: npm test
```
{% endraw %}

Set `command` to a trusted project check or omit it to use project discovery.
The optional `wukong-path` selects a trusted executable. The `reviewer` input
accepts `auto`, `provider`, `claude`, `codex`, or `gemini`. The Action enables
the preview flag for its CLI process. It uses the job token for the Check and
bot comment. Only the tested head gets a Check. Before writing the comment,
the Action checks that the PR is still open and both SHAs still match.

The public card reports check outcomes, reviewer state, finding and coverage
counts, and common failure reasons. Custom commands appear by number. Inspect
the restricted runner's local `wukong summary` for detailed findings.

## Replay a real change

[Distribution PR #4](https://github.com/wukong-code/wukong-code/pull/4) corrected
the npm distribution claim in three documents. Reproduce it in a fresh clone:

```sh
git clone https://github.com/wukong-code/wukong-code.git pr-gate-replay
cd pr-gate-replay
git fetch origin refs/pull/4/head
git checkout --detach ac6f2fe8cd5ffeb1ac748527a8a74b8f1e69b36c
WUKONG_CODE_EXPERIMENTAL_PR_GATE=1 wukong gate --ci \
  --base 530aa014694f3862e764372a1e513a985a916211 \
  --head ac6f2fe8cd5ffeb1ac748527a8a74b8f1e69b36c \
  --command 'node --test tests/*.test.mjs' --reviewer codex --summary
```

Two local runs using the original commits, Node checks and an authenticated
Codex reviewer returned PASS. Both recorded the missing project review policy.
A simulated GitHub API recorded two successful Checks and one updated bot
comment. The historical PR has no live Wukong writeback from this replay.
