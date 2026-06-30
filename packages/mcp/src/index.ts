import {
  InMemoryHubStore,
  createDefaultSeed,
  doctorRepository,
  renderToonContext,
  resolveConfiguration,
  upsertMemory,
  type Harness,
  type MemoryType,
  type MemoryUpsertInput
} from "@cross-ai/core";

export interface McpTool {
  name: string;
  description: string;
}

export interface McpToolResult {
  content: string;
  mimeType: string;
}

export function createMcpDispatcher() {
  const seed = createDefaultSeed();
  const memory = new InMemoryHubStore();
  const tools: McpTool[] = [
    { name: "config.resolve", description: "Resolve Cross-AI config for an org/repo/harness." },
    { name: "config.render_context", description: "Render compact TOON context for an agent." },
    { name: "asset.search", description: "Search commands, agents, and skills." },
    { name: "asset.get", description: "Get one asset by id." },
    { name: "memory.search", description: "Search structured memory." },
    { name: "memory.upsert", description: "Create or update structured memory." },
    { name: "loop.status", description: "Return loop status and default level." },
    { name: "policy.check", description: "Check policy posture for a small input." },
    { name: "doctor.run", description: "Run agent config diagnostics." }
  ];

  return {
    listTools: () => tools,
    callTool: async (name: string, input: Record<string, unknown> = {}): Promise<McpToolResult> => {
      if (name === "config.resolve") {
        return json(resolve(input));
      }
      if (name === "config.render_context") {
        return { content: renderToonContext(resolve(input)), mimeType: "text/vnd.toon" };
      }
      if (name === "asset.search") {
        const resolved = resolve(input);
        const query = String(input.query ?? "").toLowerCase();
        return json({ items: [...resolved.commands, ...resolved.agents, ...resolved.skills].filter((asset) => JSON.stringify(asset).toLowerCase().includes(query)) });
      }
      if (name === "asset.get") {
        const resolved = resolve(input);
        const id = String(input.id ?? "");
        const asset = [...resolved.commands, ...resolved.agents, ...resolved.skills, ...resolved.pipeline, ...resolved.mcpPolicies].find((candidate) => candidate.id === id);
        return json(asset ?? { error: "not_found" });
      }
      if (name === "memory.upsert") {
        return json(upsertMemory(memory, toMemoryUpsertInput(input)));
      }
      if (name === "memory.search") {
        return json({ items: memory.searchMemory({ repoId: String(input.repoId ?? "local"), query: String(input.query ?? ""), limit: Number(input.limit ?? 10) }) });
      }
      if (name === "loop.status") {
        return json({ defaultLevel: "L1", mutatingLoopsRequireCouncil: true, killSwitch: false });
      }
      if (name === "policy.check") {
        return json({ posture: "least_privilege", writeMcpEnabledByDefault: false });
      }
      if (name === "doctor.run") {
        return json(doctorRepository({ files: (input.files as Record<string, string>) ?? {} }));
      }
      return json({ error: "unknown_tool" });
    }
  };

  function resolve(input: Record<string, unknown>) {
    return resolveConfiguration(seed, {
      orgId: String(input.orgId ?? "default"),
      repoId: String(input.repoId ?? "local"),
      harness: (input.harness as Harness | undefined) ?? "codex",
      profile: typeof input.profile === "string" ? input.profile : undefined
    });
  }
}

function toMemoryUpsertInput(input: Record<string, unknown>): MemoryUpsertInput {
  return {
    repoId: requiredString(input.repoId, "repoId"),
    type: requiredString(input.type, "type") as MemoryType,
    title: requiredString(input.title, "title"),
    body: requiredString(input.body, "body"),
    topicKey: typeof input.topicKey === "string" ? input.topicKey : undefined,
    source: requiredString(input.source, "source")
  };
}

function requiredString(value: unknown, field: string): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`Missing required MCP field: ${field}`);
  }
  return value;
}

function json(value: unknown): McpToolResult {
  return { content: `${JSON.stringify(value, null, 2)}\n`, mimeType: "application/json" };
}
