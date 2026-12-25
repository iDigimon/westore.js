import { CallbackError } from '../core/errors.js'
import type { Role } from '../core/operation.js'
import { record } from '../core/json.js'

interface Credentials {
  /** 业务账号的 AppID，代收时为授权账号。 */
  appId: string
  /** 回调专用 Token。 */
  token: string
  /** 43 位 EncodingAESKey。 */
  encodingAESKey: string
}

interface DirectReceiver<R extends Role> {
  componentAppId?: never
  /** 账号原始 ID。提供后校验解密消息中的 ToUserName。 */
  receiverUsername?: string
  /** 直连默认 JSON。小店和达人仅支持 JSON。 */
  messageFormat?: 'json' | (Extract<R, 'shop' | 'talent'> extends never ? 'xml' : never)
}

interface PlatformReceiver {
  /** 服务商平台 AppID。 */
  componentAppId: string
  /** 授权账号原始 ID，必须来自可信账号配置，用于匹配解密后的 ToUserName。 */
  receiverUsername: string
  /** 服务商代收仅支持 XML。 */
  messageFormat?: 'xml'
}

/** 省略 role 时接收小店事件。服务商代收须同时提供 componentAppId 和 receiverUsername。 */
export type CallbackOptions<R extends Role = 'shop'> = Credentials &
  ('shop' extends R ? { role?: R } : { role: R }) &
  (DirectReceiver<R> | PlatformReceiver)

const optionNames = new Set<PropertyKey>([
  'appId',
  'role',
  'token',
  'encodingAESKey',
  'componentAppId',
  'receiverUsername',
  'messageFormat',
] satisfies (keyof CallbackOptions)[])

function text(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

export function readOptions<R extends Role>(options: CallbackOptions<R>) {
  if (!record(options) || Reflect.ownKeys(options).some((key) => !optionNames.has(key)))
    throw new CallbackError('config')

  const { appId, role = 'shop' as const, componentAppId, receiverUsername, messageFormat } = options
  if (!text(appId) || !['shop', 'wxa', 'supplier', 'talent', 'league'].includes(role))
    throw new CallbackError('config')
  if (receiverUsername !== undefined && !text(receiverUsername)) throw new CallbackError('config')

  if (messageFormat !== undefined && messageFormat !== 'xml' && messageFormat !== 'json')
    throw new CallbackError('config')

  const platform = componentAppId !== undefined
  const format = messageFormat ?? (platform ? 'xml' : 'json')
  if (platform) {
    if (!text(componentAppId) || !text(receiverUsername) || format !== 'xml')
      throw new CallbackError('config')
  } else if (format === 'xml' && (role === 'shop' || role === 'talent')) {
    throw new CallbackError('config')
  }

  return { appId, role, componentAppId, receiverUsername, format }
}
