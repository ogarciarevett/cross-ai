# cross-ai-cli (Python)

Pull [cross-ai-template](https://github.com/ogarciarevett/cross-ai-template) updates into a repo
you created from it.

```sh
uvx cross-ai-cli update                 # uv — or: pipx run cross-ai-cli update
```

Run it straight from git, no publish required:

```sh
uvx --from "git+https://github.com/ogarciarevett/cross-ai.git#subdirectory=pip" \
  cross-ai-cli update
```

Thin, stdlib-only wrapper over the template's `scripts/update-from-template.sh` (the shell script
is the brain). If your repo already has that script, skip Python:
`sh scripts/update-from-template.sh`. Flags pass straight through: `--dry-run`,
`--ref <branch|tag>`, `--with-tooling`, `--force`. Never pushes.
