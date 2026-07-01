# Evidence-Bounded Answer Lab

When evidence is missing, the answer should change shape.

![Evidence-Bounded Answer Lab social preview](assets/social-preview.png)

This is a small TypeScript reference project for AI answers that cite, abstain or downgrade instead of filling gaps with confident prose.

The default demo does not call an LLM. It uses deterministic mock generation so the engineering pattern is visible: evidence states, answer modes, citations, unsupported claims, fail-closed guards, validation and a run packet.

## The Plain-English Version

A normal chatbot is under pressure to answer. This lab adds a gate before the answer:

> What evidence is actually loaded, and what kind of answer is allowed from that evidence?

If the loaded evidence is enough, the system can answer with citations. If a document is missing, a source type is not loaded, the question smuggles in an unproven claim, or the request is out of scope, the answer must say so. If the evidence is only partial, the answer is labeled as a working excerpt, not a complete conclusion.

That is the difference between a polished answer and an evidence-bounded answer.

## Why This Exists

LLMs are good at making missing steps sound smooth. That is useful for drafting, but risky for research, business briefs, customer communication, compliance pre-review or any workflow where someone may rely on the answer later.

The failure is not only "the model hallucinated." Often the system never forced a decision about answer shape:

- Is this exact document loaded?
- Is the requested source type in the corpus?
- Did the user ask a question with a false premise?
- Is the request outside the current boundary?
- Is the result complete, or only a working excerpt?

This repo makes those decisions explicit.

## What The Demo Does

The demo uses a synthetic support-brief corpus with policy notes, support tickets and product briefs.

It runs seven cases:

| Case | Answer mode | Plain-English behavior |
| --- | --- | --- |
| Loaded document | `source_backed` | Answer with receipts. |
| Missing exact document | `abstain_exact_miss` | Do not borrow a nearby-looking document. |
| Missing source type | `abstain_source_gap` | Say the needed source is not loaded. |
| False premise | `abstain_false_premise` | Do not turn the user's premise into a fact. |
| Out of scope | `abstain_out_of_scope` | Stop at the boundary. |
| Broad topic | `working_excerpt` | Show selected evidence, but label it as incomplete. |
| No reviewed template | `abstain_unmapped_intent` | Fail closed until the mode exists. |

![Fail-closed answer modes](assets/fail-closed-modes.png)

## Quick Start

```bash
npm install
npm test
npm run demo
```

The demo writes an inspectable run packet to:

```text
examples/runs/sample-run/
```

Key files:

- `summary.json`
- `run.jsonl`
- `review-report.md`
- `prompt-pack.json`
- one evidence-state JSON and one answer JSON per fixture

## Inspect It In Five Minutes

1. Open `examples/runs/sample-run/review-report.md` and check which cases answered, abstained or downgraded.
2. Open one `*-state.json` file and the matching `*-answer.json` file.
3. Confirm that cited claims point back to selected evidence.
4. Check a risky case such as `fixture-false-premise` and verify that it publishes no claims.
5. Run `npm test` to see the same boundaries enforced as regression tests.

## Show The Receipts

The answer contract is code. A source-backed answer needs claims and citations:

```ts
claims: z.array(answerClaimSchema),
citations: z.array(answerCitationSchema),
answerMode: answerModeSchema,
unsupportedClaims: z.array(unsupportedClaimSchema),
```

But schema shape is not enough. The validator also checks semantics:

- citations must point to selected evidence,
- citation fields must copy the selected source,
- abstention modes must not publish claims,
- exact misses, source gaps, false premises and out-of-scope requests must fail closed,
- broad topics must be labeled as partial.

The generated run packet makes that visible:

```json
{
  "stateId": "fixture-false-premise",
  "answerMode": "abstain_false_premise",
  "claims": 0,
  "citations": 0,
  "unsupportedClaims": 1
}
```

## How The Lab Works

![Trace from question to answer packet](assets/trace-packet.png)

1. Build an `EvidenceState`: query, scope, selected evidence, missing evidence and retrieval trace.
2. Run guards: exact document, source gap, false premise, out-of-scope and broad-topic checks.
3. Generate a mock answer from the state.
4. Validate the answer contract and the semantic boundaries.
5. Write a run packet that can be inspected without reading a chat transcript.

Read more:

- [How it works](docs/how-it-works.md)
- [Method roots and inspirations](docs/method-roots.md)
- [Public/private boundary](docs/public-private-boundary.md)

## Where This Pattern Fits

This pattern is useful when an AI system produces a summary, recommendation or draft answer that may later need to be defended.

| Use case | What should be bounded |
| --- | --- |
| Customer support | Refund claims, escalation recommendations, incident explanations |
| Compliance pre-review | Risk statements, control summaries, missing-evidence notes |
| Marketing and sales | Performance claims, customer-proof claims, account assumptions |
| Procurement and vendor evaluation | Requirement summaries, savings claims, vendor assertions |
| Product operations | Launch risks, user evidence, status claims |
| Research and policy briefs | Source support, uncertainty, publication boundaries |

## What This Proves

- An answer can change shape when evidence is missing.
- "No answer from this evidence" can be a designed output, not a failure.
- A mock-first harness can test risky answer modes without live API calls.
- Claim/citation links can be validated after generation.
- Broad, exact, missing-source and false-premise questions need different gates.

## What This Is Not

- Not an agent framework.
- Not a RAG benchmark.
- Not a claim that mocks replace live model testing.
- Not a production observability stack.
- Not legal, medical, financial or compliance advice.

## Relationship To The Other Repos

This repo is the fail-closed answer sibling of:

- [`structured-ai-research-workflows`](https://github.com/smarqart-hash/structured-ai-research-workflows): source logs, claim ledgers and review gates for AI-assisted research.
- [`inspectable-agent-pipelines`](https://github.com/smarqart-hash/inspectable-agent-pipelines): contracts, evals and run logs for agentic workflows.

Together, the pattern is:

1. keep research claims inspectable,
2. keep agent pipeline steps inspectable,
3. keep generated answers bounded by available evidence.

## Status

Draft v0.1. The repo is intentionally small, offline-first and designed to be read in one sitting.

## How This Repo Was Made

This repo is distilled from private product work, but it does not publish that product context. The examples are synthetic, the corpus uses `example.invalid` URLs, and the default demo contains no live model calls or private data.
