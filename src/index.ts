/**
 * Host half: register the `/dsh-deep-stats` routes backing the CPU activity
 * card. Conversation statistics are computed in the browser from the live
 * session list, so the Host only owns machine-level telemetry here.
 *
 * @module dsh-deep-stats
 */
import os from 'node:os'

interface CpuSample {
  /** Unix millisecond timestamp for the sample. */
  time: number
  /** Process CPU utilization as a percentage of one core. */
  percent: number
  /** One-minute load average. */
  load: number
}

/** Required Harness service: the web server. */
export const inject = ['webServer']

/**
 * Mount the statistics plugin.
 * @param ctx - host context exposing the web server.
 */
export function apply(ctx: any): void {
  ctx.inject(['webServer'], (scope: any) => {
    const samples: CpuSample[] = []

    const sendJson = (res: ServerResponseLike, status: number, value: unknown): void => {
      const body = JSON.stringify(value)
      res.writeHead(status, {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store',
      })
      res.end(body)
    }

    const handler = (req: IncomingMessageLike, res: ServerResponseLike): void => {
      const path = (req.url ?? '').split('?')[0] ?? ''
      if (path === '/dsh-deep-stats/cpu' && (req.method ?? 'GET') === 'GET') {
        sendJson(res, 200, { samples, cores: os.cpus().length })
        return
      }
      sendJson(res, 404, { error: { kind: 'not-found', message: `No statistics route for ${req.method ?? 'GET'} ${path}.` } })
    }

    scope.effect(() => {
      // The sampler lives inside the effect that owns its cleanup: starting
      // it before registration would leak the timer (and hold the event
      // loop open) if registering the route ever threw.
      let previousCpu = process.cpuUsage()
      let previousTime = Date.now()
      const timer = setInterval(() => {
        const now = Date.now()
        const usage = process.cpuUsage(previousCpu)
        const elapsedMs = now - previousTime
        const percent = elapsedMs > 0
          ? ((usage.user + usage.system) / 1000) / elapsedMs * 100
          : 0
        previousCpu = process.cpuUsage()
        previousTime = now
        samples.push({
          time: now,
          percent: Math.min(100, Math.max(0, Number(percent.toFixed(1)))),
          load: Number(os.loadavg()[0].toFixed(2)),
        })
        if (samples.length > 240) samples.splice(0, samples.length - 240)
      }, 1000)
      timer.unref?.()
      const disposer = scope.webServer.register({
        kind: 'prefix',
        path: '/dsh-deep-stats',
        auth: 'required',
        handler: (req: any, res: any) => { void handler(req, res) },
      })
      return () => {
        clearInterval(timer)
        disposer()
      }
    }, 'deep-stats: routes and CPU sampling')
  })
}

/** Minimal node:http request shape. */
interface IncomingMessageLike {
  url?: string
  method?: string
}

/** Minimal node:http response shape. */
interface ServerResponseLike {
  writeHead(status: number, headers: Record<string, string>): void
  end(body?: string): void
}

/** Minimal Harness web server shape. */
interface WebServerLike {
  register(route: { kind: string; path: string; auth?: string; handler: (req: unknown, res: unknown) => void }): () => void
}
