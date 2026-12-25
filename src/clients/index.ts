import { allowed, identity, type AccountOptions, type WeStoreOptions } from '../auth/identity.js'
import type { Resources } from '../generated/api.js'
import operations from '../generated/routes.js'
import { Executor } from '../core/execute.js'
import type { Role, Mode, Operation, RequestOptions, StatusResponse } from '../core/operation.js'
import type { APIPromise } from '../core/api-promise.js'
import type { CustomRequest } from '../core/custom-request.js'
import { ConfigurationError } from '../core/errors.js'
import { record } from '../core/json.js'

type AuthMode<O> = O extends { authorizerAccessToken: unknown }
  ? 'delegated'
  : O extends { accessToken: unknown }
    ? 'external'
    : 'secret'
export type Client<R extends Role, M extends Mode = Mode> = Resources[R][M] & {
  readonly role: R
  readonly auth: {
    /** 读取有效令牌，必要时合并并发刷新。外部提供器负责续期。 */
    getToken(options?: RequestOptions): Promise<string>
  }
  /** 调用扩展 JSON 接口，已收录路径沿用对应方法的权限和校验。 */
  request<T extends object = StatusResponse>(
    params: CustomRequest,
    options?: RequestOptions,
  ): APIPromise<T>
}
export type WeStore<M extends Mode = Mode> = Client<'shop', M>
export type SupplierClient<M extends Mode = Mode> = Client<'supplier', M>
export type TalentClient<M extends Mode = Mode> = Client<'talent', M>
export type LeagueClient<M extends Mode = Mode> = Client<'league', M>
export type WxaClient<M extends Mode = Mode> = Client<'wxa', M>

// 泛型保留凭据模式推断，同时对包含其他合法选项的对象检查拼写。
type OnlyKnownKeys<O> = Record<Exclude<keyof O, keyof WeStoreOptions>, never>

interface Constructor {
  new (): WeStore<'secret'>
  new <O extends WeStoreOptions & OnlyKnownKeys<O>>(options: O): WeStore<AuthMode<O>>
  /** 供货商，使用供货商的 AppID。 */
  forSupplier<O extends AccountOptions<'supplier'> & OnlyKnownKeys<O>>(
    options: O,
  ): SupplierClient<AuthMode<O>>
  /** 联盟带货机构。 */
  forLeague<O extends AccountOptions<'league'> & OnlyKnownKeys<O>>(
    options: O,
  ): LeagueClient<AuthMode<O>>
  /** 带货助手。 */
  forTalent<O extends AccountOptions<'talent'> & OnlyKnownKeys<O>>(
    options: O,
  ): TalentClient<AuthMode<O>>
  /** 关联小程序，须使用小程序自己的凭据。 */
  forWxa<O extends AccountOptions<'wxa'> & OnlyKnownKeys<O>>(options: O): WxaClient<AuthMode<O>>
}
interface Tree {
  children: Map<string, Tree>
  methods: Map<string, Operation>
}
const tree = (): Tree => ({ children: new Map(), methods: new Map() })
const trees = new Map<string, Tree>()
function bind(target: object, node: Tree, exec: Executor) {
  for (const [name, child] of node.children) {
    let resource: object | undefined
    Object.defineProperty(target, name, {
      enumerable: true,
      get() {
        return (resource ??= bind({}, child, exec))
      },
    })
  }
  for (const [key, op] of node.methods) {
    const noArgs = !Object.keys(op.body).length && !Object.keys(op.query).length
    const value = noArgs
      ? (opts?: RequestOptions) => exec.call(op, {}, opts)
      : (input: unknown, opts?: RequestOptions) => exec.call(op, input, opts)
    Object.defineProperty(target, key, { enumerable: true, value })
  }
  return target
}
function install(target: object, role: Role, options: WeStoreOptions) {
  if (!record(options)) throw new ConfigurationError('auth', 'Expected client options')
  const account = identity(role, options)
  const exec = new Executor(account, options)
  const key = role + ':' + account.mode
  let root = trees.get(key)
  if (!root) {
    root = tree()
    root.children.set('auth', tree())
    for (const op of operations) {
      if (!allowed(account, op)) continue
      let at = root
      const parts = op.name.split('.')
      const method = parts.pop()!
      for (const part of parts) {
        if (!at.children.has(part)) at.children.set(part, tree())
        at = at.children.get(part)!
      }
      at.methods.set(method, op)
    }
    trees.set(key, root)
  }
  bind(target, root, exec)
  Object.defineProperty(Reflect.get(target, 'auth'), 'getToken', { value: exec.token.bind(exec) })
  Object.defineProperties(target, {
    request: { value: exec.request.bind(exec) },
    role: { value: role, enumerable: true },
  })
  return target
}
/** 微信小店客户端。省略凭据时在构造阶段读取 WESTORE_APP_ID 和 WESTORE_APP_SECRET。 */
export const WeStore = class WeStore {
  constructor(options: WeStoreOptions = {}) {
    install(this, 'shop', options)
  }
  static forSupplier(options: AccountOptions<'supplier'>) {
    return install({}, 'supplier', options)
  }
  static forLeague(options: AccountOptions<'league'>) {
    return install({}, 'league', options)
  }
  static forTalent(options: AccountOptions<'talent'>) {
    return install({}, 'talent', options)
  }
  static forWxa(options: AccountOptions<'wxa'>) {
    return install({}, 'wxa', options)
  }
} as unknown as Constructor
