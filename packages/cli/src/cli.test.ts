import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "bun:test";
import { runCli } from "./index.js";

describe("cross-ai cli", () => {
  it("renders agent-native context to stdout", async () => {
    const result = await runCli(["render", "--format", "toon", "--harness", "codex"], { cwd: process.cwd(), stdout: "", stderr: "" });

    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain("commands[");
    expect(result.stdout).toContain("pipeline[");
  });

  it("ingests Markdown files and writes a review report", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "cross-ai-cli-"));
    try {
      await writeFile(path.join(dir, "AGENTS.md"), "# Agent Rules\nNever commit secrets.\n");
      await writeFile(path.join(dir, "random.md"), "# Scratch\nmisc note\n");

      const result = await runCli(["ingest", dir, "--review"], { cwd: dir, stdout: "", stderr: "" });

      expect(result.exitCode).toBe(0);
      expect(result.stdout).toContain("Ingested 2 Markdown files");
      const report = await readFile(path.join(dir, ".cross-ai", "ingest-review.json"), "utf8");
      expect(report).toContain("raw_document");
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("reports doctor findings for missing TOON context", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "cross-ai-cli-"));
    try {
      await writeFile(path.join(dir, "AGENTS.md"), "# Contract\n");
      const result = await runCli(["doctor"], { cwd: dir, stdout: "", stderr: "" });

      expect(result.exitCode).toBe(1);
      expect(result.stdout).toContain("missing_context_toon");
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("keeps update as the legacy template updater command", async () => {
    const result = await runCli(["update", "--help"], { cwd: process.cwd(), stdout: "", stderr: "" });

    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain("legacy cross-ai-template updater");
  });
});
