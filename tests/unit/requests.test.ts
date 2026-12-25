import assert from 'node:assert/strict'
import { test } from 'node:test'
import WeStore, {
  AbortError,
  APIError,
  RequestValidationError,
  type RequestOptions,
  type TransportRequest,
} from 'westore.js'

const account = { appId: 'shop', accessToken: 'token' }

test('sync and async diagnostics cannot reject a request or leak unhandled rejections', async () => {
  for (const onRequest of [
    () => {
      throw new Error('sync')
    },
    async () => {
      throw new Error('async')
    },
  ]) {
    let calls = 0
    const client = new WeStore({
      ...account,
      onRequest,
      transport: {
        async send() {
          return Response.json({ errcode: calls++ ? 40014 : 0 })
        },
      },
    })
    await client.shop.getInfo()
    await assert.rejects(client.shop.getInfo(), APIError)
    assert.equal(calls, 2)
  }
  await new Promise<void>((resolve) => setImmediate(resolve))
})

test('nested extensions and custom JSON retain their validated values during authentication', async () => {
  const calls: TransportRequest[] = []
  const client = new WeStore({
    appId: 'shop',
    accessToken: async () => 'token',
    transport: {
      async send(request) {
        calls.push(request)
        return Response.json({})
      },
    },
  })
  const extension = { qty: 10 }
  const custom = client.request({
    method: 'POST',
    path: '/channels/ec/extension',
    body: { entries: [extension] },
  })
  const orders = client.order.getList({
    create_time_range: { start_time: 1, end_time: 2, extension },
  })
  extension.qty = NaN
  await Promise.all([custom, orders])
  assert.deepEqual(calls[0]?.json, { entries: [{ qty: 10 }] })
  assert.deepEqual(calls[1]?.json, {
    create_time_range: { start_time: 1, end_time: 2, extension: { qty: 10 } },
  })
})

test('pagination retains cancellation and limits even if the caller reuses the options object', async () => {
  let calls = 0
  const client = new WeStore({
    ...account,
    transport: {
      async send() {
        calls++
        return Response.json({ product_ids: ['a', 'b'], next_key: 'next' })
      },
    },
  })
  const controller = new AbortController()
  const options: RequestOptions = { signal: controller.signal }
  const iterator = client.product.getList({ page_size: 2 }, options)[Symbol.asyncIterator]()
  delete options.signal
  assert.equal((await iterator.next()).value, 'a')
  controller.abort()
  await assert.rejects(iterator.next(), AbortError)
  assert.equal(calls, 1)
  const other = client.product.getList({ page_size: 2 }, options)[Symbol.asyncIterator]()
  options.timeout = 0
  await other.next()
  await other.next()
  assert.equal((await other.next()).value, 'a')
  await other.return()
  assert.equal(calls, 3)
})

test('custom rule selection accepts canonical decimal strings and identifies bad query fields', async () => {
  const calls: TransportRequest[] = []
  const shop = new WeStore({
    ...account,
    transport: {
      async send(request) {
        calls.push(request)
        return Response.json({})
      },
    },
  })
  const params = {
    method: 'POST',
    path: '/shop/ec/category/getcategoryrule',
    body: { category_id: 1 },
  } as const
  for (const rule_id of [1, '1', 2, '2']) await shop.request({ ...params, query: { rule_id } })
  for (const rule_id of ['01', '2.0', true, 0, ''])
    await assert.rejects(shop.request({ ...params, query: { rule_id } }), {
      name: 'RequestValidationError',
      fields: ['query.rule_id'],
    })
  assert.deepEqual(
    calls.map((call) => call.query.rule_id),
    ['1', '1', '2', '2'],
  )
  await assert.rejects(shop.request({ method: 'GET', path: params.path }), RequestValidationError)
})

test('JSON extensions are read and validated once, including proxied objects', async () => {
  const calls: TransportRequest[] = []
  const client = new WeStore({
    ...account,
    transport: {
      async send(request) {
        calls.push(request)
        return Response.json({})
      },
    },
  })
  let reads = 0
  const values = {
    get count() {
      return ++reads === 1 ? 8 : NaN
    },
  }
  await client.request({ method: 'POST', path: '/channels/ec/extension', body: { values } })
  assert.equal(reads, 1)
  assert.deepEqual(calls[0]?.json, { values: { count: 8 } })

  const extension = new Proxy({ count: 2 }, {})
  await client.order.getList({ create_time_range: { start_time: 1, end_time: 2, extension } })
  assert.deepEqual(calls[1]?.json?.create_time_range, {
    start_time: 1,
    end_time: 2,
    extension: { count: 2 },
  })
})

test('retry after a managed token expires uses a fresh token within the original deadline', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 1000 })
  let issued = 0
  const requests: TransportRequest[] = []
  const client = new WeStore({
    appId: 'shop',
    appSecret: 'test',
    maxRetries: 1,
    transport: {
      async send(request) {
        if (request.path === '/cgi-bin/token')
          return Response.json({ access_token: 'token-' + ++issued, expires_in: 1 })
        requests.push(request)
        if (requests.length === 1) {
          t.mock.timers.tick(1000)
          return new Response('retry', { status: 503 })
        }
        return Response.json({ errcode: 0 })
      },
    },
  })
  await client.shop.getInfo()
  assert.deepEqual(
    requests.map((request) => request.query.access_token),
    ['token-1', 'token-2'],
  )
  assert.equal(requests[0]?.signal, requests[1]?.signal)
})

test('nested invalid JSON and bad request options fail before requesting credentials', async () => {
  let calls = 0
  const client = new WeStore({
    appId: 'shop',
    accessToken() {
      calls++
      return 'token'
    },
  })
  const cycle: Record<string, unknown> = {}
  cycle.self = cycle
  for (const extra of [NaN, cycle, [1, undefined], new Date(), { constructor: 'invalid' }]) {
    const create_time_range = { start_time: 1, end_time: 2, extra }
    await assert.rejects(client.order.getList({ create_time_range } as never), {
      name: 'RequestValidationError',
      fields: ['create_time_range.extra'],
    })
  }
  const options = Object.defineProperty({}, 'timeOut', { value: 500 })
  for (const invalid of [options, { [Symbol()]: 0 }, { signal: {} }])
    await assert.rejects(client.shop.getInfo(invalid as never), RequestValidationError)
  assert.equal(calls, 0)
})
