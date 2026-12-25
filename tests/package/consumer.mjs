import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
delete process.env.WESTORE_APP_ID
delete process.env.WESTORE_APP_SECRET
const start = performance.now()
const esm = await import('westore.js')
const callbacks = await import('westore.js/callbacks')
assert.equal(esm.default, esm.WeStore)
for (const [imported, required] of [
  [esm, require('westore.js')],
  [callbacks, require('westore.js/callbacks')],
]) {
  assert.deepEqual(Object.keys(imported).sort(), Object.keys(required).sort())
  for (const name of Object.keys(required)) assert.equal(imported[name], required[name], name)
}
assert.equal(callbacks.CallbackError, esm.CallbackError)
assert.throws(() => new esm.WeStore(), require('westore.js').ConfigurationError)
console.log(
  process.version,
  'import ms',
  Math.round(performance.now() - start),
  'heap MiB',
  Math.round(process.memoryUsage().heapUsed / 1048576),
)
const read = (file) =>
  readFileSync(file, 'utf8')
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line))
const events = read('callback_samples.jsonl')
const contracts = read('contracts.jsonl')
const routes = new Map(read('routes.jsonl').map((r) => [r.id, r]))
async function checkInstalled(sdk, cb) {
  const accounts = {
    shop: (options) => new sdk.WeStore(options),
    supplier: sdk.WeStore.forSupplier,
    wxa: sdk.WeStore.forWxa,
    league: sdk.WeStore.forLeague,
    talent: sdk.WeStore.forTalent,
  }
  for (const c of contracts) {
    const { input, result } = routes.get(c.id)
    const params = { ...input }
    for (const [k, v] of Object.entries(params))
      if (v === '@file') params[k] = { filename: 'file.png', data: Buffer.from('file') }
    const secret = ['/cgi-bin/token', '/cgi-bin/stable_token', '/cgi-bin/clear_quota/v2'].includes(
      c.path,
    )
    const media = c.path.endsWith('/basics/media/get')
    const client = accounts[c.role]({
      appId: 'example',
      ...(secret ? { appSecret: 'demo-secret' } : { accessToken: 'demo-token' }),
      transport: {
        async send(req) {
          assert.equal(req.path, c.path)
          return media ? new Response('media') : Response.json(result)
        },
      },
    })
    const fn = c.name.split('.').reduce((obj, key) => obj[key], client)
    assert.deepEqual(await fn(params), media ? Buffer.from('media') : result, c.id)
  }
  for (const e of events) {
    const opts = { role: e.role, appId: 'app', token: 'token', encodingAESKey: 'A'.repeat(43) }
    assert.deepEqual(new cb.Callback(opts).unwrap(e.json), e.data)
    const platform = new cb.Callback({
      ...opts,
      componentAppId: 'platform',
      receiverUsername: 'gh_test',
    })
    assert.deepEqual(platform.unwrap({ ...e.xml, authorizerAppId: 'app' }), e.data)
  }
}
for (const [sdk, cb] of [
  [esm, callbacks],
  [require('westore.js'), require('westore.js/callbacks')],
]) {
  assert.throws(() => new sdk.WeStore(), sdk.ConfigurationError)
  let count = 0
  const app = new sdk.WeStore({
    appId: 'x',
    appSecret: 's',
    transport: {
      async send(req) {
        count++
        if (req.path === '/cgi-bin/token')
          return Response.json({ access_token: 'test', expires_in: 7200 })
        assert.equal(req.query.access_token, 'test')
        if (req.path === '/channels/ec/product/list/get')
          return req.json.next_key
            ? Response.json({ product_ids: ['2'] })
            : new Response('{"product_ids":[9007199254740993],"next_key":"again"}')
        assert.equal(req.json.product_id, '9007199254740993')
        return Response.json({ product: { title: '商品' } })
      },
    },
  })
  const call = app.product.getList({ page_size: 1 })
  await call.withResponse()
  const ids = []
  for await (const id of call) ids.push(id)
  assert.deepEqual(ids, ['9007199254740993', '2'])
  assert.equal((await app.product.get({ product_id: ids[0] })).product.title, '商品')
  await assert.rejects(app.product.getList({ page_size: 31 }), sdk.RequestValidationError)
  assert.equal(count, 4)
  const wxa = sdk.WeStore.forWxa({
    appId: 'wxa',
    appSecret: 'sample',
    transport: {
      async send(req) {
        assert.equal(req.path, '/cgi-bin/token')
        assert.equal(req.query.appid, 'wxa')
        return Response.json({ access_token: 'direct', expires_in: 7200 })
      },
    },
  })
  assert.equal((await wxa.auth.fetchToken()).access_token, 'direct')
  assert(!('fetchStableToken' in wxa.auth))
  await checkInstalled(sdk, cb)
  const sample = {
    json: events[0].json,
    vip: events.find((e) => e.event === 'channels_ec_vip_user_info_get').json,
  }
  const receiver = new cb.Callback({ appId: 'app', token: 'token', encodingAESKey: 'A'.repeat(43) })
  const { body } = receiver.encrypt({ Event: 'api_diff', change_time: '123' }, { nonce: 'n' })
  const envelope = JSON.parse(body.toString())
  const input = {
    body,
    query: {
      timestamp: String(envelope.TimeStamp),
      nonce: 'n',
      msg_signature: envelope.MsgSignature,
    },
  }
  assert.equal(receiver.unwrap(input).change_time, '123')
  assert.equal((await receiver.dispatch(sample.json)).body.toString(), 'success')
  assert.throws(() => receiver.unwrap({ ...sample.json, body: '{}' }), sdk.CallbackError)
  const vip = new cb.Callback({
    appId: 'app',
    token: 'token',
    encodingAESKey: 'A'.repeat(43),
    role: 'wxa',
  })
  vip.on('channels_ec_vip_user_info_get', () => ({ info: { is_vip: false } }))
  assert.ok(JSON.parse((await vip.dispatch(sample.vip)).body.toString()).Encrypt)
}
