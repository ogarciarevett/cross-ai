import { describe, expect, it } from "bun:test";
import { createMcpDispatcher } from "./index.js";

describe("Cross-AI MCP dispatcher", () => {
  it("exposes intentionally small config and memory tools", async () => {
    const mcp = createMcpDispatcher();
    const tools = mcp.listTools().map((tool) => tool.name);

    expect(tools).toEqual([
      "config.resolve",
      "config.render_context",
      "asset.search",
      "asset.get",
      "memory.search",
      "memory.upsert",
      "loop.status",
      "policy.check",
      "doctor.run"
    ]);
  });

  it("renders context through config.render_context", async () => {
    const mcp = createMcpDispatcher();
    const result = await mcp.callTool("config.render_context", { orgId: "acme", repoId: "web", harness: "codex" });

    expect(result.content).toContain("commands[");
    expect(result.mimeType).toBe("text/vnd.toon");
  });
});
