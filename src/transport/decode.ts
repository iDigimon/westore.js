import { parseJSON } from '../core/json.js'
import type { ResponseInfo } from '../core/api-promise.js'
import { APIError, HTTPError, ResponseValidationError } from '../core/errors.js'
import type { Operation } from '../core/operation.js'
import { validateResult } from '../resources/validate.js'

export function metadata(res: Response): ResponseInfo {
  const headers = new Headers()
  for (const k of [
    'content-range',
    'content-type',
    'content-length',
    'accept-ranges',
    'retry-after',
    'date',
  ]) {
    const v = res.headers.get(k)
    if (v !== null) headers.set(k, v)
  }
  return { status: res.status, headers }
}

async function read(res: Response, id: string, max: number) {
  const parts: Buffer[] = []
  let length = 0
  if (Number(res.headers.get('content-length')) > max) {
    await res.body?.cancel().catch(() => {})
    throw new ResponseValidationError(id, ['size'])
  }
  if (res.body) {
    const reader = res.body.getReader()
    try {
      for (;;) {
        const { value, done } = await reader.read()
        if (done) break
        length += value.byteLength
        if (length > max) {
          await reader.cancel().catch(() => {})
          throw new ResponseValidationError(id, ['size'])
        }
        parts.push(Buffer.from(value.buffer, value.byteOffset, value.byteLength))
      }
    } finally {
      reader.releaseLock()
    }
  }
  return Buffer.concat(parts, length)
}

export function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

export async function decode(op: Operation, res: Response) {
  if (res.status >= 300 && res.status < 400) {
    await res.body?.cancel().catch(() => {})
    throw new HTTPError(op.name, res.status)
  }
  const bytes = await read(res, op.name, op.binary && res.ok ? 32 * 1024 * 1024 : 16 * 1024 * 1024)
  const file = op.binary && res.ok
  if (file && bytes.length === 0) throw new ResponseValidationError(op.name, ['empty file'])
  if (file && res.status === 206) throw new ResponseValidationError(op.name, ['unexpected range'])
  const jsonType = /^(?:application|text)\/(?:[\w.-]+\+)?json(?:\s*;|$)/i.test(
    res.headers.get('content-type')?.trim() ?? '',
  )
  // Media errors can carry a file disposition or an octet-stream content type.
  let start = bytes.subarray(0, 3).equals(Buffer.from([0xef, 0xbb, 0xbf])) ? 3 : 0
  while (file && start < bytes.length && [9, 10, 13, 32].includes(bytes[start]!)) start++
  let data: unknown
  if (!file || jsonType || bytes[start] === 0x7b) {
    try {
      data = parseJSON(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
    } catch {
      if (!file && res.ok) throw new ResponseValidationError(op.name, ['JSON'])
    }
  }
  if (isRecord(data) && data.errcode !== undefined) {
    const code =
      typeof data.errcode === 'string' && /^-?\d+$/.test(data.errcode)
        ? Number(data.errcode)
        : data.errcode
    if (typeof code !== 'number' || !Number.isSafeInteger(code))
      throw new ResponseValidationError(op.name, ['errcode'])
    if (code !== 0) throw new APIError(op.name, res.status, code, data.errmsg)
  }
  if (!res.ok) throw new HTTPError(op.name, res.status)
  if (file) {
    if (jsonType || (isRecord(data) && 'errcode' in data))
      throw new ResponseValidationError(op.name, ['expected attachment'])
    return bytes
  }
  if (!isRecord(data)) throw new ResponseValidationError(op.name)
  if (data.errmsg !== undefined && typeof data.errmsg !== 'string')
    throw new ResponseValidationError(op.name, ['errmsg'])
  return validateResult(op, data)
}
