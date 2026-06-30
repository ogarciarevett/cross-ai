import { scanAgentConfig } from "./shield.js";
import type { DoctorReport, ShieldInput } from "./types.js";

export function doctorRepository(input: ShieldInput): DoctorReport {
  const checks: DoctorReport["checks"] = [];
  const hasAgents = Boolean(input.files["AGENTS.md"]);
  const hasContextToon = Boolean(input.files[".ai/context.toon"]);
  checks.push({
    code: "agents_entry",
    status: hasAgents ? "ok" : "error",
    message: hasAgents ? "AGENTS.md exists." : "AGENTS.md is missing."
  });
  checks.push({
    code: "missing_context_toon",
    status: hasContextToon ? "ok" : "warning",
    message: hasContextToon ? ".ai/context.toon exists." : "Agent-native .ai/context.toon is missing."
  });

  for (const finding of scanAgentConfig(input)) {
    checks.push({
      code: finding.code,
      status: finding.severity === "critical" || finding.severity === "high" ? "error" : "warning",
      message: `${finding.file}: ${finding.message}`
    });
  }

  const status = checks.some((check) => check.status === "error") ? "error" : checks.some((check) => check.status === "warning") ? "warning" : "ok";
  return { status, checks };
}
