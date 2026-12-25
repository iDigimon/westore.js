/** 业务账号身份。代调用保持被授权账号的身份。 */
export type Role = 'shop' | 'supplier' | 'talent' | 'league' | 'wxa'
export type Mode = 'secret' | 'external' | 'delegated'
export type TokenKind = 'normal' | 'stable'
export type JSONValue =
  string | number | boolean | null | JSONValue[] | { [key: string]: JSONValue }
export type Values = Record<string, unknown>
export type Fields = Record<string, Field>
export interface Field {
  type:
    | 'boolean'
    | 'string'
    | 'integer'
    | 'integerText'
    | 'number'
    | 'object'
    | 'objects'
    | 'array'
    | 'strings'
    | 'integers'
    | 'json'
    | 'id'
    | 'ids'
    | 'intId'
    | 'intIds'
    | 'boolText'
    | 'stringOrNumber'
    | 'objectOrList'
    | 'idOrList'
    | 'boolInt'
    | 'upload'
  fields?: Fields
  required?: boolean
  nullable?: boolean
  min?: number
  max?: number
  enum?: number[]
}
export interface Pagination {
  items: string
  cursor: 'page_index' | 'next_key' | 'last_buffer'
  more?: 'has_more' | 'continue_flag'
  index?: 'page_index'
}
export interface Operation {
  key: string
  name: string
  role: Role
  delegated: boolean
  method: 'GET' | 'POST'
  path: string
  auth: TokenKind | 'secret' | 'app' | 'token'
  query: Fields
  body: Fields
  result: Fields
  rule?: number
  page?: Pagination
  time?: 'order' | 'afterSale' | 'commission'
  file?: 'media' | 'file'
  binary?: boolean
  retry?: boolean
  one?: string[][]
  any?: string[]
}
/** 单次请求的选项，优先于客户端的默认设置。 */
export interface RequestOptions {
  /** 总时限，单位毫秒，默认 10000，包含取令牌与读取响应的时间。 */
  timeout?: number
  /** 取消调用或中止后续翻页。 */
  signal?: AbortSignal
  /** 瞬时故障时允许额外尝试的次数，默认 0，仅适用于明确标记的只读 GET。 */
  maxRetries?: number
}
/** 微信公共响应字段。保留业务扩展字段。 */
export interface StatusResponse {
  /** 非零值触发 APIError。 */
  errcode?: number | string
  /** 微信返回的状态说明。 */
  errmsg?: string
  [key: string]: unknown
}
