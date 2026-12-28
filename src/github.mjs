const API = 'https://api.github.com'

export function readEvent(env = process.env, readFile) {
  const path = env.GITHUB_EVENT_PATH
  if (!path) return { eventName: env.GITHUB_EVENT_NAME || '', payload: {} }
  const raw = readFile(path, 'utf8')
  return { eventName: env.GITHUB_EVENT_NAME || '', payload: JSON.parse(raw) }
}

export function pullNumber(payload) {
  return payload?.pull_request?.number || payload?.number || null
}

export async function githubRequest({ fetchImpl = fetch, token, method = 'GET', path, body }) {
  const res = await fetchImpl(`${API}${path}`, {
    method,
    headers: {
      accept: 'application/vnd.github+json',
      authorization: token ? `Bearer ${token}` : undefined,
      'user-agent': 'search-fragments-github-action',
      'x-github-api-version': '2022-11-28',
      ...(body ? { 'content-type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const text = await res.text()
  let json = null
  try { json = text ? JSON.parse(text) : null } catch { json = null }
  if (!res.ok) {
    const err = new Error(`GitHub API ${method} ${path} failed (${res.status})`)
    err.status = res.status
    err.body = json
    throw err
  }
  return json
}

export async function listPullFiles({ fetchImpl, token, owner, repo, pull }) {
  const files = []
  for (let page = 1; page <= 20; page++) {
    const batch = await githubRequest({
      fetchImpl,
      token,
      path: `/repos/${owner}/${repo}/pulls/${pull}/files?per_page=100&page=${page}`,
    })
    if (!Array.isArray(batch) || !batch.length) break
    for (const f of batch) {
      if (f.status === 'removed') continue
      files.push(f.filename)
    }
    if (batch.length < 100) break
  }
  return files
}

export async function listPushFiles({ fetchImpl, token, owner, repo, before, after }) {
  if (!after) return []
  if (!before || /^0+$/.test(before)) {
    const commit = await githubRequest({
      fetchImpl,
      token,
      path: `/repos/${owner}/${repo}/commits/${after}`,
    })
    return (commit?.files ?? []).filter((f) => f.status !== 'removed').map((f) => f.filename)
  }
  const cmp = await githubRequest({
    fetchImpl,
    token,
    path: `/repos/${owner}/${repo}/compare/${before}...${after}`,
  })
  return (cmp?.files ?? []).filter((f) => f.status !== 'removed').map((f) => f.filename)
}

export async function listIssueComments({ fetchImpl, token, owner, repo, issue }) {
  const comments = []
  for (let page = 1; page <= 20; page++) {
    const batch = await githubRequest({
      fetchImpl,
      token,
      path: `/repos/${owner}/${repo}/issues/${issue}/comments?per_page=100&page=${page}`,
    })
    if (!Array.isArray(batch) || !batch.length) break
    comments.push(...batch)
    if (batch.length < 100) break
  }
  return comments
}

export async function upsertIssueComment({ fetchImpl, token, owner, repo, issue, marker, body }) {
  const comments = await listIssueComments({ fetchImpl, token, owner, repo, issue })
  const existing = comments.find((c) => typeof c.body === 'string' && c.body.includes(marker))
  if (existing) {
    return githubRequest({
      fetchImpl,
      token,
      method: 'PATCH',
      path: `/repos/${owner}/${repo}/issues/comments/${existing.id}`,
      body: { body },
    })
  }
  return githubRequest({
    fetchImpl,
    token,
    method: 'POST',
    path: `/repos/${owner}/${repo}/issues/${issue}/comments`,
    body: { body },
  })
}

export function repoParts(env = process.env) {
  const full = env.GITHUB_REPOSITORY || ''
  const [owner, repo] = full.split('/')
  return { owner, repo }
}
