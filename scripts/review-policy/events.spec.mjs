import { describe, expect, it, vi } from 'vitest';
import { resolveReviewTarget } from './events.mjs';
import { CODERABBIT_APP_ID } from './constants.mjs';
import { REPOSITORY, SHA } from './testing/fixtures.mjs';

function resolve(eventName, event, api = {}) {
  return resolveReviewTarget({
    eventName,
    event: { repository: { full_name: REPOSITORY }, ...event },
    api,
    repository: REPOSITORY,
  });
}

describe('trusted review events', () => {
  it('accepts only numeric PR identifiers, not shell or path input', async () => {
    expect(
      await resolve('pull_request_target', { pull_request: { number: 12 } }),
    ).toEqual({ kind: 'pull', number: 12 });
    for (const number of ['1/../../x', '1; exit 0', 0, undefined]) {
      await expect(
        resolve('pull_request_target', { pull_request: { number } }),
      ).rejects.toThrow('Invalid pull request reference.');
    }
  });

  it('reads relay identity from GitHub without consuming artifacts or head code', async () => {
    const api = {
      get: vi.fn().mockResolvedValue({
        repository: { full_name: REPOSITORY },
        name: 'review-policy-events',
        path: '.github/workflows/review-events.yml',
        event: 'pull_request_review',
        display_title: 'PR 12',
      }),
    };
    expect(
      await resolve('workflow_run', { workflow_run: { id: 99 } }, api),
    ).toEqual({ kind: 'pull', number: 12 });
    expect(api.get).toHaveBeenCalledWith('/actions/runs/99');
    api.get.mockResolvedValue({
      name: 'review-policy-events',
      path: 'untrusted.yml',
    });
    await expect(
      resolve('workflow_run', { workflow_run: { id: 99 } }, api),
    ).rejects.toThrow('Review relay could not be verified.');
  });

  it('accepts CodeRabbit check events and ignores other source apps', async () => {
    const check_run = {
      name: 'CodeRabbit',
      app: { id: CODERABBIT_APP_ID },
      head_sha: SHA,
    };
    expect(await resolve('check_run', { check_run })).toEqual({
      kind: 'commit',
      sha: SHA,
    });
    expect(
      await resolve('check_run', {
        check_run: { ...check_run, app: { id: 15368 } },
      }),
    ).toBeNull();
  });

  it('rejects mismatched repositories and unsupported events', async () => {
    await expect(
      resolve('pull_request_target', {
        repository: { full_name: 'other/repo' },
      }),
    ).rejects.toThrow('Review event repository does not match.');
    await expect(resolve('push', {})).rejects.toThrow(
      'Unsupported review event.',
    );
  });
});
