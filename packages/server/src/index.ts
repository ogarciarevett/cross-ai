import cors from "@fastify/cors";
import Fastify from "fastify";
import { z } from "zod";
import {
  DefaultMarkdownIngestionPort,
  InMemoryHubStore,
  InMemoryMarkdownDraftRepository,
  IngestMarkdownUseCase,
  PostgresMemoryRepository,
  SearchMemoryUseCase,
  StaticConfigSeedProvider,
  UpsertMemoryUseCase,
  classifyMarkdown,
  createPostgresDb,
  createDefaultSeed,
  doctorRepository,
  migratePostgres,
  renderHarnessSnapshot,
  renderToonContext,
  resolveConfiguration,
  runLoopCouncil,
  type Harness,
  type MemoryRepository
} from "@cross-ai/core";

const resolveSchema = z.object({
  orgId: z.string().min(1),
  repoId: z.string().min(1),
  harness: z.enum(["claude", "codex", "gemini", "opencode", "cursor"]),
  profile: z.string().optional(),
  developerId: z.string().optional()
});

const memoryUpsertSchema = z.object({
  repoId: z.string().min(1),
  type: z.enum(["fact", "preference", "decision", "episode", "task", "gotcha", "session_summary", "loop_state"]),
  title: z.string().min(1),
  body: z.string().min(1),
  topicKey: z.string().optional(),
  source: z.string().min(1)
});

export interface ServerDependencies {
  memory?: MemoryRepository;
}

export function buildServer(dependencies: ServerDependencies = {}) {
  const app = Fastify({ logger: false });
  const seed = createDefaultSeed();
  const memory = dependencies.memory ?? new InMemoryHubStore();
  const ingestMarkdown = new IngestMarkdownUseCase(new DefaultMarkdownIngestionPort(), new InMemoryMarkdownDraftRepository());
  const upsertMemory = new UpsertMemoryUseCase(memory);
  const searchMemory = new SearchMemoryUseCase(memory);
  const audit: unknown[] = [];

  void app.register(cors, { origin: true });

  app.get("/health", async () => ({ ok: true }));

  app.post("/v1/ingest/markdown", async (request) => {
    const payload = z.object({ path: z.string(), body: z.string(), author: z.string().optional() }).parse(request.body);
    const draft = await ingestMarkdown.execute(payload);
    audit.push({ type: "ingest.markdown", path: payload.path, kind: draft.kind, at: new Date().toISOString() });
    return draft;
  });

  app.post("/v1/resolve", async (request) => {
    const payload = resolveSchema.parse(request.body);
    return resolveConfiguration(seed, payload);
  });

  app.post("/v1/render", async (request, reply) => {
    const payload = resolveSchema.extend({ format: z.enum(["toon", "json", "markdown"]).default("toon") }).parse(request.body);
    const resolved = resolveConfiguration(seed, payload);
    if (payload.format === "toon") {
      reply.type("text/vnd.toon");
      return renderToonContext(resolved);
    }
    if (payload.format === "markdown") {
      reply.type("text/markdown");
      return renderHarnessSnapshot(resolved, payload.harness as Harness).files[".ai/context.md"];
    }
    return resolved;
  });

  app.get("/v1/assets/:id", async (request) => {
    const { id } = z.object({ id: z.string() }).parse((request as { params: unknown }).params);
    const resolved = resolveConfiguration(seed, { orgId: "default", repoId: "local", harness: "codex" });
    const assets = [...resolved.commands, ...resolved.agents, ...resolved.skills, ...resolved.pipeline, ...resolved.mcpPolicies];
    return assets.find((asset) => asset.id === id) ?? { error: "not_found" };
  });

  app.post("/v1/assets/search", async (request) => {
    const payload = z.object({ query: z.string().default("") }).parse(request.body ?? {});
    const resolved = resolveConfiguration(seed, { orgId: "default", repoId: "local", harness: "codex" });
    const query = payload.query.toLowerCase();
    return {
      items: [...resolved.commands, ...resolved.agents, ...resolved.skills].filter((asset) => JSON.stringify(asset).toLowerCase().includes(query))
    };
  });

  app.post("/v1/memory/upsert", async (request) => {
    const payload = memoryUpsertSchema.parse(request.body);
    const item = await upsertMemory.execute(payload);
    audit.push({ type: "memory.upsert", id: item.id, at: new Date().toISOString() });
    return item;
  });

  app.post("/v1/memory/search", async (request) => {
    const payload = z.object({ repoId: z.string(), query: z.string(), limit: z.number().optional() }).parse(request.body);
    return { items: await searchMemory.execute(payload) };
  });

  app.post("/v1/loops/:id/run", async (request) => {
    const payload = z
      .object({
        level: z.enum(["L0", "L1", "L2", "L3"]),
        changedPaths: z.array(z.string()).default([]),
        budgetRemainingTokens: z.number().default(0),
        maker: z.object({ model: z.string(), verdict: z.enum(["APPROVE", "REJECT", "ESCALATE_HUMAN"]) }),
        reviewers: z.array(z.object({ role: z.string().optional(), model: z.string(), verdict: z.enum(["APPROVE", "REJECT", "ESCALATE_HUMAN"]), evidence: z.string().optional() }))
      })
      .parse(request.body);
    return runLoopCouncil(payload);
  });

  app.get("/v1/audit", async () => ({ items: audit }));

  app.post("/v1/doctor", async (request) => {
    const payload = z.object({ files: z.record(z.string()).default({}) }).parse(request.body ?? {});
    return doctorRepository({ files: payload.files });
  });

  return app;
}

export async function buildServerFromEnv() {
  if (!process.env.DATABASE_URL) return buildServer();
  const db = createPostgresDb(process.env.DATABASE_URL);
  await migratePostgres(db);
  return buildServer({ memory: new PostgresMemoryRepository(db) });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const port = Number(process.env.PORT ?? 3017);
  buildServerFromEnv().then((app) => app.listen({ host: "0.0.0.0", port })).catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
