import type {
  ConfigSeed,
  ImportedMarkdownDraft,
  MemoryItem,
  MemorySearchInput,
  MemoryUpsertInput,
  RenderSnapshot,
  ResolveInput,
  ResolvedConfiguration
} from "../types.js";
import type { MarkdownInput } from "../markdown.js";

export type MaybePromise<T> = T | Promise<T>;

export interface Clock {
  now(): Date;
}

export interface MarkdownDraftRepository {
  saveDraft(draft: ImportedMarkdownDraft): MaybePromise<ImportedMarkdownDraft>;
}

export interface MemoryRepository {
  upsertMemory(input: MemoryUpsertInput): MaybePromise<MemoryItem>;
  searchMemory(input: MemorySearchInput): MaybePromise<MemoryItem[]>;
  deleteMemory(id: string): MaybePromise<void>;
  getMemory(id: string): MaybePromise<MemoryItem | undefined>;
}

export interface ConfigResolver {
  resolve(input: ResolveInput): MaybePromise<ResolvedConfiguration>;
}

export interface ContextRenderer {
  renderToon(resolved: ResolvedConfiguration): string;
  renderJson(resolved: ResolvedConfiguration): string;
  renderMarkdown(resolved: ResolvedConfiguration): string;
  renderSnapshot(resolved: ResolvedConfiguration): RenderSnapshot;
}

export interface ConfigSeedProvider {
  loadSeed(): MaybePromise<ConfigSeed>;
}

export interface MarkdownIngestionPort {
  classify(input: MarkdownInput): ImportedMarkdownDraft;
}
