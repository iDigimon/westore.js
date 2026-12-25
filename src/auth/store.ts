import { createHash, randomUUID } from 'node:crypto'
import { addAbortListener } from 'node:events'
import { ConfigurationError, WeStoreError } from '../core/errors.js'
import type { TokenKind } from '../core/operation.js'
import { Deadline } from '../core/deadline.js'
import { nonempty } from './identity.js'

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
  /** 保存令牌和版本。已开始的写入不能取消，远程存储应设置自身的超时。 */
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

type IssueToken = (clock: Deadline) => Promise<{ token: string; ttl: number }>
interface Refresh {
  clock: Deadline
  promise: Promise<Lease>
  subscribers: number
  saving: boolean
}

// 只在使用同一个存储实例的客户端之间合并请求，按完整身份键隔离。
const pending = new WeakMap<TokenStore, Map<string, Refresh>>()

function reusable(record: TokenRecord | undefined): record is TokenRecord {
  return (
    record != null &&
    nonempty(record.token) &&
    nonempty(record.version) &&
    Number.isSafeInteger(record.refreshAt) &&
    Number.isSafeInteger(record.expiresAt) &&
    record.refreshAt <= record.expiresAt &&
    record.refreshAt > Date.now()
  )
}

export class TokenManager {
  readonly #inflight: Map<string, Refresh>

  constructor(private readonly store: TokenStore) {
    this.#inflight = pending.get(store) ?? new Map()
    pending.set(store, this.#inflight)
  }

  async get(kind: TokenKind, id: string, issue: IssueToken, deadline: Deadline): Promise<Lease> {
    deadline.signal.throwIfAborted()
    const key = `westore.js:v1:${kind}:${id}`
    const refresh = this.#inflight.get(key) ?? this.#start(key, kind, issue)

    // 取消时同步退出，避免同一轮中立即发起的新调用加入已取消的换证。
    refresh.subscribers++
    const release = () => {
      refresh.subscribers--
      // 存储没有取消写入的能力。写入期间继续共用结果，防止迟到的旧写入覆盖新版本。
      if (!refresh.subscribers && !refresh.saving && this.#inflight.get(key) === refresh) {
        this.#inflight.delete(key)
        refresh.clock.abort()
      }
    }
    const listener = addAbortListener(deadline.signal, release)
    try {
      const lease = await deadline.wait(refresh.promise)
      if (lease.record.expiresAt <= Date.now())
        throw new ConfigurationError('auth', 'Token expired while waiting')
      return lease
    } finally {
      listener[Symbol.dispose]()
      if (!deadline.signal.aborted) release()
    }
  }

  #start(key: string, kind: TokenKind, issue: IssueToken): Refresh {
    const refresh: Refresh = {
      clock: new Deadline('auth.' + kind),
      subscribers: 0,
      saving: false,
      promise: Promise.resolve()
        .then(() => this.#load(key, kind, issue, refresh))
        .finally(() => {
          refresh.clock.close()
          if (this.#inflight.get(key) === refresh) this.#inflight.delete(key)
        }),
    }
    this.#inflight.set(key, refresh)
    return refresh
  }

  async #load(key: string, kind: TokenKind, issue: IssueToken, refresh: Refresh): Promise<Lease> {
    const { clock } = refresh
    try {
      clock.signal.throwIfAborted()
      const cached = await this.store.get(key)
      clock.signal.throwIfAborted()
      if (reusable(cached)) return { key, kind, record: cached }

      const start = Date.now()
      const { token, ttl } = await issue(clock)
      clock.signal.throwIfAborted()
      const expiresAt = start + ttl * 1000
      if (
        !nonempty(token) ||
        !Number.isSafeInteger(ttl) ||
        !Number.isSafeInteger(expiresAt) ||
        expiresAt <= Date.now()
      )
        throw new ConfigurationError('auth', 'Invalid token lifetime')
      const record = Object.freeze({
        token,
        version: randomUUID(),
        expiresAt,
        refreshAt: expiresAt - Math.min(60000, ttl * 100),
      })
      refresh.saving = true
      await this.store.set(key, record)
      return { key, kind, record }
    } catch (error) {
      if (error instanceof WeStoreError) throw error
      throw new ConfigurationError('auth', 'Credential store unavailable')
    }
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
