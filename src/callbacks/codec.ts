import { parseJSON } from '../core/json.js'
import { SaxesParser } from 'saxes'
import { CallbackError } from '../core/errors.js'

export const maxBody = 2 * 1024 * 1024
export type Fields = Record<string, unknown>
function fail(): never {
  throw new CallbackError('format')
}
function safeName(k: string) {
  if (!/^[A-Za-z_][\w.-]*$/.test(k) || ['__proto__', 'constructor', 'prototype'].includes(k)) fail()
}

export function raw(body: string | Uint8Array) {
  if (typeof body !== 'string' && !(body instanceof Uint8Array)) fail()
  if (!body.length || body.length > maxBody) fail()
  if (typeof body === 'string' && !body.isWellFormed()) fail()
  const bytes = Buffer.from(body)
  if (bytes.length > maxBody) fail()
  return bytes
}

function xmlFields(input: string): Fields {
  const parser = new SaxesParser()
  type Frame = { name: string; value: Fields; text: string }
  const stack: Frame[] = []
  let root: Fields | undefined
  let count = 0
  parser.on('doctype', fail)
  parser.on('processinginstruction', fail)
  parser.on('error', fail)
  parser.on('opentag', (tag) => {
    if (stack.length >= 32 || ++count > 20000 || Object.keys(tag.attributes).length) fail()
    safeName(tag.name)
    stack.push({ name: tag.name, value: {}, text: '' })
  })
  const add = (text: string) => {
    const el = stack.at(-1)
    if (el) el.text += text
    else if (text.trim()) fail()
  }
  parser.on('text', add)
  parser.on('cdata', add)
  parser.on('closetag', () => {
    const el = stack.pop()!
    const obj = Object.keys(el.value).length !== 0
    if (obj && el.text.trim()) fail()
    const parent = stack.at(-1)
    if (!parent) {
      if (el.name !== 'xml' || !obj || root) fail()
      root = el.value
      return
    }
    const next = obj
      ? Object.keys(el.value).length === 1 && Object.hasOwn(el.value, 'item')
        ? el.value.item
        : el.value
      : el.text
    if (el.name === 'item') {
      const items = (parent.value.item ??= [])
      ;(items as unknown[]).push(next)
    } else {
      if (Object.hasOwn(parent.value, el.name)) fail()
      parent.value[el.name] = next
    }
  })
  parser.write(input).close()
  return root ?? fail()
}

// JSON.parse accepts duplicate keys. Inspect member names before consuming the JSON
// so that conflicting receivers or fields cannot be silently overwritten.
function jsonFields(input: string) {
  const stack: Set<string>[] = []
  let count = 0
  for (const match of input.matchAll(/"(?:[^"\\]|\\.)*"\s*:?|[{}[\]]/g)) {
    const token = match[0]
    if (++count > 30000) fail()
    if (token === '{' || token === '[') {
      if (stack.length >= 32) fail()
      stack.push(new Set())
    } else if (token === '}' || token === ']') stack.pop()
    else if (token.endsWith(':')) {
      const key = JSON.parse(token.slice(0, -1)) as string
      const keys = stack.at(-1)
      if (
        !keys ||
        keys.has(key) ||
        key === '__proto__' ||
        key === 'prototype' ||
        key === 'constructor'
      )
        fail()
      keys.add(key)
    }
  }
  const result: unknown = parseJSON(input)
  if (!result || typeof result !== 'object' || Array.isArray(result)) fail()
  return result as Fields
}
export function parse(body: string | Uint8Array, json = false) {
  try {
    const input = new TextDecoder('utf8', { fatal: true }).decode(raw(body))
    return json ? jsonFields(input) : xmlFields(input)
  } catch {
    fail()
  }
}

function render(data: unknown, depth: number): string {
  if (depth > 32) fail()
  if (data === null) return ''
  if (typeof data === 'string' || typeof data === 'number' || typeof data === 'boolean') {
    const value = String(data)
    // 按码点检查 XML 1.0 字符，拒绝孤立的代理码元，保留合法的代理对。
    if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ud800-\udfff\ufffe\uffff]/u.test(value)) fail()
    // XML 解析器会将原文中的 CR 和 CRLF 统一成 LF，字符引用可保留签名使用的原值。
    return value
      .replaceAll('&', '&amp;')
      .replaceAll('\r', '&#13;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
  }
  if (!data || typeof data !== 'object') fail()
  if (Array.isArray(data))
    return data.map((child) => '<item>' + render(child, depth + 1) + '</item>').join('')
  let out = ''
  for (const [name, value] of Object.entries(data)) {
    safeName(name)
    if (value === undefined) continue

    out += `<${name}>${render(value, depth + 1)}</${name}>`
    if (out.length > maxBody) fail()
  }
  return out
}
export function xml(fields: Fields) {
  return raw('<xml>' + render(fields, 0) + '</xml>')
}
