import type { Mode, Role, TokenKind, Operation } from '../core/operation.js'
import { ConfigurationError } from '../core/errors.js'
import type { ClientOptions } from '../core/options.js'

export type TokenProvider = string | (() => string | Promise<string>)
export type Credentials<R extends Role> = {
  /** 自研账号或被授权账号的 AppID。 */
  appId: string
} & (
  | {
      /** 由 SDK 管理自研令牌。 */
      appSecret: string
      accessToken?: never
      authorizerAccessToken?: never
      /** 稳定版仅供小店和联盟带货自研账号使用。 */
      tokenType?: R extends 'shop' | 'league' ? TokenKind : 'normal'
    }
  | {
      /** 外部管理的自研令牌或无参提供器。 */
      accessToken: TokenProvider
      appSecret?: never
      authorizerAccessToken?: never
      tokenType?: never
    }
  | {
      /** 服务商提供的授权账号令牌或无参提供器。 */
      authorizerAccessToken: TokenProvider
      appSecret?: never
      accessToken?: never
      tokenType?: never
    }
)
export type AccountOptions<R extends Role> = ClientOptions & Credentials<R>
export type WeStoreOptions =
  | AccountOptions<'shop'>
  | (ClientOptions & {
      appId?: never
      appSecret?: never
      accessToken?: never
      authorizerAccessToken?: never
      tokenType?: never
    })
export interface Identity {
  appId: string
  role: Role
  mode: Mode
  kind: TokenKind
  secret?: string
  provider?: TokenProvider
}

const credentialKeys = [
  'appId',
  'appSecret',
  'accessToken',
  'authorizerAccessToken',
  'tokenType',
] as const
const optionKeys = new Set<PropertyKey>([
  ...credentialKeys,
  'timeout',
  'maxRetries',
  'transport',
  'tokenStore',
  'onRequest',
] satisfies (keyof WeStoreOptions)[])

function checkOptions(options: WeStoreOptions) {
  // 先核对字段，再决定是否读取环境变量，避免拼错凭据时切换到其他账号。
  if (Reflect.ownKeys(options).some((key) => !optionKeys.has(key)))
    throw new ConfigurationError('options', 'Unknown client option')
}

export const nonempty = (v: unknown): v is string => typeof v === 'string' && !!v.trim()
export function identity(role: Role, options: WeStoreOptions): Identity {
  checkOptions(options)
  const { accessToken, authorizerAccessToken, tokenType } = options
  const env = role === 'shop' && !credentialKeys.some((key) => key in options)
  const appId = env ? process.env.WESTORE_APP_ID : options.appId
  const secret = env ? process.env.WESTORE_APP_SECRET : options.appSecret
  const kind = tokenType === undefined ? 'normal' : tokenType
  const bad = () =>
    new ConfigurationError('auth', 'Invalid account, credential source or token type')
  if (
    !nonempty(appId) ||
    [secret, accessToken, authorizerAccessToken].filter((v) => v !== undefined).length !== 1
  )
    throw bad()
  if (secret !== undefined) {
    if (
      !nonempty(secret) ||
      !(kind === 'normal' || (kind === 'stable' && ['shop', 'league'].includes(role)))
    )
      throw bad()
    return { appId, role, mode: 'secret', secret, kind }
  }
  const provider = accessToken ?? authorizerAccessToken
  if (tokenType !== undefined || (!nonempty(provider) && typeof provider !== 'function'))
    throw bad()
  return {
    appId,
    role,
    mode: authorizerAccessToken !== undefined ? 'delegated' : 'external',
    kind,
    provider,
  }
}

export function allowed(identity: Identity, op: Operation) {
  return (
    identity.role === op.role &&
    (identity.mode === 'secret' ||
      (['token', 'app'].includes(op.auth) && (identity.mode !== 'delegated' || op.delegated)))
  )
}
