# westore.js

[![NPM version][npm-image]][npm-url]
[![Node.js CI][ci-image]][ci-url]
[![codecov][cov-image]][cov-url]
[![npm download][download-image]][download-url]

[npm-image]: https://img.shields.io/npm/v/westore.js.svg?style=flat-square
[npm-url]: https://www.npmjs.com/package/westore.js
[ci-image]: https://github.com/iDigimon/westore.js/actions/workflows/ci.yml/badge.svg
[ci-url]: https://github.com/iDigimon/westore.js/actions/workflows/ci.yml
[cov-image]: https://codecov.io/gh/iDigimon/westore.js/branch/main/graph/badge.svg
[cov-url]: https://codecov.io/gh/iDigimon/westore.js
[download-image]: https://img.shields.io/npm/dm/westore.js.svg?style=flat-square
[download-url]: https://www.npmjs.com/package/westore.js

微信小店的 Node.js SDK。你可以在服务端查询商品和订单、更新库存、发货、处理售后，或接收微信发来的加密通知。SDK 会自动为请求添加访问令牌，并提供 TypeScript 类型提示。

[快速开始](#快速开始) · [账号与授权](#账号与授权) · [接口索引](API.md) · [回调事件](API.md#消息回调) · [示例代码](https://github.com/iDigimon/westore.js/tree/main/examples) · [版本记录](CHANGELOG.md)

## 安装

需要 **Node.js 22 或更高版本**，支持 ESM 和 CommonJS。

```sh
npm install westore.js
```

如果项目缺少 Zod，可运行 `npm install zod@4`。也支持 Zod 3.23.0 及以上的 3.x 版本，3.25.0 除外。

## 快速开始

先用小店自己的 AppID 和 AppSecret 查询店铺名称。请把凭据保存在服务端。本地运行时可以写入 `.env`，并将该文件加入 `.gitignore`。

```dotenv
WESTORE_APP_ID=你的小店AppID
WESTORE_APP_SECRET=你的小店AppSecret
```

在同一目录新建 `shop.mjs`，写入以下代码。

```js
import WeStore from 'westore.js'

const client = new WeStore()
const { info } = await client.shop.getInfo()
console.log(info?.nickname)
```

```sh
node --env-file=.env shop.mjs
```

调用成功后，终端会显示店铺名称。同一个小店可以复用 `client`，SDK 会按需获取、缓存和刷新访问令牌。CommonJS 项目用 `const { WeStore } = require('westore.js')` 导入，在异步函数中调用接口。

如果你已有访问令牌，或要替商家调用接口，请看[账号与授权](#账号与授权)。

## 查询商品和订单

以下示例沿用上面的 `client`。方法名使用驼峰写法，参数和返回值保留微信的字段名，例如 `page_size` 和 `product_id`。

### 读取一页商品并查看详情

`product.getList` 返回商品 ID 列表，`page_size` 可设为 1 到 30。需要标题、图片等详情时，再用商品 ID 查询。

```js
const { product_ids = [] } = await client.product.getList({ page_size: 10 })
const firstId = product_ids[0]

if (firstId === undefined) {
  console.log('暂无商品')
} else {
  const { product } = await client.product.get({ product_id: String(firstId) })
  console.log(product?.title)
}
```

默认读取线上商品。查看草稿时，在请求中加上 `data_type: 2`，从响应的 `edit_product` 读取。商品 ID 和订单号可能超出 JavaScript 安全整数范围，传给详情接口时用 `String(id)`，避免转成 `Number` 丢失精度。

### 遍历最近一小时更新的订单

只取一页时用 `await`。要跨页处理订单，把 `getList` 的返回值直接交给 `for await`，每次得到一个订单号。提前 `break` 就不会再请求下一页。

```js
const end = Math.floor(Date.now() / 1000)
const orders = client.order.getList(
  { update_time_range: { start_time: end - 3600, end_time: end }, page_size: 50 },
  { timeout: 5000, signal: AbortSignal.timeout(30_000) },
)

let count = 0
for await (const id of orders) {
  count++
}
console.log('最近一小时更新的订单数', count)
```

- 时间戳以秒为单位。订单查询至少提供 `create_time_range` 或 `update_time_range` 中的一项，每段最多 7 天，每页最多 100 条。
- 示例中每页最多等待 5 秒，整个遍历最多等待 30 秒。需要订单详情时，可在循环中调用 `client.order.get({ order_id: String(id) })`。
- 需要 HTTP 状态时，使用 `const { data, response } = await orders.withResponse()`。它和 `await orders` 共享首次请求，`data` 是第一页，`response.status` 是状态码。

### 其他常用操作

| 任务       | 方法                          | 传参提示                                             |
| ---------- | ----------------------------- | ---------------------------------------------------- |
| 查询库存   | `client.product.stock.get`    | 传入 `product_id` 和 `sku_id`                        |
| 修改库存   | `client.product.stock.update` | 同时指定变更方式 `diff_type` 和数量 `num`            |
| 订单发货   | `client.order.delivery.send`  | 提供 `order_id` 和包裹列表 `delivery_list`           |
| 查询售后单 | `client.afterSale.getList`    | 按创建时间或更新时间二选一，起止时间相隔最多 24 小时 |

在[接口索引](API.md)中可以按业务查找方法、必填参数和分页方式。点击接口名称可查看微信的字段说明。调用时只传接口声明的顶层字段，访问令牌由 SDK 添加。

## 账号与授权

每个客户端对应一个账号。默认的 `new WeStore()` 在创建时读取小店环境变量。手动传入凭据时，请同时传入对应的 `appId`，SDK 不会从环境变量补齐缺失的字段。构造时会拒绝未知选项，避免凭据名拼写错误时误用环境账号。

| 账号       | 创建方式                       | 可用方法示例                |
| ---------- | ------------------------------ | --------------------------- |
| 微信小店   | `new WeStore(options)`         | `order.get`                 |
| 供货商     | `WeStore.forSupplier(options)` | `supplier.product.getList`  |
| 关联小程序 | `WeStore.forWxa(options)`      | `wxa.vip.user.getInfo`      |
| 带货助手   | `WeStore.forTalent(options)`   | `window.getProductList`     |
| 联盟带货   | `WeStore.forLeague(options)`   | `headSupplier.shop.getList` |

`options` 中的 `appId` 填业务账号自己的 AppID，关联小程序要用小程序的凭据。再从下面三种授权方式中选择一种。

| 使用场景           | 配置                               | 谁负责刷新令牌                                      |
| ------------------ | ---------------------------------- | --------------------------------------------------- |
| 自己管理的账号     | `{ appId, appSecret }`             | SDK。小店和联盟带货还可以设置 `tokenType: 'stable'` |
| 已有统一的令牌服务 | `{ appId, accessToken }`           | 你的令牌服务                                        |
| 服务商代商家调用   | `{ appId, authorizerAccessToken }` | 服务商。这里的 `appId` 是被授权账号的 AppID         |

`accessToken` 和 `authorizerAccessToken` 可以是字符串，也可以是返回令牌的无参函数。SDK 每次需要令牌时都会调用该函数，支持异步返回。服务商可在[接口索引](API.md)的「代调用」列查看支持范围，实际权限取决于商家授权。

```ts
import WeStore, { type TokenProvider } from 'westore.js'

export function authorizedShop(appId: string, getToken: TokenProvider) {
  return new WeStore({ appId, authorizerAccessToken: getToken })
}
```

## 上传商品图片

下面的示例上传本地的 `product.png` 并获取图片链接。请把 `width` 和 `height` 改成图片的实际像素尺寸。

```js
import { readFile } from 'node:fs/promises'

const { pic_file } = await client.image.upload({
  upload_type: 0,
  resp_type: 1,
  width: 640,
  height: 480,
  media: { filename: 'product.png', data: await readFile('product.png'), contentType: 'image/png' },
})
console.log(pic_file?.img_url)
```

- 使用网络图片时，设 `upload_type: 1` 并传入 `img_url`，省略 `media`、`width` 和 `height`。
- 需要媒体 ID 时，设 `resp_type: 0` 并读取 `pic_file.media_id`。调用 `client.media.get({ media_id })` 下载文件会得到 `Buffer`。
- `media.data` 支持 `Buffer`、`Uint8Array`、`Blob` 和可读流。使用流时，需同时提供准确的字节数 `media.size`。上传会接管流，失败、超时或取消时释放资源。重试前请新建流。

## 接收订单支付通知

在微信小店配置安全模式的 JSON 回调。使用回调专用的 Token 和 43 位 EncodingAESKey，分别保存为 `WESTORE_CALLBACK_TOKEN` 和 `WESTORE_ENCODING_AES_KEY`。回调 Token 与调用 API 的访问令牌用途不同。

下面的 TypeScript 示例将支付通知交给你的 `saveOnce` 函数。请在该函数中按小店和订单号去重，避免重复处理同一笔支付。

```ts
import { Callback } from 'westore.js/callbacks'

export function paymentReceiver(saveOnce: (appId: string, orderId: string) => Promise<void>) {
  const appId = process.env.WESTORE_APP_ID!
  const receiver = new Callback({
    appId,
    token: process.env.WESTORE_CALLBACK_TOKEN!,
    encodingAESKey: process.env.WESTORE_ENCODING_AES_KEY!,
  })

  receiver.on('channels_ec_order_pay', async (event) => {
    const id = event.order_info?.order_id
    if (id === undefined || id === '') throw new Error('支付通知缺少订单号')
    await saveOnce(appId, String(id))
  })
  return receiver
}
```

在 Web 应用中创建 `const receiver = paymentReceiver(saveOnce)`，将同一个回调地址的两种请求交给它处理。

1. **GET 验证地址**。调用 `receiver.verifyUrl({ signature, timestamp, nonce, echostr })`，将返回的字符串原样写回。
2. **POST 接收通知**。调用 `await receiver.dispatch({ query: { msg_signature, timestamp, nonce }, body })`。查询参数保留原始字符串，`body` 传入未经 JSON 解析的请求正文或原始字节。将返回的 `status`、`headers`、`body` 写回 HTTP 响应。

验签、解密或业务处理失败时，不要返回 `success`。会员状态、初始优惠和核销事件还需要处理器返回业务数据。详见[回调事件与回包类型](API.md#消息回调)和[回调接入示例](https://github.com/iDigimon/westore.js/blob/main/examples/callbacks.ts)。

服务商代收使用平台回调凭据和 XML。请为每个授权账号分别创建接收器，同时提供平台的 `componentAppId`、授权账号的 `appId` 和原始 ID `receiverUsername`。原始 ID 应从可信账号配置中读取。调用 `dispatch` 或 `unwrap` 时另传路由中的 `authorizerAppId`。SDK 会比对路由与配置中的 AppID，并校验解密后的 `ToUserName` 是否等于原始 ID。

注册拼写错误或其他身份的事件名会抛出 `CallbackError`。使用 `receiver.on('*', handler)` 接收没有单独注册的通知，包括未来新增的未知事件。带货助手事件目前仅支持离线解析。

## 错误处理

微信可能在 HTTP 200 的响应中返回非零 `errcode`。这时 SDK 会抛出 `APIError`，可以通过 `operation` 和 `errcode` 定位失败的接口和原因。

```js
import { APIError, RequestValidationError } from 'westore.js'

try {
  const page = await client.product.getList({ page_size: 10 })
  console.log(page.product_ids?.length ?? 0)
} catch (error) {
  if (error instanceof RequestValidationError) {
    console.error('请检查请求字段', error.fields)
  } else if (error instanceof APIError) {
    console.error(error.operation, error.status, error.errcode, error.errmsg)
  } else {
    throw error
  }
}
```

| 遇到的问题                                | 处理建议                                                                        |
| ----------------------------------------- | ------------------------------------------------------------------------------- |
| `ConfigurationError` 或 `PermissionError` | 检查账号、凭据来源以及接口是否允许代调用                                        |
| 令牌错误 40001、40014、42001              | 使用 `appSecret` 时，SDK 清除失效令牌，下次调用会重新获取。外部令牌由提供方刷新 |
| `TimeoutError` 或 `AbortError`            | 前者表示请求超时，后者表示传入的 `signal` 已取消                                |
| `HTTPError` 或 `ConnectionError`          | 检查 HTTP 状态、网关和网络连接                                                  |
| `ResponseValidationError`                 | 检查 `error.fields` 指向的响应字段或分页游标                                    |
| `CallbackError`                           | 查看 `error.code`，定位配置、签名、身份、解密、格式或业务回包问题               |

设置 `onRequest(details)` 可查看操作名、尝试次数、耗时和 HTTP 状态。SDK 不等待异步钩子，钩子失败不会改变请求结果。

默认请求超时为 10 秒，包含获取令牌和读取响应的时间。可在客户端或单次调用中设置 `timeout`（毫秒）和 `maxRetries`（默认 0）。开启重试后，只有部分只读 GET 请求会在临时网络故障或网关错误时重试。重试和等待共用本次调用的时限。分页迭代时，每一页都使用调用时的筛选条件和选项，超时按页计算。

**修改库存或发货超时后，请先查询库存或订单状态，再决定是否重新提交。** SDK 不会自动重试 POST 请求。排查问题时，避免记录密钥、访问令牌、完整请求地址和回调原文。

## 常见问题

### 需要手动获取访问令牌吗？

调用 SDK 方法时无需手动获取。其他服务需要共用令牌时，可以用 `await client.auth.getToken()` 读取当前有效令牌。用 `appSecret` 创建的客户端默认各自缓存令牌，同一进程中的多个客户端可通过 `tokenStore` 共享一个 `MemoryTokenStore`，跨进程可接入自己的 `TokenStore`。

同一进程内共用同一存储实例和同一账号凭据的客户端会合并并发刷新。每个调用独立计时和取消，最后一个等待者退出后，SDK 才会中止取证。缓存写入开始后，即使调用方取消，同一凭据的后续请求也会等到写入结束或各自超时，以免旧值覆盖新令牌。请为远程存储的读写设置超时。跨进程的并发控制需由应用负责。

### 接口索引里找不到需要的方法怎么办？

自研账号可以用 `client.request({ method, path, query, body })` 调用尚未收录的 JSON 接口。`path` 填微信接口的相对路径，查询参数单独放入 `query`，只有 POST 可以传 `body`。服务商代调用仅限已收录且支持代调用的接口。多个方法共用类目规则路径时，传入 `query.rule_id` 区分规则，可用数字 `1`、`2` 或字符串 `'1'`、`'2'`。文件上传和下载请使用专用方法。

### 已有事件处理逻辑，能单独验签和解密吗？

可以。用 `receiver.unwrap({ query, body })` 获取解密后的事件，再交给应用处理。需要自己构造加密回复时，调用 `receiver.encrypt(data, { nonce })`，其中 `nonce` 使用请求中的原始随机串。如果希望 SDK 同时校验业务回复字段，请使用 `dispatch`。
