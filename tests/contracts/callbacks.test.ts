import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { createDecipheriv, createHash } from 'node:crypto'
import type { Role } from 'westore.js'
import {
  Callback,
  CallbackError,
  type CallbackInput,
  type CallbackResponse,
} from 'westore.js/callbacks'
import { parse, xml } from '../../src/callbacks/codec.js'
import { Envelope } from '../../src/callbacks/envelope.js'

type Sample = {
  role: Role
  event: string
  data: Record<string, unknown>
  json: CallbackInput
  xml: CallbackInput
}
const samples: Sample[] = readFileSync('tests/fixtures/callback_samples.jsonl', 'utf8')
  .trim()
  .split('\n')
  .map((s) => JSON.parse(s))
const options = {
  appId: 'app',
  token: 'token',
  encodingAESKey: 'A'.repeat(43),
  receiverUsername: 'gh_test',
}
const special: Record<string, unknown> = {
  channels_ec_vip_user_info_get: { info: { is_vip: true, identity: 'member' } },
  channels_ec_gen_order_info_init: {
    info: {
      vip_discounted_price: 2,
      product_infos: [{ product_id: '12', sku_id: '80', vip_discounted_price: 2 }],
    },
  },
  channels_ec_order_use_vip_discount: { result: 1 },
  channels_ec_logistics_supplier_delegation_change: { resultcode: 0, resultmsg: 'success' },
}
function sign(...parts: string[]) {
  return createHash('sha1')
    .update(['token', ...parts].sort().join(''))
    .digest('hex')
}
function readReply(response: CallbackResponse, platform: boolean) {
  const p = parse(response.body, !platform)
  assert.equal(p.Nonce, '415670741')
  assert.equal(p.MsgSignature, sign(String(p.TimeStamp), String(p.Nonce), String(p.Encrypt)))
  const cipher = createDecipheriv('aes-256-cbc', Buffer.alloc(32), Buffer.alloc(16)).setAutoPadding(
    false,
  )
  const data = Buffer.concat([
    cipher.update(Buffer.from(String(p.Encrypt), 'base64')),
    cipher.final(),
  ])
  const end = data.readUInt32BE(16) + 20
  assert.equal(data.subarray(end, -data.at(-1)!).toString(), platform ? 'platform' : 'app')
  return parse(data.subarray(20, end), !platform)
}
test('callback inventory and verification', () => {
  assert.equal(samples.length, 71)
  assert.equal(new Set(samples.map((x) => x.event)).size, 66)
  const cb = new Callback(options)
  const query = {
    nonce: 'xyz',
    timestamp: '0001',
    signature: sign('xyz', '0001'),
    echostr: 'value+/=',
  }
  assert.equal(cb.verifyUrl(query), query.echostr)
  assert.throws(() => cb.verifyUrl({ ...query, signature: 'wrong' }), CallbackError)
  assert.throws(() => new Callback({ ...options, encodingAESKey: 'bad' }), CallbackError)
  assert.throws(() => new Callback({ ...options, messageFormat: 'xml' }), CallbackError)
})
// Independent encrypted test vectors from westore-py, in both supported envelopes.
for (const sample of samples)
  test(sample.role + ' ' + sample.event, async () => {
    for (const platform of [false, true]) {
      const cb = new Callback({
        ...options,
        role: sample.role,
        ...(platform ? { componentAppId: 'platform' } : {}),
      })
      const msg = platform ? { ...sample.xml, authorizerAppId: 'app' } : sample.json
      assert.deepEqual(cb.unwrap(msg), sample.data)
      let count = 0
      const expected = special[sample.event]
      if (expected && sample.role === 'wxa') await assert.rejects(cb.dispatch(msg), CallbackError)
      if (expected && sample.role === 'supplier')
        assert.equal(Number(readReply(await cb.dispatch(msg), platform).resultcode), 0)
      cb.on('*', async (event) => {
        assert.equal(event.Event, sample.event)
        count++
        return expected
      })
      const response = await cb.dispatch(msg)
      assert.equal(response.status, 200)
      if (!expected) assert.equal(response.body.toString(), 'success')
      else {
        const data = readReply(response, platform)
        assert.equal(Number(data[sample.role === 'wxa' ? 'errcode' : 'resultcode']), 0)
        if (!platform)
          assert.deepEqual(
            data,
            sample.role === 'wxa' ? { errcode: 0, errmsg: 'ok', ...expected } : expected,
          )
        else if (sample.event === 'channels_ec_gen_order_info_init')
          assert.deepEqual(data.info, {
            vip_discounted_price: '2',
            product_infos: [{ product_id: '12', sku_id: '80', vip_discounted_price: '2' }],
          })
      }
      await assert.rejects(
        cb.dispatch({ ...msg, query: { ...msg.query, msg_signature: 'bad' } }),
        CallbackError,
      )
      if (platform)
        await assert.rejects(cb.dispatch({ ...msg, authorizerAppId: 'wrong' }), CallbackError)
      assert.equal(count, 1)
    }
  })
test('fail closed on malformed, duplicate or misrouted input', async () => {
  const msg = samples.find((s) => s.event === 'channels_ec_order_pay')!.json
  for (const cb of [
    new Callback({ ...options, role: 'wxa' }),
    new Callback({ ...options, appId: 'other' }),
    new Callback({ ...options, receiverUsername: 'not-us' }),
  ]) {
    await assert.rejects(cb.dispatch(msg), CallbackError)
  }
  const cb = new Callback(options)
  for (const body of [
    '{}',
    '{"Encrypt":"x","Encrypt":"y"}',
    '{"__proto__":{}}',
    new Uint8Array(2 * 1024 * 1024 + 1),
  ]) {
    assert.throws(() => cb.unwrap({ ...msg, body }), CallbackError)
  }
  for (const content of [
    '<!DOCTYPE xml><xml/>',
    '<xml><a>1</a><a>1</a></xml>',
    '<xml a="1"/>',
    '<xml>' + '<a>'.repeat(33) + '</a>'.repeat(33) + '</xml>',
  ])
    assert.throws(() => parse(content), CallbackError)
  assert.deepEqual(parse(xml({ foo: [{ name: '张&三' }] })), { foo: [{ name: '张&三' }] })
  const input = {
    body: '{"Encrypt":"bad"}',
    query: { msg_signature: sign('1', 'n', 'bad'), timestamp: '1', nonce: 'n' },
  }
  assert.throws(() => cb.unwrap(input), { code: 'decrypt' })
})
test('unknown events use fallback, known handlers take precedence and require valid replies', async () => {
  const cb = new Callback(options)
  const seal = (data: object) => {
    const p = new Envelope('token', options.encodingAESKey).seal(
      JSON.stringify({ ToUserName: 'gh_test', ...data }),
      'app',
      'n',
    )
    return {
      query: { msg_signature: p.MsgSignature, nonce: p.Nonce, timestamp: String(p.TimeStamp) },
      body: JSON.stringify(p),
    }
  }
  let fallback = 0,
    paid = 0
  cb.on('*', () => {
    fallback++
  }).on('channels_ec_order_pay', (e) => {
    assert.equal(e.order_info?.order_id, '9007199254740993')
    paid++
  })
  await cb.dispatch(seal({ Event: 'unknown', extension: true }))
  await cb.dispatch(samples.find((s) => s.event === 'channels_ec_order_pay')!.json)
  assert.equal(fallback, 1)
  assert.equal(paid, 1)
  await assert.rejects(
    cb.dispatch(seal({ Event: 'channels_ec_order_pay', order_info: { order_id: {} } })),
    CallbackError,
  )
  const wxa = new Callback({ ...options, role: 'wxa' })
  wxa.on('*', () => ({ info: { is_vip: true } }))
  await assert.rejects(
    wxa.dispatch(samples.find((s) => s.event === 'channels_ec_vip_user_info_get')!.json),
    { code: 'reply' },
  )
})

test('explicit encryption interoperates with JSON and XML using the original nonce and timestamp', () => {
  for (const platform of [false, true]) {
    const cb = new Callback({ ...options, ...(platform ? { componentAppId: 'platform' } : {}) })
    const data = {
      ToUserName: 'gh_test',
      Event: 'channels_ec_order_pay',
      order_info: { order_id: '9007199254740993' },
    }
    const res = cb.encrypt(data, { nonce: '415670741', timestamp: '001711112222' })
    assert.deepEqual(readReply(res, platform), data)
    const env = parse(res.body, !platform)
    assert.equal(env.TimeStamp, '001711112222')
    assert.deepEqual(
      cb.unwrap({
        query: {
          timestamp: String(env.TimeStamp),
          nonce: String(env.Nonce),
          msg_signature: String(env.MsgSignature),
        },
        body: res.body,
        authorizerAppId: 'app',
      }),
      data,
    )
    assert.throws(() => cb.encrypt({ n: NaN }, { nonce: 'x' }), CallbackError)
    assert.throws(() => cb.encrypt({}, { nonce: 'x', timestamp: 'invalid' }), CallbackError)
  }
})
test('category audit and change notifications accept decimal text and numeric JSON fields', () => {
  const cb = new Callback(options)
  const roundtrip = (event: object) => {
    const { body } = cb.encrypt({ ToUserName: 'gh_test', ...event }, { nonce: 'x' })
    const env = parse(body, true)
    return cb.unwrap({
      body,
      query: {
        timestamp: String(env.TimeStamp),
        nonce: 'x',
        msg_signature: String(env.MsgSignature),
      },
    })
  }
  for (const n of ['123', 123]) {
    for (const data of [
      { Event: 'product_category_audit', ProductCategoryAudit: { status: n } },
      { Event: 'channels_ec_change_status', change_timestamp: n },
      { Event: 'channels_ec_close_store', close_timestamp: n },
      { Event: 'api_diff', change_time: n },
    ])
      assert.deepEqual(roundtrip(data), { ToUserName: 'gh_test', ...data })
  }
  assert.throws(() => roundtrip({ Event: 'api_diff', change_time: 'yesterday' }), CallbackError)
})
