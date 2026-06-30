import crypto from "node:crypto";
import { fromMarkdown } from "mdast-util-from-markdown";
import type { AssetKind, ImportedMarkdownDraft, Provenance } from "./types.js";

export interface MarkdownInput {
  path: string;
  body: string;
  author?: string;
  layer?: Provenance["layer"];
}

const COMMAND_PATH = /(^|\/)(commands|\.claude\/commands|\.opencode\/commands)\//;
const AGENT_PATH = /(^|\/)(agents|\.claude\/agents|\.opencode\/agents)\//;
const SKILL_PATH = /(^|\/)skills\/[^/]+\/SKILL\.md$/;
const SPEC_PATH = /(^|\/)(specs|docs\/adr|adr)\//;
const LOOP_PATH = /(^|\/)(LOOP\.md|.*loop.*\.md)$/i;
const MCP_PATH = /mcp/i;

export function classifyMarkdown(input: MarkdownInput): ImportedMarkdownDraft {
  const parsed = parseFrontmatter(input.body);
  const ast = fromMarkdown(parsed.content);
  const title = firstHeading(parsed.content) ?? titleFromPath(input.path);
  const body = parsed.content.trim();
  const sourceHash = sha256(input.body);
  const now = new Date().toISOString();
  const kind = inferKind(input.path, body, parsed.data);
  const confidence = inferConfidence(kind, input.path, body, parsed.data);
  const warnings = confidence < 0.7 ? ["low_confidence_classification"] : [];
  const canonicalId = `${kind}.${slugify(titleFromPath(input.path))}`;
  const sourceId = `source.${sourceHash.slice(0, 12)}`;
  const provenance: Provenance = {
    sourceId,
    revisionId: `${sourceId}.rev1`,
    sourcePath: input.path,
    line: headingLine(input.body, title),
    layer: input.layer ?? "repo",
    author: input.author,
    timestamp: now
  };

  return {
    kind,
    confidence,
    canonicalId: kind === "raw_document" ? `raw.${slugify(title)}` : canonicalId,
    title,
    body,
    warnings,
    requiresReview: confidence < 0.7 || kind === "raw_document",
    source: {
      id: sourceId,
      path: input.path,
      hash: sourceHash,
      body: input.body,
      frontmatter: parsed.data,
      ingestedAt: now
    },
    provenance
  };
}

function parseFrontmatter(body: string): { data: Record<string, unknown>; content: string } {
  if (!body.startsWith("---\n") && !body.startsWith("---\r\n")) {
    return { data: {}, content: body };
  }
  const normalized = body.replace(/\r\n/g, "\n");
  const end = normalized.indexOf("\n---\n", 4);
  if (end < 0) return { data: {}, content: body };
  const data: Record<string, unknown> = {};
  for (const line of normalized.slice(4, end).split("\n")) {
    const match = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (match) data[match[1]] = match[2].replace(/^["']|["']$/g, "");
  }
  return { data, content: normalized.slice(end + 5) };
}

function inferKind(path: string, body: string, frontmatter: Record<string, unknown>): AssetKind {
  const lowerPath = path.toLowerCase();
  const lowerBody = body.toLowerCase();
  if (COMMAND_PATH.test(path)) return "command";
  if (AGENT_PATH.test(path)) return "agent";
  if (SKILL_PATH.test(path) || frontmatter.name) return "skill";
  if (lowerPath.endsWith("agents.md") || lowerPath.endsWith("claude.md") || lowerPath.endsWith("gemini.md")) return "rule";
  if (lowerPath.includes("pipeline")) return "pipeline";
  if (MCP_PATH.test(path)) return "mcp_policy";
  if (LOOP_PATH.test(path)) return "loop";
  if (SPEC_PATH.test(path) || lowerBody.includes("decision") || lowerBody.includes("rationale")) return "decision";
  if (lowerBody.includes("remember") || lowerBody.includes("gotcha")) return "memory";
  return "raw_document";
}

function inferConfidence(kind: AssetKind, path: string, body: string, frontmatter: Record<string, unknown>): number {
  if (kind === "raw_document") return 0.35;
  let score = 0.72;
  if (path.includes(".ai/") || path.includes(".claude/") || path.includes(".codex/")) score += 0.12;
  if (frontmatter.description || frontmatter.name) score += 0.1;
  if (/^#\s+/m.test(body)) score += 0.04;
  if (kind === "command" || kind === "skill") score += 0.05;
  return Math.min(score, 0.98);
}

function firstHeading(body: string): string | undefined {
  return body.split(/\r?\n/).map((line) => line.match(/^#\s+(.+)$/)?.[1]?.trim()).find(Boolean);
}

function headingLine(body: string, title: string): number | undefined {
  const lines = body.split(/\r?\n/);
  const index = lines.findIndex((line) => line.includes(title));
  return index >= 0 ? index + 1 : undefined;
}

function titleFromPath(path: string): string {
  const leaf = path.split("/").pop() ?? "document";
  return leaf.replace(/\.md$/i, "").replace(/SKILL$/i, "skill");
}

function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export function sha256(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}
