import type { ConfigSeed, Provenance, ResolvedConfiguration, ResolveInput } from "./types.js";

export function resolveConfiguration(seed: ConfigSeed, input: ResolveInput): ResolvedConfiguration {
  const profile = seed.profiles.find((candidate) => candidate.id === (input.profile ?? "developer")) ?? seed.profiles[0];
  if (!profile) {
    throw new Error("No profiles available to resolve");
  }

  const provenance: Record<string, Provenance> = {};
  for (const command of profile.commands) provenance[command.id] = command.provenance;
  for (const agent of profile.agents) provenance[agent.id] = agent.provenance;
  for (const skill of profile.skills) provenance[skill.id] = skill.provenance;
  for (const step of profile.pipeline) provenance[step.id] = step.provenance;
  for (const policy of profile.mcpPolicies) provenance[policy.id] = policy.provenance;
  for (const terminal of profile.terminalProfiles) provenance[terminal.id] = terminal.provenance;

  return {
    orgId: input.orgId,
    repoId: input.repoId,
    harness: input.harness,
    profileId: profile.id,
    commands: profile.commands,
    agents: profile.agents,
    skills: profile.skills,
    pipeline: profile.pipeline,
    mcpPolicies: profile.mcpPolicies,
    terminalProfiles: profile.terminalProfiles,
    provenance,
    warnings: []
  };
}
