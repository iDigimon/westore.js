import { z } from 'zod'
import { RequestValidationError, ResponseValidationError } from '../core/errors.js'
import type { Field, Fields, Operation, Values } from '../core/operation.js'
import { record, snapshotJSON } from '../core/json.js'
import { conditions } from './conditions.js'

const integer = z.number().int().safe()
const identifier = z.union([z.string(), integer])
const json = z.unknown().transform((value, ctx) => {
  const copy = snapshotJSON(value)
  if (copy !== undefined) return copy
  ctx.addIssue({ code: 'custom' })
  return z.NEVER
})
function field(f: Field, input: boolean, key: string): z.ZodType {
  const nested = () => shape(f.fields ?? {}, input, false)
  const scalar = (): z.ZodType => {
    switch (f.type) {
      case 'integer':
        return integer
      case 'integerText':
        return z.union([integer, z.string().regex(/^-?\d+$/)])
      case 'intId':
        return z.union([integer, z.bigint()])
      case 'intIds':
        return z.array(z.union([integer, z.bigint()]))
      case 'boolText':
        return z.union([z.boolean(), z.literal('true'), z.literal('false')])
      case 'number':
        return z.number().finite()
      case 'boolean':
        return z.boolean()
      case 'boolInt':
        return z.union([z.boolean(), z.literal(0), z.literal(1)])
      case 'string':
        return (input && f.required && /(?:_id|openid|appid)$/.test(key)) || key === 'access_token'
          ? z.string().refine((v) => !!v.trim())
          : z.string()
      case 'id':
        return identifier
      case 'ids':
        return z.array(identifier)
      case 'object':
        return nested()
      case 'objects':
        return z.array(nested())
      case 'objectOrList': {
        const item = nested()
        const list = z.array(item)
        // 先按入参形态选择分支，避免联合类型只报父字段、丢掉具体的错误路径。
        return z.unknown().transform((value, ctx) => {
          const result = (Array.isArray(value) ? list : item).safeParse(value)
          if (result.success) return result.data
          for (const { path } of result.error.issues) ctx.addIssue({ code: 'custom', path })
          return z.NEVER
        })
      }
      case 'idOrList':
        return z.union([identifier, z.array(identifier)])
      case 'stringOrNumber':
        return z.union([z.string(), z.number().finite()])
      case 'integers':
        return z.array(integer)
      case 'strings':
        return z.array(z.string())
      case 'array':
        return z.array(json)
      case 'json':
        return json
      case 'upload':
        return z.custom((v) => record(v) && 'data' in v)
    }
  }
  let schema = scalar()
  if (f.enum || f.min !== undefined || f.max !== undefined) {
    schema = schema.refine((v) => {
      const n = Array.isArray(v) ? v.length : v
      return (
        typeof n === 'number' &&
        (!f.enum || f.enum.includes(n)) &&
        n >= (f.min ?? -Infinity) &&
        n <= (f.max ?? Infinity)
      )
    })
  }
  if (f.nullable) schema = schema.nullable()
  return f.required ? schema : schema.optional()
}
/** 顶层请求严格检查，响应和嵌套对象保留扩展。 */
export function shape(fields: Fields, input: boolean, strict: boolean): z.ZodType {
  const object = z.object(
    Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, field(v, input, k)])),
  )
  return strict ? object.strict() : input ? object.catchall(json) : object.passthrough()
}

const inputs = new WeakMap<Operation, z.ZodType>()
const outputs = new WeakMap<Operation, z.ZodType>()
function validate(o: Operation, data: unknown, input: boolean): Values {
  const cache = input ? inputs : outputs
  const ErrorType = input ? RequestValidationError : ResponseValidationError
  try {
    let schema = cache.get(o)
    const fields = input ? { ...o.query, ...o.body } : o.result
    if (!schema) {
      schema = shape(fields, input, input)
      cache.set(o, schema)
    }
    if (!record(data)) throw new ErrorType(o.name, ['params'])
    const result = schema.safeParse(data)
    if (!result.success) {
      const paths = result.error.issues
        .slice(0, 5)
        .map((issue) => issue.path.map(String).join('.') || 'params')
      throw new ErrorType(o.name, paths)
    }
    return result.data as Values
  } catch (err) {
    if (err instanceof ErrorType) throw err
    throw new ErrorType(o.name, ['params'])
  }
}
export function validateInput(o: Operation, input: unknown): Values {
  const data = validate(o, input, true)
  for (const key of Object.keys(data)) if (data[key] === undefined) delete data[key]
  conditions(o, data)
  return data
}
export function validateResult(o: Operation, data: Values) {
  return validate(o, data, false)
}
