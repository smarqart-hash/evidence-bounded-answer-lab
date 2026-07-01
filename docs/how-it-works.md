# How It Works

The lab keeps three things apart that chat interfaces often blend together: evidence, answer mode and final prose.

That separation is the whole mechanism.

## 1. Evidence State

An `EvidenceState` records what the system actually knows before generation:

- the user question,
- the current corpus boundary,
- selected evidence,
- additional but uncited results,
- missing evidence,
- retrieval trace.

This is the source of truth. The answer has to mirror it, even when that makes the answer less impressive.

## 2. Guards

The guards decide whether the system is allowed to answer normally:

- exact guard: is the requested document loaded?
- source-gap guard: is the requested source type in the corpus?
- premise guard: does the question smuggle in an unproven metric or conclusion?
- scope guard: is the request outside the current boundary?
- broad-topic guard: is recall too unbounded for a complete answer?

The guards do not produce prose. They decide which kind of answer is allowed.

## 3. Answer Modes

The answer mode is the central decision. It turns missing evidence into visible behavior instead of hidden confidence.

| Mode | Meaning |
| --- | --- |
| `source_backed` | The answer can publish claims with citations. |
| `abstain_exact_miss` | The exact requested document is missing. |
| `abstain_source_gap` | The needed source type is missing. |
| `abstain_false_premise` | The question asks the system to accept an unsupported premise. |
| `abstain_out_of_scope` | The request is outside the boundary. |
| `working_excerpt` | The system can show selected evidence but must not claim completeness. |
| `abstain_unmapped_intent` | No reviewed answer template exists yet. |

## 4. Validation

The validator checks more than JSON shape. It asks whether the answer still respects the evidence state after prose has been generated:

- claims must cite citations,
- citations must point to selected evidence,
- citation fields must match the selected source,
- abstentions must not carry published claims,
- exact misses, source gaps and false premises must fail closed,
- broad topics must be visibly labeled as incomplete.

## 5. Run Packet

`npm run demo` writes a packet to `examples/runs/sample-run/`.

The packet lets a reviewer inspect the result without replaying a chat or trusting a transcript screenshot:

- `summary.json`: one row per fixture,
- `run.jsonl`: event log,
- `review-report.md`: human-readable review surface,
- `prompt-pack.json`: inert prompt rules,
- evidence-state and answer JSON for every fixture.
