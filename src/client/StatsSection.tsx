import { useEffect, useState } from 'react'
import type {
  ClientContextLike,
  LocaleSeat,
  SessionListState,
} from './harness-types.ts'

/** DeepSeek standard token rates per 1M tokens (estimate). */
const INPUT_RATE = 0.14
const CACHE_READ_RATE = 0.014
const CACHE_WRITE_RATE = 0.14
const OUTPUT_RATE = 0.28
const MONTHLY_BUDGET = 10

export interface CpuSample {
  time: number
  percent: number
  load: number
}

export interface CpuResponse {
  samples: CpuSample[]
  cores: number
}

export interface TokenBuckets {
  uncachedInputTokens: number
  outputTokens: number
  cacheReadTokens: number
  cacheWriteTokens: number
}

export interface ConversationStat {
  id: string
  title: string
  time: number
  buckets: TokenBuckets
  tokens: number
  cost: number
}

interface StatsSectionProps {
  t: LocaleSeat['t']
  sessions: ClientContextLike['sessions']
  fetchCpu: () => Promise<CpuResponse>
}

function emptyBuckets(): TokenBuckets {
  return { uncachedInputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 }
}

function bucketsOf(projection: any): TokenBuckets {
  const value = projection?.values?.tokenUsage
  if (!value) return emptyBuckets()
  return {
    uncachedInputTokens: Number(value.uncachedInputTokens ?? 0),
    outputTokens: Number(value.outputTokens ?? 0),
    cacheReadTokens: Number(value.cacheReadTokens ?? 0),
    cacheWriteTokens: Number(value.cacheWriteTokens ?? 0),
  }
}

function totalTokens(b: TokenBuckets): number {
  return b.uncachedInputTokens + b.outputTokens + b.cacheReadTokens + b.cacheWriteTokens
}

function costOf(b: TokenBuckets): number {
  return (
    b.uncachedInputTokens / 1_000_000 * INPUT_RATE +
    b.cacheReadTokens / 1_000_000 * CACHE_READ_RATE +
    b.cacheWriteTokens / 1_000_000 * CACHE_WRITE_RATE +
    b.outputTokens / 1_000_000 * OUTPUT_RATE
  )
}

function sessionTitle(summary: any, id: string): string {
  return String(summary?.title ?? summary?.name ?? id.slice(0, 8))
}

function sessionTime(summary: any): number {
  const raw = summary?.updatedAt ?? summary?.createdAt ?? summary?.lastUpdatedAt ?? summary?.time
  const parsed = raw ? Date.parse(raw) : NaN
  return Number.isFinite(parsed) ? parsed : Date.now()
}

function money(value: number): string {
  return `$${value.toFixed(4)}`
}

function formatTokens(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`
  return String(Math.round(value))
}

export function StatsSection({ t, sessions }: StatsSectionProps) {
  const [listState, setListState] = useState<SessionListState>(() => sessions.list.getSnapshot() as any)
  const [cpu, setCpu] = useState<CpuResponse | null>(null)

  useEffect(() => {
    const refresh = () => setListState(sessions.list.getSnapshot() as any)
    refresh()
    const unsubscribe = sessions.list.subscribe(refresh)
    sessions.refresh().catch(() => undefined)
    return unsubscribe
  }, [sessions])

  useEffect(() => {
    const ids = listState.ids as readonly string[]
    ids.forEach((id) => {
      const snapshot = listState.projectionsBySession?.[id]
      if (!snapshot || snapshot.state !== 'ready') {
        sessions.refreshProjections(id).catch(() => undefined)
      }
    })
  }, [listState, sessions])

  useEffect(() => {
    let active = true
    const load = () => {
      fetch('/dsh-deep-stats/cpu', { credentials: 'same-origin' })
        .then((response) => response.json())
        .then((data) => { if (active) setCpu(data as CpuResponse) })
        .catch(() => undefined)
    }
    load()
    const timer = setInterval(load, 5000)
    return () => {
      active = false
      clearInterval(timer)
    }
  }, [])

  const conversations: ConversationStat[] = (listState.ids as readonly string[]).map((id) => {
    const summary = listState.byId?.[id]
    const projection = listState.projectionsBySession?.[id]
    const buckets = bucketsOf(projection)
    return {
      id,
      title: sessionTitle(summary, id),
      time: sessionTime(summary),
      buckets,
      tokens: totalTokens(buckets),
      cost: costOf(buckets),
    }
  })

  const totalConversationCount = conversations.length
  const totalTokenCount = conversations.reduce((sum, item) => sum + item.tokens, 0)
  const totalCost = conversations.reduce((sum, item) => sum + item.cost, 0)
  const budgetPercent = Math.min(100, (totalCost / MONTHLY_BUDGET) * 100)

  const timeline = [...conversations].sort((a, b) => a.time - b.time).slice(-40)
  const maxTimelineTokens = Math.max(1, ...timeline.map((item) => item.tokens))

  const topConversations = [...conversations]
    .sort((a, b) => b.tokens - a.tokens)
    .slice(0, 25)

  const latestCpu = cpu?.samples?.length ? cpu.samples[cpu.samples.length - 1] : null
  const recentCpu = (cpu?.samples ?? []).slice(-60)

  return (
    <div className='dss-section'>
      <div className='dss-header'>
        <h2>{t('title')}</h2>
        <p>{t('intro')}</p>
      </div>

      <div className='dss-grid'>
        <div className='dss-card'>
          <div className='label'>{t('card.conversations')}</div>
          <div className='value'>{totalConversationCount}</div>
        </div>
        <div className='dss-card'>
          <div className='label'>{t('card.tokens')}</div>
          <div className='value'>{formatTokens(totalTokenCount)}</div>
          <div className='sub'>{totalTokenCount.toLocaleString()} tokens</div>
        </div>
        <div className='dss-card'>
          <div className='label'>{t('card.cost')}</div>
          <div className='value'>{money(totalCost)}</div>
        </div>
        <div className='dss-card'>
          <div className='label'>{t('card.budget')}</div>
          <div className='value'>{budgetPercent.toFixed(1)}%</div>
          <div className='sub'>{money(totalCost)} / {money(MONTHLY_BUDGET)}</div>
        </div>
      </div>

      <div className='dss-panel'>
        <h3>{t('timeline.title')}</h3>
        {timeline.length === 0 || totalTokenCount === 0 ? (
          <div className='dss-empty'>{t('timeline.empty')}</div>
        ) : (
          <div className='dss-timeline'>
            {timeline.map((item) => {
              const height = Math.max(4, (item.tokens / maxTimelineTokens) * 120)
              const date = new Date(item.time)
              const label = `${date.getMonth() + 1}/${date.getDate()}`
              return (
                <div className='dss-bar-wrap' key={item.id}>
                  <div className='dss-bar' style={{ height: `${height}px` }} title={`${item.title}: ${item.tokens} tokens`} />
                  <div className='dss-bar-label'>{label}</div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      <div className='dss-panel'>
        <h3>{t('conversations.title')}</h3>
        {topConversations.length === 0 ? (
          <div className='dss-empty'>{t('conversations.empty')}</div>
        ) : (
          <table className='dss-table'>
            <thead>
              <tr>
                <th>{t('col.title')}</th>
                <th>{t('col.tokens')}</th>
                <th>{t('col.cost')}</th>
              </tr>
            </thead>
            <tbody>
              {topConversations.map((item) => (
                <tr key={item.id}>
                  <td>{item.title}</td>
                  <td>{item.tokens.toLocaleString()}</td>
                  <td>{money(item.cost)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className='dss-panel'>
        <h3>{t('cpu.title')}</h3>
        {recentCpu.length === 0 ? (
          <div className='dss-empty'>{t('cpu.unavailable')}</div>
        ) : (
          <>
            <div className='dss-cpu-bars'>
              {recentCpu.map((sample) => {
                const height = Math.max(2, sample.percent * 0.8)
                return (
                  <div
                    className='dss-cpu-bar'
                    key={sample.time}
                    style={{ height: `${height}px`, background: sample.percent > 80 ? '#ff4d4f' : '#52c41a' }}
                    title={`${sample.percent}%`}
                  />
                )
              })}
            </div>
            <div className='dss-cpu-meta'>
              <span>{t('cpu.latest')}: {latestCpu?.percent ?? 0}%</span>
              <span>{t('cpu.cores')}: {cpu?.cores ?? (typeof navigator !== 'undefined' ? navigator.hardwareConcurrency : '?')}</span>
              <span>{t('cpu.load')}: {latestCpu?.load ?? 0}</span>
            </div>
          </>
        )}
      </div>

      <p className='dss-note'>{t('note.rates')}</p>
      <p className='dss-note'>{t('note.budget', { amount: money(MONTHLY_BUDGET) })}</p>
    </div>
  )
}
