# cross-ai

The updater CLI for [**cross-ai-template**](https://github.com/ogarciarevett/cross-ai-template) —
published to npm, crates.io, and PyPI so you can pull template updates into a downstream repo
using whichever package manager you already have.

```sh
# run from inside a repo you created from cross-ai-template:
npx @ogarciarevett/cross-ai-cli update     # Node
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
| `npm/` | `@ogarciarevett/cross-ai-cli` | npm |
| `cargo/` | `cross-ai-cli` | crates.io |
| `pip/` | `cross-ai-cli` | PyPI |

Releases are published automatically by `.github/workflows/release.yml` when a GitHub Release is
published — the version is taken from the tag (`v0.4.0` → `0.4.0`). See [CONTRIBUTING/release
notes in that workflow](.github/workflows/release.yml).

## License

MIT © 2026 Omar Garcia
