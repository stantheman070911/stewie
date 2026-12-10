import type { ToolHost } from "./pi-runtime-tools.js";
import { toolCallBudgetWarning } from "./tool-call-budget.prompt.js";

export interface ToolCallBudget {
  count: number;
  exceeded: boolean;
  limit: number;
  inFlight: number;
  /** Calls refused past the limit while the model still has its reply to give. */
  refused?: number;
  /** The model response that made the first refused call. */
  refusedInResponse?: number;
}
/** Calls left in the budget when results start telling the model to wrap up. */
const TOOL_CALL_BUDGET_WARNING_AT = 3;
/** Refused calls allowed within that one response before the turn stops anyway. */
const TOOL_CALL_BUDGET_MAX_REFUSALS = 5;
// Optional fuse kept in memory across a pause; a turn resumed elsewhere starts from its saved count.
const toolCallBudgetsByRun = new Map<string, ToolCallBudget>();

/** Optional self-host fuse. Unset, empty, or 0 means unlimited (default); anything else must be a whole number. */
export function maxToolCallsPerTurn(env: NodeJS.ProcessEnv = process.env): number {
  const raw = env.MAX_TOOL_CALLS_PER_TURN?.trim();
  if (!raw) return 0;
  if (!/^\d+$/.test(raw) || !Number.isSafeInteger(Number(raw)))
    throw new Error(
      `MAX_TOOL_CALLS_PER_TURN must be a whole number of 0 or more (0 or unset means unlimited), got "${raw}"`,
    );
  return Number(raw);
}

export const WRAP_UP_STOPPED_NOTE = "I stopped here because this task used all its tool calls.";

export function toolCallBudgetExceededMessage(limit: number) {
  return `I stopped after reaching the limit of ${limit} tool calls in this turn. Send another message to continue.`;
}

export function toolCallBudgetFor(runId: string, savedCount = 0): ToolCallBudget {
  const existing = toolCallBudgetsByRun.get(runId);
  if (existing) {
    existing.inFlight = 0;
    existing.limit = maxToolCallsPerTurn();
    existing.count = Math.max(existing.count, savedCount);
    // Response numbers restart with each run, so a resumed turn past its limit gets no new window.
    if (existing.limit > 0 && existing.count > existing.limit)
      existing.refused = TOOL_CALL_BUDGET_MAX_REFUSALS;
    return existing;
  }
  const limit = maxToolCallsPerTurn();
  const budget: ToolCallBudget = {
    count: savedCount,
    exceeded: false,
    limit,
    inFlight: 0,
    ...(limit > 0 && savedCount > limit ? { refused: TOOL_CALL_BUDGET_MAX_REFUSALS } : {}),
  };
  if (budget.limit > 0) toolCallBudgetsByRun.set(runId, budget);
  return budget;
}

export function releaseToolCallBudget(runId: string, keepForResume: boolean) {
  if (!keepForResume) toolCallBudgetsByRun.delete(runId);
}

function maybeAbortToolCallBudget(host: ToolHost) {
  if (host.toolCallBudget.exceeded && host.toolCallBudget.inFlight === 0) {
    host.abortTurn();
  }
}

export function beginToolCall(host: ToolHost): boolean {
  const budget = host.toolCallBudget;
  if (budget.limit <= 0) {
    budget.count += 1;
    return true;
  }
  if (budget.exceeded) {
    maybeAbortToolCallBudget(host);
    return false;
  }
  budget.count += 1;
  if (budget.count <= budget.limit) {
    budget.inFlight += 1;
    return true;
  }
  // The response that ran past the limit gets its calls refused with a request to answer,
  // rather than losing the turn's work. A further response that still calls tools stops it.
  const response = host.modelResponses ?? 0;
  budget.refusedInResponse ??= response;
  budget.refused = (budget.refused ?? 0) + 1;
  if (response === budget.refusedInResponse && budget.refused <= TOOL_CALL_BUDGET_MAX_REFUSALS) {
    return false;
  }
  if (!budget.exceeded) {
    budget.exceeded = true;
    host.queue.push({
      type: "progress",
      text: `Stopped: more than ${budget.limit} tool calls in one turn.`,
    });
  }
  maybeAbortToolCallBudget(host);
  return false;
}

export function toolCallBudgetWarningFor(budget: ToolCallBudget): string | undefined {
  const remaining = budget.limit - budget.count;
  if (budget.limit <= 0 || remaining >= TOOL_CALL_BUDGET_WARNING_AT) return undefined;
  return toolCallBudgetWarning(remaining, budget.limit);
}

export function endToolCall(host: ToolHost) {
  host.toolCallBudget.inFlight = Math.max(0, host.toolCallBudget.inFlight - 1);
  maybeAbortToolCallBudget(host);
}
