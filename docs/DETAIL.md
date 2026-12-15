# Deep Statistics

A DeepSeek Harness Settings page (**Settings → Deep Statistics**) built from your
actual conversation data: conversation count, total tokens, estimated
lifetime cost, and budget used — current-month estimated cost measured
against a $10 monthly reference target — plus a token-usage timeline, the
25 largest conversations with their estimated costs, and host CPU activity
(utilization and load average, sampled every second).

Costs are estimates at DeepSeek's standard per-1M-token rates, computed
locally from session token projections; CPU samples come from the host
process itself. Nothing leaves your machine: the only network surface is
the plugin's own authenticated route serving CPU samples.

Copy ships in English and Chinese. Open **Settings → Deep Statistics** to view
it.
