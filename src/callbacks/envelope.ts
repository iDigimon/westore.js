import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto'
import { CallbackError } from '../core/errors.js'
import { maxBody, raw } from './codec.js'

/** 回调 URL 的查询参数，每个字段只解码一次。 */
export interface CallbackQuery {
  /** 原始时间戳字符串。 */
  timestamp: string
  /** 随机串。 */
  nonce: string
  /** 微信小店提供的消息签名。 */
  msg_signature: string
}
export type VerificationQuery = Omit<CallbackQuery, 'msg_signature'> & {
  signature: string
  echostr: string
}

// 按微信安全模式的 32 字节填充规则处理报文。
export class Envelope {
  readonly #token: string
  readonly #key: Buffer
  constructor(token: string, key: string) {
    if (
      typeof token !== 'string' ||
      !token.trim() ||
      typeof key !== 'string' ||
      !/^[A-Za-z0-9+/]{43}$/.test(key)
    )
      throw new CallbackError('config')
    this.#token = token
    this.#key = Buffer.from(key + '=', 'base64')
  }
  #signature(timestamp: string, nonce: string, encoded: string) {
    if (
      typeof timestamp !== 'string' ||
      !/^\d{1,20}$/.test(timestamp) ||
      !nonce ||
      typeof nonce !== 'string' ||
      nonce.length > 1024 ||
      !encoded ||
      typeof encoded !== 'string' ||
      encoded.length > maxBody
    )
      throw new CallbackError('format')
    return createHash('sha1')
      .update([this.#token, timestamp, nonce, encoded].sort().join(''))
      .digest()
  }
  verifyUrl({ signature, timestamp, nonce, echostr }: VerificationQuery) {
    if (
      typeof signature !== 'string' ||
      !/^[a-f0-9]{40}$/.test(signature) ||
      typeof timestamp !== 'string' ||
      !/^\d{1,20}$/.test(timestamp) ||
      typeof nonce !== 'string' ||
      !nonce ||
      nonce.length > 1024 ||
      typeof echostr !== 'string'
    )
      throw new CallbackError('signature')
    const expected = createHash('sha1')
      .update([this.#token, timestamp, nonce].sort().join(''))
      .digest()
    if (!timingSafeEqual(expected, Buffer.from(signature, 'hex')))
      throw new CallbackError('signature')
    return echostr
  }
  open({ msg_signature, timestamp, nonce }: CallbackQuery, encoded: string, receiver: string) {
    const signature = this.#signature(timestamp, nonce, encoded)
    if (
      typeof msg_signature !== 'string' ||
      !/^[a-f0-9]{40}$/.test(msg_signature) ||
      !timingSafeEqual(signature, Buffer.from(msg_signature, 'hex'))
    )
      throw new CallbackError('signature')
    const bytes = Buffer.from(encoded, 'base64')
    if (!bytes.length || bytes.length % 32 || bytes.toString('base64') !== encoded)
      throw new CallbackError('decrypt')
    const decipher = createDecipheriv(
      'aes-256-cbc',
      this.#key,
      this.#key.subarray(0, 16),
    ).setAutoPadding(false)
    const frame = Buffer.concat([decipher.update(bytes), decipher.final()])
    const padding = frame.at(-1)!
    if (
      padding < 1 ||
      padding > 32 ||
      !timingSafeEqual(frame.subarray(-padding), Buffer.alloc(padding, padding))
    )
      throw new CallbackError('decrypt')
    const end = 20 + frame.readUInt32BE(16)
    if (end <= 20 || end > frame.length - padding) throw new CallbackError('decrypt')
    if (!frame.subarray(end, -padding).equals(Buffer.from(receiver)))
      throw new CallbackError('identity')
    return Buffer.from(frame.subarray(20, end))
  }
  seal(
    content: string | Uint8Array,
    receiver: string,
    Nonce: string,
    stamp = String(Math.floor(Date.now() / 1000)),
  ) {
    const body = raw(content)
    const size = Buffer.alloc(4)
    size.writeUInt32BE(body.length)
    const frame = Buffer.concat([randomBytes(16), size, body, Buffer.from(receiver)])
    const padding = 32 - (frame.length % 32)
    const cipher = createCipheriv(
      'aes-256-cbc',
      this.#key,
      this.#key.subarray(0, 16),
    ).setAutoPadding(false)
    const Encrypt = Buffer.concat([
      cipher.update(frame),
      cipher.update(Buffer.alloc(padding, padding)),
      cipher.final(),
    ]).toString('base64')
    // Keep the exact signed timestamp when it cannot round-trip as a number.
    const n = Number(stamp)
    return {
      Encrypt,
      TimeStamp: Number.isSafeInteger(n) && String(n) === stamp ? n : stamp,
      Nonce,
      MsgSignature: this.#signature(stamp, Nonce, Encrypt).toString('hex'),
    }
  }
}
