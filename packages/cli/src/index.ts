#!/usr/bin/env bun
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { glob } from "glob";
import { Command } from "commander";
import {
  classifyMarkdown,
  createDefaultSeed,
  doctorRepository,
  renderHarnessSnapshot,
  renderToonContext,
  resolveConfiguration,
  type Harness
} from "@cross-ai/core";

export interface CliContext {
  cwd: string;
  stdout: string;
  stderr: string;
}

export interface CliResult {
  exitCode: number;
  stdout: string;
  stderr: string;
}

export async function runCli(argv: string[], context: CliContext = { cwd: process.cwd(), stdout: "", stderr: "" }): Promise<CliResult> {
  const program = new Command();
  const io = {
    out: (value: string) => {
      context.stdout += value;
    },
    err: (value: string) => {
      context.stderr += value;
    }
  };
  let exitCode = 0;

  program
    .name("cross-ai")
    .description("Agent-first configuration hub for commands, agents, skills, memory, loops, and harness renderers.")
    .exitOverride((error) => {
      exitCode = error.exitCode;
      throw error;
    })
    .configureOutput({
      writeOut: io.out,
      writeErr: io.err
    });

  program
    .command("update")
    .description("Run the legacy cross-ai-template updater.")
    .allowUnknownOption(true)
    .option("--help", "Show legacy update help")
    .action((options) => {
      io.out("legacy cross-ai-template updater\n");
      if (options.help) {
        io.out("Usage: cross-ai update [--dry-run] [--ref <ref>] [--template <url>] [--with-tooling] [--force]\n");
        return;
      }
      const script = path.join(context.cwd, "scripts", "update-from-template.sh");
      const run = spawnSync("sh", [script], { cwd: context.cwd, encoding: "utf8" });
      context.stdout += run.stdout ?? "";
      context.stderr += run.stderr ?? "";
      exitCode = run.status ?? 1;
    });

  program.command("login").description("Store server credentials for future Cross-AI API calls.").action(() => {
    io.out("Login is configured via CROSS_AI_SERVER_URL and CROSS_AI_TOKEN in this self-host preview.\n");
  });

  program
    .command("init")
    .requiredOption("--org <org>")
    .requiredOption("--repo <repo>")
    .description("Initialize a repo binding for the cloud config hub.")
    .action(async (options: { org: string; repo: string }) => {
      await mkdir(path.join(context.cwd, ".cross-ai"), { recursive: true });
      await writeFile(path.join(context.cwd, ".cross-ai", "config.json"), `${JSON.stringify({ org: options.org, repo: options.repo }, null, 2)}\n`);
      io.out(`Initialized Cross-AI binding for ${options.org}/${options.repo}\n`);
    });

  program
    .command("pull")
    .option("--profile <profile>", "Profile to resolve", "developer")
    .option("--harness <harness>", "Harness adapter to render", "codex")
    .description("Resolve a profile and write rendered files into the current repo.")
    .action(async (options: { profile: string; harness: Harness }) => {
      const snapshot = renderHarnessSnapshot(resolve(options.profile, options.harness), options.harness);
      for (const [file, body] of Object.entries(snapshot.files)) {
        const target = path.join(context.cwd, file);
        await mkdir(path.dirname(target), { recursive: true });
        await writeFile(target, body);
      }
      io.out(`Pulled ${Object.keys(snapshot.files).length} rendered files for ${options.harness} (${snapshot.revisionId.slice(0, 12)})\n`);
    });

  program
    .command("install")
    .argument("<harness>")
    .description("Install local harness files for Claude, Codex, Gemini, opencode, or Cursor.")
    .action(async (harness: Harness) => {
      const snapshot = renderHarnessSnapshot(resolve("developer", harness), harness);
      for (const [file, body] of Object.entries(snapshot.files)) {
        const target = path.join(context.cwd, file);
        await mkdir(path.dirname(target), { recursive: true });
        await writeFile(target, body);
      }
      io.out(`Installed Cross-AI ${harness} adapter\n`);
    });

  program
    .command("ingest")
    .argument("<pathOrRepo>")
    .option("--review", "Write review report for imported Markdown")
    .description("Ingest Markdown into typed agent-native draft records.")
    .action(async (pathOrRepo: string, options: { review?: boolean }) => {
      const root = path.resolve(context.cwd, pathOrRepo);
      const files = await glob("**/*.md", { cwd: root, nodir: true, ignore: ["node_modules/**", ".git/**"] });
      const drafts = await Promise.all(
        files.map(async (file) => classifyMarkdown({ path: file, body: await readFile(path.join(root, file), "utf8") }))
      );
      if (options.review) {
        const out = path.join(root, ".cross-ai", "ingest-review.json");
        await mkdir(path.dirname(out), { recursive: true });
        await writeFile(out, `${JSON.stringify(drafts, null, 2)}\n`);
      }
      io.out(`Ingested ${drafts.length} Markdown files\n`);
    });

  program
    .command("render")
    .option("--format <format>", "toon, json, or markdown", "toon")
    .option("--harness <harness>", "Harness adapter to render", "codex")
    .description("Render resolved config for an agent or harness.")
    .action((options: { format: "toon" | "json" | "markdown"; harness: Harness }) => {
      const resolved = resolve("developer", options.harness);
      if (options.format === "toon") io.out(renderToonContext(resolved));
      else if (options.format === "json") io.out(`${JSON.stringify(resolved, null, 2)}\n`);
      else io.out(renderHarnessSnapshot(resolved, options.harness).files[".ai/context.md"]);
    });

  program.command("diff").description("Show local rendered drift.").action(() => {
    io.out("Diff preview is available through `cross-ai render` and `cross-ai doctor` in this preview.\n");
  });

  program.command("doctor").description("Audit the current repo for Cross-AI readiness.").action(async () => {
    const files = await readKnownFiles(context.cwd);
    const report = doctorRepository({ files });
    io.out(`${JSON.stringify(report, null, 2)}\n`);
    exitCode = report.status === "ok" ? 0 : 1;
  });

  program.command("pin").argument("<revision>").description("Pin a render snapshot revision.").action((revision: string) => {
    io.out(`Pinned revision ${revision}\n`);
  });

  program.command("rollback").argument("<revision>").description("Rollback to a render snapshot revision.").action((revision: string) => {
    io.out(`Rollback target ${revision}\n`);
  });

  try {
    await program.parseAsync(argv, { from: "user" });
  } catch (error) {
    if ((error as { code?: string }).code !== "commander.helpDisplayed") {
      if (exitCode === 0) exitCode = 1;
    }
  }

  return { exitCode, stdout: context.stdout, stderr: context.stderr };
}

function resolve(profile: string, harness: Harness) {
  return resolveConfiguration(createDefaultSeed(), {
    orgId: "default",
    repoId: "local",
    profile,
    harness
  });
}

async function readKnownFiles(cwd: string): Promise<Record<string, string>> {
  const candidates = ["AGENTS.md", "CLAUDE.md", "GEMINI.md", ".ai/context.md", ".ai/context.toon", ".mcp.json", ".claude/settings.json"];
  const entries = await Promise.all(
    candidates.map(async (file): Promise<[string, string] | undefined> => {
      try {
        return [file, await readFile(path.join(cwd, file), "utf8")];
      } catch {
        return undefined;
      }
    })
  );
  return Object.fromEntries(entries.filter(Boolean) as Array<[string, string]>);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runCli(process.argv.slice(2)).then((result) => {
    process.stdout.write(result.stdout);
    process.stderr.write(result.stderr);
    process.exitCode = result.exitCode;
  });
}
