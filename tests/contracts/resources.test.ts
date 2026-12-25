import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { RequestsTransport } from '../../src/transport/requests.js'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import WeStore, {
  APIError,
  APIPromise,
  PagePromise,
  PermissionError,
  type TransportRequest,
  type Role,
  type Transport,
  type TokenProvider,
} from 'westore.js'
interface Fixture {
  id: string
  role: Role
  name: string
  method: string
  path: string
  delegated: boolean
  rule: number | null
}
type Values = Record<string, unknown>
type Route = { id: string; input: Values; query: Values; body: Values; result: Values }
function read<T>(file: string): T[] {
  return readFileSync('tests/fixtures/' + file + '.jsonl', 'utf8')
    .trim()
    .split('\n')
    .map((s) => JSON.parse(s))
}
const contracts = read<Fixture>('contracts')
const samples = new Map(read<Route>('routes').map((x) => [x.id, x]))
const api = (
  role: Role,
  transport: Transport,
  source:
    | { appSecret: string }
    | { accessToken: TokenProvider }
    | { authorizerAccessToken: TokenProvider },
) => {
  const o = { appId: 'example', transport, ...source, maxRetries: 1 }
  switch (role) {
    case 'shop':
      return new WeStore(o)
    case 'supplier':
      return WeStore.forSupplier(o)
    case 'league':
      return WeStore.forLeague(o)
    case 'talent':
      return WeStore.forTalent(o)
    case 'wxa':
      return WeStore.forWxa(o)
  }
}
function find(root: object, name: string) {
  return name
    .split('.')
    .reduce<unknown>((v, k) => (v ? Reflect.get(v as object, k) : undefined), root) as
    ((p?: Values) => APIPromise<unknown>) | undefined
}
test('identity inventory', () => {
  assert.equal(contracts.length, 477)
  assert.equal(samples.size, 477)
  assert.equal(new Set(contracts.map((x) => x.name)).size, 412)
  assert.equal(new Set(contracts.map((x) => x.path)).size, 411)
  assert.equal(contracts.filter((x) => x.delegated).length, 371)
})
for (const c of contracts)
  test(c.id, async () => {
    const r = samples.get(c.id)!
    const logged: TransportRequest[] = []
    const binary = c.path.endsWith('/basics/media/get')
    const secret = ['/cgi-bin/token', '/cgi-bin/stable_token', '/cgi-bin/clear_quota/v2'].includes(
      c.path,
    )
    let denied = false
    const transport: Transport = {
      async send(req) {
        logged.push(req)
        return denied
          ? Response.json({ errcode: 48001, errmsg: 'denied' })
          : binary
            ? new Response('media')
            : Response.json(r.result)
      },
    }
    const input = { ...r.input }
    const file = Object.keys(input).find((k) => input[k] === '@file')
    if (file) input[file] = { filename: 'file.png', data: Buffer.from('upload-test') }
    function invoke(client: object) {
      const fn = find(client, c.name)
      assert(fn, c.name)
      const call = fn(input)
      assert(call instanceof APIPromise)
      return call
    }
    async function success(client: object) {
      const before = logged.length
      const call = invoke(client)
      const { data, response } = await call.withResponse()
      assert.equal(response.status, 200)
      assert.equal(data, await call)
      assert.equal(logged.length, before + 1)
      const sent = logged.at(-1)!
      assert.equal(sent.method, c.method)
      assert.equal(sent.path, c.path)
      const query = { ...r.query, ...(secret ? {} : { access_token: 'demo-token' }) }
      assert.deepEqual(
        sent.query,
        Object.fromEntries(Object.entries(query).map(([k, v]) => [k, String(v)])),
      )
      if (file) {
        const form = await new Response(sent.data, { headers: sent.headers }).formData()
        for (const [k, v] of Object.entries(r.body)) {
          const field = form.get(k)
          if (k === file) {
            assert(field instanceof Blob)
            assert.equal(await field.text(), 'upload-test')
          } else assert.equal(field, String(v))
        }
      } else assert.deepEqual(sent.json, c.method === 'POST' ? r.body : undefined)
      assert.deepEqual(data, binary ? Buffer.from('media') : r.result)
    }
    const client = api(
      c.role,
      transport,
      secret ? { appSecret: 'demo-secret' } : { accessToken: 'demo-token' },
    )
    await success(client)
    denied = true
    await assert.rejects(invoke(client), (e) => e instanceof APIError && e.errcode === 48001)
    assert.equal(logged.length, 2)
    denied = false
    let tokenCalls = 0
    const delegate = api(c.role, transport, {
      authorizerAccessToken: async () => {
        tokenCalls++
        return 'demo-token'
      },
    })
    if (c.delegated) {
      await success(delegate)
      assert.equal(tokenCalls, 1)
    } else {
      assert.equal(find(delegate, c.name), undefined)
      await assert.rejects(
        delegate.request({ method: c.method, path: c.path } as never),
        PermissionError,
      )
      assert.equal(tokenCalls, 0)
      assert.equal(logged.length, 2)
    }
  })

// 独立列出每种翻页协议的列表字段，并从路由样例复用原始筛选条件。
const pagination: Record<string, [string, string?, string?]> = {
  'product.getList': ['product_ids'],
  'order.getList': ['order_id_list', 'next_key', 'has_more'],
  'afterSale.getList': ['after_sale_order_id_list', 'next_key', 'has_more'],
  'shop.window.getProductList': ['products'],
  'product.gift.getList': ['product_ids'],
  'product.limitedDiscountTask.getList': ['limited_discount_tasks'],
  'brand.getAll': ['brands', 'next_key', 'continue_flag'],
  'brand.getQualificationList': ['brands'],
  'brand.getValidQualificationList': ['brands'],
  'order.search': ['order_id_list', 'next_key', 'has_more'],
  'order.present.getList': ['present_order_list'],
  'order.present.getReceiverOrderList': ['order_list'],
  'funds.getFundsFlowList': ['flow_ids', 'next_key', 'has_more'],
  'league.promoter.getList': ['list', 'page_index', 'continue_flag'],
  'league.talent.getProductDataList': ['list', 'page_index', 'continue_flag'],
  'league.item.getList': ['items', 'page_index', 'has_more'],
  'league.promotion.getPlanList': ['list', 'page_index', 'continue_flag'],
  'league.promotion.getTalentList': ['list', 'page_index', 'continue_flag'],
  'supplier.product.getList': ['product_ids'],
  'commission.getOrderList': ['order_list', 'next_key', 'has_more'],
  'window.getProductList': ['products', 'last_buffer'],
  'headSupplier.shop.getList': ['shop_list', 'next_key', 'has_more'],
  'headSupplier.product.getSubscribe': ['subscribe_info_list', 'next_key', 'has_more'],
  'headSupplier.item.getCooperativeItemList': ['list'],
  'headSupplier.item.getSelectionProductsList': ['product_list'],
  'promoter.getPromoteProductList': ['product_list'],
  'headSupplier.order.getList': ['list', 'next_key', 'has_more'],
  'headSupplier.funds.getFlowList': ['flow_ids', 'next_key', 'has_more'],
  'headSupplier.clue.getOrderList': ['list', 'next_key', 'has_more'],
  'promoter.getBindSharerList': ['sharer_info_list'],
  'promoter.getBindShopList': ['shop_list', 'next_key', 'has_more'],
  'promoter.getBindShopPromoterList': ['promoter_list', 'next_key', 'has_more'],
  'promoter.getBindTalentList': ['talent_list', 'next_key', 'has_more'],
  'promoter.getCooperativeCouponList': ['coupons', 'next_key', 'has_more'],
  'promoter.getPublicCouponList': ['coupons', 'next_key', 'has_more'],
  'promoter.getLiveCommissionProductList': ['product_list', 'next_key', 'has_more'],
  'promoter.getShopLiveCommissionProductList': ['product_list', 'next_key', 'has_more'],
  'promoter.getFeedList': ['feed_list', 'next_key', 'has_more'],
  'promoter.getShopFeedList': ['feed_list', 'next_key', 'has_more'],
  'promoter.getShopMpArticleList': ['article_list', 'next_key', 'has_more'],
  'promoter.getTalentBizArticleList': ['article_list', 'next_key', 'has_more'],
}
for (const [name, [key, cursor = 'next_key', more]] of Object.entries(pagination)) {
  test('pagination ' + name, async () => {
    const c = contracts.find((entry) => entry.name === name)!
    const sample = samples.get(c.id)!
    const calls: unknown[] = []
    const expected =
      key.endsWith('_ids') || key.endsWith('_id_list')
        ? ['first', 'second']
        : [{ ordinal: 1 }, { ordinal: 2 }]
    const transport: Transport = {
      async send({ json }) {
        calls.push(json)
        assert(calls.length <= 2)
        const first = calls.length === 1
        const result: Values = { ...sample.result, [key]: [expected[calls.length - 1]] }
        if (more) result[more] = first
        if (cursor !== 'page_index') result[cursor] = first ? 'second' : more ? 'ignored' : ''
        return Response.json(result)
      },
    }
    const fn = find(api(c.role, transport, { accessToken: 'token' }), name)!
    const call = fn(sample.input)
    assert(call instanceof PagePromise)
    assert.deepEqual(await Array.fromAsync(call), expected)
    assert.deepEqual(calls, [
      sample.body,
      { ...sample.body, [cursor]: cursor === 'page_index' ? 2 : 'second' },
    ])
  })
}

// Exercise the real HTTP serializer as well as the injected Transport assertions above.
test('all role-specific requests match the protocol on the loopback wire', async () => {
  const received: { method: string | undefined; url: URL; body: unknown }[] = []
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url!, 'http://127.0.0.1')
      const parts: Buffer[] = []
      for await (const bytes of req) parts.push(bytes)
      const payload = Buffer.concat(parts)
      const type = req.headers['content-type'] ?? ''
      let body: unknown
      if (type.startsWith('multipart/form-data')) {
        const form = await new Response(payload, { headers: { 'content-type': type } }).formData()
        const fields: Values = {}
        for (const [key, field] of form) {
          assert(!Object.hasOwn(fields, key))
          if (field instanceof Blob) {
            assert.equal(await field.text(), 'wire')
            fields[key] = '@file'
          } else fields[key] = field
        }
        body = fields
      } else if (payload.length > 0) body = JSON.parse(payload.toString())
      received.push({ method: req.method, url, body })
      if (url.pathname.endsWith('/basics/media/get')) res.end('media')
      else res.end('{"errcode":0,"access_token":"sample","expires_in":7200}')
    } catch (error) {
      res.destroy(error as Error)
    }
  }).listen(0, '127.0.0.1')
  await once(server, 'listening')
  const addr = server.address()
  assert(addr && typeof addr === 'object')
  try {
    const transport = new RequestsTransport('http://127.0.0.1:' + addr.port)
    for (const c of contracts) {
      const r = samples.get(c.id)!
      const input = { ...r.input }
      const file = Object.keys(input).find((k) => input[k] === '@file')
      if (file) input[file] = { filename: 'demo.png', data: Buffer.from('wire') }
      const app = api(
        c.role,
        transport,
        'secret' in r.query || 'secret' in r.body || 'appsecret' in r.body
          ? { appSecret: 'demo-secret' }
          : { accessToken: 'demo-token' },
      )
      await find(app, c.name)!(input)
      const sent = received.at(-1)!
      assert.equal(sent.method, c.method, c.id)
      assert.equal(sent.url.pathname, c.path, c.id)
      const query: Values = { ...r.query }
      if (!('secret' in query || 'secret' in r.body || 'appsecret' in r.body))
        query.access_token = 'demo-token'
      assert.deepEqual(
        [...sent.url.searchParams].sort(),
        Object.entries(query)
          .map(([k, v]) => [k, String(v)])
          .sort(),
        c.id,
      )
      const expected = file
        ? Object.fromEntries(Object.entries(r.body).map(([k, v]) => [k, String(v)]))
        : r.body
      assert.deepEqual(sent.body, c.method === 'POST' ? expected : undefined, c.id)
    }
    assert.equal(received.length, contracts.length)
  } finally {
    server.closeAllConnections()
    server.close()
    await once(server, 'close')
  }
})
