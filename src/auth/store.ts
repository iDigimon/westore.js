import { createHash, randomUUID } from 'node:crypto'
import { ConfigurationError, WeStoreError } from '../core/errors.js'
import type { TokenKind } from '../core/operation.js'
import { Deadline } from '../core/deadline.js'
export type Awaitable<T> = T | Promise<T>
/** 缓存的访问令牌，两个时间戳都使用 Unix 毫秒。 */
export interface TokenRecord {
  /** 访问令牌，请勿记录。 */
  readonly token: string
  /** 每次刷新生成的版本，用于防止误删新令牌。 */
  readonly version: string
  /** 达到此时间后，下次取令牌会刷新。 */
  readonly refreshAt: number
  /** 令牌过期时间。 */
  readonly expiresAt: number
}
/** 可在多个客户端间共享的令牌存储。键已按身份隔离。 */
export interface TokenStore {
  /** 未命中时返回 undefined。 */
  get(key: string): Awaitable<TokenRecord | undefined>
  /** 保存令牌和版本，可按 expiresAt 设置过期时间。 */
  set(key: string, value: TokenRecord): Awaitable<void>
  /** 仅在版本一致时删除。版本比较和删除必须原子执行。 */
  deleteIfVersion(key: string, version: string): Awaitable<void>
}
/** 进程内令牌存储，默认由客户端创建。 */
export class MemoryTokenStore implements TokenStore {
  #records = new Map<string, TokenRecord>()
  get(key: string) {
    return this.#records.get(key)
  }
  set(key: string, v: TokenRecord) {
    this.#records.set(key, v)
    if (this.#records.size % 256 === 0)
      for (const [k, r] of this.#records) if (r.expiresAt <= Date.now()) this.#records.delete(k)
  }
  deleteIfVersion(key: string, version: string) {
    if (this.#records.get(key)?.version === version) this.#records.delete(key)
  }
}
export interface Lease {
  key: string
  kind: TokenKind
  record: TokenRecord
}
export function digest(data: unknown) {
  return createHash('sha256').update(JSON.stringify(data)).digest('hex')
}
export class TokenManager {
  readonly #inflight = new Map<string, Promise<Lease>>()
  constructor(
    private store: TokenStore,
    private timeout: number,
  ) {}
  get(
    kind: TokenKind,
    id: string,
    issue: (deadline: Deadline) => Promise<{ token: string; ttl: number }>,
  ): Promise<Lease> {
    const key = `westore.js:v1:${kind}:${id}`
    const existing = this.#inflight.get(key)
    if (existing) return existing
    const clock = new Deadline('auth.' + kind, this.timeout)
    const run = async () => {
      const cached = await this.store.get(key)
      clock.signal.throwIfAborted()
      if (
        typeof cached?.token === 'string' &&
        cached.token.trim() &&
        cached.version &&
        cached.refreshAt > Date.now() &&
        cached.expiresAt > Date.now()
      )
        return { key, kind, record: cached }
      const start = Date.now()
      const { token, ttl } = await issue(clock)
      clock.signal.throwIfAborted()
      const expiresAt = start + ttl * 1000
      const record = Object.freeze({
        token,
        version: randomUUID(),
        expiresAt,
        refreshAt: expiresAt - Math.min(60000, ttl * 100),
      })
      if (!token || !Number.isSafeInteger(expiresAt) || expiresAt <= Date.now())
        throw new ConfigurationError('auth', 'Invalid token lifetime')
      await this.store.set(key, record)
      return { key, kind, record }
    }
    const request = clock
      .wait(Promise.resolve().then(run))
      .catch((e) => {
        if (e instanceof WeStoreError) throw e
        throw new ConfigurationError('auth', 'Credential store unavailable')
      })
      .finally(() => {
        clock.close()
        this.#inflight.delete(key)
      })
    this.#inflight.set(key, request)
    return request
  }
  async reject(lease: Lease, code: number) {
    if ([40001, 40014, 42001].includes(code)) {
      try {
        await this.store.deleteIfVersion(lease.key, lease.record.version)
      } catch {
        throw new ConfigurationError('auth', 'Failed to invalidate credential')
      }
    }
  }
}
