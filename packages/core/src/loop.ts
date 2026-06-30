import type { LoopCouncilInput, LoopCouncilResult } from "./types.js";

const DENYLIST = [
  /^\.env$/,
  /^\.env\./,
  /(^|\/)secrets\//,
  /(^|\/)credentials\//,
  /_key/i,
  /_secret/i,
  /^\.terraform\//,
  /^k8s\/production\//,
  /(^|\/)auth\//,
  /(^|\/)payments\//,
  /(^|\/)billing\//
];

export function runLoopCouncil(input: LoopCouncilInput): LoopCouncilResult {
  const reasons: string[] = [];
  if (input.budgetRemainingTokens < 0) reasons.push("budget_exceeded");
  if (input.changedPaths.some((path) => DENYLIST.some((pattern) => pattern.test(path)))) reasons.push("denylisted_path");
  if (input.maker.verdict === "APPROVE") reasons.push("maker_vote_ignored");

  const approvals = input.reviewers.filter((reviewer) => reviewer.verdict === "APPROVE").length;
  const requiredEvidence = input.reviewers.every((reviewer) => reviewer.verdict !== "APPROVE" || Boolean(reviewer.evidence?.trim()));
  if (!requiredEvidence) reasons.push("missing_reviewer_evidence");

  if ((input.level === "L2" || input.level === "L3") && input.reviewers.length === 0) {
    reasons.push("mutating_loop_requires_reviewers");
  }

  if (input.level === "L3" && !hasDistinctModelFamily(input.maker.model, input.reviewers.map((reviewer) => reviewer.model))) {
    reasons.push("l3_requires_distinct_model_family");
  }

  if (input.reviewers.some((reviewer) => reviewer.verdict === "REJECT")) {
    return { verdict: "REJECT", reasons, approvals, requiredEvidence };
  }
  if (reasons.some((reason) => reason !== "maker_vote_ignored")) {
    return { verdict: "ESCALATE_HUMAN", reasons, approvals, requiredEvidence };
  }
  if (input.level === "L1") {
    return { verdict: "APPROVE", reasons, approvals, requiredEvidence };
  }
  return approvals > 0 ? { verdict: "APPROVE", reasons, approvals, requiredEvidence } : { verdict: "ESCALATE_HUMAN", reasons: [...reasons, "no_approving_reviewers"], approvals, requiredEvidence };
}

function hasDistinctModelFamily(makerModel: string, reviewerModels: string[]): boolean {
  const makerFamily = modelFamily(makerModel);
  return reviewerModels.some((model) => modelFamily(model) !== makerFamily);
}

function modelFamily(model: string): string {
  const lower = model.toLowerCase();
  if (lower.includes("claude") || lower.includes("anthropic")) return "anthropic";
  if (lower.includes("gpt") || lower.includes("openai")) return "openai";
  if (lower.includes("gemini") || lower.includes("google")) return "google";
  if (lower.includes("grok") || lower.includes("xai")) return "xai";
  return lower.split(/[/:.-]/)[0] ?? lower;
}
