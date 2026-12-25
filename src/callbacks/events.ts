import { events, type Event, type EventMap } from '../generated/events.js'
import { CallbackError } from '../core/errors.js'
import type { Fields, Role, Values } from '../core/operation.js'
import { shape } from '../resources/validate.js'
import { record } from '../core/json.js'
export type EventName<R extends Role = Role> = R extends Role ? keyof EventMap[R] & string : never
export type EventFor<K extends EventName> = Extract<
  { [R in Role]: EventMap[R][keyof EventMap[R]] }[Role],
  { Event: K }
>

const definitions = new Map<string, Map<string, Fields>>()
for (const { event, role, fields } of events) {
  const roles = definitions.get(event) ?? new Map<string, Fields>()
  roles.set(role, fields)
  definitions.set(event, roles)
}

export function hasEvent(role: Role, name: string) {
  return definitions.get(name)?.has(role) ?? false
}

const cache = new Map<string, ReturnType<typeof shape>>()
const common: Fields = {
  Event: { type: 'string', required: true },
  ToUserName: { type: 'string' },
  FromUserName: { type: 'string' },
  CreateTime: { type: 'integer' },
  MsgType: { type: 'string' },
}
// XML 叶子为文本。仅按已知字段转换数字与布尔值，保留 ID 原文。
function normalize(data: Values, fields: Fields) {
  for (const [key, f] of Object.entries(fields)) {
    const v = data[key]
    if (v === undefined) continue
    if (typeof v === 'string') {
      if (['number', 'integer', 'integerText'].includes(f.type) && /^-?\d+(?:\.\d+)?$/.test(v)) {
        const n = Number(v)
        if (!Number.isInteger(n) || Number.isSafeInteger(n)) data[key] = n
      }
      if (f.type === 'boolean' && ['true', 'false', '1', '0'].includes(v))
        data[key] = v === '1' || v === 'true'
      if (v === '' && ['array', 'strings', 'objects'].includes(f.type)) data[key] = []
    }
    if (f.fields) {
      for (const nested of Array.isArray(v) ? v : [v])
        if (record(nested)) normalize(nested, f.fields)
    }
  }
}

export function resolveEvent(role: Role, data: Values, xml: boolean): Event {
  const name = data.Event
  if (
    typeof name !== 'string' ||
    !name.trim() ||
    (data.MsgType !== undefined && data.MsgType !== 'event')
  )
    throw new CallbackError('format')
  const roles = definitions.get(name)
  const definition = roles?.get(role)
  if (roles && !definition) throw new CallbackError('identity')
  const fields = { ...common, ...definition }
  if (xml) normalize(data, fields)
  const key = definition ? role + ':' + name : 'unknown'
  let schema = cache.get(key)
  if (!schema) {
    schema = shape(fields, false, false)
    cache.set(key, schema)
  }
  const parsed = schema.safeParse(data)
  if (!parsed.success) throw new CallbackError('format')
  return parsed.data as Event
}
