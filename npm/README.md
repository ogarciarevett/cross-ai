# @ogarciarevett/cross-ai-cli

Pull [cross-ai-template](https://github.com/ogarciarevett/cross-ai-template) updates into a repo
you created from it — without cloning by hand.

```sh
bunx @ogarciarevett/cross-ai-cli update    # run from inside your downstream repo
```

Thin wrapper over the template's `scripts/update-from-template.sh` (the shell script is the
brain). If your repo already has that script, skip Node: `sh scripts/update-from-template.sh`.
Flags pass straight through: `--dry-run`, `--ref <branch|tag>`, `--with-tooling`, `--force`.
Never pushes.
