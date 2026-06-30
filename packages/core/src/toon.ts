import type { MemoryItem, ResolvedConfiguration } from "./types.js";

export function renderToonContext(config: ResolvedConfiguration): string {
  const lines = [
    `meta{org,repo,harness,profile}`,
    `${config.orgId},${config.repoId},${config.harness},${config.profileId}`,
    "",
    `commands[${config.commands.length}]{id,name,description,source}`,
    ...config.commands.map((command) => row([command.id, command.name, command.description, command.provenance.sourcePath])),
    "",
    `agents[${config.agents.length}]{id,name,role,source}`,
    ...config.agents.map((agent) => row([agent.id, agent.name, agent.role, agent.provenance.sourcePath])),
    "",
    `skills[${config.skills.length}]{id,name,trigger,source}`,
    ...config.skills.map((skill) => row([skill.id, skill.name, skill.trigger, skill.provenance.sourcePath])),
    "",
    `pipeline[${config.pipeline.length}]{id,command,required,source}`,
    ...config.pipeline.map((step) => row([step.id, step.command, String(step.required), step.provenance.sourcePath])),
    "",
    `mcp[${config.mcpPolicies.length}]{id,transport,active,risk,scopes}`,
    ...config.mcpPolicies.map((policy) => row([policy.id, policy.transport, String(policy.activeByDefault), policy.risk, policy.scopes.join("|")]))
  ];
  return `${lines.join("\n")}\n`;
}

export function renderMemoryToon(items: MemoryItem[]): string {
  return [
    `memory[${items.length}]{id,type,title,topic,source}`,
    ...items.map((item) => row([item.id, item.type, item.title, item.topicKey ?? "", item.source]))
  ].join("\n");
}

function row(values: string[]): string {
  return values.map(escapeToonCell).join(",");
}

function escapeToonCell(value: string): string {
  if (/[\n,"]/.test(value)) return JSON.stringify(value);
  return value;
}
