import type { JSONValue, Operation, Role, Values } from './operation.js'
import { PermissionError, RequestValidationError } from './errors.js'
import { validPath } from '../transport/requests.js'
import { record, snapshotJSON } from './json.js'
import operations from '../generated/routes.js'

const reserved = [
  'access_token',
  'authorizer_access_token',
  'appsecret',
  'secret',
  'grant_type',
  'component_access_token',
] as const
type Params<T> = Record<string, T> & { [K in (typeof reserved)[number]]?: never }
/** 通过当前账号调用微信小店 JSON 接口。凭据由 SDK 注入。 */
export type CustomRequest = {
  /** 相对路径，不能含查询参数或片段。 */
  path: `/${'cgi-bin' | 'channels/ec' | 'shop/ec' | 'shop/funds' | 'wxa/vip'}/${string}`
  query?: Params<string | number | boolean>
} & ({ method: 'GET'; body?: never } | { method: 'POST'; body?: Params<JSONValue> })

export function prepareRequest(role: Role, delegated: boolean, input: unknown) {
  const invalid = (field: string) => new RequestValidationError('request', [field])
  if (
    !record(input) ||
    Object.keys(input).some((k) => !['method', 'path', 'query', 'body'].includes(k))
  )
    throw invalid('params')
  const { method, path, query: rawQuery = {}, body: rawBody } = input
  if (typeof path !== 'string' || !validPath(path)) throw invalid('path')
  if ((method !== 'GET' && method !== 'POST') || (method === 'GET' && rawBody !== undefined))
    throw invalid('method')
  const query = snapshotJSON(rawQuery)
  const body = rawBody === undefined ? {} : snapshotJSON(rawBody)
  const safe = (value: unknown): value is Values =>
    record(value) &&
    Object.keys(value).every((key) => !reserved.some((name) => name === key.toLowerCase()))
  if (
    !safe(query) ||
    !Object.values(query).every((v) => ['string', 'number', 'boolean'].includes(typeof v))
  )
    throw invalid('query')
  if (!safe(body)) throw invalid('body')
  const known = operations.filter((o) => o.path === path)
  if (known.length) {
    const candidates = known.filter((o) => o.role === role)
    if (!candidates.length) throw new PermissionError('request', 'Unsupported identity')
    const routes = candidates.filter((candidate) => candidate.method === method)
    if (!routes.length) throw invalid('method')
    const op = routes.find(
      ({ rule }) => rule === undefined || query.rule_id === rule || query.rule_id === String(rule),
    )
    if (!op) throw invalid('query.rule_id')
    if (delegated && !op.delegated)
      throw new PermissionError(op.name, 'Unsupported delegated operation')
    if (
      op.file ||
      op.binary ||
      op.auth === 'secret' ||
      op.auth === 'normal' ||
      op.auth === 'stable'
    )
      throw invalid('path')
    const params = { ...query }
    if (op.rule) delete params.rule_id
    if (Object.keys(params).some((k) => !Object.hasOwn(op.query, k))) throw invalid('query')
    if (Object.keys(body).some((k) => !Object.hasOwn(op.body, k))) throw invalid('body')
    return { op, params: { ...params, ...body } }
  }
  if (delegated) throw new PermissionError('request', 'Unverified delegated operation')
  const op: Operation = {
    key: 'request',
    name: 'request',
    role,
    delegated: false,
    method,
    path,
    auth: 'token',
    query: {},
    body: {},
    result: {},
  }
  return { op, params: body, customQuery: query }
}
