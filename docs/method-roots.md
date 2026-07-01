# Method Roots and Inspirations

This repository applies established engineering ideas to evidence-bounded AI answers.

## Walking Skeleton

The demo is a thin end-to-end path: evidence state -> guard -> answer mode -> validation -> run packet.

The mock generator is not meant to prove model quality. It proves that the answer contract, fail-closed modes and review packet are wired before live model calls are added.

Reference: [Walking Skeleton, 97 Things Every Software Architect Should Know](https://www.oreilly.com/library/view/97-things-every/9780596800611/ch60.html)

## Structured Outputs

The answer is a structured object rather than free-form prose. That makes it possible to validate claims, citations, unsupported claims and answer modes after generation.

Reference: [OpenAI, Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs)

## Contracts At The Handoff

The generator hands a validated object to the reviewer or application layer. Downstream code should not have to guess whether a missing citation means "no citation needed" or "the model forgot."

References:

- [Martin Fowler, Consumer-Driven Contracts](https://martinfowler.com/articles/consumerDrivenContracts.html)
- [Zod documentation](https://zod.dev/)

## Evals As Regression Tests

The test suite includes the cases most likely to become polished mistakes: exact miss, source gap, false premise, out-of-scope request and broad unbounded topic.

Reference: [Anthropic, Demystifying evals for AI agents](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)

## Fail-Closed System Design

The central idea is fail-closed behavior. If the system cannot support the requested answer, it should return a visible abstention or downgrade, not a plausible substitute.

That is the practical answer to hallucination-prone business workflows: do not only ask the model to be careful. Make unsupported answer shapes invalid.
