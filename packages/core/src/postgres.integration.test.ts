import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { sql, type Kysely } from "kysely";
import { createPostgresDb, migratePostgres, PostgresMemoryRepository, type CrossAiDatabase } from "./index.js";

const databaseUrl = process.env.CROSS_AI_TEST_DATABASE_URL ?? process.env.DATABASE_URL;
const describeDb = databaseUrl ? describe : describe.skip;

describeDb("postgres memory repository", () => {
  let db: Kysely<CrossAiDatabase>;

  beforeAll(async () => {
    db = createPostgresDb(databaseUrl as string);
    await migratePostgres(db);
  });

  afterAll(async () => {
    await db?.destroy();
  });

  it("migrates pgvector and persists topic-keyed memory with FTS and soft delete", async () => {
    const repoId = `repo_${Date.now()}`;
    const memory = new PostgresMemoryRepository(db);
    const first = await memory.upsertMemory({
      repoId,
      type: "decision",
      title: "Agent context format",
      body: "Serve signed TOON snapshots to agents by default.",
      topicKey: "decision/context-format",
      source: "integration"
    });
    const second = await memory.upsertMemory({
      repoId,
      type: "decision",
      title: "Agent context format",
      body: "Serve signed TOON snapshots to agents by default.",
      topicKey: "decision/context-format",
      source: "integration"
    });

    const extension = await sql<{ extname: string }>`select extname from pg_extension where extname = 'vector'`.execute(db);
    const reloaded = new PostgresMemoryRepository(db);
    const results = await reloaded.searchMemory({ repoId, query: "signed TOON" });

    expect(extension.rows[0]?.extname).toBe("vector");
    expect(second.id).toBe(first.id);
    expect(second.revisionCount).toBe(2);
    expect(second.duplicateCount).toBe(1);
    expect(results).toHaveLength(1);
    expect(results[0].id).toBe(first.id);

    await reloaded.deleteMemory(first.id);
    expect(await reloaded.searchMemory({ repoId, query: "signed TOON" })).toHaveLength(0);
  });
});
