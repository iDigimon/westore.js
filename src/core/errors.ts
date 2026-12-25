/** SDK 错误基类。通过 operation 定位操作，不保留原始请求和响应正文。 */
export class WeStoreError extends Error {
  constructor(
    readonly operation: string,
    message: string,
  ) {
    super(message)
    this.name = new.target.name
  }
}
/** 客户端配置、凭据或缓存不可用。 */
export class ConfigurationError extends WeStoreError {}
/** 当前客户端身份无法执行该操作。 */
export class PermissionError extends WeStoreError {}
/** 请求参数无效，fields 列出相关字段路径。 */
export class RequestValidationError extends WeStoreError {
  constructor(
    operation: string,
    readonly fields: readonly string[],
  ) {
    super(operation, 'Invalid input for ' + operation + ' (' + fields.join(', ') + ')')
  }
}
/** 响应格式、大小或字段未通过校验。 */
export class ResponseValidationError extends WeStoreError {
  constructor(
    operation: string,
    readonly fields: readonly string[] = [],
  ) {
    super(
      operation,
      'Unexpected response for ' +
        operation +
        (fields.length ? ' (' + fields.join(', ') + ')' : ''),
    )
  }
}
/** 传输层连接或读取失败。 */
export class ConnectionError extends WeStoreError {}
/** 超过调用的总超时。写操作超时后请先核实业务结果。 */
export class TimeoutError extends WeStoreError {
  constructor(operation: string) {
    super(operation, 'Request deadline exceeded')
  }
}
/** 调用方通过 AbortSignal 取消了请求。 */
export class AbortError extends WeStoreError {
  constructor(operation: string) {
    super(operation, 'Request cancelled')
  }
}
/** HTTP 层错误，status 为响应状态码。 */
export class HTTPError extends WeStoreError {
  constructor(
    operation: string,
    readonly status: number,
  ) {
    super(operation, 'HTTP ' + status + ' for ' + operation)
  }
}
/** 微信小店返回非零 errcode，HTTP 状态码仍可能为 200。 */
export class APIError extends WeStoreError {
  /** 过滤敏感信息后的错误摘要。 */
  readonly errmsg: string
  constructor(
    operation: string,
    readonly status: number,
    readonly errcode: number,
    message: unknown,
  ) {
    super(operation, 'WeStore error ' + errcode + ' for ' + operation)
    // WeStore may echo a credential, an IP, a phone number or a URL in the error detail.
    const summary = typeof message === 'string' ? message.split(/[,，:：;[\n]/, 1)[0]?.trim() : ''
    this.errmsg =
      summary &&
      /^(invalid (access_token|credential|userid|media_id)|access_token expired|api unauthorized|denied|system busy|forbidden|no permission|ok)$/i.test(
        summary,
      )
        ? summary
        : 'WeStore rejected the request'
  }
}
/** 回调验证或处理失败，code 标明失败环节。 */
export class CallbackError extends WeStoreError {
  constructor(readonly code: 'config' | 'signature' | 'identity' | 'decrypt' | 'format' | 'reply') {
    super('callback', 'Callback ' + code + ' error')
  }
}
