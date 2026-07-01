# Public / Private Boundary

This repository is designed to be public-safe.

## Public

Allowed in this repo:

- synthetic support and policy fixtures,
- `example.invalid` source URLs,
- generic answer-mode patterns,
- deterministic mock generation,
- public references to general engineering methods,
- generated run packets from synthetic examples.

## Not Public

Do not add:

- private product names,
- client or customer material,
- private prompts or model outputs,
- live API traces,
- real support tickets,
- internal product roadmaps,
- unpublished research artifacts,
- credentials or operational infrastructure details.

## Extraction Rule

This repo is informed by private product work, but private product context must not become public proof.

When adding a new fixture, ask:

1. Could this reveal a private project, user, customer or market assumption?
2. Could this be mistaken for a real support ticket or policy?
3. Does the example need a real domain, or would a synthetic one prove the same pattern?
4. Does the fixture include a live URL, trace, prompt or provider output?

If the answer creates doubt, keep the example out.
