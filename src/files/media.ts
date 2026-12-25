import { randomBytes } from 'node:crypto'
import { Readable } from 'node:stream'
import { RequestValidationError } from '../core/errors.js'
import type { Values } from '../core/operation.js'

/** 上传素材。Buffer、Uint8Array 和 Blob 可自动计算长度，流必须同时提供 size。 */
export type Upload = {
  /** 文件名（含扩展名），不含目录路径。 */
  filename: string
  /** MIME 类型，默认使用 Blob 的类型或 application/octet-stream。 */
  contentType?: string
} & (
  | { data: Uint8Array | Blob }
  | {
      data: ReadableStream<Uint8Array> | Readable
      /** 流的准确字节数，不含 multipart 边界和请求头。 */
      size: number
    }
)
export function multipart(id: string, key: string, media: Upload, form: Values, params: Values) {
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
  const boundary = 'westore-' + randomBytes(18).toString('hex')
  const bytes = data instanceof Uint8Array || data instanceof Blob
  if (
    !bytes &&
    (!(data instanceof Readable || data instanceof ReadableStream) || !('size' in media))
  )
    throw bad()
  const size =
    data instanceof Uint8Array
      ? data.byteLength
      : data instanceof Blob
        ? data.size
        : 'size' in media
          ? media.size
          : NaN
  if (!Number.isSafeInteger(size) || size <= 0 || size > Number.MAX_SAFE_INTEGER - 4096) throw bad()
  const maxMiB =
    id === 'image.upload'
      ? params.resp_type === 0
        ? 2
        : 10
      : id === 'qualification.uploadImage' || id === 'video.uploadPart'
        ? 2
        : id === 'image.uploadV2' && params.scene_type === 170
          ? 10
          : undefined
  if (maxMiB && size > maxMiB * 1024 * 1024) throw bad()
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
  const headers = {
    'Content-Type': 'multipart/form-data; boundary=' + boundary,
    'Content-Length': String(size + prefix.length + suffix.length),
  }
  if (data instanceof Uint8Array || data instanceof Blob) {
    return {
      headers,
      body: () => new Blob([prefix, data instanceof Uint8Array ? Buffer.from(data) : data, suffix]),
    }
  }
  async function* encode(stream: Readable | ReadableStream<Uint8Array>) {
    let sent = 0
    yield prefix
    for await (const chunk of stream) {
      if (!(chunk instanceof Uint8Array) || (sent += chunk.byteLength) > size) throw bad()
      yield chunk
    }
    if (sent !== size) throw bad()
    yield suffix
  }
  return {
    headers,
    body: () =>
      Readable.toWeb(
        Readable.from(encode(data), { objectMode: false }),
      ) as ReadableStream<Uint8Array>,
  }
}
