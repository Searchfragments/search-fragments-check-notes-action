import { test } from 'node:test'
import assert from 'node:assert/strict'
import { hasContradicted, mapElement, tally, verdictLabelFor } from '../src/verdict.mjs'

test('verdict mapping matches verdictLabelFor / check.mjs', () => {
  assert.equal(verdictLabelFor({ status: 'checked', verdict: 'supported', served_label: null }), 'Found')
  assert.equal(verdictLabelFor({ status: 'checked', verdict: 'ORIGIN_OF_TRUTH' }), 'Found')
  assert.equal(verdictLabelFor({ status: 'checked', verdict: 'REGISTRY_RECORD' }), 'Found')
  assert.equal(verdictLabelFor({ status: 'checked', verdict: 'partially_supported' }), 'Leads')
  assert.equal(verdictLabelFor({ status: 'checked', verdict: 'PARTIAL_ORIGIN' }), 'Leads')
  assert.equal(verdictLabelFor({ status: 'checked', verdict: 'insufficient_evidence' }), 'Leads')
  assert.equal(verdictLabelFor({ status: 'checked', verdict: 'unsupported' }), 'Contradicted')
  assert.equal(verdictLabelFor({ status: 'checked', verdict: 'NOT_REACHABLE' }), 'Not reachable')
  assert.equal(verdictLabelFor({ status: 'skipped', verdict: 'supported' }), 'Not checked')
  assert.equal(verdictLabelFor({ status: 'checked', verdict: null }), 'Not reachable')
})

test('mapElement keeps sources and ignores served_label', () => {
  const point = mapElement({
    status: 'checked',
    verdict: 'unsupported',
    served_label: 'Found',
    text: 'The Great Wall is visible from the Moon.',
    stated_limits: 'Sources say otherwise.',
    evidence: [{ title: 'NASA', url: 'https://www.nasa.gov/wall', quote: 'not visible' }],
  })
  assert.equal(point.label, 'Contradicted')
  assert.equal(point.sources[0].host, 'nasa.gov')
  assert.equal(point.note, 'Sources say otherwise.')
})

test('tally and contradicted detection', () => {
  const points = [
    { label: 'Found' },
    { label: 'Leads' },
    { label: 'Contradicted' },
    { label: 'Not reachable' },
  ]
  assert.deepEqual(tally(points), { Found: 1, Leads: 1, Contradicted: 1, 'Not reachable': 1, 'Not checked': 0 })
  assert.equal(hasContradicted(points), true)
  assert.equal(hasContradicted([{ label: 'Found' }]), false)
})
