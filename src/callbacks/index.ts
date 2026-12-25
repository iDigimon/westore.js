import { CallbackError } from '../core/errors.js'
import { jsonValue, record } from '../resources/validate.js'
import type { Role } from '../core/operation.js'
import { Envelope, type VerificationQuery, type CallbackQuery } from './envelope.js'
import { parse, xml, raw } from './codec.js'
import { resolveEvent } from './events.js'
import { replyFor, type ReplyFor } from './replies.js'
import type { Event, EventMap } from '../generated/events.js'

export { CallbackError }
export type { VerificationQuery, CallbackQuery }
export type * from '../generated/events.js'
export type * from './events.js'
export type * from './replies.js'

export interface CallbackOptions<R extends Role = 'shop'> {
  /** 业务账号的 AppID，代收时为授权账号。 */
  appId: string
  /** 接收身份，默认 shop。 */
  role?: R
  /** 回调专用 Token。 */
  token: string
  /** 43 位 EncodingAESKey。 */
  encodingAESKey: string
  /** 服务商代收时设置平台 AppID，使用 XML。 */
  componentAppId?: string
  /** 若已知账号原始 ID，可绑定 ToUserName。 */
  receiverUsername?: string
  messageFormat?: 'json' | 'xml'
}
export interface CallbackInput {
  query: CallbackQuery
  /** HTTP 原始请求体。 */
  body: string | Uint8Array
  /** 平台代收时须传入路由中的授权账号 ID。 */
  authorizerAppId?: string
}
export interface CallbackResponse {
  status: number
  headers: Record<string, string>
  body: Buffer
}
type Handler = (event: Event) => unknown
const text = (s: unknown): s is string => typeof s === 'string' && !!s.trim()

/** 每个接收器只绑定一个业务账号。先验证消息再触发处理器。 */
export class Callback<R extends Role = 'shop'> {
  readonly #envelope: Envelope
  readonly #app: string
  readonly #platform: string | undefined
  readonly #name: string | undefined
  readonly #xml: boolean
  readonly #role: Role
  readonly #handlers = new Map<string, Handler>()
  constructor(options: CallbackOptions<R>) {
    if (!options) throw new CallbackError('config')
    const { appId, role = 'shop', componentAppId, receiverUsername, messageFormat } = options
    if (
      !text(appId) ||
      !['shop', 'wxa', 'supplier', 'talent', 'league'].includes(role) ||
      (componentAppId !== undefined && !text(componentAppId)) ||
      (receiverUsername !== undefined && !text(receiverUsername)) ||
      (messageFormat !== undefined && !['xml', 'json'].includes(messageFormat)) ||
      (componentAppId && messageFormat === 'json') ||
      (!componentAppId && ['shop', 'talent'].includes(role) && messageFormat === 'xml')
    )
      throw new CallbackError('config')
    this.#app = appId
    this.#role = role
    this.#platform = componentAppId
    this.#name = receiverUsername
    this.#xml = !!componentAppId || messageFormat === 'xml'
    this.#envelope = new Envelope(options.token, options.encodingAESKey)
  }
  /** 校验 GET 签名并原样返回 echostr。 */
  verifyUrl(query: VerificationQuery) {
    if (!query) throw new CallbackError('signature')
    return this.#envelope.verifyUrl(query)
  }
  /** 校验 POST 消息的签名、密文接收方、账号及事件结构。 */
  unwrap(input: CallbackInput): Event {
    if (!input?.query) throw new CallbackError('format')
    if (this.#platform && this.#app !== input.authorizerAppId) throw new CallbackError('identity')
    const packet = parse(input.body, !this.#xml)
    if (typeof packet.Encrypt !== 'string') throw new CallbackError('format')
    const bytes = this.#envelope.open(input.query, packet.Encrypt, this.#platform ?? this.#app)
    const data = parse(bytes, !this.#xml)
    if (this.#name && data.ToUserName !== this.#name) throw new CallbackError('identity')
    return resolveEvent(this.#role, data, this.#xml)
  }
  /** 按绑定的接收方与格式签名加密。直接使用时，由调用方负责业务回包字段。 */
  encrypt(
    data: Record<string, unknown>,
    options: { nonce: string; timestamp?: string },
  ): CallbackResponse {
    if (
      !record(data) ||
      !jsonValue(data) ||
      !options ||
      (options.timestamp !== undefined && typeof options.timestamp !== 'string')
    )
      throw new CallbackError('format')
    return this.#encrypt(data, options.nonce, options.timestamp)
  }
  #encrypt(data: Record<string, unknown>, nonce: string, timestamp?: string): CallbackResponse {
    const encode = (v: Record<string, unknown>) => (this.#xml ? xml(v) : raw(JSON.stringify(v)))
    const packet = this.#envelope.seal(encode(data), this.#platform ?? this.#app, nonce, timestamp)
    const type = this.#xml ? 'application/xml' : 'application/json'
    return {
      status: 200,
      headers: { 'content-type': type + '; charset=utf-8' },
      body: encode(packet),
    }
  }
  /** 注册指定事件处理器，星号接收未单独注册的事件。 */
  on<K extends keyof EventMap[R] & string>(
    name: K,
    fn: (event: EventMap[R][K]) => ReplyFor<K> | Promise<ReplyFor<K>>,
  ): this
  on(name: '*', fn: Handler): this
  on(name: string, fn: unknown) {
    if (typeof fn !== 'function') throw new CallbackError('config')
    this.#handlers.set(name, fn as Handler)
    return this
  }
  /** 普通通知确认 success，业务回包校验后按当前接入格式加密。 */
  async dispatch(input: CallbackInput): Promise<CallbackResponse> {
    const event = this.unwrap(input)
    const name = event.Event
    const nonce = input.query.nonce
    const handler = this.#handlers.get(name) ?? this.#handlers.get('*')
    const reply = replyFor(name, await handler?.(event))
    if (reply !== undefined) return this.#encrypt(reply, nonce)
    return {
      status: 200,
      headers: { 'content-type': 'text/plain; charset=utf-8' },
      body: Buffer.from('success'),
    }
  }
}
