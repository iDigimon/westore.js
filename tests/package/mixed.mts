import WeStore, * as sdk from 'westore.js'
import type { Callback } from 'westore.js/callbacks'
import type * as cjs from 'westore.js' with { 'resolution-mode': 'require' }
import type * as callbacks from 'westore.js/callbacks' with { 'resolution-mode': 'require' }

declare const required: cjs.WeStore<'secret'>
declare const receiver: callbacks.Callback
const imported: sdk.WeStore<'secret'> = required
const other: cjs.WeStore<'secret'> = new WeStore()
const call: sdk.APIPromise<sdk.ShopGetInfoResponse> = other.shop.getInfo()
const page: cjs.PagePromise<cjs.ProductGetListResponse, string | number> = imported.product.getList(
  { page_size: 1 },
)
const cache: cjs.MemoryTokenStore = new sdk.MemoryTokenStore()
const handler: Callback = receiver
const back: callbacks.Callback = handler
void [call, page, cache, back]
