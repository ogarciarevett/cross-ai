import { sql, type Kysely, type Selectable } from "kysely";
import { sha256 } from "../../markdown.js";
import { memoryContentHash } from "../../memory.js";
import type { MemoryRepository } from "../../application/ports.js";
import type { MemoryItem, MemorySearchInput, MemoryUpsertInput } from "../../types.js";
import type { CrossAiDatabase, MemoryItemTable } from "./schema.js";

export class PostgresMemoryRepository implements MemoryRepository {
  constructor(private readonly db: Kysely<CrossAiDatabase>) {}

  async upsertMemory(input: MemoryUpsertInput): Promise<MemoryItem> {
    const hash = memoryContentHash(input);
    const existing = await this.findExisting(input, hash);
    const now = new Date();

    if (existing) {
      const duplicateCount = existing.content_hash === hash ? existing.duplicate_count + 1 : existing.duplicate_count;
      const updated = await this.db
        .updateTable("memory_items")
        .set({
          title: input.title,
          body: input.body,
          topic_key: input.topicKey ?? null,
        source: input.source,
        revision_count: existing.revision_count + 1,
        duplicate_count: duplicateCount,
        content_hash: hash,
          updated_at: now
        })
        .where("id", "=", existing.id)
        .returningAll()
        .executeTakeFirstOrThrow();
      return toMemoryItem(updated);
    }

    const inserted = await this.db
      .insertInto("memory_items")
      .values({
        id: `mem_${sha256(`${input.repoId}:${input.type}:${input.title}:${now.toISOString()}`).slice(0, 16)}`,
        repo_id: input.repoId,
        type: input.type,
        title: input.title,
        body: input.body,
        topic_key: input.topicKey ?? null,
        source: input.source,
        revision_count: 1,
        duplicate_count: 0,
        content_hash: hash,
        deleted_at: null,
        created_at: now,
        updated_at: now
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    return toMemoryItem(inserted);
  }

  async searchMemory(input: MemorySearchInput): Promise<MemoryItem[]> {
    const limit = Math.min(Math.max(input.limit ?? 10, 1), 50);
    if (input.query.trim() === "") {
      const rows = await this.db
        .selectFrom("memory_items")
        .selectAll()
        .where("repo_id", "=", input.repoId)
        .where("deleted_at", "is", null)
        .orderBy("updated_at", "desc")
        .limit(limit)
        .execute();
      return rows.map(toMemoryItem);
    }

    const rows = await this.db
      .selectFrom("memory_items")
      .selectAll()
      .where("repo_id", "=", input.repoId)
      .where("deleted_at", "is", null)
      .where(
        sql<boolean>`to_tsvector('simple', coalesce(title, '') || ' ' || coalesce(body, '') || ' ' || coalesce(topic_key, '')) @@ plainto_tsquery('simple', ${input.query})`
      )
      .orderBy(sql`ts_rank_cd(to_tsvector('simple', coalesce(title, '') || ' ' || coalesce(body, '') || ' ' || coalesce(topic_key, '')), plainto_tsquery('simple', ${input.query}))`, "desc")
      .orderBy("updated_at", "desc")
      .limit(limit)
      .execute();

    return rows.map(toMemoryItem);
  }

  async deleteMemory(id: string): Promise<void> {
    await this.db.updateTable("memory_items").set({ deleted_at: new Date(), updated_at: new Date() }).where("id", "=", id).execute();
  }

  async getMemory(id: string): Promise<MemoryItem | undefined> {
    const row = await this.db.selectFrom("memory_items").selectAll().where("id", "=", id).executeTakeFirst();
    return row ? toMemoryItem(row) : undefined;
  }

  private async findExisting(input: MemoryUpsertInput, hash: string): Promise<Selectable<MemoryItemTable> | undefined> {
    let query = this.db.selectFrom("memory_items").selectAll().where("repo_id", "=", input.repoId).where("deleted_at", "is", null);
    if (input.topicKey) {
      query = query.where((eb) => eb.or([eb("topic_key", "=", input.topicKey ?? null), eb("content_hash", "=", hash)]));
    } else {
      query = query.where("content_hash", "=", hash);
    }
    return query.orderBy("updated_at", "desc").executeTakeFirst();
  }
}

function toMemoryItem(row: Selectable<MemoryItemTable>): MemoryItem {
  return {
    id: row.id,
    repoId: row.repo_id,
    type: row.type,
    title: row.title,
    body: row.body,
    topicKey: row.topic_key ?? undefined,
    source: row.source,
    revisionCount: row.revision_count,
    duplicateCount: row.duplicate_count,
    contentHash: row.content_hash,
    deletedAt: row.deleted_at?.toISOString(),
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString()
  };
}
