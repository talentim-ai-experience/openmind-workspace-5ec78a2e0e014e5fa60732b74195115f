import { setTimeout as delay } from 'node:timers/promises';
import { SHA_PATTERN, STATUS_CONTEXT } from './constants.mjs';

const API_ORIGIN = 'https://api.github.com';
const MAX_PAGES = 50;

export function createGitHubClient({ repository, token, fetchImpl = fetch }) {
  if (
    !/^[A-Za-z0-9][A-Za-z0-9-]*\/[A-Za-z0-9_.-]+$/.test(repository ?? '') ||
    ['.', '..'].includes(repository?.split('/')[1]) ||
    !token
  )
    throw new Error('GitHub review-policy credentials are unavailable.');
  const prefix = `/repos/${repository}`;

  async function request(path, body) {
    const url = new URL(`${API_ORIGIN}${prefix}${path}`);
    if (!path.startsWith('/') || !url.pathname.startsWith(`${prefix}/`))
      throw new Error('Invalid metadata path.');
    for (let attempt = 0; attempt < 2; attempt++) {
      let response;
      try {
        response = await fetchImpl(url.href, {
          method: body === undefined ? 'GET' : 'POST',
          redirect: 'error',
          headers: {
            Accept: 'application/vnd.github+json',
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
            'X-GitHub-Api-Version': '2022-11-28',
          },
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: AbortSignal.timeout(15000),
        });
      } catch {
        if (attempt === 0) {
          await delay(250);
          continue;
        }
        throw new Error('GitHub metadata request failed.');
      }
      if (response.status >= 500 && attempt === 0) {
        await delay(250);
        continue;
      }
      if (!response.ok) throw new Error('GitHub metadata request failed.');
      try {
        return await response.json();
      } catch {
        throw new Error('GitHub metadata response is invalid.');
      }
    }
    throw new Error('GitHub metadata request failed.');
  }

  async function list(path, key) {
    const items = [];
    const separator = path.includes('?') ? '&' : '?';
    for (let page = 1; page <= MAX_PAGES; page++) {
      const data = await request(
        `${path}${separator}per_page=100&page=${page}`,
      );
      const batch = key === undefined ? data : data?.[key];
      if (!Array.isArray(batch))
        throw new Error('GitHub metadata response is invalid.');
      items.push(...batch);
      if (batch.length < 100) return items;
    }
    throw new Error('GitHub metadata pagination limit reached.');
  }

  function publish(sha, decision) {
    if (!SHA_PATTERN.test(sha)) throw new Error('Invalid commit reference.');
    return request(`/statuses/${sha}`, {
      context: STATUS_CONTEXT,
      state: decision.state,
      description: decision.description,
    });
  }

  return { get: request, list, publish };
}
