import { test } from 'node:test'
import assert from 'node:assert/strict'
import { inspect } from 'node:util'
import { setTimeout as wait } from 'node:timers/promises'
import WeStore, {
  APIError,
  AbortError,
  ConfigurationError,
  ConnectionError,
  HTTPError,
  MemoryTokenStore,
  PermissionError,
  RequestValidationError,
  ResponseValidationError,
  TimeoutError,
  type Transport,
  type TransportRequest,
  type TokenStore,
} from 'westore.js'

const secret = { appId: 'shop', appSecret: 'secret' }
const ext = { appId: 'shop', accessToken: 'external' }
const token = (s: string, ttl = 7200) => Response.json({ access_token: s, expires_in: ttl })
const ok = () => Response.json({ errcode: 0 })
test('one shared refresh for 100 calls, isolated keys, direct exchange and stable token', async () => {
  const log: TransportRequest[] = []
  const tokenStore = new MemoryTokenStore()
  const transport: Transport = {
    async send(req) {
      log.push(req)
      return token('token-' + log.length)
    },
  }
  const options = { ...secret, tokenStore, transport }
  const a = new WeStore(options)
  assert.equal(log.length, 0)
  assert.deepEqual(
    await Promise.all(Array.from({ length: 100 }, () => a.auth.getToken())),
    Array(100).fill('token-1'),
  )
  assert.equal(await new WeStore(options).auth.getToken(), 'token-1')
  assert.equal((await a.auth.fetchToken()).access_token, 'token-2')
  assert.equal(await a.auth.getToken(), 'token-1')
  assert.equal(await new WeStore({ ...options, tokenType: 'stable' }).auth.getToken(), 'token-3')
  assert.equal(log[2]?.path, '/cgi-bin/stable_token')
  assert.deepEqual(log[2]?.json, {
    grant_type: 'client_credential',
    appid: 'shop',
    secret: 'secret',
  })
  assert.equal(await WeStore.forSupplier(options).auth.getToken(), 'token-4')
  assert.equal(await WeStore.forWxa(options).auth.getToken(), 'token-5')
  assert.equal(await new WeStore({ ...options, appId: 'other' }).auth.getToken(), 'token-6')
  assert.equal(await new WeStore({ ...options, appSecret: 'other' }).auth.getToken(), 'token-7')
  assert.equal(log.length, 7)
})
test('refresh after short TTL and after failed issuance', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 1000 })
  let issued = 0
  const shop = new WeStore({
    ...secret,
    transport: {
      async send() {
        if (++issued === 1) throw Error('private')
        return token(String(issued), 10)
      },
    },
  })
  await assert.rejects(shop.auth.getToken(), ConnectionError)
  assert.equal(await shop.auth.getToken(), '2')
  t.mock.timers.tick(8999)
  assert.equal(await shop.auth.getToken(), '2')
  t.mock.timers.tick(1)
  assert.equal(await shop.auth.getToken(), '3')
})
test('abort one subscriber without aborting another, cancel pending store', async () => {
  const gate = Promise.withResolvers<void>()
  const controller = new AbortController()
  let count = 0
  const shop = new WeStore({
    ...secret,
    transport: {
      async send() {
        count++
        await gate.promise
        return token('valid')
      },
    },
  })
  const first = shop.auth.getToken({ signal: controller.signal })
  const second = shop.auth.getToken()
  controller.abort()
  await assert.rejects(first, AbortError)
  gate.resolve()
  assert.equal(await second, 'valid')
  assert.equal(count, 1)
  const tokenStore: TokenStore = {
    get: async () => {
      await wait(30)
      return undefined
    },
    set() {},
    deleteIfVersion() {},
  }
  const other = new WeStore({
    ...secret,
    tokenStore,
    timeout: 5,
    transport: {
      async send() {
        count++
        return ok()
      },
    },
  })
  await assert.rejects(other.shop.getInfo(), TimeoutError)
  await wait(35)
  assert.equal(count, 1)
})
test('stale token refusal cannot clear a newer version, no automatic replay', async () => {
  let count = 0,
    reads = 0
  const sent = Promise.withResolvers<void>(),
    release = Promise.withResolvers<void>()
  const shop = new WeStore({
    ...secret,
    maxRetries: 3,
    transport: {
      async send(req) {
        if (req.path === '/cgi-bin/token') return token('v' + ++count)
        if (++reads === 1) {
          sent.resolve()
          await release.promise
        }
        return Response.json({ errcode: '42001' })
      },
    },
  })
  const pending = shop.shop.getInfo()
  await sent.promise
  await assert.rejects(shop.shop.getInfo(), APIError)
  assert.equal(await shop.auth.getToken(), 'v2')
  release.resolve()
  await assert.rejects(pending, APIError)
  assert.equal(await shop.auth.getToken(), 'v2')
  assert.deepEqual([reads, count], [2, 2])
})
test('configuration and permissions protect provider and transport', async () => {
  let count = 0
  const provider = async () => {
    count++
    return 't'
  }
  const shop = new WeStore({ appId: 'app', authorizerAccessToken: provider })
  for (const invalid of [
    { ...secret, accessToken: 'bad' },
    { appId: 'x' },
    { appId: '', appSecret: 'bad' },
    { ...ext, tokenType: 'stable' },
    { ...secret, tokenType: null },
    { ...ext, role: 'talent' },
  ])
    assert.throws(() => new WeStore(invalid as never), ConfigurationError)
  assert.throws(
    () => WeStore.forTalent({ ...secret, tokenType: 'stable' } as never),
    ConfigurationError,
  )
  assert.equal('fetchToken' in shop.auth, false)
  await assert.rejects(
    shop.request({ method: 'POST', path: '/channels/ec/vip/user/info/get' }),
    PermissionError,
  )
  await assert.rejects(
    shop.request({ method: 'POST', path: '/channels/ec/unknown/get' }),
    PermissionError,
  )
  await assert.rejects(
    shop.request({ method: 'POST', path: '/wxa/vip/shop/list/get' }),
    PermissionError,
  )
  assert.equal(count, 0)
  const trouble = new WeStore({
    appId: 'x',
    accessToken: () => {
      throw Error('private')
    },
  })
  await assert.rejects(trouble.auth.getToken(), ConfigurationError)
  const external = new WeStore({
    appId: 'x',
    accessToken: provider,
    transport: {
      async send() {
        return Response.json({ errcode: 40014 })
      },
    },
  })
  await assert.rejects(external.shop.getInfo(), APIError)
  await assert.rejects(external.shop.getInfo(), APIError)
  assert.equal(count, 2)
})
test('known and custom request routing, fixed rules and forbidden fields', async () => {
  const log: TransportRequest[] = []
  const app = new WeStore({
    ...ext,
    transport: {
      async send(req) {
        log.push(req)
        return ok()
      },
    },
  })
  await app.category.getDepositRule({ category_id: 1 })
  await app.category.getDeliveryMethodRule({ category_id: 1 })
  await app.request({
    method: 'POST',
    path: '/shop/ec/category/getcategoryrule',
    query: { rule_id: 2 },
    body: { category_id: 1 },
  })
  assert.deepEqual(
    log.map((r) => r.query.rule_id),
    ['1', '2', '2'],
  )
  await app.request({
    method: 'POST',
    path: '/channels/ec/additional/read',
    query: { foo: '0' },
    body: { foo: false },
  })
  assert.deepEqual(log[3]?.json, { foo: false })
  assert.deepEqual(log[3]?.query, { foo: '0', access_token: 'external' })
  for (const input of [
    { path: '/shop/ec/category/getcategoryrule', body: { category_id: 1 } },
    { path: '/channels/ec/product/get', query: { product_id: '1' } },
    { path: '/channels/ec/unknown', body: { access_token: 'x' } },
    { path: '/channels/ec/unknown', query: { AppSecret: 'x' } },
    { path: '/channels/ec/unknown', body: { a: NaN } },
    ...[
      'https://example.com',
      '//example.com',
      '/cgi-bin/x?a=b',
      '/cgi-bin/../x',
      '/cgi-bin/%2e',
      '/cgi-bin/x#x',
      '/wrong/path',
    ].map((path) => ({ path })),
  ])
    await assert.rejects(app.request({ method: 'POST', ...input } as never), RequestValidationError)
  assert.equal(log.length, 4)
})
test('only transient, explicitly retriable reads may retry, HTTP and business errors stay distinct', async () => {
  let count = 0
  const client = new WeStore({
    ...ext,
    maxRetries: 2,
    transport: {
      async send() {
        count++
        return count % 2 ? new Response('error', { status: 503 }) : ok()
      },
    },
  })
  await client.shop.getInfo()
  assert.equal(count, 2)
  await assert.rejects(client.product.get({ product_id: '1' }), HTTPError)
  assert.equal(count, 3)
  for (const status of [200, 403, 502]) {
    const msg = 'https://example.com/?access_token=fixture-secret-token 13900001111'
    let calls = 0
    const shop = new WeStore({
      ...ext,
      maxRetries: 2,
      transport: {
        async send() {
          calls++
          return Response.json({ errcode: '40001', errmsg: msg }, { status })
        },
      },
    })
    await assert.rejects(shop.shop.getInfo(), (e) => {
      assert(e instanceof APIError)
      assert.equal(e.status, status)
      assert.doesNotMatch(inspect(e) + JSON.stringify(e), /fixture-secret-token|13900001111|https:/)
      return true
    })
    assert.equal(calls, 1)
  }
})
test('two pages and one detail query use a single token, single execution and exact ID', async () => {
  const log: TransportRequest[] = []
  const shop = new WeStore({
    ...secret,
    transport: {
      async send(r) {
        log.push(r)
        if (r.path === '/cgi-bin/token') return token('demo')
        if (r.path.endsWith('list/get'))
          return r.json?.next_key
            ? Response.json({ product_ids: ['2'] })
            : new Response(
                '{"product_ids":[9007199254740993],"next_key":"page2","extension":false}',
                { headers: { 'set-cookie': 'hidden' } },
              )
        return Response.json({ edit_product: { title: '草稿' } })
      },
    },
  })
  const ids = []
  const result = shop.product.getList({ page_size: 1, status: 0 })
  const first = await result
  const { data, response } = await result.withResponse()
  assert.equal(first, data)
  assert.equal(response.headers.has('set-cookie'), false)
  assert.equal(data.extension, false)
  for await (const id of result) ids.push(id)
  assert.deepEqual(ids, ['9007199254740993', '2'])
  assert.equal(
    (await shop.product.get({ product_id: String(ids[0]), data_type: 2 })).edit_product?.title,
    '草稿',
  )
  assert.deepEqual(log[2]?.json, { page_size: 1, status: 0, next_key: 'page2' })
  assert.equal(log.length, 4)
})
test('pagination stops on break and cancellation, rejects missing and cycling cursors', async () => {
  let count = 0
  const shop = new WeStore({
    ...ext,
    transport: {
      async send() {
        count++
        return Response.json({ product_ids: ['a', 'b'], next_key: 'same' })
      },
    },
  })
  for await (const id of shop.product.getList({ page_size: 2 })) {
    assert.equal(id, 'a')
    break
  }
  assert.equal(count, 1)
  await assert.rejects(
    Array.fromAsync(shop.product.getList({ page_size: 1 })),
    ResponseValidationError,
  )
  assert.equal(count, 3)
  const ac = new AbortController()
  const iter = shop.product.getList({ page_size: 2 }, { signal: ac.signal })[Symbol.asyncIterator]()
  await iter.next()
  ac.abort()
  await assert.rejects(iter.next(), AbortError)
  assert.equal(count, 4)
  const broken = new WeStore({
    ...ext,
    transport: {
      async send() {
        return Response.json({ order_id_list: [], has_more: true })
      },
    },
  })
  await assert.rejects(
    Array.fromAsync(broken.order.getList({ create_time_range: { start_time: 1, end_time: 5 } })),
    ResponseValidationError,
  )
})
test('talent window supports last_buffer and explicit page_index separately', async () => {
  const bodies: unknown[] = []
  const c = WeStore.forTalent({
    ...ext,
    transport: {
      async send({ json }) {
        bodies.push(json)
        return Response.json({
          products: [{ product_id: 'a' }],
          last_buffer: bodies.length % 2 ? 'p2' : '',
        })
      },
    },
  })
  await Array.fromAsync(c.window.getProductList({ page_size: 10 }))
  await Array.fromAsync(c.window.getProductList({ page_size: 10, page_index: 1 }))
  assert.deepEqual(bodies, [
    { page_size: 10 },
    { page_size: 10, last_buffer: 'p2' },
    { page_size: 10, page_index: 1 },
    { page_size: 10, page_index: 2 },
  ])
})

test('index pagination rejects a stuck buffer and an empty page promising more items', async () => {
  let calls = 0
  const transport: Transport = {
    async send() {
      calls++
      assert(calls < 4)
      return Response.json({ products: [{}], last_buffer: 'stuck', list: [], continue_flag: true })
    },
  }
  const talent = WeStore.forTalent({ ...ext, transport })
  await assert.rejects(
    Array.fromAsync(talent.window.getProductList({ page_size: 1, page_index: 1 })),
    ResponseValidationError,
  )
  const shop = new WeStore({ ...ext, transport })
  await assert.rejects(
    Array.fromAsync(
      shop.league.promotion.getPlanList({ product_id: 1, page_index: 1, page_size: 1 }),
    ),
    ResponseValidationError,
  )
  assert.equal(calls, 3)
})

test('wxa direct issuance is isolated from the cache and unavailable for external credentials', async () => {
  const requests: TransportRequest[] = []
  const transport: Transport = {
    async send(r) {
      requests.push(r)
      return token('wxa-' + requests.length)
    },
  }
  const client = WeStore.forWxa({ ...secret, transport })
  assert.equal(await client.auth.getToken(), 'wxa-1')
  assert.equal((await client.auth.fetchToken()).access_token, 'wxa-2')
  assert.equal(await client.auth.getToken(), 'wxa-1')
  assert.equal(requests.length, 2)
  for (const request of requests) {
    assert.equal(request.method, 'GET')
    assert.equal(request.path, '/cgi-bin/token')
    assert.deepEqual(request.query, {
      grant_type: 'client_credential',
      appid: secret.appId,
      secret: secret.appSecret,
    })
  }
  assert(!('fetchStableToken' in client.auth))
  assert(!('fetchToken' in WeStore.forWxa(ext).auth))
  assert(!('fetchToken' in WeStore.forWxa({ appId: 'w', authorizerAccessToken: 't' }).auth))
})
test('pagination retains the original nested filter when the caller mutates the input', async () => {
  const filters: unknown[] = []
  const client = new WeStore({
    ...ext,
    transport: {
      async send({ json }) {
        filters.push(json?.create_time_range)
        return Response.json({
          order_id_list: ['1'],
          next_key: 'two',
          has_more: filters.length === 1,
        })
      },
    },
  })
  const range = { start_time: 1, end_time: 60 }
  const result = client.order.getList({ create_time_range: range })
  range.start_time = 42
  await Array.fromAsync(result)
  assert.deepEqual(filters, [
    { start_time: 1, end_time: 60 },
    { start_time: 1, end_time: 60 },
  ])
})
