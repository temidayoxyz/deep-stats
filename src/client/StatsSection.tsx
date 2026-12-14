import { useEffect, useRef, useState } from 'react'
import { bucketsOf, costOf, formatTokens, money, MONTHLY_BUDGET_USD, monthlyCost, sessionTimeOf, totalTokens, type TokenBuckets } from './stats.ts'
import type {
  ClientContextLike,
  LocaleSeat,
  SessionListState,
} from './harness-types.ts'

export interface CpuSample {
  time: number
  percent: number
  load: number
}

export interface CpuResponse {
  samples: CpuSample[]
  cores: number
}

export interface ConversationStat {
  id: string
  title: string
  time: number
  buckets: TokenBuckets
  tokens: number
  cost: number
}

function sessionTitle(summary: any, id: string): string {
  return String(summary?.title ?? summary?.name ?? id.slice(0, 8))
}

interface StatsSectionProps {
  t: LocaleSeat['t']
  sessions: ClientContextLike['sessions']
  fetchCpu: () => Promise<CpuResponse>
}

export function StatsSection({ t, sessions, fetchCpu }: StatsSectionProps) {
  const [listState, setListState] = useState<SessionListState>(() => sessions.list.getSnapshot() as any)
  const [cpu, setCpu] = useState<CpuResponse | null>(null)

  useEffect(() => {
    const refresh = () => setListState(sessions.list.getSnapshot() as any)
    refresh()
    const unsubscribe = sessions.list.subscribe(refresh)
    sessions.refresh().catch(() => undefined)
    return unsubscribe
  }, [sessions])

  // Request each missing projection once: listState gets a fresh identity on
  // every snapshot, and re-asking on each change would hammer the host for
  // sessions whose projections never become ready.
  const attemptedProjections = useRef<Set<string>>(new Set())
  useEffect(() => {
    const ids = listState.ids as readonly string[]
    ids.forEach((id) => {
      const snapshot = listState.projectionsBySession?.[id]
      if ((!snapshot || snapshot.state !== 'ready') && !attemptedProjections.current.has(id)) {
        attemptedProjections.current.add(id)
        sessions.refreshProjections(id).catch(() => { attemptedProjections.current.delete(id) })
      }
    })
  }, [listState.ids, listState.projectionsBySession, sessions])

  useEffect(() => {
    let active = true
    const load = () => {
      fetchCpu()
        .then((data) => { if (active) setCpu(data) })
        .catch(() => undefined)
    }
    load()
    const timer = setInterval(load, 5000)
    return () => {
      active = false
      clearInterval(timer)
    }
  }, [fetchCpu])

  const conversations: ConversationStat[] = (listState.ids as readonly string[]).map((id) => {
    const summary = listState.byId?.[id]
    const projection = listState.projectionsBySession?.[id]
    const buckets = bucketsOf(projection)
    return {
      id,
      title: sessionTitle(summary, id),
      time: sessionTimeOf(summary),
      buckets,
      tokens: totalTokens(buckets),
      cost: costOf(buckets),
    }
  })

  const totalConversationCount = conversations.length
  const totalTokenCount = conversations.reduce((sum, item) => sum + item.tokens, 0)
  const totalCost = conversations.reduce((sum, item) => sum + item.cost, 0)
  // Monthly budget, monthly cost: lifetime spend must never be divided by a
  // monthly target (it passes 100% forever after the first month).
  const monthlyTotalCost = monthlyCost(conversations)
  const budgetPercent = Math.min(100, (monthlyTotalCost / MONTHLY_BUDGET_USD) * 100)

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
          <div className='sub'>{t('card.tokens.sub', { count: totalTokenCount.toLocaleString() })}</div>
        </div>
        <div className='dss-card'>
          <div className='label'>{t('card.cost')}</div>
          <div className='value'>{money(totalCost)}</div>
        </div>
        <div className='dss-card'>
          <div className='label'>{t('card.budget')}</div>
          <div className='value'>{budgetPercent.toFixed(1)}%</div>
          <div className='sub'>{money(monthlyTotalCost)} / {money(MONTHLY_BUDGET_USD)}</div>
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
                  <div className='dss-bar' style={{ height: `${height}px` }} title={t('timeline.tip', { title: item.title, tokens: item.tokens })} />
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
                    style={{ height: `${height}px`, background: sample.percent > 80 ? 'var(--dsw-alias-state-error-primary)' : 'var(--dsw-alias-state-success-primary)' }}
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
      <p className='dss-note'>{t('note.budget', { amount: money(MONTHLY_BUDGET_USD) })}</p>
    </div>
  )
}
