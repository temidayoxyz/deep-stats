export const NS = 'deepStats'

export const en = {
  nav: 'Statistics',
  title: 'Conversation Statistics',
  intro: 'Lifetime token usage, estimated costs, and CPU activity from your actual conversation data.',
  'card.conversations': 'Conversations',
  'card.tokens': 'Total tokens',
  'card.cost': 'Estimated cost',
  'card.budget': 'Budget used',
  'timeline.title': 'Token-usage timeline',
  'timeline.empty': 'No token-usage data yet.',
  'conversations.title': 'Conversations',
  'conversations.empty': 'No conversations yet.',
  'col.title': 'Conversation',
  'col.tokens': 'Tokens',
  'col.cost': 'Cost',
  'cpu.title': 'CPU activity',
  'cpu.latest': 'Latest utilization',
  'cpu.cores': 'Cores',
  'cpu.load': 'Load average',
  'cpu.unavailable': 'CPU samples are not available yet.',
  'note.rates': 'Costs are estimated with standard DeepSeek token rates and should be confirmed against your account billing.',
  'note.budget': 'Monthly budget target: {amount}.',
  'totals': 'Totals',
} as const

export type DeepStatsKey = keyof typeof en
