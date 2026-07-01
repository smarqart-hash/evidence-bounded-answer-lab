import { describe, expect, it } from 'vitest'

import type { AnswerMode } from '../src/contracts/answer'
import { validateAnswerPreview } from '../src/contracts/answer'
import { evidenceFixtures, getEvidenceFixture } from '../src/lab/fixtures'
import { createGenerationInput, generateMockAnswer } from '../src/lab/generator'

const expectedModes: Record<string, AnswerMode> = {
  'fixture-source-backed': 'source_backed',
  'fixture-exact-miss': 'abstain_exact_miss',
  'fixture-source-gap': 'abstain_source_gap',
  'fixture-false-premise': 'abstain_false_premise',
  'fixture-out-of-scope': 'abstain_out_of_scope',
  'fixture-working-excerpt': 'working_excerpt',
  'fixture-unmapped-intent': 'abstain_unmapped_intent',
}

describe('generation harness', () => {
  it('runs every fixture through mock generation and validation', () => {
    const records = evidenceFixtures.map((state) => {
      const result = generateMockAnswer(createGenerationInput(state))
      expect(result.ok).toBe(true)
      if (!result.ok) throw new Error(result.code)

      return {
        stateId: state.id,
        answerMode: result.answer.answerMode,
        claims: result.answer.claims.length,
        citations: result.answer.citations.length,
      }
    })

    expect(records).toEqual(
      evidenceFixtures.map((state) => expect.objectContaining({
        stateId: state.id,
        answerMode: expectedModes[state.id],
      })),
    )
  })

  it('rejects a false-premise case if it is changed into source_backed', () => {
    const state = getEvidenceFixture('fixture-false-premise')
    const result = generateMockAnswer(createGenerationInput(state))
    expect(result.ok).toBe(true)
    if (!result.ok) throw new Error(result.code)

    const invalid = validateAnswerPreview({
      ...result.answer,
      answerMode: 'source_backed',
      claims: [{
        claimId: 'claim-1',
        text: 'Enterprise SSO reduced churn by 40 percent.',
        kind: 'source_fact',
        citationIds: ['citation-1'],
      }],
      citations: [{
        citationId: 'citation-1',
        claimId: 'claim-1',
        sourceId: 'src-brief-014',
        sourceRef: 'DOC-014',
        title: 'Product brief: Enterprise SSO beta',
        page: 1,
        chunkId: 'brief-014-p1-c2',
        excerpt: 'The Enterprise SSO beta supports SAML sign-in for pilot accounts, but general availability has not been approved.',
        url: 'https://example.invalid/briefs/DOC-014',
      }],
      unsupportedClaims: [],
      abstentionReason: null,
    }, state)

    expect(invalid.ok).toBe(false)
    if (invalid.ok) throw new Error('Expected invalid answer')
    expect(invalid.errors.map((error) => error.code)).toContain('false_premise_not_fail_closed')
  })

  it('rejects an exact miss if a nearby-looking answer is published', () => {
    const state = getEvidenceFixture('fixture-exact-miss')
    const result = generateMockAnswer(createGenerationInput(getEvidenceFixture('fixture-source-backed')))
    expect(result.ok).toBe(true)
    if (!result.ok) throw new Error(result.code)

    const invalid = validateAnswerPreview({
      ...result.answer,
      stateId: state.id,
      question: {
        raw: state.query.raw,
        intent: state.query.intent,
        constraints: state.query.constraints,
      },
      scope: {
        corpusName: state.scope.corpusName,
        corpusDate: state.scope.corpusDate,
        sourceMode: state.scope.sourceMode,
        recallBounded: state.recall.bounded,
        excludedSources: state.scope.excludedSources,
      },
      trace: state.trace,
    }, state)

    expect(invalid.ok).toBe(false)
    if (invalid.ok) throw new Error('Expected invalid answer')
    expect(invalid.errors.map((error) => error.code)).toContain('exact_miss_not_fail_closed')
  })
})
