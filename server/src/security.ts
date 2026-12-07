import { BlockList, isIP } from 'node:net'
import type { Context } from 'hono'

const PRIVATE = new BlockList()
for (const [net, prefix] of [['10.0.0.0', 8], ['172.16.0.0', 12], ['192.168.0.0', 16], ['127.0.0.0', 8]] as const) PRIVATE.addSubnet(net, prefix, 'ipv4')
for (const [net, prefix] of [['::1', 128], ['fc00::', 7], ['fe80::', 10]] as const) PRIVATE.addSubnet(net, prefix, 'ipv6')

/** Loopback or private network address (Docker networks, where Traefik talks to us from). */
export function isPrivateAddress(address: string) {
  const ip = address.replace(/^::ffff:(?=\d+\.)/i, '')
  const family = isIP(ip)
  return family !== 0 && PRIVATE.check(ip, family === 4 ? 'ipv4' : 'ipv6')
}

/**
 * The client address for rate limits. Proxy headers count only when TRUST_PROXY is on and the request really comes from a
 * proxy on a private network: if the port is reachable from the internet by mistake, spoofed X-Real-IP is ignored.
 */
export function clientIp(peer: string, headers: { get(name: string): string | null }, trustProxy: boolean) {
  if (trustProxy && isPrivateAddress(peer)) {
    const forwarded = headers.get('x-real-ip')?.trim() ?? headers.get('x-forwarded-for')?.split(',').at(-1)?.trim()
    if (forwarded && isIP(forwarded)) return forwarded
  }
  return peer
}

/** In-memory fixed window counter per key (single process, which is how the server runs). */
export class Limiter {
  private hits = new Map<string, { count: number; resetAt: number }>()
  private max: number
  private windowMs: number

  constructor(max: number, windowMs: number) {
    this.max = max
    this.windowMs = windowMs
  }

  /** Seconds until the window ends when the key is at its limit, otherwise 0. */
  retryAfter(key: string, now = Date.now()) {
    const entry = this.hits.get(key)
    if (!entry || entry.resetAt <= now || entry.count < this.max) return 0
    return Math.ceil((entry.resetAt - now) / 1000)
  }

  hit(key: string, now = Date.now()) {
    let entry = this.hits.get(key)
    if (!entry || entry.resetAt <= now) {
      if (this.hits.size >= 10_000) for (const [k, e] of this.hits) if (e.resetAt <= now) this.hits.delete(k)
      entry = { count: 0, resetAt: now + this.windowMs }
      this.hits.set(key, entry)
    }
    entry.count++
  }

  reset(key: string) {
    this.hits.delete(key)
  }
}

/** 429 with the seconds to wait in X-Retry-After. */
export function tooMany(c: Context, seconds: number) {
  c.header('X-Retry-After', String(seconds))
  return c.json({ error: 'Too many requests', code: 'TOO_MANY_REQUESTS' }, 429)
}
