import { classifyMarkdown, type MarkdownInput } from "../markdown.js";
import { createDefaultSeed } from "../seed.js";
import { renderHarnessSnapshot } from "../render.js";
import { renderToonContext } from "../toon.js";
import { resolveConfiguration } from "../resolve.js";
import type { Harness, ImportedMarkdownDraft, MemoryItem, MemorySearchInput, MemoryUpsertInput, ResolveInput, ResolvedConfiguration } from "../types.js";
import type { ConfigSeedProvider, ContextRenderer, MarkdownDraftRepository, MarkdownIngestionPort, MemoryRepository } from "./ports.js";

export class StaticConfigSeedProvider implements ConfigSeedProvider {
  loadSeed() {
    return createDefaultSeed();
  }
}

export class DefaultMarkdownIngestionPort implements MarkdownIngestionPort {
  classify(input: MarkdownInput): ImportedMarkdownDraft {
    return classifyMarkdown(input);
  }
}

export class InMemoryMarkdownDraftRepository implements MarkdownDraftRepository {
  private drafts = new Map<string, ImportedMarkdownDraft>();

  saveDraft(draft: ImportedMarkdownDraft): ImportedMarkdownDraft {
    this.drafts.set(draft.canonicalId, draft);
    return draft;
  }

  getDraft(canonicalId: string): ImportedMarkdownDraft | undefined {
    return this.drafts.get(canonicalId);
  }
}

export class IngestMarkdownUseCase {
  constructor(
    private readonly classifier: MarkdownIngestionPort,
    private readonly drafts: MarkdownDraftRepository
  ) {}

  async execute(input: MarkdownInput): Promise<ImportedMarkdownDraft> {
    const draft = this.classifier.classify(input);
    return this.drafts.saveDraft(draft);
  }
}

export class ResolveConfigUseCase {
  constructor(private readonly seedProvider: ConfigSeedProvider) {}

  async execute(input: ResolveInput): Promise<ResolvedConfiguration> {
    return resolveConfiguration(await this.seedProvider.loadSeed(), input);
  }
}

export class DefaultContextRenderer implements ContextRenderer {
  constructor(private readonly harness: Harness) {}

  renderToon(resolved: ResolvedConfiguration): string {
    return renderToonContext(resolved);
  }

  renderJson(resolved: ResolvedConfiguration): string {
    return `${JSON.stringify(resolved, null, 2)}\n`;
  }

  renderMarkdown(resolved: ResolvedConfiguration): string {
    return this.renderSnapshot(resolved).files[".ai/context.md"];
  }

  renderSnapshot(resolved: ResolvedConfiguration) {
    return renderHarnessSnapshot(resolved, this.harness);
  }
}

export class RenderContextUseCase {
  constructor(
    private readonly resolver: ResolveConfigUseCase,
    private readonly rendererFactory: (harness: Harness) => ContextRenderer = (harness) => new DefaultContextRenderer(harness)
  ) {}

  async execute(input: ResolveInput & { format: "toon" | "json" | "markdown" }): Promise<string> {
    const resolved = await this.resolver.execute(input);
    const renderer = this.rendererFactory(input.harness);
    if (input.format === "json") return renderer.renderJson(resolved);
    if (input.format === "markdown") return renderer.renderMarkdown(resolved);
    return renderer.renderToon(resolved);
  }
}

export class UpsertMemoryUseCase {
  constructor(private readonly memory: MemoryRepository) {}

  async execute(input: MemoryUpsertInput): Promise<MemoryItem> {
    return this.memory.upsertMemory(input);
  }
}

export class SearchMemoryUseCase {
  constructor(private readonly memory: MemoryRepository) {}

  async execute(input: MemorySearchInput): Promise<MemoryItem[]> {
    return this.memory.searchMemory(input);
  }
}
