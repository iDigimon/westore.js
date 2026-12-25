import { setTimeout as sleep } from 'node:timers/promises'
import type { Identity } from '../auth/identity.js'
import { nonempty } from '../auth/identity.js'
import {
  TokenManager,
  MemoryTokenStore,
  digest,
  type TokenStore,
  type Lease,
} from '../auth/store.js'
import type { Operation, Values, RequestOptions } from './operation.js'
import { APIPromise, PagePromise, type WithResponse } from './api-promise.js'
import {
  AbortError,
  APIError,
  ConfigurationError,
  ConnectionError,
  HTTPError,
  PermissionError,
  RequestValidationError,
  ResponseValidationError,
  WeStoreError,
} from './errors.js'
import { Deadline } from './deadline.js'
import { prepareRequest } from './custom-request.js'
import { validateInput, record } from '../resources/validate.js'
import { RequestsTransport, type Transport, type TransportRequest } from '../transport/requests.js'
import { decode, metadata } from '../transport/decode.js'
import { multipart, type Upload } from '../files/media.js'
import operations from '../generated/routes.js'

export interface RequestDetails {
  operation: string
  attempt: number
  durationMs: number
  status?: number
}
export interface ClientOptions extends Omit<RequestOptions, 'signal'> {
  /** 默认使用每个实例独立的内存缓存。 */
  tokenStore?: TokenStore
  /** 仅可注入受信任的传输实现。 */
  transport?: Transport
  /** 每次发送后的脱敏诊断信息。 */
  onRequest?: (details: RequestDetails) => void
}
function limits(o: RequestOptions, defaults = { timeout: 10000, maxRetries: 0 }) {
  const { timeout = defaults.timeout, maxRetries = defaults.maxRetries } = o
  if (
    !Number.isSafeInteger(timeout) ||
    timeout < 1 ||
    timeout > 2147483647 ||
    !Number.isSafeInteger(maxRetries) ||
    maxRetries < 0
  )
    throw new ConfigurationError('options', 'Invalid timeout or retry count')
  return { timeout, maxRetries }
}
export function allowed(i: Identity, op: Operation) {
  return (
    i.role === op.role &&
    (i.mode === 'secret' ||
      (['token', 'app'].includes(op.auth) && (i.mode !== 'delegated' || op.delegated)))
  )
}

export class Executor {
  readonly #manager
  readonly #transport
  readonly #defaults
  readonly #observe
  constructor(
    private readonly i: Identity,
    options: ClientOptions,
  ) {
    this.#defaults = limits(options)
    this.#manager = new TokenManager(
      options.tokenStore ?? new MemoryTokenStore(),
      this.#defaults.timeout,
    )
    this.#transport = options.transport ?? new RequestsTransport()
    this.#observe = options.onRequest
  }
  async #credential(d: Deadline): Promise<{ token: string; lease?: Lease }> {
    const { appId, role, kind, secret, provider } = this.i
    if (provider !== undefined) {
      let token: unknown
      try {
        token = typeof provider === 'function' ? await provider() : provider
      } catch {
        throw new ConfigurationError('auth', 'Token provider failed')
      }
      if (!nonempty(token)) throw new ConfigurationError('auth', 'Invalid external token')
      return { token }
    }
    const lease = await d.wait(
      this.#manager.get(kind, digest([appId, role, secret]), async (clock) => {
        // 关联小程序也使用自己的普通凭据。直接换证始终绕过业务取证过程。
        const op = operations.find((o) => o.auth === kind && o.role === role)!
        const { data } = await this.#send(op, {}, clock, 0)
        if (!record(data) || !nonempty(data.access_token))
          throw new ResponseValidationError(op.name)
        return { token: data.access_token, ttl: Number(data.expires_in) }
      }),
    )
    return { token: lease.record.token, lease }
  }
  async token(options: RequestOptions = {}) {
    return this.#timed('auth.getToken', options, async (d) => (await this.#credential(d)).token)
  }
  async #send(
    op: Operation,
    params: Values,
    d: Deadline,
    retries: number,
    extra?: Values,
  ): Promise<WithResponse<unknown>> {
    d.signal.throwIfAborted()
    const i = this.i
    const query: Record<string, string> = {}
    const body: Values = {}
    for (const [k, v] of Object.entries(extra ?? {})) query[k] = String(v)
    for (const [k, v] of Object.entries(params)) {
      if (
        Object.hasOwn(op.query, k) ||
        (k === 'openid' && op.name === 'open.uploadFile' && params.upload_type === 0)
      )
        query[k] = String(v)
      else if (k !== op.file) body[k] = v
    }
    if (op.rule) query.rule_id = String(op.rule)
    const file =
      op.file && params[op.file] !== undefined
        ? multipart(op.name, op.file, params[op.file] as Upload, body, params)
        : undefined
    let lease: Lease | undefined
    if (op.auth === 'normal' || op.auth === 'stable') {
      Object.assign(op.auth === 'normal' ? query : body, {
        appid: i.appId,
        secret: i.secret,
        grant_type: 'client_credential',
      })
    } else if (op.auth === 'secret') {
      Object.assign(body, { appid: i.appId, appsecret: i.secret })
    } else {
      if (op.auth === 'app') body.appid = i.appId
      const credential = await this.#credential(d)
      query.access_token = credential.token
      lease = credential.lease
    }
    const request: TransportRequest = {
      method: op.method,
      path: op.path,
      query,
      headers: file?.headers ?? {},
      signal: d.signal,
      ...(file ? { data: file.body() } : op.method === 'POST' ? { json: body } : {}),
    }
    for (let attempt = 0; ; attempt++) {
      d.signal.throwIfAborted()
      const start = performance.now()
      let status: number | undefined
      try {
        const res = await this.#transport.send(request)
        status = res.status
        const data = await decode(op, res)
        return { data, response: metadata(res) }
      } catch (e) {
        d.signal.throwIfAborted()
        const error =
          e instanceof WeStoreError ? e : new ConnectionError(op.name, 'Network request failed')
        if (lease && error instanceof APIError) await this.#manager.reject(lease, error.errcode)
        const transient =
          error instanceof ConnectionError ||
          (error instanceof HTTPError && [502, 503, 504].includes(error.status))
        if (!transient || !op.retry || op.method !== 'GET' || attempt >= retries) throw error
      } finally {
        try {
          this.#observe?.({
            operation: op.name,
            attempt: attempt + 1,
            durationMs: performance.now() - start,
            ...(status === undefined ? {} : { status }),
          })
        } catch {
          /* 诊断钩子不影响请求结果。 */
        }
      }
      await sleep(Math.random() * Math.min(5000, 200 * 2 ** attempt), undefined, {
        signal: d.signal,
      })
    }
  }
  async #timed<T>(
    name: string,
    options: RequestOptions,
    run: (d: Deadline, retries: number) => Promise<T>,
  ) {
    if (
      !record(options) ||
      Object.keys(options).some((k) => !['timeout', 'maxRetries', 'signal'].includes(k)) ||
      (options.signal !== undefined && !(options.signal instanceof AbortSignal))
    )
      throw new RequestValidationError(name, ['options'])
    const { timeout, maxRetries } = limits(options, this.#defaults)
    const d = new Deadline(name, timeout, options.signal)
    try {
      d.signal.throwIfAborted()
      return await d.wait(run(d, maxRetries))
    } catch (error) {
      d.signal.throwIfAborted()
      if (error instanceof WeStoreError) throw error
      throw new ConfigurationError(name, 'Request setup failed')
    } finally {
      d.close()
    }
  }
  #run(
    operation: Operation | undefined,
    input: unknown,
    options: RequestOptions,
    snapshot?: (params: Values) => void,
  ) {
    return this.#timed(operation?.name ?? 'request', options, async (d, retries) => {
      const { op, params, customQuery } = operation
        ? { op: operation, params: input, customQuery: undefined }
        : prepareRequest(this.i.role, this.i.mode === 'delegated', input)
      if (!allowed(this.i, op))
        throw new PermissionError(op.name, 'Unsupported identity or credential')
      const p = customQuery ? (params as Values) : validateInput(op, params)
      snapshot?.(p)
      return this.#send(op, p, d, retries, customQuery)
    })
  }
  request(input: unknown, options: RequestOptions = {}) {
    return new APIPromise(this.#run(undefined, input, options))
  }
  call(op: Operation, input: unknown = {}, options: RequestOptions = {}) {
    const page = op.page
    if (!page) return new APIPromise(this.#run(op, input, options))
    // Snapshot validated filters once, including nested ranges, before awaiting credentials.
    let initial: Values
    const first = this.#run(op, input, options, (p) => {
      initial = structuredClone(p)
    })
    const run = this.#run.bind(this)
    return new PagePromise(first, async function* (data) {
      const { cursor, more, items, index } = page
      const byIndex = cursor === 'page_index' || (index && initial[index] !== undefined)
      const seen = new Set([initial[cursor]])
      let number = Number(initial.page_index ?? 1)
      while (record(data)) {
        const values = data[items] ?? []
        const array = Array.isArray(values) ? values : [values]
        for (const item of array) {
          if (options.signal?.aborted) throw new AbortError(op.name)
          yield item
        }
        if (options.signal?.aborted) throw new AbortError(op.name)
        const flag = more ? data[more] : undefined
        if (flag === false || flag === 'false' || flag === 0) return
        const hasMore = flag === true || flag === 'true' || flag === 1
        const next = data[cursor]
        if (cursor !== 'page_index') {
          if (!next && !hasMore) return
          if (!next || seen.has(next)) throw new ResponseValidationError(op.name, [cursor])
          seen.add(next)
        }
        if (byIndex) {
          if (more && !hasMore) return
          if (!array.length) {
            if (hasMore) throw new ResponseValidationError(op.name, [items])
            return
          }
          data = (await run(op, { ...initial, page_index: ++number }, options)).data
        } else {
          data = (await run(op, { ...initial, [cursor]: next }, options)).data
        }
      }
    })
  }
}
