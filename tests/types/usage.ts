import WeStore, {
  type ProductGetListResponse,
  type PagePromise,
  type APIPromise,
  type ProductGetResponse,
  type OrderGetListParams,
  type TransportRequest,
  type SupplierLogisticsEwaybillCreateOrderParams,
  type LogisticsEwaybillPreCreateOrderParams,
} from 'westore.js'
import { Callback, type EventFor, type ReplyFor } from 'westore.js/callbacks'
const app = new WeStore()
const client = new WeStore({ appId: 'shop', appSecret: 'secret', tokenType: 'stable' })
const accessToken = async () => 'example'
const external = new WeStore({ appId: 'shop', accessToken })
const agent = new WeStore({ appId: 'shop', authorizerAccessToken: accessToken })
const supplier = WeStore.forSupplier({ appId: 'supplier', accessToken })
const league = WeStore.forLeague({ appId: 'league', appSecret: 'secret', tokenType: 'stable' })
const talent = WeStore.forTalent({ appId: 'talent', accessToken })
const wxa = WeStore.forWxa({ appId: 'wxa', accessToken })
type SupplierOrder = SupplierLogisticsEwaybillCreateOrderParams['ec_order_list'][number]
type ShopOrder = LogisticsEwaybillPreCreateOrderParams['ec_order_list'][number]
const direct: SupplierOrder = { ds_order_id: 1, goods_list: [] }
const delegated: ShopOrder = { ewaybill_order_code: 'c', ewaybill_order_appid: 's', goods_list: [] }
void [direct, delegated]
// @ts-expect-error a supplier must choose exactly one order ID
const conflicting: SupplierOrder = { ds_order_id: 1, supply_order_id: 2, goods_list: [] }
// @ts-expect-error a shop cannot reference a supplier order
const incompatible: ShopOrder = { ds_order_id: 1, goods_list: [] }
// @ts-expect-error a delegated waybill requires both identifiers
const incomplete: SupplierOrder = { ewaybill_order_code: 'c', goods_list: [] }
void [conflicting, incompatible, incomplete]
// @ts-expect-error product IDs require the shop AppID
void league.promoter.getProductPromotionLinkInfo({ sharer_openid: 'a', product_id: 1 })
const products: PagePromise<ProductGetListResponse, number | string> = client.product.getList({
  page_size: 30,
})
const product: APIPromise<ProductGetResponse> = app.product.get({ product_id: 'id', data_type: 2 })
const orders: OrderGetListParams = { create_time_range: { start_time: 1, end_time: 90 } }
void product.withResponse().then(({ data }) => data.edit_product?.title)
void products.then((page) => page.next_key)
void client.auth.fetchStableToken()
void client.auth.getToken()
void app.shop.getInfo({ timeout: 100 })
void agent.order.getList(orders)
void external.image.upload({ upload_type: 1, img_url: 'https://example.org/p.png', resp_type: 1 })
void external.image.upload({
  upload_type: 0,
  resp_type: 0,
  width: 1,
  height: 1,
  media: { filename: 'p.png', data: Buffer.alloc(1) },
})
void client.afterSale.getList({ begin_create_time: 1, end_create_time: 2 })
void supplier.supplier.product.getList({ page_size: 5 })
void league.headSupplier.order.get({ order_id: 123n, sku_id: 1 })
void talent.window.getProductList({ page_size: 10, last_buffer: 'next' })
void wxa.wxa.vip.shop.getList()
void client
  .request<{ list: string[] }>({ method: 'POST', path: '/shop/funds/example' })
  .then((result) => result.list)
new WeStore({
  appId: 'app',
  accessToken,
  transport: {
    async send(req) {
      const x: TransportRequest = req
      void x
      return new Response()
    },
  },
})
// @ts-expect-error wrong identity
void client.window.getProductList({ page_size: 1 })
// @ts-expect-error delegated operation is unavailable
void agent.vip.user.getList({})
// @ts-expect-error direct exchange requires appSecret
void external.auth.fetchToken()
// @ts-expect-error no simultaneous credential sources
new WeStore({ appId: 'shop', appSecret: 's', accessToken: 'token' })
// @ts-expect-error both explicit fields must be provided
new WeStore({ appId: 'app' })
// @ts-expect-error stable unavailable
WeStore.forTalent({ appId: 't', appSecret: 'x', tokenType: 'stable' })
// @ts-expect-error protocol spelling
void client.product.get({ productId: 'id' })
// @ts-expect-error must provide time range
void app.order.getList({ page_size: 10 })
// @ts-expect-error timestamps cannot be mixed
void app.afterSale.getList({ begin_create_time: 1, end_update_time: 2 })
// @ts-expect-error pagination modes cannot be mixed
void talent.window.getProductList({ page_size: 1, page_index: 1, last_buffer: 'next' })
// @ts-expect-error upload mode requires bytes and dimensions
void app.image.upload({ upload_type: 0, resp_type: 0, img_url: 'x' })
// @ts-expect-error secret query injection
void client.request({ method: 'GET', path: '/cgi-bin/test', query: { access_token: 'a' } })
// @ts-expect-error not a store path
void client.request({ method: 'GET', path: 'https://example.com' })
const cb = new Callback({ appId: 'a', token: 'token', encodingAESKey: 'A'.repeat(43) })
cb.on('channels_ec_order_pay', (event) => {
  const e: EventFor<'channels_ec_order_pay'> = event
  void e.order_info?.order_id
})
// @ts-expect-error wrong callback role
cb.on('channels_ec_vip_user_info_get', () => ({ info: { is_vip: false } }))
const receiver = new Callback({
  appId: 'wxa',
  role: 'wxa',
  token: 't',
  encodingAESKey: 'A'.repeat(43),
})
const result: ReplyFor<'channels_ec_order_use_vip_discount'> = { result: 1 }
receiver.on('channels_ec_order_use_vip_discount', () => result)
receiver.on('channels_ec_vip_user_info_get', () => ({ info: { is_vip: true, identity: 'id' } }))
// @ts-expect-error membership requires identity
receiver.on('channels_ec_vip_user_info_get', () => ({ info: { is_vip: true } }))
// @ts-expect-error cannot silently acknowledge discount
receiver.on('channels_ec_order_use_vip_discount', () => {})
const directWxa = WeStore.forWxa({ appId: 'w', appSecret: 's' })
void directWxa.auth.fetchToken().then((result) => result.access_token)
// @ts-expect-error wxa does not support stable token issuance
void directWxa.auth.fetchStableToken()
// @ts-expect-error external tokens cannot perform direct exchange
void wxa.auth.fetchToken()
void cb.encrypt({ ok: true }, { nonce: 'nonce' })
void league.promoter.getPromoteProductDetail({
  shop_appid: 's',
  product_id: 1,
  plan_type: 3,
  head_supplier_appid: 'head',
})
// @ts-expect-error agency plans need the head supplier AppID
void league.promoter.getPromoteProductDetail({ shop_appid: 's', product_id: 1, plan_type: 4 })
declare const productBase: Omit<
  import('westore.js').ProductAddParams,
  'deliver_method' | 'deliver_acct_type'
> & { cats_v2: [] }
void client.product.add({ ...productBase, deliver_method: 3, deliver_acct_type: [1] })
// @ts-expect-error delivery method 3 needs an account type
void client.product.add({ ...productBase, deliver_method: 3 })
// @ts-expect-error cross-shop pickup cannot include a shop order number
const mixedShop: ShopOrder = { ...delegated, ec_order_id: 2 }
// @ts-expect-error delegated printing cannot include a supplier order number
const mixedSupplier: SupplierOrder = {
  ...direct,
  ewaybill_order_code: 'code',
  ewaybill_order_appid: 'shop',
}
void [mixedShop, mixedSupplier]
