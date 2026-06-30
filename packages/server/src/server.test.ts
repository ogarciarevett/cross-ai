import { describe, expect, it } from "bun:test";
import { buildServer } from "./index.js";

describe("Cross-AI HTTP API", () => {
  it("ingests markdown and marks ambiguous docs for review", async () => {
    const server = buildServer();
    const response = await server.inject({
      method: "POST",
      url: "/v1/ingest/markdown",
      payload: { path: "notes/random.md", body: "# Random\nmisc" }
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ kind: "raw_document", requiresReview: true });
  });

  it("resolves and renders compact context", async () => {
    const server = buildServer();
    const resolve = await server.inject({
      method: "POST",
      url: "/v1/resolve",
      payload: { orgId: "acme", repoId: "web", harness: "codex" }
    });
    const render = await server.inject({
      method: "POST",
      url: "/v1/render",
      payload: { orgId: "acme", repoId: "web", harness: "codex", format: "toon" }
    });

    expect(resolve.statusCode).toBe(200);
    expect(resolve.json().commands).toHaveLength(3);
    expect(render.statusCode).toBe(200);
    expect(render.body).toContain("commands[");
  });

  it("upserts and searches memory", async () => {
    const server = buildServer();
    await server.inject({
      method: "POST",
      url: "/v1/memory/upsert",
      payload: { repoId: "web", type: "gotcha", title: "CI cache", body: "Clear node_modules on lockfile drift.", source: "test" }
    });
    const response = await server.inject({
      method: "POST",
      url: "/v1/memory/search",
      payload: { repoId: "web", query: "lockfile" }
    });

    expect(response.statusCode).toBe(200);
    expect(response.json().items[0]).toMatchObject({ title: "CI cache" });
  });
});
