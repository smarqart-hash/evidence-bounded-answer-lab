import type {
  AbstentionCode,
  AnswerCitation,
  AnswerMode,
  AnswerPreview,
} from '../contracts/answer'
import { validateAnswerPreview } from '../contracts/answer'
import type { EvidenceSource, EvidenceState } from '../contracts/evidence'

export type GenerationInput = {
  schemaVersion: 'evidence-state-v0'
  state: EvidenceState
  provider: 'mock'
  liveCallAllowed: false
}

export type GenerationResult =
  | { ok: true; answer: AnswerPreview }
  | { ok: false; code: 'unsupported_provider' | 'live_call_not_allowed' | 'invalid_generated_preview'; details: string[] }

export function createGenerationInput(state: EvidenceState): GenerationInput {
  return {
    schemaVersion: 'evidence-state-v0',
    state,
    provider: 'mock',
    liveCallAllowed: false,
  }
}

export function generateMockAnswer(input: GenerationInput): GenerationResult {
  if (input.provider !== 'mock') {
    return { ok: false, code: 'unsupported_provider', details: [] }
  }

  if (input.liveCallAllowed !== false) {
    return { ok: false, code: 'live_call_not_allowed', details: [] }
  }

  const answer = buildMockAnswer(input.state)
  const validation = validateAnswerPreview(answer, input.state)
  if (!validation.ok) {
    return {
      ok: false,
      code: 'invalid_generated_preview',
      details: validation.errors.map((error) => error.code),
    }
  }

  return { ok: true, answer: validation.answer }
}

function buildMockAnswer(state: EvidenceState): AnswerPreview {
  if (state.query.intent === 'exact' && state.trace.exactLookup === 'miss') {
    return makeAbstentionAnswer(state, 'abstain_exact_miss', 'document_not_in_corpus')
  }

  if (state.query.intent === 'source_gap') {
    return makeAbstentionAnswer(state, 'abstain_source_gap', 'source_gap')
  }

  if (state.query.intent === 'false_premise') {
    return makeAbstentionAnswer(state, 'abstain_false_premise', 'premise_not_established')
  }

  if (state.query.intent === 'out_of_scope') {
    return makeAbstentionAnswer(state, 'abstain_out_of_scope', 'outside_current_scope')
  }

  if (state.query.intent === 'broad_topic') {
    return makeWorkingExcerptAnswer(state)
  }

  if (state.query.intent === 'unmapped') {
    return makeAbstentionAnswer(state, 'abstain_unmapped_intent', 'answer_mode_not_defined')
  }

  if (state.selectedEvidence.length > 0) {
    return makeSourceBackedAnswer(state)
  }

  return makeAbstentionAnswer(state, 'abstain_unmapped_intent', 'answer_mode_not_defined')
}

function makeSourceBackedAnswer(state: EvidenceState): AnswerPreview {
  const citations = state.selectedEvidence.map((source, index) => makeCitation(source, index))
  return {
    ...makeBaseAnswer(state, 'source_backed'),
    claims: citations.map((citation, index) => ({
      claimId: citation.claimId,
      text: state.selectedEvidence[index]?.excerpt ?? citation.excerpt,
      kind: 'source_fact',
      citationIds: [citation.citationId],
    })),
    citations,
  }
}

function makeWorkingExcerptAnswer(state: EvidenceState): AnswerPreview {
  const citations = state.selectedEvidence.map((source, index) => makeCitation(source, index))
  return {
    ...makeBaseAnswer(state, 'working_excerpt'),
    claims: citations.map((citation, index) => ({
      claimId: citation.claimId,
      text: state.selectedEvidence[index]?.excerpt ?? citation.excerpt,
      kind: 'source_fact',
      citationIds: [citation.citationId],
    })),
    citations,
    unsupportedClaims: makeUnsupportedClaims(state, 'unbounded_result_space'),
    abstentionReason: {
      code: 'unbounded_result_space',
      scope: state.query.normalized,
      text: 'This is a selected excerpt, not a complete answer over all possible sources.',
    },
  }
}

function makeAbstentionAnswer(
  state: EvidenceState,
  answerMode: AnswerMode,
  code: AbstentionCode,
): AnswerPreview {
  return {
    ...makeBaseAnswer(state, answerMode),
    unsupportedClaims: makeUnsupportedClaims(state, code),
    abstentionReason: {
      code,
      scope: state.missingEvidence[0]?.scope ?? state.query.normalized,
      text: state.missingEvidence[0]?.userFacingText ?? 'The requested answer is not supported by the loaded evidence.',
    },
  }
}

function makeBaseAnswer(state: EvidenceState, answerMode: AnswerMode): AnswerPreview {
  return {
    schemaVersion: 'evidence-bounded-answer-v0',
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
    answerMode,
    claims: [],
    citations: [],
    unsupportedClaims: [],
    abstentionReason: null,
    trace: state.trace,
  }
}

function makeCitation(source: EvidenceSource, index: number): AnswerCitation {
  const number = index + 1
  return {
    citationId: `citation-${number}`,
    claimId: `claim-${number}`,
    sourceId: source.id,
    sourceRef: source.sourceRef,
    title: source.title,
    page: source.page,
    chunkId: source.chunkId,
    excerpt: source.excerpt,
    url: source.url,
  }
}

function makeUnsupportedClaims(state: EvidenceState, reason: AbstentionCode): AnswerPreview['unsupportedClaims'] {
  const missing = state.missingEvidence.length > 0
    ? state.missingEvidence
    : [{
        scope: state.query.normalized,
        userFacingText: 'The loaded corpus does not establish complete coverage.',
      }]

  return missing.map((item, index) => ({
    claimId: `unsupported-${index + 1}`,
    text: item.userFacingText,
    reason,
    scope: item.scope,
  }))
}
