# dsh-deep-stats

Conversation Statistics for DeepSeek Harness: a Settings page (**Settings →
Statistics**) that turns your actual conversation data into usage numbers —
totals and per-conversation token usage, estimated costs against a monthly
budget, a token-usage timeline, and host CPU activity.

## What it shows

- **Cards:** conversation count, total tokens, estimated lifetime cost, and
  budget used — where *budget* is current-month estimated cost measured
  against a $10 monthly reference target.
- **Token-usage timeline** — tokens per conversation over time.
- **Conversations table** — the 25 largest conversations by tokens, with
  per-conversation estimated cost.
- **CPU activity** — host process CPU utilization (percent of one core) and
  one-minute load average, sampled every second on the host and refreshed
  in the page every five seconds.

## Install

In the Harness web UI, open **Plugins → Add plugin** and install this
repository (or a local clone of it), then (re)start the web UI and open
**Settings → Statistics**.

## How the numbers are derived

Everything is computed locally. Conversation figures come from the client
session projections (`tokenUsage` buckets per session); costs are estimates
at DeepSeek's standard per-1M-token rates ($0.14 input / $0.014 cache read /
$0.14 cache write / $0.28 output) and should be confirmed against your
account billing — the notes under the page say so too. CPU samples are
collected on the host process itself via `process.cpuUsage()` plus
`os.loadavg()`.

Definitions worth knowing:

- **Budget used** is current-month cost (sessions attributed by their
  last-activity time) over the $10 target — never lifetime cost, which
  would pin the bar at 100% forever after the first month.
- Sessions whose timestamps the host does not report are excluded from
  time-based views rather than being dated "now".
- Bucket values are sanitized (non-finite/negative readings become 0) so
  one malformed projection cannot poison the totals.

## Privacy

All data stays on your machine. The only network surface is the plugin's
own authenticated host route (`GET /dsh-deep-stats/cpu`, same auth gate as
the rest of the UI) serving CPU samples and core count. No external calls,
no telemetry.

## Configuration

None. Rates and the $10 monthly reference budget are constants in
`src/client/stats.ts` — change them there if your plan differs.

## Development

```sh
pnpm install
pnpm test         # node:test over the pure stats helpers + locale parity
pnpm run typecheck
pnpm run build    # build lib/ (host entry + browser client bundle)
```

Layout:

```
src/
  index.ts               host half: CPU sampler + authenticated /cpu route
  client/
    index.ts             settings-section registration, dictionaries, styles
    StatsSection.tsx     statistics page UI + projection mapping
    stats.ts             pure bucket/cost/time/budget helpers (tested)
    locales.ts           en/zh copy
    styles.ts            page stylesheet (theme-token driven)
```

## Limitations

- Costs are estimates from provider-reported tokens × published rates, not
  invoice data.
- Monthly attribution uses each session's last-activity time, so a session
  spanning a month boundary attributes its whole recorded cost to the
  month it last changed.
- CPU percent is clamped to 100 (one core); multi-threaded bursts read as
  saturated rather than showing >100%.

## License

MIT
