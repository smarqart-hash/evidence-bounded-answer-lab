import { z } from 'zod'

export const queryIntentSchema = z.enum([
  'exact',
  'source_gap',
  'out_of_scope',
  'false_premise',
  'broad_topic',
  'unmapped',
])

export const recallSchema = z.discriminatedUnion('bounded', [
  z.object({
    bounded: z.literal(true),
    basis: z.enum(['exact_id', 'closed_fixture', 'metadata_filter']),
  }).strict(),
  z.object({
    bounded: z.literal(false),
    reason: z.enum(['source_gap', 'unsupported_scope', 'semantic_broad', 'false_premise', 'unknown']),
  }).strict(),
])

export const evidenceSourceSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  sourceType: z.enum(['policy_note', 'support_ticket', 'product_brief', 'research_note']),
  sourceRef: z.string().min(1),
  date: z.string().min(1),
  excerpt: z.string().min(1),
  page: z.number().int().positive().nullable(),
  chunkId: z.string().min(1).nullable(),
  url: z.string().url().nullable(),
  evidenceUse: z.array(z.string().min(1)),
}).strict()

export const missingEvidenceSchema = z.object({
  kind: z.enum(['document_not_loaded', 'source_not_in_corpus', 'premise_not_established', 'outside_scope', 'template_missing']),
  scope: z.string().min(1),
  userFacingText: z.string().min(1),
}).strict()

export const evidenceStateSchema = z.object({
  schemaVersion: z.literal('evidence-state-v0'),
  id: z.string().min(1),
  label: z.string().min(1),
  query: z.object({
    raw: z.string().min(1),
    normalized: z.string().min(1),
    intent: queryIntentSchema,
    constraints: z.array(z.object({
      kind: z.enum(['document_id', 'source_type', 'topic', 'forbidden_domain', 'claim']),
      value: z.string().min(1),
      method: z.enum(['deterministic', 'heuristic']),
    }).strict()),
  }).strict(),
  scope: z.object({
    corpusName: z.literal('synthetic_support_briefs'),
    corpusDate: z.string().min(1),
    sourceMode: z.literal('fixture'),
    includedSources: z.array(z.string().min(1)),
    excludedSources: z.array(z.string().min(1)),
    note: z.string().min(1),
  }).strict(),
  recall: recallSchema,
  selectedEvidence: z.array(evidenceSourceSchema),
  additionalResults: z.array(z.object({
    id: z.string().min(1),
    title: z.string().min(1),
    reasonShown: z.enum(['related', 'keyword', 'semantic', 'metadata']),
  }).strict()),
  missingEvidence: z.array(missingEvidenceSchema),
  trace: z.object({
    exactLookup: z.enum(['hit', 'miss', 'not_applicable']),
    filtersApplied: z.array(z.string().min(1)),
    searchPath: z.enum(['fixture', 'exact_only', 'guarded', 'failed_closed', 'broad_scan']),
    resultCount: z.number().int().nonnegative(),
    selectedCount: z.number().int().nonnegative(),
    recallBoundedMirror: z.boolean(),
    notes: z.array(z.string().min(1)),
  }).strict(),
}).strict()

export type QueryIntent = z.infer<typeof queryIntentSchema>
export type Recall = z.infer<typeof recallSchema>
export type EvidenceSource = z.infer<typeof evidenceSourceSchema>
export type MissingEvidence = z.infer<typeof missingEvidenceSchema>
export type EvidenceState = z.infer<typeof evidenceStateSchema>

export function parseEvidenceState(input: unknown): EvidenceState {
  return evidenceStateSchema.parse(input)
}
