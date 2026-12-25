import { AbortError, TimeoutError } from './errors.js'

/** Deadlines include waiting for shared work, backoff and the response body. */
export class Deadline {
  readonly signal: AbortSignal
  readonly #timer: ReturnType<typeof setTimeout>
  constructor(operation: string, timeout: number, signal?: AbortSignal) {
    const controller = new AbortController()
    const abort = () => controller.abort(new AbortError(operation))
    if (signal?.aborted) abort()
    else signal?.addEventListener('abort', abort, { once: true })
    this.signal = controller.signal
    this.#timer = setTimeout(() => controller.abort(new TimeoutError(operation)), timeout)
    this.close = () => {
      clearTimeout(this.#timer)
      signal?.removeEventListener('abort', abort)
    }
  }
  close: () => void
  wait<T>(promise: Promise<T>): Promise<T> {
    const signal = this.signal
    return new Promise<T>((resolve, reject) => {
      const abort = () => reject(signal.reason)
      if (signal.aborted) abort()
      else signal.addEventListener('abort', abort, { once: true })
      promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', abort))
    })
  }
}
