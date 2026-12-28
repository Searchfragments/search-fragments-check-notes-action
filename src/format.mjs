import {
  BLOCK_END,
  BLOCK_START,
  LIMIT_COMMENT,
  LIMIT_MARKER,
  NOTE_MARKER_PREFIX,
  NOT_REACHABLE_NOTE,
  SKIP_MARKER_PREFIX,
  VERDICT_TAG,
} from './constants.mjs'
import { tally } from './verdict.mjs'

export function noteMarker(filePath) {
  return `${NOTE_MARKER_PREFIX}${filePath} -->`
}

export function skipMarker(filePath) {
  return `${SKIP_MARKER_PREFIX}${filePath} -->`
}

export function formatVerdictBlock({ filePath, date, points }) {
  const counts = tally(points)
  const lines = [
    '## Checked by Search Fragments',
    '',
    `\`${filePath}\` · ${date}`,
    '',
    `Found ${counts.Found} · Leads ${counts.Leads} · Contradicted ${counts.Contradicted} · Not reachable ${counts['Not reachable']}`,
    '',
  ]
  for (const p of points) {
    const tag = VERDICT_TAG[p.label] || 'not-checked'
    lines.push(`- **${p.label}** #search-fragments #${tag}`)
    lines.push(`  ${oneLine(p.text)}`)
    if (p.note) lines.push(`  ${oneLine(p.note)}`)
    for (const s of p.sources) {
      const title = oneLine(s.title) || s.host || s.url
      lines.push(`  - [${escapeLink(title)}](${s.url}) (${s.host})`)
      if (s.quote) lines.push(`    > ${oneLine(s.quote)}`)
    }
  }
  if (points.some((p) => p.label === 'Not reachable')) {
    lines.push('', NOT_REACHABLE_NOTE)
  }
  lines.push('', 'Checked with [Search Fragments](https://searchfragments.com).')
  return lines.join('\n')
}

export function formatNoteComment({ filePath, date, points }) {
  return `${noteMarker(filePath)}\n\n${formatVerdictBlock({ filePath, date, points })}\n`
}

export function formatSkipComment(filePath) {
  return `${skipMarker(filePath)}\n\nSkipped \`${filePath}\`: this note is over the 100,000-character limit.\n`
}

export function formatLimitComment() {
  return `${LIMIT_MARKER}\n\n${LIMIT_COMMENT}\n`
}

export function upsertVerdictBlock(original, block) {
  const wrapped = `${BLOCK_START}\n${block}\n${BLOCK_END}`
  const start = original.indexOf(BLOCK_START)
  const end = original.indexOf(BLOCK_END)
  if (start >= 0 && end > start) {
    return original.slice(0, start) + wrapped + original.slice(end + BLOCK_END.length)
  }
  const trimmed = original.replace(/\s*$/, '')
  return `${trimmed}\n\n${wrapped}\n`
}

function oneLine(t) {
  return String(t || '').replace(/\s+/g, ' ').trim()
}

function escapeLink(t) {
  return String(t).replace(/([\[\]])/g, '\\$1')
}
