import { setTimeout as sleep } from 'node:timers/promises'
import type { WithResponse } from '../core/api-promise.js'
import { ConnectionError, HTTPError, WeStoreError } from '../core/errors.js'
import type { Operation } from '../core/operation.js'
import { decode, metadata } from './decode.js'
import type { Transport, TransportRequest } from './requests.js'

export interface RequestDetails {
  operation: string
  attempt: number
  durationMs: number
  status?: number
}

type Observer = (details: RequestDetails) => void

// 钩子不占用请求时限，同步异常和异步拒绝都不能改变请求结果。
async function notify(observer: Observer, details: RequestDetails) {
  try {
    await observer(details)
  } catch {
    // 诊断失败不向调用端暴露原始错误。
  }
}

function transient(error: WeStoreError) {
  return (
    error instanceof ConnectionError ||
    (error instanceof HTTPError && [502, 503, 504].includes(error.status))
  )
}

/** 一次业务调用复用同一时限。仅契约明确允许的 GET 可重试。 */
export async function send(
  transport: Transport,
  operation: Operation,
  prepare: () => Promise<TransportRequest>,
  signal: AbortSignal,
  maxRetries: number,
  observer?: Observer,
): Promise<WithResponse<unknown>> {
  const retries = operation.retry && operation.method === 'GET' ? maxRetries : 0
  for (let attempt = 0; ; attempt++) {
    signal.throwIfAborted()
    // 凭据、校验与构造失败不属于传输故障，不触发重试或发送诊断。
    const request = await prepare()
    signal.throwIfAborted()
    const start = performance.now()
    let status: number | undefined
    try {
      const response = await transport.send(request)
      status = response.status
      const data = await decode(operation, response, signal)
      return { data, response: metadata(response) }
    } catch (cause) {
      signal.throwIfAborted()
      const error =
        cause instanceof WeStoreError
          ? cause
          : new ConnectionError(operation.name, 'Network request failed')
      if (attempt >= retries || !transient(error)) throw error
    } finally {
      if (observer)
        void notify(observer, {
          operation: operation.name,
          attempt: attempt + 1,
          durationMs: performance.now() - start,
          ...(status === undefined ? {} : { status }),
        })
    }
    await sleep(Math.random() * Math.min(5000, 200 * 2 ** attempt), undefined, { signal })
  }
}
