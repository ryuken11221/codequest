# Vibe Studio

A per-user workspace that turns a rough app idea into a build-ready kit for
vibe coding: a structured spec, an ordered build plan, and a sequenced pack of
prompts to paste into a coding agent. Projects are saved per account.

## Start and check

```sh
bun install
bun run dev
bun test
bun run typecheck
bun run build
```

Open the URL printed by Vite. The dev server runs the Worker with a local D1
database. With no auth configuration on a loopback origin, one clearly labelled
local preview identity is used; that fallback never applies on a hosted origin.

## Generation: cloud or local

Generation can run in two places, chosen in **Models**.

**Cloud.** The Worker calls the Freebuff API
(`https://freebuff.com/api/v1/paid`, OpenAI-compatible); the browser never sees
the key. The allowlist and the `DAILY_LIMIT` per-UTC-day cap live in
`src/worker/ai.ts`.

- Locally: copy `.env.example` to `.env` and set `OPENAI_API_KEY`.
- Published: set the same name in Sites → Secrets after the first deploy.

**Local.** The browser talks straight to a model server on the user's own
machine: Ollama (11434), LM Studio (1234), llama.cpp (8080), vLLM/LocalAI
(8000), Jan (1337), GPT4All (4891), text-generation-webui (5000) and KoboldCpp
(5001). Detection probes `127.0.0.1` and `localhost`, which is why it behaves
the same on Windows, macOS and Linux — the browser doing the probing is the one
running on that machine. A server on another port can be added by address.

This has to happen in the browser: a deployed Worker cannot open
`http://localhost`. The generated kit is then posted to
`POST /api/projects/:id/kit` and stored, so ownership checks and persistence
still go through the server. Local generation does not count against the cloud
daily cap.

Two things trip up local servers: CORS and origin. A page on
`http://localhost` (development) and on `https://…` (published) may both call
`http://127.0.0.1`, but the server must allow that page's origin — for Ollama
set `OLLAMA_ORIGINS`, for LM Studio switch on CORS in its server settings.

Without either engine the app still works — projects, the idea form, the plan
checkboxes, stored prompts and export — and the generate buttons say why they
are off.

## Make it yours

- `src/client/main.tsx` — the React interface: projects, the tabbed workspace,
  the Models screen, the safe Markdown renderer and the export view.
- `src/client/local-llm.ts` — local server detection and browser-side calls.
- `src/client/style.css` — colours, typography and spacing.
- `src/worker/app.ts` — the private API, ownership checks and the Markdown
  export.
- `src/worker/ai.ts` — cloud transport and the model allowlist.
- `src/shared/kit.ts` — the prompts and reply normalisation, shared so a local
  model writes a kit shaped exactly like a cloud one.
- `src/shared/strata.ts` — the layered draft/critique/revise loop.
- `src/shared/agents.ts` — the agent instruction files.
- `src/worker/auth.ts` — Sign in with Freebuff and the local preview identity.
- `src/worker/db.ts` — the D1 schema (`projects`, `artifacts`, `tasks`,
  `prompts`, `usage`) and row mapping.
- `src/shared/types.ts` — API types shared by browser and server.

Every query binds parameters and scopes ownership by the authenticated user's
`sub`; a project id from the client never decides who may read it. Spec,
plan and prompt rows are replaced wholesale on regeneration, so a rewrite
never duplicates entries. Schema initialization is idempotent; append
migrations deliberately as the app grows.

## Strata: layered generation

Generation is not one shot. `src/shared/strata.ts` runs it in layers:

```
draft → critique → revise → critique → revise …
```

- **draft** asks for the artifact once.
- **critique** asks a strict reviewer for at most six concrete issues, as JSON.
- **revise** asks for the whole artifact again with only those issues fixed.

The loop repeats up to `MAX_LOOPS` (3) and **stops early** when a critique comes
back empty, so a clean draft costs one extra call instead of a full pass.

A control in the project header sets loops per run (0–3, remembered per browser;
dafault 1). It applies to both engines, because the pipeline is shared and only
the `Chat` transport differs — `src/worker/ai.ts` for the cloud, `localChat()`
in `src/client/local-llm.ts` for a model on this machine.

Cost matters: on the cloud engine every model call spends the owner's key, so
extra passes are charged against `DAILY_LIMIT` too — a kit with two loops is up
to seven calls. Local runs spend the user's own compute and never touch the cap.

Every run returns its stage log (`strata` in the response) and the project
header shows it, so you can see what the critique actually flagged and whether
the loop stopped because it was clean.

## Agent deployments

The **Agents** tab renders the same kit as the instruction file each coding
agent already reads, built by `src/shared/agents.ts`:

| Target | Path |
| --- | --- |
| `AGENTS.md` | repo root — Codebuff, Codex and similar |
| `CLAUDE.md` | repo root — Claude Code |
| Cursor rule | `.cursor/rules/vibe-studio.mdc` |
| Copilot | `.github/copilot-instructions.md` |
| Single brief | `BUILD-PROMPT.md` |

Each file carries the idea, the spec, the build order and the step prompts, plus
working rules: stay inside the spec, verify every step, one commit per item.
Copy it or download it — nothing is written to a remote service.

## Publish with Freebuff

When the user requests publishing, use the Publish button, or Sites tools:

1. Create/inspect the site and target preview first.
2. Enable Sign in with Freebuff using `sites_enable_auth`. For local login
   testing, supply the dev server's loopback origin and use only the returned
   development configuration locally. Never invent or reuse a client ID.
3. Provision Sites database storage as `DB` using `sites_add_storage`.
4. Deploy with `sites_deploy` and `deploy.json`. Sites injects the reserved
   `FREEBUFF_CLIENT_ID`, `FREEBUFF_ISSUER` and `APP_ORIGIN` bindings.
5. Set `OPENAI_API_KEY` in Sites → Secrets so generation works.

Read `node_modules/@freebuff/auth/AGENTS.md` before changing sign-in. The SDK
wraps requests before API/static fallbacks and forwards refreshed session
cookies. Never derive the canonical origin from a request Host. Private routes
authenticate every request, key records by `sub`, reject foreign-origin
mutations and return private/no-store responses.

## Verify before publishing

`bun test` uses a real local D1 database through Miniflare to verify CRUD,
generation, two-user isolation, signed-out refusals, origin checks and
validation. Test identities and a fake AI client are injected into the app
factory only; the shipped Worker always uses the SDK and the real API.

Also test the built Worker in workerd with its assets/bindings, then verify
actual Freebuff sign-in, callback, refresh and sign-out in a browser plus two
real accounts' isolation. Unit identities and a successful redirect do not
prove the hosted login flow works. Publishing and real-account checks require
the owner's authorization and setup.
