export type AssetKind =
  | "command"
  | "agent"
  | "skill"
  | "rule"
  | "pipeline"
  | "mcp_policy"
  | "terminal_profile"
  | "decision"
  | "memory"
  | "loop"
  | "raw_document";

export type ConfigLayer =
  | "system_default"
  | "owner_default"
  | "org"
  | "team"
  | "repo"
  | "branch_env"
  | "harness"
  | "developer_local";

export type Harness = "claude" | "codex" | "gemini" | "opencode" | "cursor";

export type MemoryType =
  | "fact"
  | "preference"
  | "decision"
  | "episode"
  | "task"
  | "gotcha"
  | "session_summary"
  | "loop_state";

export type LoopLevel = "L0" | "L1" | "L2" | "L3";
export type CouncilVerdict = "APPROVE" | "REJECT" | "ESCALATE_HUMAN";

export interface SourceArtifact {
  id: string;
  path: string;
  hash: string;
  body: string;
  frontmatter: Record<string, unknown>;
  ingestedAt: string;
}

export interface Provenance {
  sourceId: string;
  revisionId: string;
  sourcePath: string;
  line?: number;
  layer: ConfigLayer;
  author?: string;
  timestamp: string;
  overrideReason?: string;
}

export interface ImportedMarkdownDraft {
  kind: AssetKind;
  confidence: number;
  canonicalId: string;
  title: string;
  body: string;
  warnings: string[];
  requiresReview: boolean;
  source: SourceArtifact;
  provenance: Provenance;
}

export interface CommandAsset {
  id: string;
  name: string;
  description: string;
  prompt: string;
  provenance: Provenance;
}

export interface AgentAsset {
  id: string;
  name: string;
  role: string;
  prompt: string;
  provenance: Provenance;
}

export interface SkillAsset {
  id: string;
  name: string;
  trigger: string;
  body: string;
  provenance: Provenance;
}

export interface McpServerPolicy {
  id: string;
  transport: "stdio" | "http";
  command?: string;
  url?: string;
  activeByDefault: boolean;
  risk: "low" | "medium" | "high";
  scopes: string[];
  provenance: Provenance;
}

export interface PipelineStep {
  id: string;
  command: string;
  description: string;
  required: boolean;
  provenance: Provenance;
}

export interface TerminalProfile {
  id: string;
  shell: string;
  env: Record<string, string>;
  provenance: Provenance;
}

export interface Profile {
  id: string;
  name: string;
  modules: string[];
  commands: CommandAsset[];
  agents: AgentAsset[];
  skills: SkillAsset[];
  pipeline: PipelineStep[];
  mcpPolicies: McpServerPolicy[];
  terminalProfiles: TerminalProfile[];
}

export interface ConfigSeed {
  profiles: Profile[];
}

export interface ResolveInput {
  orgId: string;
  repoId: string;
  harness: Harness;
  developerId?: string;
  profile?: string;
}

export interface ResolvedConfiguration {
  orgId: string;
  repoId: string;
  harness: Harness;
  profileId: string;
  commands: CommandAsset[];
  agents: AgentAsset[];
  skills: SkillAsset[];
  pipeline: PipelineStep[];
  mcpPolicies: McpServerPolicy[];
  terminalProfiles: TerminalProfile[];
  provenance: Record<string, Provenance>;
  warnings: string[];
}

export interface RenderSnapshot {
  revisionId: string;
  harness: Harness;
  files: Record<string, string>;
  localOnly: string[];
  signed: string;
}

export interface MemoryItem {
  id: string;
  repoId: string;
  type: MemoryType;
  title: string;
  body: string;
  topicKey?: string;
  source: string;
  revisionCount: number;
  duplicateCount: number;
  contentHash: string;
  deletedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface MemoryUpsertInput {
  repoId: string;
  type: MemoryType;
  title: string;
  body: string;
  topicKey?: string;
  source: string;
}

export interface MemorySearchInput {
  repoId: string;
  query: string;
  limit?: number;
}

export interface ShieldInput {
  files: Record<string, string>;
}

export interface ShieldFinding {
  code: string;
  severity: "low" | "medium" | "high" | "critical";
  file: string;
  message: string;
}

export interface DoctorReport {
  status: "ok" | "warning" | "error";
  checks: Array<{
    code: string;
    status: "ok" | "warning" | "error";
    message: string;
  }>;
}

export interface CouncilMemberVote {
  role?: "maker" | "skeptic" | "verifier" | "risk_reviewer" | "arbiter" | string;
  model: string;
  verdict: CouncilVerdict;
  evidence?: string;
}

export interface LoopCouncilInput {
  level: LoopLevel;
  changedPaths: string[];
  budgetRemainingTokens: number;
  maker: CouncilMemberVote;
  reviewers: CouncilMemberVote[];
}

export interface LoopCouncilResult {
  verdict: CouncilVerdict;
  reasons: string[];
  approvals: number;
  requiredEvidence: boolean;
}
