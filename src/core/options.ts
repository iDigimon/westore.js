import type { TokenStore } from '../auth/store.js'
import type { Transport } from '../transport/requests.js'
import type { RequestDetails } from '../transport/send.js'
import { ConfigurationError, RequestValidationError } from './errors.js'
import { record } from './json.js'
import type { RequestOptions } from './operation.js'

export interface ClientOptions extends Omit<RequestOptions, 'signal'> {
  /** 默认使用每个实例独立的内存缓存。 */
  tokenStore?: TokenStore
  /** 仅可注入受信任的传输实现。 */
  transport?: Transport
  /** 每次发送后的脱敏诊断信息。不会等待异步钩子，钩子失败不影响请求。 */
  onRequest?: (details: RequestDetails) => void
}

function limits(options: RequestOptions, defaults = { timeout: 10000, maxRetries: 0 }) {
  const { timeout = defaults.timeout, maxRetries = defaults.maxRetries } = options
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

export function clientOptions(options: ClientOptions) {
  const { transport, tokenStore, onRequest } = options
  if (transport !== undefined && typeof transport?.send !== 'function')
    throw new ConfigurationError('options', 'Invalid transport')
  if (
    tokenStore !== undefined &&
    (typeof tokenStore?.get !== 'function' ||
      typeof tokenStore.set !== 'function' ||
      typeof tokenStore.deleteIfVersion !== 'function')
  )
    throw new ConfigurationError('options', 'Invalid token store')
  if (onRequest !== undefined && typeof onRequest !== 'function')
    throw new ConfigurationError('options', 'Invalid request observer')
  return { transport, tokenStore, onRequest, defaults: limits(options) }
}

const requestKeys = new Set<PropertyKey>([
  'timeout',
  'maxRetries',
  'signal',
] satisfies (keyof RequestOptions)[])

/** 同一次迭代的每一页使用相同的调用选项，各页的计时独立。 */
export function requestOptions(
  name: string,
  options: RequestOptions,
  defaults: ReturnType<typeof limits>,
) {
  if (!record(options) || Reflect.ownKeys(options).some((key) => !requestKeys.has(key)))
    throw new RequestValidationError(name, ['options'])
  const { signal } = options
  if (signal !== undefined && !(signal instanceof AbortSignal))
    throw new RequestValidationError(name, ['options.signal'])
  return { ...limits(options, defaults), ...(signal && { signal }) }
}
