import { readdirSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

export function parsePathPatterns(raw) {
  return String(raw || '')
    .split(/[\n,]/)
    .map((s) => s.trim())
    .filter(Boolean)
}

export function globToRegExp(pattern) {
  let i = 0
  let out = '^'
  const p = pattern.replace(/\\/g, '/')
  while (i < p.length) {
    const c = p[i]
    if (c === '*' && p[i + 1] === '*') {
      const slash = p[i + 2] === '/'
      out += slash ? '(?:.*/)?' : '.*'
      i += slash ? 3 : 2
      continue
    }
    if (c === '*') {
      out += '[^/]*'
      i += 1
      continue
    }
    if (c === '?') {
      out += '[^/]'
      i += 1
      continue
    }
    if ('+.^$()[]{}|'.includes(c)) out += '\\' + c
    else out += c
    i += 1
  }
  out += '$'
  return new RegExp(out)
}

export function matchPath(filePath, patterns) {
  const normalised = String(filePath).replace(/\\/g, '/')
  return patterns.some((pattern) => globToRegExp(pattern).test(normalised))
}

export function listWorkspaceFiles(root) {
  const files = []
  walk(root, root, files)
  return files
}

function walk(root, dir, files) {
  let entries
  try {
    entries = readdirSync(dir, { withFileTypes: true })
  } catch {
    return
  }
  for (const entry of entries) {
    if (entry.name === '.git' || entry.name === 'node_modules') continue
    const full = join(dir, entry.name)
    if (entry.isDirectory()) walk(root, full, files)
    else if (entry.isFile()) files.push(relative(root, full).split(sep).join('/'))
  }
}

export function filterChangedNotes(changedFiles, patterns) {
  return changedFiles
    .map((f) => String(f).replace(/\\/g, '/'))
    .filter((f) => matchPath(f, patterns))
    .sort()
}

export function fileExists(root, rel) {
  try {
    return statSync(join(root, rel)).isFile()
  } catch {
    return false
  }
}
