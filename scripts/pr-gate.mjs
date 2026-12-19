import { execFile } from 'node:child_process';
import { appendFile, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { promisify } from 'node:util';

const exec = promisify(execFile);
const marker = '<!-- wukong:pr-gate:v1 -->';
const sha = /^[a-f0-9]{40}$/u;
const checkName = 'Wukong PR Gate';
const exitCodes = { PASS: 0, NEEDS_WORK: 1, ERROR: 2 };

function github(env) {
  const token = env['INPUT_GITHUB-TOKEN'];
  if (!token) throw new Error('Missing GitHub Actions token.');
  return async (method, path, body) => {
    const response = await fetch(`${env.GITHUB_API_URL}/repos/${env.GITHUB_REPOSITORY}/${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      redirect: 'error',
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) throw new Error(`GitHub ${method} failed (HTTP ${response.status}).`);
    return response.json();
  };
}

export async function runCli(pr, env) {
  const args = ['gate', '--ci', '--base', pr.base.sha, '--head', pr.head.sha, '--json',
    '--reviewer', env.INPUT_REVIEWER || 'auto'];
  if (env.INPUT_COMMAND) args.push('--command', env.INPUT_COMMAND);
  const childEnv = { ...env, WUKONG_CODE_EXPERIMENTAL_PR_GATE: '1',
    WUKONG_CODE_NO_AUTO_UPDATE: '1', WUKONG_TELEMETRY: '0' };
  for (const key of ['INPUT_GITHUB-TOKEN', 'GITHUB_TOKEN', 'GH_TOKEN', 'GITHUB_OUTPUT',
    'GITHUB_STATE', 'GITHUB_ENV', 'GITHUB_PATH', 'GITHUB_STEP_SUMMARY']) delete childEnv[key];

  let stdout;
  let code = 0;
  try {
    ({ stdout } = await exec(env['INPUT_WUKONG-PATH'] || 'wukong', args, {
      cwd: env.GITHUB_WORKSPACE, env: childEnv, maxBuffer: 4 * 1024 * 1024,
    }));
  } catch (error) {
    // Exit 1 and 2 are part of the CLI contract. Never echo arbitrary child output.
    if (error.code !== 1 && error.code !== 2) throw new Error('Could not run Wukong CLI.');
    code = error.code;
    stdout = error.stdout;
  }
  let result;
  try {
    result = JSON.parse(stdout);
  } catch {
    throw new Error('Invalid Wukong output.');
  }
  return validateResult(result, code, pr);
}

export function validateResult(result, code, pr) {
  if (result?.schemaVersion !== 1 || exitCodes[result.status] !== code ||
      !Array.isArray(result.checks) || !Array.isArray(result.uncoveredItems)) {
    throw new Error('Invalid Gate verdict.');
  }
  if (result.status === 'ERROR') return result;
  const range = result.git?.range;
  if (range?.headSha !== pr.head.sha || range.baseSha !== pr.base.sha ||
      !sha.test(range.mergeBaseSha) || result.git.headSha !== pr.head.sha || result.git.dirty !== false) {
    throw new Error('Gate evidence does not match the PR.');
  }
  if (result.status === 'PASS' && (result.reviewer?.status !== 'passed' || result.reasonCode !== 'passed' ||
      !Array.isArray(result.findings) || !Array.isArray(result.risks) ||
      !result.checks.length || result.checks.some(check => check.status !== 'passed' || check.exitCode !== 0) ||
      result.findings.some(finding => finding.severity === 'blocking') ||
      result.risks.some(risk => risk.severity === 'high'))) {
    throw new Error('Incomplete Gate evidence.');
  }
  return result;
}

// Public comments use controlled labels only. Never forward model prose, shell arguments or logs.
export function proofCard(pr, result) {
  const checks = result.checks.map((check, index) => {
    const state = ['passed', 'failed', 'timed_out', 'unavailable'].includes(check.status)
      ? check.status : 'unknown';
    const name = /^(?:(?:npm|pnpm|yarn|bun)(?: run)? (?:test|lint|build|typecheck)|go test \.\/\.\.\.|cargo test|pytest|node --test(?: tests\/\*\.test\.mjs)?)$/u.test(check.command)
      ? check.command : `Check ${index + 1}`;
    return `- \`${name}\`: ${state}`;
  });
  const review = result.reviewer?.status;
  const reasons = {
    checks_failed: 'Fix the failing checks and rerun.',
    risks_blocked: 'Review the deterministic risk findings.',
    no_executable_checks: 'Configure project checks.',
    review_needs_work: 'Resolve the independent review findings.',
    incomplete_diff: 'Review coverage is incomplete. Check the diff size and excluded files.',
    range_unavailable: 'Fetch complete history for both commits.',
    checkout_mismatch: 'Check out the clean PR head.',
    empty_range: 'No committed changes to review.',
  };
  return [
    `## Wukong Delivery Proof Card · ${result.status}`,
    `Base \`${pr.base.sha}\` → Head \`${pr.head.sha}\``,
    ...checks.slice(0, 50),
    `Checks passed: ${result.checks.filter(c => c.status === 'passed').length}/${checks.length}`,
    `Independent reviewer: ${['passed', 'needs_work', 'error', 'not_run'].includes(review) ? review : 'unknown'}`,
    `Findings: ${result.findings?.length ?? 0} · Uncovered items: ${result.uncoveredItems.length}`,
    result.reviewPolicyLoaded === false ? 'Project review policy unavailable.' : '',
    result.reviewer?.status === 'not_run' ? 'Independent review was not performed.' : '',
    result.uncoveredItems.some(item => item.startsWith('Secret-like files')) ? 'Sensitive files excluded.' : '',
    result.uncoveredItems.some(item => item.startsWith('Git diff exceeded')) ? 'Diff coverage incomplete.' : '',
    Object.hasOwn(reasons, result.reasonCode) ? reasons[result.reasonCode] : '',
    result.status === 'ERROR' ? 'Verification incomplete. Check the runner configuration and rerun.' : '',
    'Use the local Wukong summary on the runner for detailed findings and uncovered items.',
  ].filter(Boolean).join('\n\n');
}

async function findComment(api, number) {
  for (let page = 1; ; page++) {
    const comments = await api('GET', `issues/${number}/comments?per_page=100&page=${page}`);
    const own = comments.find(c => c.user?.login === 'github-actions[bot]' && c.body?.startsWith(marker));
    if (own || comments.length < 100) return own;
  }
}

export async function runAction(env, event, api = github(env), verify = runCli) {
  const pr = event.pull_request;
  if (env.GITHUB_EVENT_NAME !== 'pull_request' || !env.GITHUB_REPOSITORY || !Number.isSafeInteger(event.number) ||
      pr?.base?.repo?.full_name !== env.GITHUB_REPOSITORY || pr?.head?.repo?.full_name !== env.GITHUB_REPOSITORY ||
      !sha.test(pr.base.sha) || !sha.test(pr.head.sha)) {
    throw new Error('Wukong requires a trusted same-repository pull_request event.');
  }
  const current = async () => {
    const latest = await api('GET', `pulls/${event.number}`);
    return latest.state === 'open' && latest.head.sha === pr.head.sha && latest.base.sha === pr.base.sha;
  };
  if (!await current()) throw new Error('This PR range is stale. Rerun on the current head.');
  const check = await api('POST', 'check-runs', {
    name: checkName, head_sha: pr.head.sha, status: 'in_progress',
    external_id: `wukong-pr-${event.number}-${env.GITHUB_RUN_ID}-${env.GITHUB_RUN_ATTEMPT}`,
  });
  let conclusion = 'failure';
  let summary = 'Gate execution or feedback publication failed.';
  let title = 'ERROR';
  try {
    let result;
    try {
      result = await verify(pr, env);
    } catch {
      result = { status: 'ERROR', checks: [], uncoveredItems: ['Verification failed'] };
    }
    const body = proofCard(pr, result);
    const comment = await findComment(api, event.number);
    if (!await current()) {
      conclusion = 'cancelled';
      summary = 'The PR range changed while this check was running.';
      throw new Error(summary);
    }
    const payload = { body: `${marker}\n${body}` };
    if (comment) await api('PATCH', `issues/comments/${comment.id}`, payload);
    else await api('POST', `issues/${event.number}/comments`, payload);
    // A push can arrive during the comment request. Never complete that check as a pass.
    if (!await current()) {
      conclusion = 'cancelled';
      summary = 'The PR range changed during publication.';
      throw new Error(summary);
    }
    title = result.status;
    summary = body;
    if (title === 'PASS') conclusion = 'success';
    return title;
  } finally {
    await api('PATCH', `check-runs/${check.id}`, {
      status: 'completed', conclusion, output: { title, summary },
    });
  }
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) {
  let verdict = 'ERROR';
  try {
    const event = JSON.parse(await readFile(process.env.GITHUB_EVENT_PATH, 'utf8'));
    verdict = await runAction(process.env, event);
  } catch (error) {
    console.error('Wukong PR Gate:', error.message);
  }
  await appendFile(process.env.GITHUB_OUTPUT, `verdict=${verdict}\n`);
  process.exitCode = exitCodes[verdict];
}
