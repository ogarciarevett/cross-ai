# cross-ai

Cross-AI is a self-hostable, enterprise-ready **agent configuration hub**: a control plane for
commands, agents, skills, memory, workflows, harness adapters, and optional loop engineering. It
keeps `cross-ai-template` compatibility, but the new core is agent-first rather than human-notes
first.

It accepts existing Markdown agent setup files, parses them into typed records with provenance, and
renders compact agent-native context such as TOON plus compatibility Markdown for Claude Code,
Codex, Gemini CLI, opencode, and Cursor.

The original template updater remains available as `cross-ai update`.

## Hub preview

```sh
bun install
bun run test
bun run typecheck
bun run build
bun packages/cli/src/index.ts render --format toon --harness codex
docker compose up
```

## What is included

- Bun-only TypeScript monorepo with packages for core, CLI, server, and MCP dispatcher.
- Markdown ingestion for `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `.ai/**/*.md`, commands, agents,
  skills, specs, ADRs, runbooks, and Obsidian-style notes.
- Agent-native rendering to TOON, JSON, and compatibility Markdown.
- Harness renderers for Claude Code, Codex, Gemini CLI, opencode, and Cursor output shapes.
- Structured memory with `fact`, `preference`, `decision`, `episode`, `task`, `gotcha`,
  `session_summary`, and `loop_state`.
- Optional loop/council policy primitives for maker/checker workflows.
- Agent Config Shield diagnostics for secrets, dangerous hooks, personal paths, and excessive MCP
  exposure.
- Docker Compose self-host preview with Bun server and PostgreSQL + pgvector-capable storage.

## Architecture

The canonical store is PostgreSQL with pgvector available for semantic memory. PostgreSQL owns
durable agent config, memory, provenance, audit, JSONB records, FTS indexes, and future RBAC-ready
tenancy. TOON is a compact agent context format, not the database. Markdown is accepted as input and
preserved for provenance, but agents consume compiled context by default.

The code is split around ports and use cases:

- `packages/core/src/application` contains ports and application use cases.
- `packages/core/src/infrastructure/postgres` contains the Kysely/Postgres adapter and migrations.
- `packages/server` exposes the Fastify HTTP API.
- `packages/mcp` exposes the intentionally small MCP tool surface.
- `packages/cli` exposes local repo commands.

The database decision is documented in
[ADR 0001](docs/adr/0001-postgres-pgvector-canonical-store.md).

## CLI

```sh
cross-ai update
cross-ai init --org <org> --repo <repo>
cross-ai ingest <path-or-repo> --review
cross-ai render --format toon|json|markdown --harness <harness>
cross-ai pull --profile <profile> --harness <harness>
cross-ai install <claude|codex|gemini|opencode|cursor>
cross-ai diff
cross-ai doctor
cross-ai pin <revision>
cross-ai rollback <revision>
```

## HTTP API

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

- `config.resolve`
- `config.render_context`
- `asset.search`
- `asset.get`
- `memory.search`
- `memory.upsert`
- `loop.status`
- `policy.check`
- `doctor.run`

## Verification

```sh
bun install --frozen-lockfile
bun run test
bun run typecheck
bun run build
bun audit --audit-level=moderate
docker compose up
```

The Postgres integration test runs when `CROSS_AI_TEST_DATABASE_URL` or `DATABASE_URL` is set.

## Legacy updater

The updater CLI for [**cross-ai-template**](https://github.com/ogarciarevett/cross-ai-template) —
published to JavaScript, Rust, and Python registries so you can pull template updates into a downstream repo
using whichever package manager you already have.

```sh
# run from inside a repo you created from cross-ai-template:
bunx @ogarciarevett/cross-ai-cli update    # Bun/JavaScript
uvx cross-ai-cli update                     # Python (uv)  — or: pipx run cross-ai-cli update
cargo install cross-ai-cli && cross-ai-cli update   # Rust
```

## What it does

Each package is a **thin wrapper** (~40–60 lines) over the template's
`scripts/update-from-template.sh` — the POSIX shell script holds all the logic and is the only
hard dependency. The wrapper shallow-clones `cross-ai-template`, then runs that script against
your current repo: it refreshes the **generic** half of the template (lifecycle, commands,
agents, skills, sync machinery, hooks), **preserves** your project-specific files
(`.ai/context.md`, your specs, model routing, language hooks, `.gitignore`), saves the template's
new contract as `.ai/context.md.incoming`, and **never** pushes.

## You don't actually need this CLI

The template's shell script is self-distributing and needs no runtime. Once your repo has it,
just run:

```sh
sh scripts/update-from-template.sh
```

These packages are an **optional ergonomic on-ramp** for the first run (in a repo that predates
the script) or for people who prefer their ecosystem's tool. See the template's README for the
dependency-free `git` / `curl` bootstrap.

## Flags

`--dry-run` · `--ref <branch|tag>` · `--template <url>` · `--with-tooling` · `--force`

## Layout

| Dir | Package | Registry |
| --- | --- | --- |
| `npm/` | `@ogarciarevett/cross-ai-cli` | JavaScript registry |
| `cargo/` | `cross-ai-cli` | crates.io |
| `pip/` | `cross-ai-cli` | PyPI |

Releases are published automatically by `.github/workflows/release.yml` when a GitHub Release is
published — the version is taken from the tag (`v0.4.0` → `0.4.0`). See [CONTRIBUTING/release
notes in that workflow](.github/workflows/release.yml).

## License

MIT © 2026 Omar Garcia
