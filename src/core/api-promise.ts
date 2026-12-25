/** 同一次请求的 HTTP 元数据，不包含请求地址。 */
export interface ResponseInfo {
  /** HTTP 状态码。 */
  readonly status: number
  /** 筛选后的响应头，包括文件类型、长度、字节范围等。 */
  readonly headers: Headers
}
/** 业务数据和对应的 HTTP 元数据。 */
export interface WithResponse<T> {
  /** 与直接 await 得到的业务数据相同。 */
  data: T
  /** 状态码和筛选后的响应头。 */
  response: ResponseInfo
}

/** 直接 await 取得业务数据，也可以通过 withResponse() 同时获取响应信息。 */
export class APIPromise<T> extends Promise<T> {
  readonly #result: Promise<WithResponse<T>>
  static override get [Symbol.species]() {
    return Promise
  }
  constructor(result: Promise<WithResponse<T>>) {
    super((resolve, reject) => {
      result.then(({ data }) => resolve(data), reject)
    })
    this.#result = result
  }
  /** 同时读取业务数据和 HTTP 元数据，复用原请求。 */
  withResponse(): Promise<WithResponse<T>> {
    // Consume the data promise too so a rejected metadata-only call has one rejection.
    return this.then(() => this.#result)
  }
}

/** 直接 await 读取当前页，使用 for await 逐项读取并按需请求下一页。 */
export class PagePromise<Page, Item> extends APIPromise<Page> implements AsyncIterable<Item> {
  readonly #iterate: (page: Page) => AsyncGenerator<Item>
  constructor(first: Promise<WithResponse<Page>>, iterate: (page: Page) => AsyncGenerator<Item>) {
    super(first)
    this.#iterate = iterate
  }
  async *[Symbol.asyncIterator](): AsyncGenerator<Item, void, unknown> {
    yield* this.#iterate(await this)
  }
}
