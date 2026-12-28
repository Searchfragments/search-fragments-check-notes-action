import { test } from 'node:test'
import assert from 'node:assert/strict'
import { filterChangedNotes, globToRegExp, matchPath, parsePathPatterns } from '../src/glob.mjs'

test('paths split on commas and newlines', () => {
  assert.deepEqual(parsePathPatterns('**/*.md, notes/*.md\nvault/**/*.md'), ['**/*.md', 'notes/*.md', 'vault/**/*.md'])
})

test('glob matching for changed Markdown files', () => {
  assert.equal(matchPath('README.md', ['**/*.md']), true)
  assert.equal(matchPath('notes/a.md', ['**/*.md']), true)
  assert.equal(matchPath('notes/deep/b.md', ['**/*.md']), true)
  assert.equal(matchPath('notes/a.txt', ['**/*.md']), false)
  assert.equal(matchPath('notes/a.md', ['notes/*.md']), true)
  assert.equal(matchPath('notes/deep/a.md', ['notes/*.md']), false)
  assert.equal(globToRegExp('**/*.md').test('x.md'), true)
})

test('filterChangedNotes keeps matching files in sorted order', () => {
  const got = filterChangedNotes(['z.md', 'notes/a.md', 'skip.txt', 'b.md'], ['**/*.md'])
  assert.deepEqual(got, ['b.md', 'notes/a.md', 'z.md'])
})
