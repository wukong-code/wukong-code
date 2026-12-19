import assert from 'node:assert/strict';
import { test } from 'node:test';

import { runAction, validateResult } from '../scripts/pr-gate.mjs';

const env = { GITHUB_EVENT_NAME: 'pull_request', GITHUB_REPOSITORY: 'example/project' };
const repo = { full_name: env.GITHUB_REPOSITORY };
const pr = { state: 'open', base: { repo, sha: 'a'.repeat(40) }, head: { repo, sha: 'b'.repeat(40) } };
const event = { number: 42, pull_request: pr };
const record = {
  schemaVersion: 1, status: 'PASS', reasonCode: 'passed',
  git: { headSha: pr.head.sha, dirty: false,
    range: { baseSha: pr.base.sha, headSha: pr.head.sha, mergeBaseSha: pr.base.sha } },
  checks: [{ command: 'npm test', status: 'passed', exitCode: 0 }],
  reviewer: { status: 'passed', summary: 'private prose' },
  uncoveredItems: ['private transcript'], findings: [], risks: [],
};

function fakeGitHub() {
  const comments = [{ id: 1, body: '<!-- wukong:pr-gate:v1 -->', user: { login: 'someone' } }];
  const checks = [];
  let latest = pr;
  async function api(method, path, body) {
    if (method === 'GET' && path === 'pulls/42') return latest;
    if (method === 'GET' && path.startsWith('issues/42/comments?')) return comments;
    if (method === 'POST' && path === 'check-runs') {
      const check = { ...body, id: checks.length + 1 };
      checks.push(check);
      return check;
    }
    if (method === 'PATCH' && path.startsWith('check-runs/')) {
      return Object.assign(checks[Number(path.split('/')[1]) - 1], body);
    }
    if (method === 'POST' && path === 'issues/42/comments') {
      comments.push({ ...body, id: 2, user: { login: 'github-actions[bot]' } });
      return {};
    }
    if (method === 'PATCH' && path === 'issues/comments/2') return Object.assign(comments[1], body);
    assert.fail(`Unexpected request ${method} ${path}`);
  }
  return { api, comments, checks, setLatest(value) { latest = value; } };
}

test('reruns update only the bot card, tied to the current commit, without free-form text', async () => {
  const { api, checks, comments } = fakeGitHub();
  const failed = { ...record, status: 'NEEDS_WORK', reasonCode: 'checks_failed',
    checks: [{ command: 'private command', status: 'failed', exitCode: 1 }] };
  assert.equal(await runAction(env, event, api, async () => failed), 'NEEDS_WORK');
  assert.match(comments[1].body, /Fix the failing checks/u);
  assert.doesNotMatch(comments[1].body, /private/u);
  assert.equal(await runAction(env, event, api, async () => record), 'PASS');
  assert.equal(comments.length, 2);
  assert.equal(comments[0].body, '<!-- wukong:pr-gate:v1 -->');
  assert.match(comments[1].body, /npm test/u);
  assert.ok(comments[1].body.includes(pr.head.sha));
  assert.doesNotMatch(comments[1].body, /private/u);
  assert.deepEqual(checks.map(c => c.conclusion), ['failure', 'success']);
  assert.ok(checks.every(c => c.head_sha === pr.head.sha));
});

test('late old results cannot overwrite a newer card', async () => {
  const { api, checks, comments, setLatest } = fakeGitHub();
  await assert.rejects(runAction(env, event, api, async () => {
    setLatest({ ...pr, head: { ...pr.head, sha: 'c'.repeat(40) } });
    return record;
  }), /range changed/u);
  assert.equal(checks[0].conclusion, 'cancelled');
  assert.equal(comments.length, 1);
});

test('fork and privileged events never run PR code or write feedback', async () => {
  const reject = () => assert.fail('unexpected call');
  const fork = { ...pr, head: { ...pr.head, repo: { full_name: 'fork/project' } } };
  await assert.rejects(runAction(env, { ...event, pull_request: fork }, reject, reject), /trusted/u);
  await assert.rejects(runAction({ ...env, GITHUB_EVENT_NAME: 'pull_request_target' }, event, reject, reject), /trusted/u);
});

test('invalid evidence cannot pass or leak CLI errors into comments', async () => {
  for (const bad of [{ git: { ...record.git, dirty: true } }, { checks: [] },
    { reviewer: { status: 'not_run' } }, { findings: [{ severity: 'blocking' }] },
    { git: { ...record.git, headSha: pr.base.sha } }]) {
    assert.throws(() => validateResult({ ...record, ...bad }, 0, pr));
  }
  assert.throws(() => validateResult(record, 1, pr));
  assert.equal(validateResult(record, 0, pr), record);
  const { api, comments, checks } = fakeGitHub();
  assert.equal(await runAction(env, event, api, async () => { throw new Error('private'); }), 'ERROR');
  assert.equal(checks[0].conclusion, 'failure');
  assert.doesNotMatch(comments[1].body, /private/u);
});

test('partial write failure leaves a failed Check', async () => {
  const { api, checks } = fakeGitHub();
  await assert.rejects(runAction(env, event, (method, path, body) => {
    if (method === 'POST' && path.includes('comments')) throw new Error('write denied');
    return api(method, path, body);
  }, async () => record), /write denied/u);
  assert.equal(checks[0].conclusion, 'failure');
});

test('a new push updates the existing comment and records a check on the new head', async () => {
  const { api, checks, comments, setLatest } = fakeGitHub();
  await runAction(env, event, api, async () => record);
  const headSha = 'd'.repeat(40);
  const next = { ...pr, head: { ...pr.head, sha: headSha } };
  setLatest(next);
  const updated = { ...record, git: { ...record.git, headSha, range: { ...record.git.range, headSha } } };
  await runAction(env, { ...event, pull_request: next }, api, async () => validateResult(updated, 0, next));
  assert.equal(comments.length, 2);
  assert.ok(comments[1].body.includes(headSha));
  assert.ok(!comments[1].body.includes(pr.head.sha));
  assert.deepEqual(checks.map(c => c.head_sha), [pr.head.sha, headSha]);
  await assert.rejects(runAction(env, event, api, async () => record), /stale/u);
  assert.equal(checks.length, 2);
});
