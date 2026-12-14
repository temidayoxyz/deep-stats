/**
 * Pure conversation-statistics helpers: token bucket sanitization, cost
 * estimation, session timestamps, and monthly budget math. Kept free of
 * React and host types so the numbers can be tested directly — the section
 * component only maps session projections into records and renders.
 */

/** Billed token buckets as reported by the tokenUsage projection. */
export interface TokenBuckets {
  uncachedInputTokens: number
  outputTokens: number
  cacheReadTokens: number
  cacheWriteTokens: number
}

/** DeepSeek standard token rates per 1M tokens (estimate). */
export const TOKEN_RATES = {
  input: 0.14,
  cacheRead: 0.014,
  cacheWrite: 0.14,
  output: 0.28,
} as const

/** Reference monthly budget the budget card measures against, in USD. */
export const MONTHLY_BUDGET_USD = 10

export function emptyBuckets(): TokenBuckets {
  return { uncachedInputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 }
}

function nonNegative(value: unknown): number {
  const parsed = Number(value ?? 0)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0
}

/** Read sanitized buckets from a session projection (any shape tolerated). */
export function bucketsOf(projection: any): TokenBuckets {
  const value = projection?.values?.tokenUsage
  if (!value) return emptyBuckets()
  return {
    uncachedInputTokens: nonNegative(value.uncachedInputTokens),
    outputTokens: nonNegative(value.outputTokens),
    cacheReadTokens: nonNegative(value.cacheReadTokens),
    cacheWriteTokens: nonNegative(value.cacheWriteTokens),
  }
}

export function totalTokens(b: TokenBuckets): number {
  return b.uncachedInputTokens + b.outputTokens + b.cacheReadTokens + b.cacheWriteTokens
}

/** Estimated USD cost of one bucket set at the standard rates. */
export function costOf(b: TokenBuckets): number {
  return (
    b.uncachedInputTokens / 1_000_000 * TOKEN_RATES.input +
    b.cacheReadTokens / 1_000_000 * TOKEN_RATES.cacheRead +
    b.cacheWriteTokens / 1_000_000 * TOKEN_RATES.cacheWrite +
    b.outputTokens / 1_000_000 * TOKEN_RATES.output
  )
}

/**
 * Last-activity instant of a session summary, in epoch milliseconds.
 * The host reports numeric millisecond timestamps; those pass through
 * untouched. Unknown times return 0 so callers can exclude them instead
 * of silently dating the session "now".
 */
export function sessionTimeOf(summary: any): number {
  const raw = summary?.updatedAt ?? summary?.createdAt ?? summary?.lastUpdatedAt ?? summary?.time
  if (typeof raw === 'number') return Number.isFinite(raw) && raw > 0 ? raw : 0
  const parsed = raw ? Date.parse(raw) : NaN
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0
}

/** Local midnight at the start of the month containing `nowMs`. */
export function monthStartMs(nowMs: number): number {
  const d = new Date(nowMs)
  d.setDate(1)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

/**
 * Estimated cost incurred in the current local month. The budget card is a
 * monthly budget, so lifetime cost must never be divided by it — sessions
 * are attributed by their last-activity time falling in the current month.
 */
export function monthlyCost(
  conversations: readonly { time: number; cost: number }[],
  nowMs: number = Date.now(),
): number {
  const start = monthStartMs(nowMs)
  return conversations.reduce(
    (sum, conversation) => sum + (conversation.time >= start ? conversation.cost : 0),
    0,
  )
}

/** `$0.0123`-style money formatting for estimates. */
export function money(value: number): string {
  return `$${value.toFixed(4)}`
}

/** Compact token counts: 950, 12.4K, 3.20M. */
export function formatTokens(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`
  return String(Math.round(value))
}
