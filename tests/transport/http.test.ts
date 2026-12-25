import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer, type RequestListener } from 'node:http'
import { Readable } from 'node:stream'
import { test } from 'node:test'
import WeStore, {
  TimeoutError,
  AbortError,
  HTTPError,
  APIError,
  ResponseValidationError,
  RequestValidationError,
  ConfigurationError,
} from 'westore.js'
import { RequestsTransport } from '../../src/transport/requests.js'
async function local(
  handler: RequestListener,
  exercise: (transport: RequestsTransport) => Promise<void>,
) {
  const server = createServer(handler).listen(0, '127.0.0.1')
  await once(server, 'listening')
  const addr = server.address()
  assert(addr && typeof addr === 'object')
  try {
    await exercise(new RequestsTransport('http://127.0.0.1:' + addr.port))
  } finally {
    server.closeAllConnections()
    server.close()
    await once(server, 'close')
  }
}
const auth = { appId: 'shop', accessToken: 'a+b&/x' }
test('wire encoding, and no redirect or hidden retries', async () => {
  const calls: { url: URL; body: string; type: string }[] = []
  assert.throws(() => new RequestsTransport('http://example.com'), ConfigurationError)
  await local(
    async (req, res) => {
      const url = new URL(req.url!, 'http://127.0.0.1')
      let body = ''
      for await (const chunk of req.setEncoding('utf8')) body += chunk
      calls.push({ url, body, type: req.headers['content-type'] ?? '' })
      if (url.pathname === '/cgi-bin/token')
        return res.end('{"access_token":"a+b&/x","expires_in":7200}')
      if (url.pathname.endsWith('redirect')) {
        res.writeHead(302, { location: '/not-allowed' })
        return res.end()
      }
      if (url.pathname.endsWith('forbidden')) {
        res.writeHead(403)
        return res.end('{"errcode":48001}')
      }
      return res.end('{"ok":true}')
    },
    async (transport) => {
      const client = new WeStore({ appId: 'app', appSecret: 'sec+/&', transport })
      await client.request({
        method: 'POST',
        path: '/channels/ec/extra',
        query: { cursor: '中+&%20' },
        body: { valid: false, items: [0, null, '中文'] },
      })
      await assert.rejects(
        client.request({ method: 'GET', path: '/cgi-bin/test/redirect' }),
        HTTPError,
      )
      await assert.rejects(client.request({ method: 'GET', path: '/shop/ec/test/forbidden' }), {
        status: 403,
        errcode: 48001,
      })
      await WeStore.forLeague({ ...auth, transport }).headSupplier.order.get({
        order_id: 9007199254740993n,
        sku_id: 1,
      })
    },
  )
  assert.equal(calls.length, 5)
  assert.equal(calls[0]?.url.searchParams.get('secret'), 'sec+/&')
  assert.equal(calls[1]?.url.searchParams.get('cursor'), '中+&%20')
  assert.equal(calls[1]?.url.searchParams.get('access_token'), auth.accessToken)
  assert.match(calls[1]!.type, /application\/json/)
  assert.deepEqual(JSON.parse(calls[1]!.body), { valid: false, items: [0, null, '中文'] })
  assert.match(calls[4]!.body, /"order_id":9007199254740993[,}]/)
})
test('real multipart, mixed fields, binary success and media error', async () => {
  const bytes = Buffer.from([255, 0, 1, 2, 3, 100])
  let sent = 0
  await local(
    async (req, res) => {
      const url = new URL(req.url!, 'http://127.0.0.1')
      sent++
      if (req.method === 'GET') {
        if (url.searchParams.get('media_id') === 'error') return res.end('{"errcode":40007}')
        res.writeHead(200, { 'content-type': 'image/png' })
        return res.end(bytes)
      }
      const parts = []
      for await (const chunk of req) parts.push(chunk)
      const body = Buffer.concat(parts)
      assert.equal(Number(req.headers['content-length']), body.length)
      const form = await new Response(body, {
        headers: { 'Content-Type': req.headers['content-type']! },
      }).formData()
      const key = url.pathname.endsWith('/img/upload') ? 'media' : 'file'
      const file = form.get(key)
      assert(file instanceof Blob)
      assert.deepEqual(Buffer.from(await file.arrayBuffer()), bytes)
      if (key === 'media') {
        assert.equal(url.searchParams.get('width'), '10')
        assert.equal(url.searchParams.get('upload_type'), '0')
        assert.equal(form.has('width'), false)
      } else if (url.pathname === '/channels/ec/open/upload') {
        assert.equal(url.searchParams.get('openid'), 'openid')
        assert.equal(form.has('openid'), false)
      } else assert.equal(form.get('open_id'), 'openid')
      res.end('{"errcode":0}')
    },
    async (transport) => {
      const client = new WeStore({ ...auth, transport })
      const media = { filename: 'file.png', data: bytes }
      await client.image.upload({ upload_type: 0, resp_type: 0, width: 10, height: 8, media })
      await client.open.uploadFile({
        upload_type: 0,
        openid: 'openid',
        file: { ...media, data: new Blob([bytes]) },
      })
      await client.commKf.cosUpload({
        open_id: 'openid',
        msg_type: 'image',
        file: { ...media, data: Readable.from([bytes]), size: bytes.length },
      })
      const { data, response } = await client.media.get({ media_id: 'ok' }).withResponse()
      assert.deepEqual(data, bytes)
      assert.equal(response.headers.get('content-type'), 'image/png')
      await assert.rejects(client.media.get({ media_id: 'error' }), APIError)
      await assert.rejects(
        client.image.upload({
          upload_type: 0,
          resp_type: 0,
          width: 10,
          height: 8,
          media: { ...media, filename: 'x\n' },
        }),
        RequestValidationError,
      )
    },
  )
  assert.equal(sent, 5)
})
test('timeout includes headers and response body, cancellation never replays a write', async () => {
  const arrived = Promise.withResolvers<void>()
  let count = 0
  await local(
    (req, res) => {
      count++
      if (count === 1) return
      res.writeHead(200)
      res.write('{"errcode":')
      if (req.url?.includes('stock/update')) arrived.resolve()
    },
    async (transport) => {
      const shop = new WeStore({ ...auth, transport, maxRetries: 2 })
      for (let i = 0; i < 2; i++)
        await assert.rejects(shop.shop.getInfo({ timeout: 500 }), TimeoutError)
      const controller = new AbortController()
      const pending = shop.product.stock.update(
        { product_id: 'x', sku_id: 'y', diff_type: 1, num: 1 },
        { signal: controller.signal },
      )
      await arrived.promise
      controller.abort()
      await assert.rejects(pending, AbortError)
    },
  )
  assert.equal(count, 3)
})
test('invalid response, oversize and declared schema violations', async () => {
  for (const res of [
    new Response('bad'),
    new Response('[]'),
    new Response('{}', { headers: { 'content-length': '50000000' } }),
    Response.json({ errcode: 'bad' }),
    Response.json({ product_ids: {} }),
  ]) {
    const shop = new WeStore({
      ...auth,
      transport: {
        async send() {
          return res
        },
      },
    })
    await assert.rejects(shop.product.getList({ page_size: 1 }), ResponseValidationError)
  }
})

test('media rejects JSON error envelopes even with download headers or large error messages', async () => {
  const api = new WeStore({
    ...auth,
    transport: {
      async send({ query }) {
        switch (query.media_id) {
          case 'large':
            return new Response(
              '  ' + JSON.stringify({ errcode: '40007', errmsg: 'x'.repeat(600 * 1024) }),
              { headers: { 'content-type': 'application/octet-stream' } },
            )
          case 'attachment':
            return new Response('{"errcode":40007}', {
              headers: { 'content-disposition': 'attachment; filename=photo.png' },
            })
          case 'partial':
            return new Response('part', { status: 206 })
          case 'empty-json':
            return Response.json({})
          case 'malformed':
            return new Response('{', {
              headers: { 'content-type': 'application/json; charset=utf-8' },
            })
          default:
            return new Response(Buffer.from([0x7b, 0xff, 0xfe]))
        }
      },
    },
  })
  for (const media_id of ['large', 'attachment'])
    await assert.rejects(api.media.get({ media_id }), { name: 'APIError', errcode: 40007 })
  for (const media_id of ['partial', 'empty-json', 'malformed'])
    await assert.rejects(api.media.get({ media_id }), ResponseValidationError)
  assert.deepEqual(await api.media.get({ media_id: 'raw' }), Buffer.from([0x7b, 0xff, 0xfe]))
})

test('HTTP uploads report stream length mismatches as local field errors', async () => {
  await local(
    (req, res) => {
      req.resume()
      req.on('end', () => res.end('{}'))
    },
    async (transport) => {
      const client = new WeStore({ ...auth, transport })
      for (const size of [1, 3]) {
        const data = Readable.from([Buffer.from('ab')])
        await assert.rejects(
          client.qualification.uploadImage({ media: { filename: 'x.png', size, data } }),
          {
            name: 'RequestValidationError',
            operation: 'qualification.uploadImage',
            fields: ['media'],
          },
        )
        assert(data.destroyed)
      }
    },
  )
})
