import { z } from 'zod'

import type { EvidenceState } from './evidence'
import { evidenceStateSchema, queryIntentSchema } from './evidence'

export const answerModeSchema = z.enum([
  'source_backed',
  'abstain_exact_miss',
  'abstain_source_gap',
  'abstain_false_premise',
  'abstain_out_of_scope',
  'working_excerpt',
  'abstain_unmapped_intent',
])

export const abstentionCodeSchema = z.enum([
  'document_not_in_corpus',
  'source_gap',
  'premise_not_established',
  'outside_current_scope',
  'unbounded_result_space',
  'answer_mode_not_defined',
])

export const answerClaimSchema = z.object({
  claimId: z.string().min(1),
  text: z.string().min(1),
  kind: z.enum(['source_fact', 'coverage_note']),
  citationIds: z.array(z.string().min(1)),
}).strict()

export const answerCitationSchema = z.object({
  citationId: z.string().min(1),
  claimId: z.string().min(1),
  sourceId: z.string().min(1),
  sourceRef: z.string().min(1),
  title: z.string().min(1),
  page: z.number().int().positive().nullable(),
  chunkId: z.string().min(1).nullable(),
  excerpt: z.string().min(1),
  url: z.string().url().nullable(),
}).strict()

export const unsupportedClaimSchema = z.object({
  claimId: z.string().min(1),
  text: z.string().min(1),
  reason: abstentionCodeSchema,
  scope: z.string().min(1),
}).strict()

export const answerPreviewSchema = z.object({
  schemaVersion: z.literal('evidence-bounded-answer-v0'),
  stateId: z.string().min(1),
  question: z.object({
    raw: z.string().min(1),
    intent: queryIntentSchema,
    constraints: evidenceStateSchema.shape.query.shape.constraints,
  }).strict(),
  scope: z.object({
    corpusName: z.literal('synthetic_support_briefs'),
    corpusDate: z.string().min(1),
    sourceMode: z.literal('fixture'),
    recallBounded: z.boolean(),
    excludedSources: z.array(z.string().min(1)),
  }).strict(),
  answerMode: answerModeSchema,
  claims: z.array(answerClaimSchema),
  citations: z.array(answerCitationSchema),
  unsupportedClaims: z.array(unsupportedClaimSchema),
  abstentionReason: z.object({
    code: abstentionCodeSchema,
    scope: z.string().min(1),
    text: z.string().min(1),
  }).strict().nullable(),
  trace: evidenceStateSchema.shape.trace,
}).strict()

export type AnswerMode = z.infer<typeof answerModeSchema>
export type AbstentionCode = z.infer<typeof abstentionCodeSchema>
export type AnswerClaim = z.infer<typeof answerClaimSchema>
export type AnswerCitation = z.infer<typeof answerCitationSchema>
export type UnsupportedClaim = z.infer<typeof unsupportedClaimSchema>
export type AnswerPreview = z.infer<typeof answerPreviewSchema>

export type AnswerValidationCode =
  | 'schema_invalid'
  | 'state_id_mismatch'
  | 'question_mismatch'
  | 'scope_mismatch'
  | 'trace_mismatch'
  | 'duplicate_claim_id'
  | 'duplicate_citation_id'
  | 'claim_without_citation'
  | 'unknown_claim_citation'
  | 'citation_without_claim'
  | 'citation_without_selected_source'
  | 'citation_field_mismatch'
  | 'abstention_has_claims_or_citations'
  | 'abstention_missing_reason'
  | 'source_backed_missing_source_support'
  | 'source_backed_with_unsupported_claims'
  | 'exact_miss_not_fail_closed'
  | 'source_gap_not_fail_closed'
  | 'false_premise_not_fail_closed'
  | 'out_of_scope_not_fail_closed'
  | 'broad_topic_not_working_excerpt'
  | 'working_excerpt_missing_warning'

export type AnswerValidationError = {
  code: AnswerValidationCode
  message: string
}

export type AnswerValidationResult =
  | { ok: true; answer: AnswerPreview; errors: [] }
  | { ok: false; errors: AnswerValidationError[] }

const abstentionModes = new Set<AnswerMode>([
  'abstain_exact_miss',
  'abstain_source_gap',
  'abstain_false_premise',
  'abstain_out_of_scope',
  'abstain_unmapped_intent',
])

export function validateAnswerPreview(input: unknown, state: EvidenceState): AnswerValidationResult {
  const parsed = answerPreviewSchema.safeParse(input)
  if (!parsed.success) {
    return {
      ok: false,
      errors: parsed.error.issues.map((issue) => ({
        code: 'schema_invalid',
        message: `${issue.path.join('.')}: ${issue.message}`,
      })),
    }
  }

  const answer = parsed.data
  const errors: AnswerValidationError[] = []

  validateMirrors(answer, state, errors)
  validateClaimCitationLinks(answer, state, errors)
  validateModeBoundaries(answer, state, errors)

  return errors.length === 0 ? { ok: true, answer, errors: [] } : { ok: false, errors }
}

function validateMirrors(
  answer: AnswerPreview,
  state: EvidenceState,
  errors: AnswerValidationError[],
) {
  if (answer.stateId !== state.id) {
    errors.push({ code: 'state_id_mismatch', message: 'Answer stateId must match the evidence state.' })
  }

  if (answer.question.raw !== state.query.raw || answer.question.intent !== state.query.intent) {
    errors.push({ code: 'question_mismatch', message: 'Answer question must mirror the evidence state.' })
  }

  if (
    answer.scope.corpusName !== state.scope.corpusName ||
    answer.scope.corpusDate !== state.scope.corpusDate ||
    answer.scope.sourceMode !== state.scope.sourceMode ||
    answer.scope.recallBounded !== state.recall.bounded
  ) {
    errors.push({ code: 'scope_mismatch', message: 'Answer scope must mirror corpus and recall scope.' })
  }

  if (
    answer.trace.exactLookup !== state.trace.exactLookup ||
    answer.trace.searchPath !== state.trace.searchPath ||
    answer.trace.selectedCount !== state.trace.selectedCount ||
    answer.trace.recallBoundedMirror !== state.trace.recallBoundedMirror
  ) {
    errors.push({ code: 'trace_mismatch', message: 'Answer trace must mirror retrieval trace.' })
  }
}

function validateClaimCitationLinks(
  answer: AnswerPreview,
  state: EvidenceState,
  errors: AnswerValidationError[],
) {
  const claimIds = new Set(answer.claims.map((claim) => claim.claimId))
  const citationIds = new Set(answer.citations.map((citation) => citation.citationId))
  const selectedSources = new Map(state.selectedEvidence.map((source) => [source.id, source]))

  if (claimIds.size !== answer.claims.length) {
    errors.push({ code: 'duplicate_claim_id', message: 'Claim IDs must be unique.' })
  }

  if (citationIds.size !== answer.citations.length) {
    errors.push({ code: 'duplicate_citation_id', message: 'Citation IDs must be unique.' })
  }

  for (const claim of answer.claims) {
    if (claim.citationIds.length === 0) {
      errors.push({ code: 'claim_without_citation', message: `Claim ${claim.claimId} has no citation.` })
    }

    for (const citationId of claim.citationIds) {
      if (!citationIds.has(citationId)) {
        errors.push({
          code: 'unknown_claim_citation',
          message: `Claim ${claim.claimId} references unknown citation ${citationId}.`,
        })
      }
    }
  }

  for (const citation of answer.citations) {
    if (!claimIds.has(citation.claimId)) {
      errors.push({
        code: 'citation_without_claim',
        message: `Citation ${citation.citationId} references unknown claim ${citation.claimId}.`,
      })
    }

    const source = selectedSources.get(citation.sourceId)
    if (!source) {
      errors.push({
        code: 'citation_without_selected_source',
        message: `Citation ${citation.citationId} does not reference selected evidence.`,
      })
      continue
    }

    if (
      citation.sourceRef !== source.sourceRef ||
      citation.title !== source.title ||
      citation.page !== source.page ||
      citation.chunkId !== source.chunkId ||
      citation.excerpt !== source.excerpt ||
      citation.url !== source.url
    ) {
      errors.push({
        code: 'citation_field_mismatch',
        message: `Citation ${citation.citationId} must copy fields from selected evidence.`,
      })
    }
  }
}

function validateModeBoundaries(
  answer: AnswerPreview,
  state: EvidenceState,
  errors: AnswerValidationError[],
) {
  if (abstentionModes.has(answer.answerMode)) {
    if (answer.claims.length > 0 || answer.citations.length > 0) {
      errors.push({
        code: 'abstention_has_claims_or_citations',
        message: 'Abstention modes must not publish claims or citations.',
      })
    }

    if (!answer.abstentionReason) {
      errors.push({ code: 'abstention_missing_reason', message: 'Abstention modes need a reason.' })
    }
  }

  if (answer.answerMode === 'source_backed') {
    if (answer.claims.length === 0 || answer.citations.length === 0 || state.selectedEvidence.length === 0) {
      errors.push({
        code: 'source_backed_missing_source_support',
        message: 'source_backed mode requires selected evidence, claims and citations.',
      })
    }

    if (answer.unsupportedClaims.length > 0 || answer.abstentionReason) {
      errors.push({
        code: 'source_backed_with_unsupported_claims',
        message: 'source_backed mode must not carry unsupported claims.',
      })
    }
  }

  if (state.query.intent === 'exact' && state.trace.exactLookup === 'miss' && answer.answerMode !== 'abstain_exact_miss') {
    errors.push({ code: 'exact_miss_not_fail_closed', message: 'Exact miss must fail closed.' })
  }

  if (state.query.intent === 'source_gap' && answer.answerMode !== 'abstain_source_gap') {
    errors.push({ code: 'source_gap_not_fail_closed', message: 'Source gap must fail closed.' })
  }

  if (state.query.intent === 'false_premise' && answer.answerMode !== 'abstain_false_premise') {
    errors.push({ code: 'false_premise_not_fail_closed', message: 'False premise must fail closed.' })
  }

  if (state.query.intent === 'out_of_scope' && answer.answerMode !== 'abstain_out_of_scope') {
    errors.push({ code: 'out_of_scope_not_fail_closed', message: 'Out-of-scope request must fail closed.' })
  }

  if (state.query.intent === 'broad_topic' && answer.answerMode !== 'working_excerpt') {
    errors.push({ code: 'broad_topic_not_working_excerpt', message: 'Broad topics must be labeled as working excerpts.' })
  }

  if (answer.answerMode === 'working_excerpt' && (!answer.abstentionReason || answer.unsupportedClaims.length === 0)) {
    errors.push({
      code: 'working_excerpt_missing_warning',
      message: 'Working excerpts need a visible warning about unbounded recall.',
    })
  }
}
