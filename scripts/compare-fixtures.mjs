// 仅读取本地 JSONL 清单，复核 ID、身份、路径、权限、字段和脱敏报文。
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { ops, events, check, rows } from './contracts.mjs'
const root = process.argv[2]
assert(root, '请提供包含 tests/fixtures/ 的参考目录')
const reference = (file) => rows(join(root, 'tests', 'fixtures', file + '.jsonl'))
const eventKey = (e) => e.role + ':' + e.event
const index = (list, keys) => {
  const entries = new Map(list.map((row) => [keys(row), row]))
  assert.equal(entries.size, list.length, '重复的记录')
  return entries
}
const baseline = check()
const api = index(reference('contracts'), (x) => x.id)
const requests = index(reference('routes'), (x) => x.id)
const local = index(rows('tests/fixtures/routes.jsonl'), (x) => x.id)
const callbacks = index(reference('events'), eventKey)
assert.equal(api.size, ops.length)
assert.equal(requests.size, ops.length)
assert.equal(callbacks.size, events.length)
for (const o of ops) {
  const contract = api.get(o.id)
  assert(contract, o.id)
  for (const [key, value] of Object.entries({
    credential: o.role,
    http: o.method,
    path: o.path,
    rule: o.rule ?? null,
    delegated: o.delegated,
    url: o.doc,
  }))
    assert.equal(contract[key], value, o.id + ' ' + key)
  for (const [key, fields] of [
    ['query_keys', o.query],
    ['request_keys', o.body],
    ['response_keys', o.result],
  ]) {
    const expected = new Set(contract[key])
    // 补齐供货商取号文档在嵌套字段说明中列出的对象。
    if (o.role === 'supplier' && o.name === 'logistics.ewaybill.createOrder') {
      if (key === 'request_keys') for (const k of ['receiver', 'return_address']) expected.add(k)
      if (key === 'response_keys') expected.add('order_risk_info')
    }
    assert.deepEqual([...expected].sort(), Object.keys(fields).sort(), o.id + ' ' + key)
  }
  const sample = requests.get(o.id)
  assert(sample, o.id)
  const actual = local.get(o.id)
  for (const key of ['query', 'body', 'result']) {
    let expected = sample[key]
    // 为空的售后列表请求样例补齐成对的创建时间。
    if (o.name === 'afterSale.getList' && key === 'body' && !Object.keys(expected).length)
      expected = { begin_create_time: 1, end_create_time: 2 }
    assert.deepEqual(actual[key], expected, o.id + ' ' + key)
  }
}
for (const e of events) {
  const callback = callbacks.get(eventKey(e))
  assert(callback, eventKey(e))
  assert.equal(callback.url, e.doc, eventKey(e))
  assert.equal(callback.model, e.model, eventKey(e))
}
console.log({
  ...baseline,
  roleContracts: api.size,
  requests: requests.size,
  callbacks: callbacks.size,
})
