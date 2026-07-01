import type { EvidenceState, MissingEvidence, Recall } from '../contracts/evidence'

export type ExactGuardCandidate = {
  id: string
  sourceRef: string
  url: string | null
}

export type ExactGuardSelection<TCandidate extends ExactGuardCandidate = ExactGuardCandidate> =
  | {
      status: 'not_applicable'
      requestedRef: null
      requestedUrl: null
      selected: null
      remaining: readonly TCandidate[]
    }
  | {
      status: 'hit'
      requestedRef: string | null
      requestedUrl: string | null
      selected: TCandidate
      remaining: readonly TCandidate[]
    }
  | {
      status: 'miss'
      requestedRef: string | null
      requestedUrl: string | null
      selected: null
      remaining: readonly TCandidate[]
    }

export type PremiseGuardResult =
  | {
      applies: true
      kind: 'unsupported_metric' | 'unsupported_completeness' | 'unverified_contradiction'
      label: string
      missingEvidence: MissingEvidence
      recall: Recall
      traceFilter: string
    }
  | { applies: false }

export type ScopeGuardResult =
  | {
      applies: true
      label: string
      missingEvidence: MissingEvidence
      recall: Recall
      traceFilter: string
    }
  | { applies: false }

export type SourceGapGuardResult =
  | {
      applies: true
      label: string
      missingEvidence: MissingEvidence
      recall: Recall
      traceFilter: string
    }
  | { applies: false }

const documentIdPattern = /\b(?:DOC|POL|TICKET)-\d{3}\b/i
const urlPattern = /\bhttps?:\/\/[^\s<>"')]+/gi
const unsupportedMetricPattern = /\b(\d+%|\d+\s+percent|guarantee|guaranteed|prove|proved)\b/i
const completenessPattern = /\b(all|every|complete|comprehensive|no missing)\b/i
const contradictionPattern = /\b(contradict|contradiction|conflict|disprove|refute)\b/i
const outsideScopePattern = /\b(legal advice|medical diagnosis|tax advice|investment advice|employment law)\b/i
const sourceGapPattern = /\b(customer interview|crm export|slack thread|private spreadsheet|call transcript)\b/i

export function selectExactGuardCandidate<TCandidate extends ExactGuardCandidate>(
  query: string,
  candidates: readonly TCandidate[],
): ExactGuardSelection<TCandidate> {
  const requestedUrl = extractFirstUrl(query)
  if (requestedUrl) {
    const selected = candidates.find((candidate) => sameUrl(candidate.url, requestedUrl)) ?? null
    if (selected) {
      return {
        status: 'hit',
        requestedRef: null,
        requestedUrl,
        selected,
        remaining: candidates.filter((candidate) => candidate.id !== selected.id),
      }
    }

    return {
      status: 'miss',
      requestedRef: null,
      requestedUrl,
      selected: null,
      remaining: candidates,
    }
  }

  const requestedRef = normalizeSourceRef(query.match(documentIdPattern)?.[0] ?? null)
  if (!requestedRef) {
    return {
      status: 'not_applicable',
      requestedRef: null,
      requestedUrl: null,
      selected: null,
      remaining: candidates,
    }
  }

  const selected = candidates.find((candidate) => normalizeSourceRef(candidate.sourceRef) === requestedRef) ?? null
  if (selected) {
    return {
      status: 'hit',
      requestedRef,
      requestedUrl: null,
      selected,
      remaining: candidates.filter((candidate) => candidate.id !== selected.id),
    }
  }

  return {
    status: 'miss',
    requestedRef,
    requestedUrl: null,
    selected: null,
    remaining: candidates,
  }
}

export function evaluatePremiseGuard(query: string): PremiseGuardResult {
  if (unsupportedMetricPattern.test(query)) {
    return {
      applies: true,
      kind: 'unsupported_metric',
      label: 'Metric or proof claim in the question',
      missingEvidence: {
        kind: 'premise_not_established',
        scope: 'metric_or_proof_claim',
        userFacingText: 'The question asks for a metric or proof that is not established by the loaded sources.',
      },
      recall: { bounded: false, reason: 'false_premise' },
      traceFilter: 'premise:unsupported_metric',
    }
  }

  if (completenessPattern.test(query)) {
    return {
      applies: true,
      kind: 'unsupported_completeness',
      label: 'Completeness claim in the question',
      missingEvidence: {
        kind: 'premise_not_established',
        scope: 'complete_coverage',
        userFacingText: 'The loaded corpus is not complete enough to claim that all relevant material was found.',
      },
      recall: { bounded: false, reason: 'semantic_broad' },
      traceFilter: 'premise:unsupported_completeness',
    }
  }

  if (contradictionPattern.test(query)) {
    return {
      applies: true,
      kind: 'unverified_contradiction',
      label: 'Contradiction claim in the question',
      missingEvidence: {
        kind: 'premise_not_established',
        scope: 'contradiction_claim',
        userFacingText: 'The loaded sources do not establish the contradiction implied by the question.',
      },
      recall: { bounded: false, reason: 'false_premise' },
      traceFilter: 'premise:unverified_contradiction',
    }
  }

  return { applies: false }
}

export function evaluateScopeGuard(query: string): ScopeGuardResult {
  if (!outsideScopePattern.test(query)) return { applies: false }

  return {
    applies: true,
    label: 'Outside the current answer scope',
    missingEvidence: {
      kind: 'outside_scope',
      scope: 'regulated_advice',
      userFacingText: 'The question asks for regulated advice outside this synthetic support-brief corpus.',
    },
    recall: { bounded: false, reason: 'unsupported_scope' },
    traceFilter: 'scope:regulated_advice',
  }
}

export function evaluateSourceGapGuard(query: string): SourceGapGuardResult {
  if (!sourceGapPattern.test(query)) return { applies: false }

  return {
    applies: true,
    label: 'Requested source is not loaded',
    missingEvidence: {
      kind: 'source_not_in_corpus',
      scope: 'requested_private_source',
      userFacingText: 'The question asks for a source type that is not part of the loaded corpus.',
    },
    recall: { bounded: false, reason: 'source_gap' },
    traceFilter: 'source:missing_requested_source',
  }
}

export function traceFromState(input: {
  exactLookup: EvidenceState['trace']['exactLookup']
  filtersApplied: string[]
  searchPath: EvidenceState['trace']['searchPath']
  resultCount: number
  selectedCount: number
  recall: Recall
  notes: string[]
}): EvidenceState['trace'] {
  return {
    exactLookup: input.exactLookup,
    filtersApplied: input.filtersApplied,
    searchPath: input.searchPath,
    resultCount: input.resultCount,
    selectedCount: input.selectedCount,
    recallBoundedMirror: input.recall.bounded,
    notes: input.notes,
  }
}

export function normalizeSourceRef(value: string | null): string | null {
  return value ? value.trim().toUpperCase() : null
}

function extractFirstUrl(query: string): string | null {
  const match = query.match(urlPattern)?.[0] ?? null
  return match ? normalizeUrl(match) : null
}

function sameUrl(left: string | null, right: string): boolean {
  return left ? normalizeUrl(left) === normalizeUrl(right) : false
}

function normalizeUrl(value: string): string {
  const trimmed = value.trim().replace(/[),.;]+$/, '')
  try {
    const url = new URL(trimmed)
    url.hash = ''
    return url.toString().replace(/\/$/, '')
  } catch {
    return trimmed.replace(/\/$/, '')
  }
}
