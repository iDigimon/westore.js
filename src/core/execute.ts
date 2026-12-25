import { iteratePages } from './pagination.js'
import { allowed, nonempty, type Identity } from '../auth/identity.js'
import { TokenManager, MemoryTokenStore, digest, type Lease } from '../auth/store.js'
import type { Operation, Values, RequestOptions } from './operation.js'
import { APIPromise, PagePromise, type WithResponse } from './api-promise.js'
import {
  APIError,
  ConfigurationError,
  PermissionError,
  ResponseValidationError,
  WeStoreError,
} from './errors.js'
import { Deadline } from './deadline.js'
import { prepareRequest } from './custom-request.js'
import { clientOptions, requestOptions, type ClientOptions } from './options.js'
import { record } from './json.js'
import { validateInput } from '../resources/validate.js'
import { RequestsTransport, type TransportRequest } from '../transport/requests.js'
import { send } from '../transport/send.js'
import { multipart, withUpload, type Upload } from '../files/media.js'
import operations from '../generated/routes.js'

interface Credential {
  token: string
  lease?: Lease
}

export class Executor {
  readonly #manager
  readonly #transport
  readonly #defaults
  readonly #observe
  constructor(
    private readonly account: Identity,
    options: ClientOptions,
  ) {
    const { defaults, tokenStore, transport, onRequest } = clientOptions(options)
    this.#defaults = defaults
    this.#manager = new TokenManager(tokenStore ?? new MemoryTokenStore())
    this.#transport = transport ?? new RequestsTransport()
    this.#observe = onRequest
  }

  async #credential(deadline: Deadline): Promise<Credential> {
    const { appId, role, kind, secret, provider } = this.account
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
    const lease = await this.#manager.get(
      kind,
      digest([appId, role, secret]),
      async (clock) => {
        // 关联小程序也使用自己的普通凭据。直接换证始终绕过业务取证过程。
        const op = operations.find((o) => o.auth === kind && o.role === role)!
        const { data } = await this.#send(op, {}, clock, 0)
        if (!record(data) || !nonempty(data.access_token))
          throw new ResponseValidationError(op.name)
        return { token: data.access_token, ttl: Number(data.expires_in) }
      },
      deadline,
    )
    return { token: lease.record.token, lease }
  }

  async token(options: RequestOptions = {}) {
    return this.#timed(
      'auth.getToken',
      options,
      async (deadline) => (await this.#credential(deadline)).token,
    )
  }

  async #send(
    op: Operation,
    params: Values,
    deadline: Deadline,
    retries: number,
    extra?: Values,
  ): Promise<WithResponse<unknown>> {
    deadline.signal.throwIfAborted()
    const { appId, secret } = this.account
    const query: Record<string, string> = {}
    const body: Values = {}
    for (const [key, value] of Object.entries(extra ?? {})) query[key] = String(value)
    for (const [key, value] of Object.entries(params)) {
      if (
        Object.hasOwn(op.query, key) ||
        (key === 'openid' && op.name === 'open.uploadFile' && params.upload_type === 0)
      )
        query[key] = String(value)
      else if (key !== op.file) body[key] = value
    }
    if (op.rule) query.rule_id = String(op.rule)
    const file =
      op.file && params[op.file] !== undefined
        ? multipart(op.name, op.file, params[op.file] as Upload, body, params, deadline.signal)
        : undefined
    if (op.auth === 'normal' || op.auth === 'stable') {
      Object.assign(op.auth === 'normal' ? query : body, {
        appid: appId,
        secret,
        grant_type: 'client_credential',
      })
    } else if (op.auth === 'secret') {
      Object.assign(body, { appid: appId, appsecret: secret })
    } else if (op.auth === 'app') body.appid = appId

    let credential: Credential | undefined
    const prepare = async (): Promise<TransportRequest> => {
      if (op.auth === 'token' || op.auth === 'app') {
        // 退避期间可能已过刷新时间。外部令牌仍由提供方管理，每次调用只取一次。
        if (credential?.lease && credential.lease.record.refreshAt <= Date.now())
          credential = undefined
        credential ??= await this.#credential(deadline)
      }
      deadline.signal.throwIfAborted()
      return {
        method: op.method,
        path: op.path,
        query: credential ? { ...query, access_token: credential.token } : query,
        headers: file?.headers ?? {},
        signal: deadline.signal,
        ...(file ? { data: file.body() } : op.method === 'POST' ? { json: body } : {}),
      }
    }
    try {
      return await send(this.#transport, op, prepare, deadline.signal, retries, this.#observe)
    } catch (error) {
      if (credential?.lease && error instanceof APIError)
        await this.#manager.reject(credential.lease, error.errcode)
      throw error
    } finally {
      file?.close()
    }
  }

  async #timed<T>(
    name: string,
    options: RequestOptions,
    run: (deadline: Deadline, settings: ReturnType<typeof requestOptions>) => Promise<T>,
  ) {
    const settings = requestOptions(name, options, this.#defaults)
    const deadline = new Deadline(name, settings.timeout, settings.signal)
    try {
      deadline.signal.throwIfAborted()
      return await deadline.wait(run(deadline, settings))
    } catch (error) {
      deadline.signal.throwIfAborted()
      if (error instanceof WeStoreError) throw error
      throw new ConfigurationError(name, 'Request setup failed')
    } finally {
      deadline.close()
    }
  }

  #run(
    operation: Operation | undefined,
    input: unknown,
    options: RequestOptions,
    snapshot?: (params: Values, settings: RequestOptions) => void,
  ) {
    return this.#timed(operation?.name ?? 'request', options, async (deadline, settings) => {
      const { op, params, customQuery } = operation
        ? { op: operation, params: input, customQuery: undefined }
        : prepareRequest(this.account.role, this.account.mode === 'delegated', input)
      if (!allowed(this.account, op))
        throw new PermissionError(op.name, 'Unsupported identity or credential')
      const values = customQuery ? (params as Values) : validateInput(op, params)
      snapshot?.(values, settings)
      return this.#send(op, values, deadline, settings.maxRetries, customQuery)
    })
  }

  request(input: unknown, options: RequestOptions = {}) {
    return new APIPromise(this.#run(undefined, input, options))
  }

  call(op: Operation, input: unknown = {}, options: RequestOptions = {}) {
    if (op.file)
      return new APIPromise(
        withUpload(op.name, op.file, input, (params) => this.#run(op, params, options)),
      )
    const page = op.page
    if (!page) return new APIPromise(this.#run(op, input, options))
    let initial: Values
    let pageOptions: RequestOptions
    const first = this.#run(op, input, options, (params, settings) => {
      initial = params
      pageOptions = settings
    })
    return new PagePromise(first, (data) =>
      iteratePages(
        op.name,
        page,
        data,
        initial,
        pageOptions.signal,
        async (params) => (await this.#run(op, params, pageOptions)).data,
      ),
    )
  }
}
