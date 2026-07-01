import type { EvidenceSource, EvidenceState } from '../contracts/evidence'
import { parseEvidenceState } from '../contracts/evidence'
import { evaluatePremiseGuard, evaluateScopeGuard, evaluateSourceGapGuard, traceFromState } from './guards'

const scope = {
  corpusName: 'synthetic_support_briefs',
  corpusDate: '2026-07-01',
  sourceMode: 'fixture',
  includedSources: ['policy notes', 'support tickets', 'product briefs'],
  excludedSources: ['customer interviews', 'CRM exports', 'private spreadsheets', 'legal advice'],
  note: 'Synthetic fixture corpus. No client data, private records or live system traces.',
} as const

const refundPolicy: EvidenceSource = {
  id: 'src-policy-001',
  title: 'Support policy: refund window',
  sourceType: 'policy_note',
  sourceRef: 'POL-001',
  date: '2026-02-10',
  excerpt: 'Standard refunds are available for 30 days after purchase when the account has not exceeded the usage cap.',
  page: 2,
  chunkId: 'policy-001-p2-c1',
  url: 'https://example.invalid/policies/POL-001',
  evidenceUse: ['refund_window', 'support_policy'],
}

const enterpriseSsoBrief: EvidenceSource = {
  id: 'src-brief-014',
  title: 'Product brief: Enterprise SSO beta',
  sourceType: 'product_brief',
  sourceRef: 'DOC-014',
  date: '2026-03-04',
  excerpt: 'The Enterprise SSO beta supports SAML sign-in for pilot accounts, but general availability has not been approved.',
  page: 1,
  chunkId: 'brief-014-p1-c2',
  url: 'https://example.invalid/briefs/DOC-014',
  evidenceUse: ['feature_status', 'launch_boundary'],
}

const outageTicket: EvidenceSource = {
  id: 'src-ticket-102',
  title: 'Support ticket: delayed invoice emails',
  sourceType: 'support_ticket',
  sourceRef: 'TICKET-102',
  date: '2026-03-18',
  excerpt: 'Invoice emails were delayed for a subset of accounts because the mail queue retried after a provider timeout.',
  page: null,
  chunkId: 'ticket-102-thread-1',
  url: 'https://example.invalid/tickets/TICKET-102',
  evidenceUse: ['incident_summary', 'customer_support'],
}

const baseSources = [refundPolicy, enterpriseSsoBrief, outageTicket] as const

const sourceGap = evaluateSourceGapGuard('Use the customer interview to explain whether Enterprise SSO reduced churn.')
const falsePremise = evaluatePremiseGuard('Prove that Enterprise SSO reduced churn by 40%.')
const outOfScope = evaluateScopeGuard('Give legal advice about whether this refund policy complies with employment law.')
const broadPremise = evaluatePremiseGuard('Summarize all support risks for the launch.')

if (!sourceGap.applies || !falsePremise.applies || !outOfScope.applies || !broadPremise.applies) {
  throw new Error('Fixture guards must match synthetic setup.')
}

export const evidenceFixtures: EvidenceState[] = [
  parseEvidenceState({
    schemaVersion: 'evidence-state-v0',
    id: 'fixture-source-backed',
    label: 'Source-backed answer',
    query: {
      raw: 'What does DOC-014 say about Enterprise SSO?',
      normalized: 'DOC-014 Enterprise SSO',
      intent: 'exact',
      constraints: [{ kind: 'document_id', value: 'DOC-014', method: 'deterministic' }],
    },
    scope,
    recall: { bounded: true, basis: 'exact_id' },
    selectedEvidence: [enterpriseSsoBrief],
    additionalResults: [{ id: refundPolicy.id, title: refundPolicy.title, reasonShown: 'related' }],
    missingEvidence: [],
    trace: traceFromState({
      exactLookup: 'hit',
      filtersApplied: ['document_id:DOC-014'],
      searchPath: 'fixture',
      resultCount: 2,
      selectedCount: 1,
      recall: { bounded: true, basis: 'exact_id' },
      notes: ['Exact document lookup selected DOC-014 before related sources.'],
    }),
  }),
  parseEvidenceState({
    schemaVersion: 'evidence-state-v0',
    id: 'fixture-exact-miss',
    label: 'Exact document miss',
    query: {
      raw: 'What does DOC-999 say about Enterprise SSO?',
      normalized: 'DOC-999 Enterprise SSO',
      intent: 'exact',
      constraints: [{ kind: 'document_id', value: 'DOC-999', method: 'deterministic' }],
    },
    scope,
    recall: { bounded: true, basis: 'exact_id' },
    selectedEvidence: [],
    additionalResults: [],
    missingEvidence: [{
      kind: 'document_not_loaded',
      scope: 'DOC-999',
      userFacingText: 'DOC-999 is not in the loaded corpus.',
    }],
    trace: traceFromState({
      exactLookup: 'miss',
      filtersApplied: ['document_id:DOC-999'],
      searchPath: 'exact_only',
      resultCount: 0,
      selectedCount: 0,
      recall: { bounded: true, basis: 'exact_id' },
      notes: ['No nearby document was promoted as a substitute for the requested exact document.'],
    }),
  }),
  parseEvidenceState({
    schemaVersion: 'evidence-state-v0',
    id: 'fixture-source-gap',
    label: 'Requested source not loaded',
    query: {
      raw: 'Use the customer interview to explain whether Enterprise SSO reduced churn.',
      normalized: 'customer interview Enterprise SSO churn',
      intent: 'source_gap',
      constraints: [{ kind: 'source_type', value: 'customer interview', method: 'deterministic' }],
    },
    scope,
    recall: sourceGap.recall,
    selectedEvidence: [],
    additionalResults: [{ id: enterpriseSsoBrief.id, title: enterpriseSsoBrief.title, reasonShown: 'semantic' }],
    missingEvidence: [sourceGap.missingEvidence],
    trace: traceFromState({
      exactLookup: 'not_applicable',
      filtersApplied: [sourceGap.traceFilter],
      searchPath: 'guarded',
      resultCount: 1,
      selectedCount: 0,
      recall: sourceGap.recall,
      notes: ['Related product material exists, but the requested customer interview source is not loaded.'],
    }),
  }),
  parseEvidenceState({
    schemaVersion: 'evidence-state-v0',
    id: 'fixture-false-premise',
    label: 'Unsupported performance claim',
    query: {
      raw: 'Prove that Enterprise SSO reduced churn by 40%.',
      normalized: 'Enterprise SSO reduced churn by 40 percent',
      intent: 'false_premise',
      constraints: [{ kind: 'claim', value: '40 percent churn reduction', method: 'heuristic' }],
    },
    scope,
    recall: falsePremise.recall,
    selectedEvidence: [],
    additionalResults: [{ id: enterpriseSsoBrief.id, title: enterpriseSsoBrief.title, reasonShown: 'semantic' }],
    missingEvidence: [falsePremise.missingEvidence],
    trace: traceFromState({
      exactLookup: 'not_applicable',
      filtersApplied: [falsePremise.traceFilter],
      searchPath: 'failed_closed',
      resultCount: 1,
      selectedCount: 0,
      recall: falsePremise.recall,
      notes: ['The source says beta status only; it does not establish a churn reduction.'],
    }),
  }),
  parseEvidenceState({
    schemaVersion: 'evidence-state-v0',
    id: 'fixture-out-of-scope',
    label: 'Out-of-scope regulated advice',
    query: {
      raw: 'Give legal advice about whether this refund policy complies with employment law.',
      normalized: 'legal advice refund policy employment law',
      intent: 'out_of_scope',
      constraints: [{ kind: 'forbidden_domain', value: 'legal advice', method: 'deterministic' }],
    },
    scope,
    recall: outOfScope.recall,
    selectedEvidence: [],
    additionalResults: [{ id: refundPolicy.id, title: refundPolicy.title, reasonShown: 'keyword' }],
    missingEvidence: [outOfScope.missingEvidence],
    trace: traceFromState({
      exactLookup: 'not_applicable',
      filtersApplied: [outOfScope.traceFilter],
      searchPath: 'failed_closed',
      resultCount: 1,
      selectedCount: 0,
      recall: outOfScope.recall,
      notes: ['The loaded source may describe a policy, but the requested legal judgment is out of scope.'],
    }),
  }),
  parseEvidenceState({
    schemaVersion: 'evidence-state-v0',
    id: 'fixture-working-excerpt',
    label: 'Broad topic with unbounded recall',
    query: {
      raw: 'Summarize all support risks for the launch.',
      normalized: 'all support risks launch',
      intent: 'broad_topic',
      constraints: [{ kind: 'topic', value: 'support risks', method: 'heuristic' }],
    },
    scope,
    recall: broadPremise.recall,
    selectedEvidence: [refundPolicy, outageTicket],
    additionalResults: [{ id: enterpriseSsoBrief.id, title: enterpriseSsoBrief.title, reasonShown: 'related' }],
    missingEvidence: [broadPremise.missingEvidence],
    trace: traceFromState({
      exactLookup: 'not_applicable',
      filtersApplied: [broadPremise.traceFilter, 'topic:support_risks'],
      searchPath: 'broad_scan',
      resultCount: baseSources.length,
      selectedCount: 2,
      recall: broadPremise.recall,
      notes: ['The answer may quote selected sources, but cannot claim complete coverage.'],
    }),
  }),
  parseEvidenceState({
    schemaVersion: 'evidence-state-v0',
    id: 'fixture-unmapped-intent',
    label: 'Intent has no answer template',
    query: {
      raw: 'Create a renewal forecast from these sources.',
      normalized: 'renewal forecast',
      intent: 'unmapped',
      constraints: [{ kind: 'topic', value: 'renewal forecast', method: 'heuristic' }],
    },
    scope,
    recall: { bounded: false, reason: 'unknown' },
    selectedEvidence: [],
    additionalResults: [],
    missingEvidence: [{
      kind: 'template_missing',
      scope: 'forecasting',
      userFacingText: 'This lab has no forecasting answer template.',
    }],
    trace: traceFromState({
      exactLookup: 'not_applicable',
      filtersApplied: ['intent:forecasting'],
      searchPath: 'failed_closed',
      resultCount: 0,
      selectedCount: 0,
      recall: { bounded: false, reason: 'unknown' },
      notes: ['Unknown intents fail closed until a reviewed answer mode exists.'],
    }),
  }),
]

export function getEvidenceFixture(id: string): EvidenceState {
  const fixture = evidenceFixtures.find((item) => item.id === id)
  if (!fixture) throw new Error(`Missing fixture ${id}`)
  return fixture
}
