import type { ClientContextLike } from './harness-types.ts'
import { StatsSection } from './StatsSection.tsx'
import { en, NS, zh } from './locales.ts'
import { SECTION_STYLES } from './styles.ts'

export const SECTION_ID = 'deep-stats'

export const inject = ['sessions', 'slots', 'locale']

export function apply(ctx: any): void {
  ctx.effect(() => ctx.locale.register(NS, { en, zh }), 'deep-stats: dictionaries')

  ctx.effect(() => {
    const tag = document.createElement('style')
    tag.dataset.plugin = 'dsh-deep-stats'
    tag.dataset.pluginCss = 'dsh-deep-stats/section.css'
    tag.textContent = SECTION_STYLES
    document.head.appendChild(tag)
    return () => { tag.remove() }
  }, 'deep-stats: section stylesheet')

  ctx.slots.inject('settings.section', () => ctx.slots.register({
    name: 'settings.section',
    id: SECTION_ID,
    order: 25,
    label: () => ctx.locale.bind(NS)('nav'),
    locale: NS,
    inject: () => ({
      sessions: ctx.sessions,
      fetchCpu: () => fetch('/dsh-deep-stats/cpu', { credentials: 'same-origin' }).then((response) => response.json()),
    }),
  }, StatsSection))
}
