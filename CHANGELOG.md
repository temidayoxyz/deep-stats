# Changelog

## 0.2.0 — 2026-12-15

Ecosystem quality overhaul (branch `ecosystem-overhaul`).

### Fixed

- **Session timestamps:** numeric millisecond timestamps were passed
  through `Date.parse` (string coercion → NaN), so every session fell back
  to "now" and the timeline was meaningless. Timestamps now pass through
  numerically; unknown times stay 0 and are excluded from time views.
- **Budget semantics:** the budget card divided *lifetime* cost by the
  *monthly* $10 target (pinned at 100% forever after month one). It now
  measures current-month estimated cost.
- Styles used invented `--fg/--border/--surface` variables with
  dark-biased fallbacks (near-white text in light mode); everything now
  rides real `--dsw-alias-*` theme tokens, including CPU bars (state
  success/error tokens instead of literal hex).
- The CPU route is registered with `auth: 'required'`, and the sampler
  timer now lives inside the effect that owns its cleanup (previously it
  started before registration and could leak, holding the event loop).
- Token buckets are sanitized (non-finite/negative readings become 0) so
  one malformed projection cannot poison totals.
- The injected `fetchCpu` prop is actually used (previously dead while the
  component fetched directly), and missing projections are requested once
  per session instead of on every snapshot change.

### Added

- Full Chinese localization alongside English, with a key-parity test.
- Pure `stats.ts` module (bucket sanitization, cost, timestamps, monthly
  budget math) with unit tests.
- Unified line-glyph icon replacing the multi-hue filled bars.
- `engines.dsh` declared; Plugins-page detail document; complete MIT
  license text (the shipped LICENSE was a 3-line truncation with no grant).

### Tests

- 10 tests pass (buckets, cost math, timestamp regression, monthly
  budget boundaries, formatting, locale parity, route-auth pin).
  Typecheck and build pass; `lib/` refreshed.
