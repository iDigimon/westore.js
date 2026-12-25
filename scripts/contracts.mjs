import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
export function rows(path) {
  return readFileSync(path, 'utf8')
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line))
}
function index(records, key) {
  const table = new Map()
  for (const row of records) {
    const id = key(row)
    assert(id && !table.has(id), 'Missing or duplicate ID ' + id)
    table.set(id, row)
  }
  return table
}
const fixtures = (name) => rows('tests/fixtures/' + name + '.jsonl')
const byId = (list) => index(list, (x) => x.id)
const eventKey = (x) => x.role + ':' + x.event
export const events = rows('spec/callback_contracts.jsonl')
export const replies = rows('spec/callback_replies.jsonl')
export const batches = readdirSync('spec')
  .filter((x) => /^B\d+\.jsonl$/.test(x))
  .sort()
const raw = batches.flatMap((file) =>
  rows('spec/' + file).map((o) => ({ ...o, batch: file.slice(0, -6) })),
)
const definitions = index(
  raw.filter((x) => !x.use),
  (x) => x.key,
)
export const ops = raw.map((row) => {
  // 线上商品和草稿复用同一套字段，不在契约中复制整棵模型。
  for (const field of Object.values(row.result ?? {})) {
    if (!field.like) continue
    const target = row.result[field.like]
    assert(target?.fields && !target.like && target.type === field.type && !field.fields, row.id)
    field.fields = target.fields
    delete field.like
  }
  if (!row.use) return row
  const base = definitions.get(row.use)
  assert(
    base &&
      Object.keys(row).every((k) =>
        [
          'id',
          'role',
          'title',
          'doc',
          'delegated',
          'use',
          'batch',
          'query',
          'body',
          'result',
        ].includes(k),
      ),
    row.id,
  )
  return { ...base, ...row, variant: !!(row.query || row.body || row.result) }
})
export const roles = [...new Set(ops.map((x) => x.role))]
export const modes = ['secret', 'external', 'delegated']
export const permits = (o, mode) =>
  mode === 'secret' || (['app', 'token'].includes(o.auth) && (mode === 'external' || o.delegated))
// 固定预期与生成输入分开维护。父对象即使可选，传入后也要满足子字段的必填约束。
function requiredPaths(fields, prefix) {
  return Object.entries(fields).flatMap(([key, field]) => {
    const path = prefix + '.' + key
    const nested = field.fields ? requiredPaths(field.fields, path) : []
    return field.required ? [path, ...nested] : nested
  })
}

export function check() {
  const required = index(fixtures('required'), ([id]) => id)
  const contracts = byId(fixtures('contracts'))
  const ids = new Set(byId(ops).keys())
  assert.deepEqual(ids, new Set(contracts.keys()))
  assert.deepEqual(ids, new Set(byId(fixtures('routes')).keys()))
  index(ops, (o) => o.role + ':' + o.key)
  index(ops, (o) => o.role + ':' + o.name)
  index([...definitions.values()], (o) => o.name)
  const paths = new Map()
  for (const o of ops) {
    const c = contracts.get(o.id)
    for (const k of ['name', 'role', 'method', 'path', 'delegated'])
      assert.equal(o[k], c[k], o.id + ' ' + k)
    for (const k of ['query', 'body', 'result'])
      assert.deepEqual(Object.keys(o[k]).sort(), c[k].toSorted(), o.id + ' ' + k)
    const actual = ['query', 'body', 'result'].flatMap((key) => requiredPaths(o[key], key))
    const expected = required.get(o.id)?.slice(1) ?? []
    assert.deepEqual(actual.sort(), expected, o.id + ' required fields')
    required.delete(o.id)
    assert.equal(o.rule ?? null, c.rule)
    assert.equal(!!o.retry, c.retry)
    assert(!o.retry || (o.method === 'GET' && o.auth === 'token'))
    assert(!o.page || (o.result[o.page.items] && o.body[o.page.cursor]), o.id)
    assert(!o.file || o.body[o.file]?.type === 'upload', o.id)
    assert(!o.delegated || ['app', 'token'].includes(o.auth), o.id)
    const route = o.method + ' ' + o.path
    const variants = paths.get(route) ?? new Map()
    if (variants.size) assert.equal(variants.has(undefined), o.rule === undefined, route)
    if (variants.has(o.rule)) assert.equal(variants.get(o.rule), o.key, route)
    variants.set(o.rule, o.key)
    paths.set(route, variants)
  }
  assert.equal(required.size, 0, 'Unknown required-field fixture ' + required.keys().next().value)
  assert.deepEqual(
    new Set(index(events, eventKey).keys()),
    new Set(index(fixtures('callback_samples'), eventKey).keys()),
  )
  const map = index(replies, (r) => r.event)
  for (const e of events) assert.equal(map.get(e.event)?.model, e.reply, e.event)
  for (const r of replies) assert(events.some((e) => e.reply === r.model))
  return { operations: definitions.size, paths: paths.size }
}
