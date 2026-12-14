window.__ModuleLoader__.load({ id: "dsh-deep-stats", factory: (require) => {
var module = { exports: {} }; var exports = module.exports;
let react = require("react");
let react_jsx_runtime = require("react/jsx-runtime");

//#region src/client/stats.ts
/** DeepSeek standard token rates per 1M tokens (estimate). */
const TOKEN_RATES = {
	input: .14,
	cacheRead: .014,
	cacheWrite: .14,
	output: .28
};
/** Reference monthly budget the budget card measures against, in USD. */
const MONTHLY_BUDGET_USD = 10;
function emptyBuckets() {
	return {
		uncachedInputTokens: 0,
		outputTokens: 0,
		cacheReadTokens: 0,
		cacheWriteTokens: 0
	};
}
function nonNegative(value) {
	const parsed = Number(value ?? 0);
	return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}
/** Read sanitized buckets from a session projection (any shape tolerated). */
function bucketsOf(projection) {
	const value = projection?.values?.tokenUsage;
	if (!value) return emptyBuckets();
	return {
		uncachedInputTokens: nonNegative(value.uncachedInputTokens),
		outputTokens: nonNegative(value.outputTokens),
		cacheReadTokens: nonNegative(value.cacheReadTokens),
		cacheWriteTokens: nonNegative(value.cacheWriteTokens)
	};
}
function totalTokens(b) {
	return b.uncachedInputTokens + b.outputTokens + b.cacheReadTokens + b.cacheWriteTokens;
}
/** Estimated USD cost of one bucket set at the standard rates. */
function costOf(b) {
	return b.uncachedInputTokens / 1e6 * TOKEN_RATES.input + b.cacheReadTokens / 1e6 * TOKEN_RATES.cacheRead + b.cacheWriteTokens / 1e6 * TOKEN_RATES.cacheWrite + b.outputTokens / 1e6 * TOKEN_RATES.output;
}
/**
* Last-activity instant of a session summary, in epoch milliseconds.
* The host reports numeric millisecond timestamps; those pass through
* untouched. Unknown times return 0 so callers can exclude them instead
* of silently dating the session "now".
*/
function sessionTimeOf(summary) {
	const raw = summary?.updatedAt ?? summary?.createdAt ?? summary?.lastUpdatedAt ?? summary?.time;
	if (typeof raw === "number") return Number.isFinite(raw) && raw > 0 ? raw : 0;
	const parsed = raw ? Date.parse(raw) : NaN;
	return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}
/** Local midnight at the start of the month containing `nowMs`. */
function monthStartMs(nowMs) {
	const d = new Date(nowMs);
	d.setDate(1);
	d.setHours(0, 0, 0, 0);
	return d.getTime();
}
/**
* Estimated cost incurred in the current local month. The budget card is a
* monthly budget, so lifetime cost must never be divided by it — sessions
* are attributed by their last-activity time falling in the current month.
*/
function monthlyCost(conversations, nowMs = Date.now()) {
	const start = monthStartMs(nowMs);
	return conversations.reduce((sum, conversation) => sum + (conversation.time >= start ? conversation.cost : 0), 0);
}
/** `$0.0123`-style money formatting for estimates. */
function money(value) {
	return `$${value.toFixed(4)}`;
}
/** Compact token counts: 950, 12.4K, 3.20M. */
function formatTokens(value) {
	if (value >= 1e6) return `${(value / 1e6).toFixed(2)}M`;
	if (value >= 1e3) return `${(value / 1e3).toFixed(1)}K`;
	return String(Math.round(value));
}

//#endregion
//#region src/client/StatsSection.tsx
function sessionTitle(summary, id) {
	return String(summary?.title ?? summary?.name ?? id.slice(0, 8));
}
function StatsSection({ t, sessions, fetchCpu }) {
	const [listState, setListState] = (0, react.useState)(() => sessions.list.getSnapshot());
	const [cpu, setCpu] = (0, react.useState)(null);
	(0, react.useEffect)(() => {
		const refresh = () => setListState(sessions.list.getSnapshot());
		refresh();
		const unsubscribe = sessions.list.subscribe(refresh);
		sessions.refresh().catch(() => void 0);
		return unsubscribe;
	}, [sessions]);
	const attemptedProjections = (0, react.useRef)(/* @__PURE__ */ new Set());
	(0, react.useEffect)(() => {
		listState.ids.forEach((id) => {
			const snapshot = listState.projectionsBySession?.[id];
			if ((!snapshot || snapshot.state !== "ready") && !attemptedProjections.current.has(id)) {
				attemptedProjections.current.add(id);
				sessions.refreshProjections(id).catch(() => {
					attemptedProjections.current.delete(id);
				});
			}
		});
	}, [
		listState.ids,
		listState.projectionsBySession,
		sessions
	]);
	(0, react.useEffect)(() => {
		let active = true;
		const load = () => {
			fetchCpu().then((data) => {
				if (active) setCpu(data);
			}).catch(() => void 0);
		};
		load();
		const timer = setInterval(load, 5e3);
		return () => {
			active = false;
			clearInterval(timer);
		};
	}, [fetchCpu]);
	const conversations = listState.ids.map((id) => {
		const summary = listState.byId?.[id];
		const projection = listState.projectionsBySession?.[id];
		const buckets = bucketsOf(projection);
		return {
			id,
			title: sessionTitle(summary, id),
			time: sessionTimeOf(summary),
			buckets,
			tokens: totalTokens(buckets),
			cost: costOf(buckets)
		};
	});
	const totalConversationCount = conversations.length;
	const totalTokenCount = conversations.reduce((sum, item) => sum + item.tokens, 0);
	const totalCost = conversations.reduce((sum, item) => sum + item.cost, 0);
	const monthlyTotalCost = monthlyCost(conversations);
	const budgetPercent = Math.min(100, monthlyTotalCost / MONTHLY_BUDGET_USD * 100);
	const timeline = [...conversations].sort((a, b) => a.time - b.time).slice(-40);
	const maxTimelineTokens = Math.max(1, ...timeline.map((item) => item.tokens));
	const topConversations = [...conversations].sort((a, b) => b.tokens - a.tokens).slice(0, 25);
	const latestCpu = cpu?.samples?.length ? cpu.samples[cpu.samples.length - 1] : null;
	const recentCpu = (cpu?.samples ?? []).slice(-60);
	return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
		className: "dss-section",
		children: [
			/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: "dss-header",
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h2", { children: t("title") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", { children: t("intro") })]
			}),
			/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: "dss-grid",
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "dss-card",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
							className: "label",
							children: t("card.conversations")
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
							className: "value",
							children: totalConversationCount
						})]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "dss-card",
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								className: "label",
								children: t("card.tokens")
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								className: "value",
								children: formatTokens(totalTokenCount)
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								className: "sub",
								children: t("card.tokens.sub", { count: totalTokenCount.toLocaleString() })
							})
						]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "dss-card",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
							className: "label",
							children: t("card.cost")
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
							className: "value",
							children: money(totalCost)
						})]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "dss-card",
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								className: "label",
								children: t("card.budget")
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: "value",
								children: [budgetPercent.toFixed(1), "%"]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: "sub",
								children: [
									money(monthlyTotalCost),
									" / ",
									money(MONTHLY_BUDGET_USD)
								]
							})
						]
					})
				]
			}),
			/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: "dss-panel",
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h3", { children: t("timeline.title") }), timeline.length === 0 || totalTokenCount === 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					className: "dss-empty",
					children: t("timeline.empty")
				}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					className: "dss-timeline",
					children: timeline.map((item) => {
						const height = Math.max(4, item.tokens / maxTimelineTokens * 120);
						const date = new Date(item.time);
						const label = `${date.getMonth() + 1}/${date.getDate()}`;
						return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: "dss-bar-wrap",
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								className: "dss-bar",
								style: { height: `${height}px` },
								title: t("timeline.tip", {
									title: item.title,
									tokens: item.tokens
								})
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								className: "dss-bar-label",
								children: label
							})]
						}, item.id);
					})
				})]
			}),
			/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: "dss-panel",
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h3", { children: t("conversations.title") }), topConversations.length === 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					className: "dss-empty",
					children: t("conversations.empty")
				}) : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("table", {
					className: "dss-table",
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("thead", { children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("tr", { children: [
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("th", { children: t("col.title") }),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("th", { children: t("col.tokens") }),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("th", { children: t("col.cost") })
					] }) }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("tbody", { children: topConversations.map((item) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("tr", { children: [
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("td", { children: item.title }),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("td", { children: item.tokens.toLocaleString() }),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("td", { children: money(item.cost) })
					] }, item.id)) })]
				})]
			}),
			/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: "dss-panel",
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h3", { children: t("cpu.title") }), recentCpu.length === 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					className: "dss-empty",
					children: t("cpu.unavailable")
				}) : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					className: "dss-cpu-bars",
					children: recentCpu.map((sample) => {
						return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
							className: "dss-cpu-bar",
							style: {
								height: `${Math.max(2, sample.percent * .8)}px`,
								background: sample.percent > 80 ? "var(--dsw-alias-state-error-primary)" : "var(--dsw-alias-state-success-primary)"
							},
							title: `${sample.percent}%`
						}, sample.time);
					})
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: "dss-cpu-meta",
					children: [
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", { children: [
							t("cpu.latest"),
							": ",
							latestCpu?.percent ?? 0,
							"%"
						] }),
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", { children: [
							t("cpu.cores"),
							": ",
							cpu?.cores ?? (typeof navigator !== "undefined" ? navigator.hardwareConcurrency : "?")
						] }),
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", { children: [
							t("cpu.load"),
							": ",
							latestCpu?.load ?? 0
						] })
					]
				})] })]
			}),
			/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
				className: "dss-note",
				children: t("note.rates")
			}),
			/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
				className: "dss-note",
				children: t("note.budget", { amount: money(MONTHLY_BUDGET_USD) })
			})
		]
	});
}

//#endregion
//#region src/client/locales.ts
const NS = "deepStats";
const en = {
	nav: "Statistics",
	title: "Conversation Statistics",
	intro: "Lifetime token usage, estimated costs, and CPU activity from your actual conversation data.",
	"card.conversations": "Conversations",
	"card.tokens": "Total tokens",
	"card.tokens.sub": "{count} tokens",
	"card.cost": "Estimated cost",
	"card.budget": "Budget used",
	"timeline.title": "Token-usage timeline",
	"timeline.empty": "No token-usage data yet.",
	"timeline.tip": "{title}: {tokens} tokens",
	"conversations.title": "Conversations",
	"conversations.empty": "No conversations yet.",
	"col.title": "Conversation",
	"col.tokens": "Tokens",
	"col.cost": "Cost",
	"cpu.title": "CPU activity",
	"cpu.latest": "Latest utilization",
	"cpu.cores": "Cores",
	"cpu.load": "Load average",
	"cpu.unavailable": "CPU samples are not available yet.",
	"note.rates": "Costs are estimated with standard DeepSeek token rates and should be confirmed against your account billing.",
	"note.budget": "Monthly budget target: {amount}."
};
const zh = {
	nav: "统计",
	title: "会话统计",
	intro: "来自实际会话数据的总 Token 用量、预估成本与 CPU 活动。",
	"card.conversations": "会话数",
	"card.tokens": "总 Token",
	"card.tokens.sub": "{count} Token",
	"card.cost": "预估成本",
	"card.budget": "预算使用",
	"timeline.title": "Token 用量趋势",
	"timeline.empty": "暂无 Token 用量数据。",
	"timeline.tip": "{title}：{tokens} Token",
	"conversations.title": "会话",
	"conversations.empty": "暂无会话。",
	"col.title": "会话",
	"col.tokens": "Token",
	"col.cost": "成本",
	"cpu.title": "CPU 活动",
	"cpu.latest": "最新利用率",
	"cpu.cores": "核心数",
	"cpu.load": "负载均值",
	"cpu.unavailable": "CPU 采样暂不可用。",
	"note.rates": "成本按 DeepSeek 标准 Token 价格预估，请以账户账单为准核对。",
	"note.budget": "月度预算目标：{amount}。"
};

//#endregion
//#region src/client/styles.ts
const SECTION_STYLES = `
.dss-section { padding: 24px; max-width: 1180px; margin: 0 auto; color: var(--dsw-alias-label-primary); }
.dss-header { margin-bottom: 20px; }
.dss-header h2 { margin: 0 0 6px; font-size: 22px; }
.dss-header p { margin: 0; color: var(--dsw-alias-label-secondary); }
.dss-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; margin-bottom: 24px; }
.dss-card { padding: 16px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 12px; background: var(--dsw-alias-bg-layer-1); }
.dss-card .label { font-size: 12px; text-transform: uppercase; letter-spacing: .05em; color: var(--dsw-alias-label-tertiary); }
.dss-card .value { font-size: 26px; font-weight: 700; margin-top: 8px; }
.dss-card .sub { margin-top: 6px; font-size: 12px; color: var(--dsw-alias-label-secondary); }
.dss-panel { margin-bottom: 24px; padding: 18px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 12px; background: var(--dsw-alias-bg-layer-1); }
.dss-panel h3 { margin: 0 0 14px; font-size: 16px; }
.dss-timeline { display: flex; align-items: end; gap: 6px; min-height: 150px; padding: 8px 0; overflow-x: auto; }
.dss-bar-wrap { display: flex; flex-direction: column; align-items: center; min-width: 28px; }
.dss-bar { width: 18px; border-radius: 4px 4px 0 0; background: var(--dsw-alias-brand-primary); }
.dss-bar-label { font-size: 10px; margin-top: 6px; writing-mode: vertical-rl; transform: rotate(180deg); max-height: 48px; overflow: hidden; white-space: nowrap; color: var(--dsw-alias-label-tertiary); }
.dss-table { width: 100%; border-collapse: collapse; font-size: 14px; }
.dss-table th, .dss-table td { padding: 8px 6px; border-bottom: 1px solid var(--dsw-alias-border-l1); text-align: left; }
.dss-table th { font-size: 12px; text-transform: uppercase; color: var(--dsw-alias-label-tertiary); }
.dss-cpu-bars { display: flex; align-items: end; gap: 3px; height: 80px; overflow-x: auto; padding: 4px 0; }
.dss-cpu-bar { width: 6px; border-radius: 3px 3px 0 0; background: var(--dsw-alias-state-success-primary); }
.dss-cpu-meta { display: flex; gap: 18px; flex-wrap: wrap; margin-top: 10px; font-size: 13px; color: var(--dsw-alias-label-secondary); }
.dss-note { margin-top: 8px; font-size: 12px; color: var(--dsw-alias-label-tertiary); }
.dss-empty { color: var(--dsw-alias-label-tertiary); padding: 12px 0; }
`;

//#endregion
//#region src/client/index.ts
const SECTION_ID = "deep-stats";
const inject = [
	"sessions",
	"slots",
	"locale"
];
function apply(ctx) {
	ctx.effect(() => ctx.locale.register(NS, {
		en,
		zh
	}), "deep-stats: dictionaries");
	ctx.effect(() => {
		const tag = document.createElement("style");
		tag.dataset.plugin = "dsh-deep-stats";
		tag.dataset.pluginCss = "dsh-deep-stats/section.css";
		tag.textContent = SECTION_STYLES;
		document.head.appendChild(tag);
		return () => {
			tag.remove();
		};
	}, "deep-stats: section stylesheet");
	ctx.slots.inject("settings.section", () => ctx.slots.register({
		name: "settings.section",
		id: SECTION_ID,
		order: 25,
		label: () => ctx.locale.bind(NS)("nav"),
		locale: NS,
		inject: () => ({
			sessions: ctx.sessions,
			fetchCpu: () => fetch("/dsh-deep-stats/cpu", { credentials: "same-origin" }).then((response) => response.json())
		})
	}, StatsSection));
}

//#endregion
exports.SECTION_ID = SECTION_ID;
exports.apply = apply;
exports.inject = inject;
return module.exports; } });
//# sourceMappingURL=index.js.map