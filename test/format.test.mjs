import { test } from 'node:test'
import assert from 'node:assert/strict'
import { LIMIT_COMMENT, NOT_REACHABLE_NOTE } from '../src/constants.mjs'
import {
  formatLimitComment,
  formatNoteComment,
  formatSkipComment,
  formatVerdictBlock,
  noteMarker,
  upsertVerdictBlock,
} from '../src/format.mjs'

const points = [
  {
    label: 'Found',
    text: 'Marie Curie won two Nobel Prizes.',
    note: '',
    sources: [{ title: 'Nobel Prize', url: 'https://www.nobelprize.org/curie', quote: 'two Nobel Prizes', host: 'nobelprize.org' }],
  },
  {
    label: 'Not reachable',
    text: 'A half-remembered paper.',
    note: '',
    sources: [],
  },
]

test('verdict block matches Obsidian export conventions', () => {
  const block = formatVerdictBlock({ filePath: 'notes/curie.md', date: '2026-12-28', points })
  assert.match(block, /^## Checked by Search Fragments/m)
  assert.match(block, /`notes\/curie.md` · 2026-12-28/)
  assert.match(block, /Found 1 · Leads 0 · Contradicted 0 · Not reachable 1/)
  assert.match(block, /\*\*Found\*\* #search-fragments #found/)
  assert.match(block, /\*\*Not reachable\*\* #search-fragments #not-reachable/)
  assert.match(block, /\[Nobel Prize\]\(https:\/\/www.nobelprize.org\/curie\) \(nobelprize.org\)/)
  assert.match(block, /> two Nobel Prizes/)
  assert.ok(block.includes(NOT_REACHABLE_NOTE))
})

test('PR comment is idempotent via hidden marker', () => {
  const body = formatNoteComment({ filePath: 'notes/curie.md', date: '2026-12-28', points })
  assert.ok(body.startsWith(noteMarker('notes/curie.md')))
  assert.ok(body.includes('## Checked by Search Fragments'))
})

test('skip, limit, and verdict-block insert/update', () => {
  assert.match(formatSkipComment('big.md'), /100,000-character limit/)
  assert.equal(formatLimitComment().includes(LIMIT_COMMENT), true)
  const first = upsertVerdictBlock('# Note\n', '## Checked by Search Fragments\n')
  assert.ok(first.includes('<!-- search-fragments:start -->'))
  const second = upsertVerdictBlock(first, '## Checked by Search Fragments\nupdated\n')
  assert.equal(second.split('<!-- search-fragments:start -->').length, 2)
  assert.ok(second.includes('updated'))
})
