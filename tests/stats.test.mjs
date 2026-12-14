import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import {
  bucketsOf, costOf, formatTokens, money, MONTHLY_BUDGET_USD, monthlyCost,
  monthStartMs, sessionTimeOf, totalTokens,
} from '../src/client/stats.ts'

describe('bucketsOf', () => {
  test('reads the tokenUsage projection', () => {
    const buckets = bucketsOf({ values: { tokenUsage: { uncachedInputTokens: 100, outputTokens: 7, cacheReadTokens: 3, cacheWriteTokens: 0 } } })
    assert.deepEqual(buckets, { uncachedInputTokens: 100, outputTokens: 7, cacheReadTokens: 3, cacheWriteTokens: 0 })
    assert.equal(totalTokens(buckets), 110)
  })

  test('sanitizes NaN, negative, and missing values to zero', () => {
    const buckets = bucketsOf({ values: { tokenUsage: { uncachedInputTokens: 'oops', outputTokens: -5, cacheReadTokens: null } } })
    assert.deepEqual(buckets, { uncachedInputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 })
    assert.deepEqual(bucketsOf(undefined), buckets)
    assert.deepEqual(bucketsOf({}), buckets)
  })
})

describe('costOf', () => {
  test('prices each bucket at the standard per-1M rates', () => {
    const cost = costOf({ uncachedInputTokens: 1_000_000, outputTokens: 500_000, cacheReadTokens: 2_000_000, cacheWriteTokens: 0 })
    // 0.14 + 0.5*0.28 + 2*0.014 = 0.308
    assert.ok(Math.abs(cost - 0.308) < 1e-9, `cost ${cost}`)
    assert.equal(money(cost), '$0.3080')
  })
})

describe('sessionTimeOf', () => {
  test('numeric millisecond timestamps pass through untouched', () => {
    // Regression: Date.parse(number) used to coerce to a string, NaN, and
    // every session fell back to "now".
    assert.equal(sessionTimeOf({ updatedAt: 1_800_000_000_000 }), 1_800_000_000_000)
  })

  test('string timestamps parse; unknown times are 0, never "now"', () => {
    assert.equal(sessionTimeOf({ updatedAt: '2026-01-05T12:00:00.000Z' }), Date.parse('2026-01-05T12:00:00.000Z'))
    assert.equal(sessionTimeOf({}), 0)
    assert.equal(sessionTimeOf(undefined), 0)
    assert.equal(sessionTimeOf({ updatedAt: 'not-a-date' }), 0)
    assert.equal(sessionTimeOf({ updatedAt: -1 }), 0)
  })

  test('createdAt is the fallback when updatedAt is absent', () => {
    assert.equal(sessionTimeOf({ createdAt: 12345 }), 12345)
  })
})

describe('monthlyCost', () => {
  const midMarch = new Date(2026, 2, 15, 12).getTime()

  test('month start is local midnight on the first', () => {
    assert.equal(monthStartMs(midMarch), new Date(2026, 2, 1).getTime())
  })

  test('only current-month sessions count toward the monthly budget', () => {
    const conversations = [
      { time: new Date(2026, 2, 1, 0, 0, 1).getTime(), cost: 1.5 },
      { time: new Date(2026, 1, 28, 23, 59).getTime(), cost: 9 },
      { time: 0, cost: 5 },
      { time: midMarch, cost: 0.5 },
    ]
    assert.equal(monthlyCost(conversations, midMarch), 2)
    assert.equal(MONTHLY_BUDGET_USD, 10)
  })
})

describe('locales', () => {
  test('en and zh are key-identical with non-empty copy', async () => {
    const { en, zh } = await import('../src/client/locales.ts')
    assert.deepEqual(Object.keys(en).sort(), Object.keys(zh).sort())
    for (const value of [...Object.values(en), ...Object.values(zh)]) {
      assert.equal(typeof value, 'string')
      assert.ok(value.length > 0)
    }
  })
})

describe('host route', () => {
  test('registers the CPU route behind authentication', async () => {
    const { readFileSync } = await import('node:fs')
    const source = readFileSync(new URL('../src/index.ts', import.meta.url), 'utf8')
    assert.match(source, /auth:\s*'required'/)
  })
})

describe('formatting', () => {
  test('formatTokens scales K and M', () => {
    assert.equal(formatTokens(950), '950')
    assert.equal(formatTokens(1500), '1.5K')
    assert.equal(formatTokens(2_500_000), '2.50M')
  })
})
