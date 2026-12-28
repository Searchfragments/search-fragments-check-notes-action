export const VERSION = '0.1.0'
export const CLIENT_NAME = 'search-fragments-github-action'
export const USER_AGENT = 'search-fragments-github-action/0.1.0 (+https://github.com/Searchfragments/search-fragments-check-notes-action)'
export const DEFAULT_ENDPOINT = 'https://searchfragments.com/api/mcp'
export const PROTOCOL_VERSION = '2025-03-26'
export const PAGE = 25
export const MAX_NOTE_CHARS = 100_000
export const DEFAULT_MAX_NOTES = 10
export const DEFAULT_PATHS = '**/*.md'

export const LIMIT_COMMENT = 'Search Fragments daily free limit reached; add an api_key secret or re-run tomorrow'
export const LIMIT_MARKER = '<!-- search-fragments-limit -->'
export const NOTE_MARKER_PREFIX = '<!-- search-fragments-note: '
export const SKIP_MARKER_PREFIX = '<!-- search-fragments-skip: '
export const BLOCK_START = '<!-- search-fragments:start -->'
export const BLOCK_END = '<!-- search-fragments:end -->'

export const NOT_REACHABLE_NOTE = 'Not reachable means this search reached nothing to continue from, not that it does not exist.'

export const VERDICT_TAG = {
  Found: 'found',
  Leads: 'leads',
  Contradicted: 'contradicted',
  'Not reachable': 'not-reachable',
  'Not checked': 'not-checked',
}
