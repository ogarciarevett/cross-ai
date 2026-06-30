import type { ConfigSeed, Provenance } from "./types.js";

function provenance(sourcePath: string, layer: Provenance["layer"] = "system_default"): Provenance {
  return {
    sourceId: "seed.cross-ai-template",
    revisionId: "seed.cross-ai-template.rev1",
    sourcePath,
    layer,
    timestamp: "2026-06-27T00:00:00.000Z",
    overrideReason: "default_seed"
  };
}

export function createDefaultSeed(): ConfigSeed {
  const p = provenance;
  return {
    profiles: [
      {
        id: "developer",
        name: "Default Developer",
        modules: ["rules-core", "agents-core", "commands-core", "workflow-quality", "mcp-minimal"],
        commands: [
          {
            id: "command.spec",
            name: "spec",
            description: "Start spec-driven development for one task.",
            prompt: "Fix the task identity, write or locate the spec, and confirm acceptance criteria.",
            provenance: p(".ai/commands/spec.md")
          },
          {
            id: "command.plan",
            name: "plan",
            description: "Decompose the approved task into dependency-ordered implementation steps.",
            prompt: "Write the plan for one task and record it in the backlog index.",
            provenance: p(".ai/commands/plan.md")
          },
          {
            id: "command.build",
            name: "build",
            description: "Implement one thin task step with tests and evidence.",
            prompt: "Use TDD, run verification, commit locally, and produce an Honest Implementation Report.",
            provenance: p(".ai/commands/build.md")
          }
        ],
        agents: [
          {
            id: "agent.code-reviewer",
            name: "code-reviewer",
            role: "Senior Staff Engineer",
            prompt: "Review for correctness, maintainability, tests, and scope control.",
            provenance: p(".ai/agents/code-reviewer.md")
          },
          {
            id: "agent.security-auditor",
            name: "security-auditor",
            role: "Security Engineer",
            prompt: "Review secrets, auth, permissions, injection, unsafe hooks, and MCP risk.",
            provenance: p(".ai/agents/security-auditor.md")
          }
        ],
        skills: [
          {
            id: "skill.test-driven-development",
            name: "test-driven-development",
            trigger: "Use when implementing any feature or bugfix.",
            body: "Write a failing test, watch it fail, implement the minimum code, then verify green.",
            provenance: p(".ai/skills/test-driven-development/SKILL.md")
          },
          {
            id: "skill.code-review-and-quality",
            name: "code-review-and-quality",
            trigger: "Use when reviewing changes before merge.",
            body: "Prioritize bugs, risks, regressions, missing tests, and unnecessary complexity.",
            provenance: p(".ai/skills/code-review-and-quality/SKILL.md")
          }
        ],
        pipeline: [
          {
            id: "pipeline.identify",
            command: "identify",
            description: "Fix task id and spec source.",
            required: true,
            provenance: p(".ai/pipeline.md")
          },
          {
            id: "pipeline.default",
            command: "spec-plan-build-test-review",
            description: "Run /spec, /plan, /build, /test, /review for each vertical slice.",
            required: true,
            provenance: p(".ai/pipeline.md")
          },
          {
            id: "pipeline.finish",
            command: "consensus-review-code-simplify-ship-acceptance-goal",
            description: "Finish with consensus review, simplification, shipping report, acceptance, and goal closure.",
            required: true,
            provenance: p(".ai/pipeline.md")
          }
        ],
        mcpPolicies: [
          {
            id: "mcp.excalidraw",
            transport: "http",
            url: "https://excalidraw-mcp.up.railway.app/mcp",
            activeByDefault: false,
            risk: "low",
            scopes: ["diagram.read", "diagram.write"],
            provenance: p(".mcp.json")
          }
        ],
        terminalProfiles: [
          {
            id: "terminal.default",
            shell: "system",
            env: {},
            provenance: p(".ai/context.md")
          }
        ]
      }
    ]
  };
}
