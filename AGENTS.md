# Evidence-Bounded Answer Lab

## Tech Stack

- Node.js + npm
- TypeScript ESM
- Zod for runtime contracts
- Vitest for eval-style tests
- `tsx` for the demo CLI

## Commands

- Install: `npm install`
- Demo: `npm run demo`
- Tests: `npm test`
- Typecheck: `npm run typecheck`
- Full local gate: `npm run verify`

## Architecture

- `src/contracts/`: Zod schemas, inferred types and semantic validators.
- `src/lab/`: synthetic fixtures, guard logic, prompt pack and mock generator.
- `src/runtime/`: run packet writer.
- `src/cli.ts`: default offline demo entry point.
- `tests/`: contract, guard, generation and run-packet tests.
- `examples/runs/`: generated inspectable run packets.

## Development

- Use `/spec` or an equivalent short written plan before broad feature work.
- Keep fixtures synthetic and public-safe.
- Add or update contracts before changing answer output shape.
- Add failure-mode tests for new answer modes or guards.
- Do not add live model calls to the default `npm run demo` path.

## Environments

- No environment variables are required for the default demo.
- Optional live adapters may use `.env.local`; keep `.env*` ignored except `.env.example`.

## Current Priorities

- Keep the repo small enough to inspect in one sitting.
- Show fail-closed answer behavior as the core value.
- Preserve public-safe examples only.
