# Cross-AI Cloud Agent Config Hub

Cross-AI is now a self-hostable control plane for agent configuration, memory, workflows, and loops. The existing template updater remains available as `cross-ai update`; the new hub adds typed ingestion, resolution, rendering, diagnostics, and an MCP-friendly surface.

## Agent-First Model

Markdown is accepted as input because real agent setups already use `AGENTS.md`, `CLAUDE.md`, skills, commands, ADRs, specs, runbooks, and Obsidian-style notes. Markdown is not the runtime source of truth. Cross-AI parses it into typed records with provenance, confidence, warnings, and review status, then renders compact agent-native views.

Default render targets:

- TOON for compact context: `.ai/context.toon`
- JSON for APIs and tooling
- Markdown for harness compatibility: `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, Cursor rules

## Local Preview

```sh
bun install
bun run test
bun run typecheck
bun run build

# render compact context
bun packages/cli/src/index.ts render --format toon --harness codex

# start API with Postgres + pgvector
docker compose up
```

The canonical database decision is documented in [ADR 0001](adr/0001-postgres-pgvector-canonical-store.md): PostgreSQL owns durable agent config, memory, provenance, audit, and search indexes; pgvector is the default semantic index; TOON is a render format, not storage.

## CLI Surface

- `cross-ai update` keeps the legacy `cross-ai-template` updater path.
- `cross-ai init --org <org> --repo <repo>` writes a local binding.
- `cross-ai ingest <path-or-repo> --review` parses Markdown into typed draft records.
- `cross-ai render --format toon|json|markdown --harness <harness>` renders context.
- `cross-ai pull --profile <profile> --harness <harness>` writes rendered files.
- `cross-ai install <harness>` installs local harness files.
- `cross-ai doctor` scans agent config posture.

## HTTP Surface

- `POST /v1/ingest/markdown`
- `POST /v1/resolve`
- `POST /v1/render`
- `GET /v1/assets/:id`
- `POST /v1/assets/search`
- `POST /v1/memory/search`
- `POST /v1/memory/upsert`
- `POST /v1/loops/:id/run`
- `GET /v1/audit`
- `POST /v1/doctor`

## MCP Tools

The MCP surface stays intentionally small to preserve context budget:

- `config.resolve`
- `config.render_context`
- `asset.search`
- `asset.get`
- `memory.search`
- `memory.upsert`
- `loop.status`
- `policy.check`
- `doctor.run`

## Safety Defaults

- Default MCP posture is least privilege.
- Mutating loops default to off; L1 report-only is the default.
- L2/L3 loops require a council and evidence-backed verifier.
- Secret literals, dangerous hooks, personal paths, and excessive MCP exposure are flagged by `doctor`.
- Raw Markdown source is preserved for provenance, but agents consume compiled context by default.
