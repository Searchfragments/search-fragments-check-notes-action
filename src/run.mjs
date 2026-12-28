import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { LIMIT_COMMENT, MAX_NOTE_CHARS } from './constants.mjs'
import { formatLimitComment, formatNoteComment, formatSkipComment, formatVerdictBlock, noteMarker, skipMarker, upsertVerdictBlock } from './format.mjs'
import { filterChangedNotes, listWorkspaceFiles, parsePathPatterns } from './glob.mjs'
import { listPullFiles, listPushFiles, pullNumber, readEvent, repoParts, upsertIssueComment } from './github.mjs'
import { readInputs } from './inputs.mjs'
import { LimitError, createMcpClient, endpointFromEnv } from './mcp.mjs'
import { hasContradicted } from './verdict.mjs'

export async function runAction({
  env = process.env,
  fetchImpl = fetch,
  readFile = readFileSync,
  writeFile = writeFileSync,
  log = console.log,
  error = console.error,
  now = () => new Date(),
} = {}) {
  const inputs = readInputs(env)
  const workspace = env.GITHUB_WORKSPACE || process.cwd()
  const { owner, repo } = repoParts(env)
  const { eventName, payload } = safeEvent(env, readFile)
  const issue = eventName === 'pull_request' || eventName === 'pull_request_target' ? pullNumber(payload) : null
  const date = now().toISOString().slice(0, 10)

  const changed = await resolveChangedFiles({
    env, fetchImpl, readFile, workspace, eventName, payload, owner, repo, token: inputs.githubToken,
  })
  const patterns = parsePathPatterns(inputs.paths)
  const matched = filterChangedNotes(changed, patterns)
  const selected = matched.slice(0, inputs.maxNotes)

  log(`Search Fragments: ${matched.length} changed note(s) matched; checking ${selected.length}.`)

  const client = createMcpClient({
    fetchImpl,
    endpoint: endpointFromEnv(env),
    apiKey: inputs.apiKey,
    runTag: inputs.runTag,
  })

  const checked = []
  let contradicted = false

  try {
    if (selected.length) await client.initialize()
    for (const filePath of selected) {
      let text
      try {
        text = readFile(join(workspace, filePath), 'utf8')
      } catch {
        error(`Search Fragments: could not read ${filePath}`)
        continue
      }
      if (text.length > MAX_NOTE_CHARS) {
        log(`Search Fragments: skipped ${filePath} (over the 100,000-character limit).`)
        if (issue && inputs.githubToken && owner && repo) {
          await upsertIssueComment({
            fetchImpl,
            token: inputs.githubToken,
            owner,
            repo,
            issue,
            marker: skipMarker(filePath),
            body: formatSkipComment(filePath),
          })
        }
        continue
      }

      log(`Search Fragments: checking ${filePath}`)
      const points = await client.scanDocument(text)
      checked.push({ filePath, points })
      if (hasContradicted(points)) contradicted = true

      if (inputs.writeVerdictBlock) {
        const block = formatVerdictBlock({ filePath, date, points })
        writeFile(join(workspace, filePath), upsertVerdictBlock(text, block))
      }

      if (issue && inputs.githubToken && owner && repo) {
        await upsertIssueComment({
          fetchImpl,
          token: inputs.githubToken,
          owner,
          repo,
          issue,
          marker: noteMarker(filePath),
          body: formatNoteComment({ filePath, date, points }),
        })
      }

      const counts = points.reduce((acc, p) => {
        acc[p.label] = (acc[p.label] || 0) + 1
        return acc
      }, {})
      log(`Search Fragments: ${filePath} Found ${counts.Found || 0} · Leads ${counts.Leads || 0} · Contradicted ${counts.Contradicted || 0} · Not reachable ${counts['Not reachable'] || 0}`)
    }
  } catch (err) {
    if (err instanceof LimitError || err?.isLimit) {
      log(LIMIT_COMMENT)
      if (issue && inputs.githubToken && owner && repo) {
        await upsertIssueComment({
          fetchImpl,
          token: inputs.githubToken,
          owner,
          repo,
          issue,
          marker: '<!-- search-fragments-limit -->',
          body: formatLimitComment(),
        })
      }
      return { exitCode: 0, limited: true, checked }
    }
    throw err
  }

  if (inputs.failOn === 'contradicted' && contradicted) {
    error('Search Fragments: at least one checked note has a Contradicted verdict.')
    return { exitCode: 1, limited: false, checked }
  }
  return { exitCode: 0, limited: false, checked }
}

function safeEvent(env, readFile) {
  try {
    return readEvent(env, readFile)
  } catch {
    return { eventName: env.GITHUB_EVENT_NAME || '', payload: {} }
  }
}

async function resolveChangedFiles({ env, fetchImpl, workspace, eventName, payload, owner, repo, token }) {
  if (env.SEARCH_FRAGMENTS_CHANGED_FILES) {
    return env.SEARCH_FRAGMENTS_CHANGED_FILES.split(/[\n,]/).map((s) => s.trim()).filter(Boolean)
  }
  if ((eventName === 'pull_request' || eventName === 'pull_request_target') && token && owner && repo) {
    const pull = pullNumber(payload)
    if (pull) return listPullFiles({ fetchImpl, token, owner, repo, pull })
  }
  if (eventName === 'push' && token && owner && repo) {
    return listPushFiles({
      fetchImpl,
      token,
      owner,
      repo,
      before: payload.before,
      after: payload.after || env.GITHUB_SHA,
    })
  }
  return listWorkspaceFiles(workspace)
}
