import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { LIMIT_COMMENT } from '../src/constants.mjs'
import { runAction } from '../src/run.mjs'
import { initOk, jsonResponse, scanResult, toolOk } from './helpers.mjs'

function workspaceWith(files) {
  const dir = mkdtempSync(join(tmpdir(), 'sf-gha-'))
  for (const [name, content] of Object.entries(files)) {
    const full = join(dir, name)
    mkdirSync(join(full, '..'), { recursive: true })
    writeFileSync(full, content)
  }
  return dir
}

function mockFetch({ scan, comments = [], onComment } = {}) {
  const posted = []
  const fetchImpl = async (url, init = {}) => {
    const href = String(url)
    if (href.includes('/api/mcp') || href.includes('example.test')) {
      const body = JSON.parse(init.body)
      if (body.method === 'initialize') return jsonResponse(initOk(), { headers: { 'mcp-session-id': 'sess' } })
      if (body.method === 'notifications/initialized') return jsonResponse('', { status: 202 })
      if (scan) return scan({ body, init })
      return jsonResponse(toolOk(scanResult([{ status: 'checked', verdict: 'supported', text: 'Point', evidence: [] }])))
    }
    if (href.includes('/pulls/') && href.includes('/files')) {
      return jsonResponse([{ filename: 'notes/a.md', status: 'modified' }, { filename: 'notes/b.md', status: 'added' }])
    }
    if (href.includes('/issues/') && href.includes('/comments') && (!init.method || init.method === 'GET')) {
      return jsonResponse(comments)
    }
    if (href.includes('/comments')) {
      const body = JSON.parse(init.body)
      posted.push({ url: href, method: init.method || 'POST', body: body.body })
      onComment?.(body.body)
      return jsonResponse({ id: 1, body: body.body })
    }
    return jsonResponse({ message: 'unhandled ' + href }, { status: 500 })
  }
  return { fetchImpl, posted }
}

function baseEnv(dir, extra = {}) {
  return {
    GITHUB_WORKSPACE: dir,
    GITHUB_REPOSITORY: 'Searchfragments/sample',
    GITHUB_EVENT_NAME: 'pull_request',
    GITHUB_EVENT_PATH: join(dir, 'event.json'),
    INPUT_PATHS: '**/*.md',
    INPUT_MAX_NOTES: '10',
    INPUT_FAIL_ON: 'none',
    INPUT_WRITE_VERDICT_BLOCK: 'false',
    INPUT_API_KEY: '',
    INPUT_RUN_TAG: '',
    INPUT_GITHUB_TOKEN: 'ghs_test',
    SEARCH_FRAGMENTS_URL: 'https://example.test/api/mcp',
    ...extra,
  }
}

test('max_notes caps how many changed notes are checked', async () => {
  const dir = workspaceWith({
    'event.json': JSON.stringify({ pull_request: { number: 7 } }),
    'notes/a.md': 'Alpha claim.',
    'notes/b.md': 'Beta claim.',
    'notes/c.md': 'Gamma claim.',
  })
  const checked = []
  const { fetchImpl } = mockFetch({
    scan: ({ body }) => {
      checked.push(body.params.arguments.document)
      return jsonResponse(toolOk(scanResult([{ status: 'checked', verdict: 'supported', text: 'Point', evidence: [] }])))
    },
  })
  const result = await runAction({
    env: baseEnv(dir, {
      INPUT_MAX_NOTES: '2',
      SEARCH_FRAGMENTS_CHANGED_FILES: 'notes/a.md,notes/b.md,notes/c.md',
    }),
    fetchImpl,
    log() {},
    error() {},
  })
  assert.equal(result.exitCode, 0)
  assert.equal(checked.length, 2)
})

test('notes over 100,000 characters are skipped and commented', async () => {
  const dir = workspaceWith({
    'event.json': JSON.stringify({ pull_request: { number: 3 } }),
    'notes/big.md': 'x'.repeat(100_001),
  })
  const { fetchImpl, posted } = mockFetch()
  const result = await runAction({
    env: baseEnv(dir, { SEARCH_FRAGMENTS_CHANGED_FILES: 'notes/big.md' }),
    fetchImpl,
    log() {},
    error() {},
  })
  assert.equal(result.exitCode, 0)
  assert.equal(result.checked.length, 0)
  assert.equal(posted.length, 1)
  assert.match(posted[0].body, /100,000-character limit/)
})

test('429 / daily cap posts the exact comment and exits 0 even when fail_on is contradicted', async () => {
  const dir = workspaceWith({
    'event.json': JSON.stringify({ pull_request: { number: 4 } }),
    'notes/a.md': 'Alpha claim.',
  })
  const { fetchImpl, posted } = mockFetch({
    scan: () => jsonResponse('too many', { status: 429 }),
  })
  const result = await runAction({
    env: baseEnv(dir, {
      INPUT_FAIL_ON: 'contradicted',
      SEARCH_FRAGMENTS_CHANGED_FILES: 'notes/a.md',
    }),
    fetchImpl,
    log() {},
    error() {},
  })
  assert.equal(result.exitCode, 0)
  assert.equal(result.limited, true)
  assert.equal(posted.length, 1)
  assert.ok(posted[0].body.includes(LIMIT_COMMENT))
})

test('fail_on none stays green; fail_on contradicted exits 1', async () => {
  const dir = workspaceWith({
    'event.json': JSON.stringify({ pull_request: { number: 5 } }),
    'notes/a.md': 'The Great Wall is visible from the Moon.',
  })
  const contradictedScan = () => jsonResponse(toolOk(scanResult([
    { status: 'checked', verdict: 'unsupported', text: 'The Great Wall is visible from the Moon.', evidence: [] },
  ])))

  const green = await runAction({
    env: baseEnv(dir, { INPUT_FAIL_ON: 'none', SEARCH_FRAGMENTS_CHANGED_FILES: 'notes/a.md' }),
    fetchImpl: mockFetch({ scan: contradictedScan }).fetchImpl,
    log() {},
    error() {},
  })
  assert.equal(green.exitCode, 0)

  const red = await runAction({
    env: baseEnv(dir, { INPUT_FAIL_ON: 'contradicted', SEARCH_FRAGMENTS_CHANGED_FILES: 'notes/a.md' }),
    fetchImpl: mockFetch({ scan: contradictedScan }).fetchImpl,
    log() {},
    error() {},
  })
  assert.equal(red.exitCode, 1)
})

test('write_verdict_block inserts the Obsidian-style block', async () => {
  const dir = workspaceWith({
    'event.json': JSON.stringify({ pull_request: { number: 6 } }),
    'notes/a.md': '# Note\n\nMarie Curie won two Nobel Prizes.\n',
  })
  const { fetchImpl } = mockFetch({
    scan: () => jsonResponse(toolOk(scanResult([
      { status: 'checked', verdict: 'supported', text: 'Marie Curie won two Nobel Prizes.', evidence: [{ title: 'Nobel', url: 'https://www.nobelprize.org/', quote: 'Nobel Prize' }] },
    ]))),
  })
  await runAction({
    env: baseEnv(dir, {
      INPUT_WRITE_VERDICT_BLOCK: 'true',
      SEARCH_FRAGMENTS_CHANGED_FILES: 'notes/a.md',
    }),
    fetchImpl,
    log() {},
    error() {},
    now: () => new Date('2026-12-28T00:00:00Z'),
  })
  const updated = readFileSync(join(dir, 'notes/a.md'), 'utf8')
  assert.ok(updated.includes('<!-- search-fragments:start -->'))
  assert.ok(updated.includes('## Checked by Search Fragments'))
  assert.ok(updated.includes('**Found**'))
})

test('re-run updates the existing PR comment for a note', async () => {
  const dir = workspaceWith({
    'event.json': JSON.stringify({ pull_request: { number: 8 } }),
    'notes/a.md': 'Alpha claim.',
  })
  const { fetchImpl, posted } = mockFetch({
    comments: [{ id: 99, body: '<!-- search-fragments-note: notes/a.md -->\n\nold' }],
  })
  await runAction({
    env: baseEnv(dir, { SEARCH_FRAGMENTS_CHANGED_FILES: 'notes/a.md' }),
    fetchImpl,
    log() {},
    error() {},
  })
  assert.equal(posted.length, 1)
  assert.equal(posted[0].method, 'PATCH')
  assert.match(posted[0].url, /\/comments\/99$/)
})
