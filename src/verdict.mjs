const LABEL = {
  supported: 'Found',
  ORIGIN_OF_TRUTH: 'Found',
  REGISTRY_RECORD: 'Found',
  partially_supported: 'Leads',
  PARTIAL_ORIGIN: 'Leads',
  insufficient_evidence: 'Leads',
  unsupported: 'Contradicted',
  NOT_REACHABLE: 'Not reachable',
}

/**
 * Map a scan_document element to Found / Leads / Contradicted / Not reachable / Not checked.
 * served_label is ignored: it is null on verify_claim.
 */
export function verdictLabelFor(element) {
  if (!element || element.status !== 'checked') return 'Not checked'
  return LABEL[element.verdict] ?? 'Not reachable'
}

export function mapElement(element) {
  const label = verdictLabelFor(element)
  const sources = (element?.evidence ?? [])
    .filter((s) => s && s.url)
    .slice(0, 3)
    .map((s) => ({
      title: clip(s.title) || hostOf(s.url),
      url: s.url,
      quote: s.quote || '',
      host: hostOf(s.url),
    }))
  return {
    text: element?.text || '',
    kind: element?.kind || 'claim',
    label,
    verdict: element?.verdict ?? null,
    status: element?.status ?? '',
    note: element?.stated_limits || element?.message || element?.basis || '',
    sources,
  }
}

export function tally(points) {
  const counts = { Found: 0, Leads: 0, Contradicted: 0, 'Not reachable': 0, 'Not checked': 0 }
  for (const p of points) counts[p.label] = (counts[p.label] ?? 0) + 1
  return counts
}

export function hasContradicted(points) {
  return points.some((p) => p.label === 'Contradicted')
}

function clip(t, n = 80) {
  if (!t) return ''
  return t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t
}

export function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url || ''
  }
}
