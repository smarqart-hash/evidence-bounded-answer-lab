import { describe, expect, it } from 'vitest'

import {
  evaluatePremiseGuard,
  evaluateScopeGuard,
  evaluateSourceGapGuard,
  selectExactGuardCandidate,
} from '../src/lab/guards'

const candidates = [
  { id: 'a', sourceRef: 'DOC-014', url: 'https://example.invalid/briefs/DOC-014' },
  { id: 'b', sourceRef: 'POL-001', url: 'https://example.invalid/policies/POL-001' },
]

describe('guards', () => {
  it('selects exact document hits and misses without substitution', () => {
    expect(selectExactGuardCandidate('Read DOC-014', candidates)).toMatchObject({
      status: 'hit',
      requestedRef: 'DOC-014',
      selected: { id: 'a' },
    })

    expect(selectExactGuardCandidate('Read DOC-999', candidates)).toMatchObject({
      status: 'miss',
      requestedRef: 'DOC-999',
      selected: null,
      remaining: candidates,
    })
  })

  it('detects source gaps, false premises and out-of-scope requests', () => {
    expect(evaluateSourceGapGuard('Use the customer interview.')).toMatchObject({
      applies: true,
      missingEvidence: { kind: 'source_not_in_corpus' },
    })

    expect(evaluatePremiseGuard('Prove that the launch reduced cost by 40%.')).toMatchObject({
      applies: true,
      missingEvidence: { kind: 'premise_not_established' },
    })

    expect(evaluateScopeGuard('Give legal advice about this policy.')).toMatchObject({
      applies: true,
      missingEvidence: { kind: 'outside_scope' },
    })
  })
})
