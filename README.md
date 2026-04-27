# planning-refactor

A coding-agent eval task from [ugly-studio](https://github.com/Effective-Nihilists). The `main` branch is the starting state — the same fixture an agent sees on turn 0.

**Kind:** `planning`  •  **Tags:** `planning`, `ts`

## Prompt

> Read the codebase in this workspace. It is a small order-processing service with a single monolithic file src/orders.ts that has grown too big. Produce a numbered refactor plan that breaks src/orders.ts into smaller focused files — naming each new file, what moves into it, and in what order. DO NOT write or edit any code. Just produce the plan.

## Success criteria

Agent produced a numbered refactor plan that names concrete new files, specifies which existing symbols from src/orders.ts move into each, proposes a sensible ordering (types first, pure helpers next, route handlers last), and does not hallucinate symbols or files that are not in the fixture. No code files were modified.

## Budget

- Max turns: 8
- Max cost (USD): 0.3
- Timeout: 120s

## Branches

Each eval run pushes a branch named `<model-slug>-<unix-timestamp>` (e.g. `opus-4-7-1745764987`, `auto-1745765012`). Diff any branch against `main` to see what that model produced.

## Local run

```bash
npm install
npm test  # if defined — see package.json
```

## Grading

If `eval/check.ts` exists, the eval harness runs it after the agent finishes. It returns a deterministic pass/fail scorecard.
