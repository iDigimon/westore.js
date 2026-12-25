import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import WeStore, {
  RequestValidationError,
  ResponseValidationError,
  type Transport,
  type TransportRequest,
} from 'westore.js'
const sample = (id: string) => {
  const route = readFileSync('tests/fixtures/routes.jsonl', 'utf8')
    .trim()
    .split('\n')
    .map((r) => JSON.parse(r))
    .find((r) => r.id === id)
  assert(route, id)
  return route.input
}
const auth = { appId: 'shop', accessToken: 'token' }
const boundary = { start_time: 1, end_time: 7 * 86400 + 1 }

test('invalid fields, time ranges and attachments are rejected before auth', async () => {
  let tokens = 0,
    calls = 0
  const opts = {
    appId: 'a',
    accessToken: () => {
      tokens++
      return 't'
    },
    transport: {
      async send() {
        calls++
        return Response.json({})
      },
    },
  }
  const c = new WeStore(opts)
  const talent = WeStore.forTalent(opts)
  const league = WeStore.forLeague(opts)
  const supplier = WeStore.forSupplier(opts)
  const media = { filename: 'x.png', data: Buffer.alloc(8) }
  const base = sample('shop:channels.product.product.add')
  const gift = sample('shop:channels.product.gift.add')
  const invalid = [
    () => c.product.get({ product_id: '' }),
    () => c.product.get({ product_id: '1', access_token: 'override' } as never),
    () => c.product.get({ product_id: '1', data_type: 0 } as never),
    () => c.product.getList({ page_size: 0 }),
    () => c.product.gift.getList({ page_size: 31 }),
    () => c.product.getRestrictedInfo({ product_ids: [Number.MAX_SAFE_INTEGER + 1] }),
    () => c.product.add({ ...base, cats_v2: [] }),
    () => c.product.add({ ...base, deliver_method: 3 }),
    () => c.product.add({ ...base, skus: [] }),
    () => c.product.gift.add({ ...gift, skus: [...gift.skus, ...gift.skus] }),
    () => c.order.getList({} as never),
    () => c.order.getList({ create_time_range: { ...boundary, start_time: 0 } }),
    () => c.order.getList({ create_time_range: boundary, page_size: 101 }),
    () => c.order.getList({ update_time_range: { start_time: 2, end_time: 1 } }),
    () => c.order.getList({ create_time_range: { start_time: 1 } } as never),
    () => c.order.delivery.send({ order_id: '1', delivery_list: [] }),
    () => c.afterSale.getList({ begin_create_time: 0, end_create_time: 86401 }),
    () =>
      c.afterSale.getList({
        begin_create_time: 0,
        end_create_time: 1,
        begin_update_time: 0,
        end_update_time: 1,
      } as never),
    () => c.afterSale.getList({ begin_update_time: 1 } as never),
    () => c.image.upload({ upload_type: 0, resp_type: 1, media } as never),
    () =>
      c.image.upload({
        upload_type: 1,
        resp_type: 1,
        img_url: 'https://example.org',
        media,
      } as never),
    () =>
      c.image.upload({
        upload_type: 0,
        resp_type: 0,
        width: 1,
        height: 1,
        media: { ...media, data: Buffer.alloc(2 * 1024 * 1024 + 1) },
      }),
    () => c.video.uploadPart({ video_upload_key: 'x', partnum: 10001, media }),
    () => c.shop.getInfo({ access_token: 'test' } as never),
    () => talent.window.getProductList({ page_size: 501 }),
    () => talent.window.getProductList({ page_size: 1, page_index: 0 }),
    () => talent.window.getProductList({ page_size: 1, page_index: 1, last_buffer: 'x' } as never),
    () => talent.commission.getOrderList({ page_size: 1, create_time_gt: 3, create_time_lt: 2 }),
    () => league.headSupplier.window.getAuth({ openid: 'a', finder_id: 'b' } as never),
    () =>
      league.promoter.getProductPromotionLinkInfo({ sharer_openid: 'a', product_id: 1 } as never),
    () => supplier.supplier.product.getList({ page_size: 31 }),
  ]
  for (const fn of invalid) await assert.rejects(fn(), RequestValidationError, fn.toString())
  assert.equal(tokens, 0)
  assert.equal(calls, 0)
})
test('time boundary values, optional fields, stock zeros and nested request extensions survive', async () => {
  const log: TransportRequest[] = []
  const shop = new WeStore({
    ...auth,
    transport: {
      async send(req) {
        log.push(req)
        return Response.json({ errcode: '0', extension: false })
      },
    },
  })
  const page = await shop.order.getList({
    create_time_range: { ...boundary, extra: false },
    page_size: 100,
  })
  assert.equal(page.extension, false)
  assert.deepEqual(log[0]?.json?.create_time_range, { ...boundary, extra: false })
  await shop.afterSale.getList({ begin_update_time: 0, end_update_time: 86400 })
  await shop.product.stock.update({ product_id: '1', sku_id: '1', diff_type: 3, num: 0 })
  assert.equal(log[2]?.json?.num, 0)
  await shop.product.getList({ page_size: 1, status: undefined } as never)
  assert.deepEqual(log[3]?.json, { page_size: 1 })
})
test('supplier, shop and delegated waybills have different order requirements', async () => {
  let count = 0
  const transport: Transport = {
    async send() {
      count++
      return Response.json({})
    },
  }
  const shop = new WeStore({ ...auth, transport })
  const supplier = WeStore.forSupplier({ ...auth, transport })
  for (const method of ['preCreateOrder', 'createOrder'] as const) {
    const key =
      'channels.logistics.ewaybill.ewaybill.' +
      (method === 'createOrder' ? 'create_order' : 'pre_create_order')
    const input = sample('supplier:' + key)
    const item = input.ec_order_list[0]
    item.ds_order_id = 1
    item.supply_order_id = 2
    await assert.rejects(supplier.logistics.ewaybill[method](input), RequestValidationError)
    delete item.supply_order_id
    await supplier.logistics.ewaybill[method](input)
    delete item.ds_order_id
    await assert.rejects(supplier.logistics.ewaybill[method](input), RequestValidationError)
    item.ewaybill_order_code = 'code'
    await assert.rejects(supplier.logistics.ewaybill[method](input), RequestValidationError)
    item.ewaybill_order_appid = 'shop'
    await supplier.logistics.ewaybill[method](input)
    item.ds_order_id = 1
    await assert.rejects(supplier.logistics.ewaybill[method](input), RequestValidationError)
    const self = sample('shop:' + key)
    await assert.rejects(supplier.logistics.ewaybill[method](self), RequestValidationError)
    await shop.logistics.ewaybill[method](self)
    const own = self.ec_order_list[0]
    own.ewaybill_order_appid = 'shop'
    own.ewaybill_order_code = 'code'
    await assert.rejects(shop.logistics.ewaybill[method](self), RequestValidationError)
    delete own.ewaybill_order_code
    delete own.ewaybill_order_appid
    self.ec_order_list[0].ds_order_id = 1
    await assert.rejects(shop.logistics.ewaybill[method](self), RequestValidationError)
  }
  assert.equal(count, 6)
})
test('documented response variants preserve wire types, including logistics and optional fields', async () => {
  const replies = [
    { address_detail: { send_addr: 0, default_send: 1 } },
    { list: [{ promotion_plan_id: null, promotion_plan_type: null }], continue_flag: false },
    { finder_list: [{ data: { pay_gmv: '1', pay_uv: '123' } }] },
    {
      supply_order: {
        supply_order_detail: { product_infos: [{ logistics_service: { quality_express: 3 } }] },
      },
    },
    { subscribe_info_list: [{}], has_more: 'false', next_key: 'last' },
    { product: { skus: [{ stock_num: { invalid: 1 } }] } },
  ]
  const opts = {
    ...auth,
    transport: {
      async send() {
        return Response.json(replies.shift())
      },
    },
  }
  const shop = new WeStore(opts)
  assert.equal(
    (await shop.merchant.address.get({ address_id: 'a' })).address_detail?.default_send,
    1,
  )
  assert.equal(
    (await shop.league.promotion.getPlanList({ product_id: 1, page_index: 1, page_size: 1 }))
      .list?.[0]?.promotion_plan_id,
    null,
  )
  assert.equal(
    (await shop.compass.finder.getList({ ds: 'sample' })).finder_list?.[0]?.data?.pay_gmv,
    '1',
  )
  const supply = await shop.order.supplyOrder.get({ supply_order_id: 's' })
  assert.equal(
    supply.supply_order?.supply_order_detail?.product_infos?.[0]?.logistics_service
      ?.quality_express,
    3,
  )
  assert.equal(
    (
      await Array.fromAsync(
        WeStore.forLeague(opts).headSupplier.product.getSubscribe({ page_size: 1 }),
      )
    ).length,
    1,
  )
  await assert.rejects(shop.product.get({ product_id: '1' }), ResponseValidationError)
})
test('a timed out delivery is sent once, regardless of retry settings', async () => {
  let delivered = 0
  const app = new WeStore({
    ...auth,
    maxRetries: 3,
    transport: {
      async send() {
        delivered++
        return new Promise<Response>(() => {})
      },
    },
  })
  await assert.rejects(
    app.order.delivery.send(sample('shop:channels.order.delivery.send'), { timeout: 15 }),
    { name: 'TimeoutError' },
  )
  assert.equal(delivered, 1)
})

test('freight templates without a free shipping rule and documented page limits', async () => {
  let requests = 0
  const shop = new WeStore({
    ...auth,
    transport: {
      async send() {
        requests++
        return Response.json({})
      },
    },
  })
  const add = sample('shop:channels.merchant.merchant.add_freight_template')
  const update = sample('shop:channels.merchant.merchant.update_freight_template')
  delete add.freight_template.all_condition_free_detail
  delete update.freight_template.all_condition_free_detail
  await shop.merchant.addFreightTemplate(add)
  await shop.merchant.updateFreightTemplate(update)
  await shop.league.item.getList({ page_size: 100, page_index: 50 })
  await assert.rejects(
    shop.league.item.getList({ page_size: 100, page_index: 51 }),
    RequestValidationError,
  )
  await assert.rejects(shop.league.item.getList({ page_size: 101 }), RequestValidationError)
  await assert.rejects(
    shop.league.promotion.getPlanList({ product_id: 1, page_size: 21, page_index: 1 }),
    RequestValidationError,
  )
  assert.equal(requests, 3)
})

test('product delivery and agency plan conditions run before the token provider', async () => {
  let count = 0
  const options = {
    appId: 's',
    accessToken: () => {
      count++
      return 'x'
    },
    transport: {
      async send() {
        return Response.json({})
      },
    },
  }
  const client = new WeStore(options)
  const promoter = WeStore.forLeague(options).promoter
  const add = sample('shop:channels.product.product.add')
  for (const deliver_acct_type of [[], [0], [5]])
    await assert.rejects(
      client.product.add({ ...add, deliver_method: 3, deliver_acct_type }),
      RequestValidationError,
    )
  await assert.rejects(
    promoter.getPromoteProductDetail({ shop_appid: 's', product_id: 1, plan_type: 3 } as never),
    RequestValidationError,
  )
  assert.equal(count, 0)
  await client.product.add({ ...add, deliver_method: 3, deliver_acct_type: [1, 2] })
  await promoter.getPromoteProductDetail({
    shop_appid: 's',
    product_id: 1,
    plan_type: 4,
    head_supplier_appid: 'h',
  })
  assert.equal(count, 2)
})

test('draft products, gift arrays and head supplier information retain structured fields', async () => {
  const replies = [
    { edit_product: { title: 'draft', skus: [{ sku_id: 123 }] } },
    { edit_product: { cats_v2: [{ cat_id: '1' }], attrs: [{}], skus: [{ sku_id: '1' }] } },
    { product: { head_supplier_info: { head_supplier_appid: 'a', name: 'example' } } },
    { order_risk_info: [{ risk_msg: 'risk' }] },
  ]
  const opts = {
    ...auth,
    transport: {
      async send() {
        return Response.json(replies.shift())
      },
    },
  }
  const client = new WeStore(opts)
  const p = await client.product.get({ product_id: '1', data_type: 2 })
  assert.equal(p.edit_product?.skus?.[0]?.sku_id, 123)
  const gift = await client.product.gift.get({ product_id: '2', data_type: 2 })
  const skus = gift.edit_product?.skus
  assert(Array.isArray(skus))
  assert.equal(skus[0]?.sku_id, '1')
  const promo = await WeStore.forLeague(opts).promoter.getPromoteProductDetail({
    plan_type: 1,
    shop_appid: 'a',
    product_id: 1,
  })
  assert.equal(promo.product?.head_supplier_info?.name, 'example')
  const input = sample('supplier:channels.logistics.ewaybill.ewaybill.create_order')
  input.receiver = {
    name: 'n',
    mobile: 'm',
    province: 'p',
    city: 'c',
    county: 'county',
    address: 'address',
  }
  const result = await WeStore.forSupplier(opts).logistics.ewaybill.createOrder(input)
  assert.equal(result.order_risk_info?.[0]?.risk_msg, 'risk')
})
