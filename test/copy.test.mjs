import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

const BANNED = [
  'backed up',
  '100% correct',
  'never',
  'always',
  'guaranteed',
  'spell check',
  'citation checker',
  'claim checker',
  'built to decline rather than guess',
  'Successful arrival',
  'Confident drop-off',
]

function walk(dir, files = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) walk(full, files)
    else files.push(full)
  }
  return files
}

test('README, action.yml and src contain no banned words and no HCA', () => {
  const files = ['README.md', 'action.yml', ...walk('src')]
  for (const file of files) {
    const text = readFileSync(file, 'utf8')
    const lower = text.toLowerCase()
    for (const word of BANNED) {
      assert.equal(lower.includes(word.toLowerCase()), false, `${file} contains banned wording: ${word}`)
    }
    assert.equal(/\bHCA\b/.test(text), false, `${file} mentions HCA`)
  }
})

test('Marketplace metadata is present', () => {
  const yml = readFileSync('action.yml', 'utf8')
  assert.match(yml, /name: 'Search Fragments Check Notes'/)
  assert.match(yml, /icon: 'check-circle'/)
  assert.match(yml, /color: 'blue'/)
  assert.match(yml, /using: 'node20'/)
  const readme = readFileSync('README.md', 'utf8')
  assert.match(readme, /Searchfragments\/search-fragments-check-notes-action@v1/)
  assert.match(readme, /note text is sent to `searchfragments.com` for checking/i)
  assert.match(readme, /document text is not stored in the logs/i)
  assert.match(readme, /hello@searchfragments.com/)
})
