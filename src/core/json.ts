import type { JSONValue, Values } from './operation.js'

export function record(value: unknown): value is Values {
  if (!value || typeof value !== 'object') return false
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

/** 校验与复制在同一次遍历中完成。禁止无法无损传输的值，含 getter 的扩展字段只读取一次。 */
export function snapshotJSON(value: unknown, depth = 0): JSONValue | undefined {
  if (depth > 64) return
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return value
  if (typeof value === 'number') {
    if (Number.isFinite(value) && (!Number.isInteger(value) || Number.isSafeInteger(value)))
      return value
    return
  }
  if (Array.isArray(value)) {
    const items: JSONValue[] = []
    for (const item of value) {
      const copy = snapshotJSON(item, depth + 1)
      if (copy === undefined) return
      items.push(copy)
    }
    return items
  }
  if (!record(value)) return
  const result: Record<string, JSONValue> = {}
  for (const [key, item] of Object.entries(value)) {
    if (!key || key === '__proto__' || key === 'constructor' || key === 'prototype') return
    const copy = snapshotJSON(item, depth + 1)
    if (copy === undefined) return
    result[key] = copy
  }
  return result
}

/** 从原文恢复超长整数的十进制表示，声明为整数的字段仍需通过安全整数校验。 */
export function parseJSON(input: string): unknown {
  return JSON.parse(input, (_key: string, value: unknown, context?: { source: string }) => {
    if (typeof value !== 'number') return value
    if (!Number.isFinite(value)) throw new RangeError('Non-finite JSON number')
    if (Number.isInteger(value) && !Number.isSafeInteger(value)) {
      if (!context || !/^-?\d+$/.test(context.source)) throw new RangeError('Unsafe JSON number')
      return context.source
    }
    return value
  })
}
