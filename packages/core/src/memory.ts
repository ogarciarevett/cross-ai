import { sha256 } from "./markdown.js";
import type { MemoryRepository } from "./application/ports.js";
import type { MemoryItem, MemorySearchInput, MemoryUpsertInput } from "./types.js";

export class InMemoryHubStore implements MemoryRepository {
  private memories = new Map<string, MemoryItem>();

  upsertMemory(input: MemoryUpsertInput): MemoryItem {
    const existing = this.findExisting(input);
    const now = new Date().toISOString();
    if (existing) {
      const updated: MemoryItem = {
        ...existing,
        title: input.title,
        body: input.body,
        topicKey: input.topicKey,
        source: input.source,
        revisionCount: existing.revisionCount + 1,
        duplicateCount: existing.contentHash === contentHash(input) ? existing.duplicateCount + 1 : existing.duplicateCount,
        contentHash: contentHash(input),
        updatedAt: now
      };
      this.memories.set(existing.id, updated);
      return updated;
    }

    const item: MemoryItem = {
      id: `mem_${sha256(`${input.repoId}:${input.type}:${input.title}:${now}`).slice(0, 16)}`,
      repoId: input.repoId,
      type: input.type,
      title: input.title,
      body: input.body,
      topicKey: input.topicKey,
      source: input.source,
      revisionCount: 1,
      duplicateCount: 0,
      contentHash: contentHash(input),
      createdAt: now,
      updatedAt: now
    };
    this.memories.set(item.id, item);
    return item;
  }

  searchMemory(input: MemorySearchInput): MemoryItem[] {
    const terms = input.query.toLowerCase().split(/\s+/).filter(Boolean);
    return Array.from(this.memories.values())
      .filter((item) => !item.deletedAt && item.repoId === input.repoId)
      .filter((item) => {
        const haystack = `${item.title} ${item.body} ${item.topicKey ?? ""}`.toLowerCase();
        return terms.every((term) => haystack.includes(term));
      })
      .slice(0, input.limit ?? 10);
  }

  deleteMemory(id: string): void {
    const item = this.memories.get(id);
    if (item) this.memories.set(id, { ...item, deletedAt: new Date().toISOString() });
  }

  getMemory(id: string): MemoryItem | undefined {
    return this.memories.get(id);
  }

  private findExisting(input: MemoryUpsertInput): MemoryItem | undefined {
    return Array.from(this.memories.values()).find((item) => {
      if (item.deletedAt || item.repoId !== input.repoId) return false;
      if (input.topicKey && item.topicKey === input.topicKey) return true;
      return item.contentHash === contentHash(input);
    });
  }
}

export function upsertMemory(store: InMemoryHubStore, input: MemoryUpsertInput): MemoryItem {
  return store.upsertMemory(input);
}

export function memoryContentHash(input: MemoryUpsertInput): string {
  return sha256(`${input.repoId}\n${input.type}\n${input.title}\n${input.body}`);
}

function contentHash(input: MemoryUpsertInput): string {
  return memoryContentHash(input);
}
