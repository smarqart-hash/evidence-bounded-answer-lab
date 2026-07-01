import { describe, expect, it } from 'vitest'

import { answerPreviewSchema } from '../src/contracts/answer'
import { evidenceStateSchema } from '../src/contracts/evidence'
import { getEvidenceFixture } from '../src/lab/fixtures'
import { createGenerationInput, generateMockAnswer } from '../src/lab/generator'

describe('strict schemas', () => {
  it('rejects extra fields on evidence states', () => {
    const state = getEvidenceFixture('fixture-source-backed')
    expect(evidenceStateSchema.safeParse({ ...state, debugPrompt: 'private' }).success).toBe(false)
  })

  it('rejects extra fields on answer previews', () => {
    const result = generateMockAnswer(createGenerationInput(getEvidenceFixture('fixture-source-backed')))
    expect(result.ok).toBe(true)
    if (!result.ok) throw new Error(result.code)

    expect(answerPreviewSchema.safeParse({ ...result.answer, providerTrace: 'hidden' }).success).toBe(false)
  })
})
