import os from "node:os";

//#region src/index.ts
/**
* Host half: register the `/dsh-deep-stats` routes backing the CPU activity
* card. Conversation statistics are computed in the browser from the live
* session list, so the Host only owns machine-level telemetry here.
*
* @module dsh-deep-stats
*/
/** Required Harness service: the web server. */
const inject = ["webServer"];
/**
* Mount the statistics plugin.
* @param ctx - host context exposing the web server.
*/
function apply(ctx) {
	ctx.inject(["webServer"], (scope) => {
		const samples = [];
		const sendJson = (res, status, value) => {
			const body = JSON.stringify(value);
			res.writeHead(status, {
				"content-type": "application/json; charset=utf-8",
				"cache-control": "no-store"
			});
			res.end(body);
		};
		const handler = (req, res) => {
			const path = (req.url ?? "").split("?")[0] ?? "";
			if (path === "/dsh-deep-stats/cpu" && (req.method ?? "GET") === "GET") {
				sendJson(res, 200, {
					samples,
					cores: os.cpus().length
				});
				return;
			}
			sendJson(res, 404, { error: {
				kind: "not-found",
				message: `No statistics route for ${req.method ?? "GET"} ${path}.`
			} });
		};
		scope.effect(() => {
			let previousCpu = process.cpuUsage();
			let previousTime = Date.now();
			const timer = setInterval(() => {
				const now = Date.now();
				const usage = process.cpuUsage(previousCpu);
				const elapsedMs = now - previousTime;
				const percent = elapsedMs > 0 ? (usage.user + usage.system) / 1e3 / elapsedMs * 100 : 0;
				previousCpu = process.cpuUsage();
				previousTime = now;
				samples.push({
					time: now,
					percent: Math.min(100, Math.max(0, Number(percent.toFixed(1)))),
					load: Number(os.loadavg()[0].toFixed(2))
				});
				if (samples.length > 240) samples.splice(0, samples.length - 240);
			}, 1e3);
			timer.unref?.();
			const disposer = scope.webServer.register({
				kind: "prefix",
				path: "/dsh-deep-stats",
				auth: "required",
				handler: (req, res) => {
					handler(req, res);
				}
			});
			return () => {
				clearInterval(timer);
				disposer();
			};
		}, "deep-stats: routes and CPU sampling");
	});
}

//#endregion
export { apply, inject };