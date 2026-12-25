import { addAbortListener } from 'node:events'
import { AbortError, TimeoutError } from './errors.js'

/** 单次请求的时限包含取证、重试等待和读取响应。共享取证由最后一个调用方取消。 */
export class Deadline {
  readonly #controller = new AbortController()
  readonly signal = this.#controller.signal
  readonly close: () => void

  constructor(
    private readonly operation: string,
    timeout?: number,
    signal?: AbortSignal,
  ) {
    if (signal?.aborted) this.abort()
    const listener =
      signal && !signal.aborted ? addAbortListener(signal, () => this.abort()) : undefined
    const timer =
      timeout === undefined
        ? undefined
        : setTimeout(() => this.#controller.abort(new TimeoutError(operation)), timeout)
    this.close = () => {
      if (timer !== undefined) clearTimeout(timer)
      listener?.[Symbol.dispose]()
    }
  }

  abort() {
    this.#controller.abort(new AbortError(this.operation))
  }

  wait<T>(promise: Promise<T>): Promise<T> {
    const { signal } = this
    return new Promise<T>((resolve, reject) => {
      const listener = addAbortListener(signal, () => reject(signal.reason))
      promise.then(resolve, reject).finally(() => listener[Symbol.dispose]())
    })
  }
}
