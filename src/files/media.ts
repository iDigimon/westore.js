import { addAbortListener } from 'node:events'
import { randomBytes } from 'node:crypto'
import { finished, Readable } from 'node:stream'
import { RequestValidationError, WeStoreError } from '../core/errors.js'
import type { Values } from '../core/operation.js'
import { record } from '../core/json.js'

/** 上传素材。Buffer、Uint8Array 和 Blob 可自动计算长度，流必须同时提供 size。 */
export type Upload = {
  /** 文件名（含扩展名），不含目录路径。 */
  filename: string
  /** MIME 类型，默认使用 Blob 的类型或 application/octet-stream。 */
  contentType?: string
} & (
  | { data: Uint8Array | Blob }
  | {
      /** SDK 接管可读流，上传结束、失败或取消后释放。每次调用应提供新的流。 */
      data: ReadableStream<Uint8Array> | Readable
      /** 流的准确字节数，不含 multipart 边界和请求头。 */
      size: number
    }
)

// 保留其他字段供严格校验。再次读取已接管的字段可能触发 getter 打开第二个文件。
function snapshotField(input: Values, key: string, value: unknown) {
  return Object.fromEntries(
    Object.keys(input).map((name) => [name, name === key ? value : input[name]]),
  )
}

/** 在检查选项和参数前接管上传流，确保请求未启动时也能释放资源。 */
export async function withUpload<T>(
  id: string,
  key: string,
  input: unknown,
  run: (params: unknown) => Promise<T>,
) {
  let stream: Readable | ReadableStream<Uint8Array> | undefined
  try {
    if (!record(input) || !Object.hasOwn(input, key)) return run(input)
    let file = input[key]
    if (record(file)) {
      const data = file.data
      if (data instanceof Readable) {
        stream = data
        // 打开文件的错误可能晚于参数校验失败，保留监听器直到流关闭。
        const cleanup = finished(data, { writable: false }, () => cleanup())
      } else if (data instanceof ReadableStream && !data.locked) stream = data
      file = snapshotField(file, 'data', data)
    }
    return await run(snapshotField(input, key, file))
  } catch (error) {
    if (error instanceof WeStoreError) throw error
    throw new RequestValidationError(id, [key])
  } finally {
    if (stream instanceof Readable) {
      if (!stream.destroyed) stream.destroy()
    } else if (stream && !stream.locked) void stream.cancel().catch(() => {})
  }
}

function limitMiB(operation: string, params: Values) {
  if (operation === 'image.upload') return params.resp_type === 0 ? 2 : 10
  if (operation === 'qualification.uploadImage' || operation === 'video.uploadPart') return 2
  if (operation === 'image.uploadV2' && params.scene_type === 170) return 10
}

export function multipart(
  id: string,
  key: string,
  media: Upload,
  form: Values,
  params: Values,
  signal: AbortSignal,
) {
  const bad = () => new RequestValidationError(id, [key])
  if (!media || typeof media !== 'object') throw bad()
  const { filename, data } = media
  const mime =
    media.contentType ?? ((data instanceof Blob && data.type) || 'application/octet-stream')
  if (
    typeof filename !== 'string' ||
    !filename.trim() ||
    /[\u0000-\u001f\u007f/\\:]/.test(filename) ||
    typeof mime !== 'string' ||
    !/^[\w.+-]+\/[\w.+-]+$/.test(mime)
  )
    throw bad()
  let size: number
  if (data instanceof Uint8Array) size = data.byteLength
  else if (data instanceof Blob) size = data.size
  else if ((data instanceof Readable || data instanceof ReadableStream) && 'size' in media)
    size = media.size
  else throw bad()
  if (!Number.isSafeInteger(size) || size <= 0) throw bad()
  const maxMiB = limitMiB(id, params)
  if (maxMiB && size > maxMiB * 1024 * 1024) throw bad()

  const boundary = 'westore-' + randomBytes(18).toString('hex')
  const parts = Object.entries(form)
    .map(
      ([name, value]) =>
        `--${boundary}\r\nContent-Disposition: form-data; name="${name}"\r\n\r\n${String(value)}\r\n`,
    )
    .join('')
  const prefix = Buffer.from(
    parts +
      `--${boundary}\r\nContent-Disposition: form-data; name="${key}"; filename="${filename.replaceAll('"', '%22')}"\r\nContent-Type: ${mime}\r\n\r\n`,
  )
  const suffix = Buffer.from(`\r\n--${boundary}--\r\n`)
  const length = size + prefix.length + suffix.length
  if (!Number.isSafeInteger(length)) throw bad()
  const headers = {
    'Content-Type': 'multipart/form-data; boundary=' + boundary,
    'Content-Length': String(length),
  }
  if (data instanceof Uint8Array || data instanceof Blob) {
    // 在等待令牌前固定字节，防止调用方随后复用同一块 Buffer。
    const blob = new Blob([prefix, data instanceof Uint8Array ? Buffer.from(data) : data, suffix])
    return { headers, body: () => blob, close() {} }
  }

  // 立即接管 Node 流的 error 事件，等到传输层消费请求时再读取。
  const source =
    data instanceof Readable
      ? (Readable.toWeb(data, { strategy: { highWaterMark: 0 } }) as ReadableStream<Uint8Array>)
      : data
  if (source.locked) throw bad()
  const reader = source.getReader()
  let failed = false
  void reader.closed.catch(() => {
    failed = true
  })
  let closed = false
  function close() {
    if (closed) return
    closed = true
    listener[Symbol.dispose]()
    // 部分 Node 版本可能在取消之后继续将缓冲区的数据写入已关闭的 Web 流。
    if (data instanceof Readable) data.pause()
    void reader.cancel().catch(() => {})
    reader.releaseLock()
  }
  const listener = addAbortListener(signal, close)

  function body() {
    signal.throwIfAborted()
    if (failed) throw bad()
    let sent = 0
    return new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(prefix)
      },
      async pull(controller) {
        const { value, done } = await reader.read().catch(() => {
          throw bad()
        })
        signal.throwIfAborted()
        if (done) {
          if (sent !== size) throw bad()
          controller.enqueue(suffix)
          controller.close()
          return
        }
        if (!(value instanceof Uint8Array) || (sent += value.byteLength) > size) throw bad()
        controller.enqueue(value)
      },
      cancel: close,
    })
  }
  return { headers, body, close }
}
