import { addAbortListener } from 'node:events'
import { parseJSON, record } from '../core/json.js'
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

async function read(res: Response, id: string, max: number, signal: AbortSignal) {
  const parts: Buffer[] = []
  let length = 0
  if (Number(res.headers.get('content-length')) > max) {
    void res.body?.cancel().catch(() => {})
    throw new ResponseValidationError(id, ['size'])
  }
  if (res.body) {
    const reader = res.body.getReader()
    const cancel = () => {
      void reader.cancel().catch(() => {})
    }
    const listener = addAbortListener(signal, cancel)
    try {
      for (;;) {
        const { value, done } = await reader.read()
        signal.throwIfAborted()
        if (done) break
        length += value.byteLength
        if (length > max) {
          cancel()
          throw new ResponseValidationError(id, ['size'])
        }
        parts.push(Buffer.from(value.buffer, value.byteOffset, value.byteLength))
      }
    } finally {
      listener[Symbol.dispose]()
      reader.releaseLock()
    }
  }
  return Buffer.concat(parts, length)
}

export async function decode(op: Operation, res: Response, signal: AbortSignal) {
  // 自定义传输层可能在请求结束之后才返回响应。
  if (signal.aborted || (res.status >= 300 && res.status < 400)) {
    void res.body?.cancel().catch(() => {})
    signal.throwIfAborted()
    throw new HTTPError(op.name, res.status)
  }
  const file = op.binary && res.ok
  const bytes = await read(res, op.name, (file ? 32 : 16) * 1024 * 1024, signal)
  if (file && bytes.length === 0) throw new ResponseValidationError(op.name, ['empty file'])
  if (file && res.status === 206) throw new ResponseValidationError(op.name, ['unexpected range'])
  const jsonType = /^(?:application|text)\/(?:[\w.-]+\+)?json(?:\s*;|$)/i.test(
    res.headers.get('content-type')?.trim() ?? '',
  )
  // 下载错误也可能带附件头，或以二进制类型返回。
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
  if (record(data) && data.errcode !== undefined) {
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
    if (jsonType || (record(data) && 'errcode' in data))
      throw new ResponseValidationError(op.name, ['expected attachment'])
    return bytes
  }
  if (!record(data)) throw new ResponseValidationError(op.name)
  if (data.errmsg !== undefined && typeof data.errmsg !== 'string')
    throw new ResponseValidationError(op.name, ['errmsg'])
  return validateResult(op, data)
}
