import type { ShieldFinding, ShieldInput } from "./types.js";

const SECRET_PATTERN = /(sk-[a-z0-9_-]{8,}|api[_-]?key\s*=\s*[a-z0-9_-]{8,}|token\s*=\s*[a-z0-9_-]{8,})/i;
const PERSONAL_PATH_PATTERN = /\/Users\/[A-Za-z0-9._-]+\/|C:\\Users\\[A-Za-z0-9._-]+\\/;
const DANGEROUS_HOOK_PATTERN = /(curl\s+[^|]+\|\s*(sh|bash)|rm\s+-rf\s+\/|chmod\s+777)/i;

export function scanAgentConfig(input: ShieldInput): ShieldFinding[] {
  const findings: ShieldFinding[] = [];
  for (const [file, body] of Object.entries(input.files)) {
    if (SECRET_PATTERN.test(body)) {
      findings.push({ code: "secret_literal", severity: "critical", file, message: "Secret-like literal found in agent config." });
    }
    if (PERSONAL_PATH_PATTERN.test(body)) {
      findings.push({ code: "personal_path", severity: "medium", file, message: "Personal machine path found in shared config." });
    }
    if (DANGEROUS_HOOK_PATTERN.test(body)) {
      findings.push({ code: "dangerous_hook", severity: "high", file, message: "Dangerous shell hook pattern found." });
    }
  }

  const mcpEntry = Object.entries(input.files).find(([file]) => file.endsWith(".mcp.json"));
  if (mcpEntry) {
    const [file, body] = mcpEntry;
    try {
      const parsed = JSON.parse(body) as { mcpServers?: Record<string, unknown> };
      const count = Object.keys(parsed.mcpServers ?? {}).length;
      if (count > 10) {
        findings.push({
          code: "excessive_mcp_servers",
          severity: "medium",
          file,
          message: `MCP server count ${count} exceeds the default active budget of 10.`
        });
      }
    } catch {
      findings.push({ code: "invalid_mcp_json", severity: "high", file, message: "MCP config is not valid JSON." });
    }
  }

  return findings;
}
