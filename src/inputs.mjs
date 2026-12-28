import { DEFAULT_MAX_NOTES, DEFAULT_PATHS } from './constants.mjs'

function raw(env, name, fallback = '') {
  const key = `INPUT_${name.replace(/ /g, '_').toUpperCase()}`
  const value = env[key]
  if (value == null || value === '') return fallback
  return value
}

export function readInputs(env = process.env) {
  const maxNotes = Number.parseInt(raw(env, 'MAX_NOTES', String(DEFAULT_MAX_NOTES)), 10)
  const failOn = String(raw(env, 'FAIL_ON', 'none')).trim().toLowerCase()
  const writeVerdict = String(raw(env, 'WRITE_VERDICT_BLOCK', 'false')).trim().toLowerCase()
  return {
    paths: raw(env, 'PATHS', DEFAULT_PATHS),
    maxNotes: Number.isFinite(maxNotes) && maxNotes > 0 ? maxNotes : DEFAULT_MAX_NOTES,
    failOn: failOn === 'contradicted' ? 'contradicted' : 'none',
    writeVerdictBlock: writeVerdict === 'true' || writeVerdict === '1' || writeVerdict === 'yes',
    apiKey: String(raw(env, 'API_KEY', '')).trim(),
    runTag: String(raw(env, 'RUN_TAG', '')).trim(),
    githubToken: String(raw(env, 'GITHUB_TOKEN', env.GITHUB_TOKEN || '')).trim(),
  }
}
