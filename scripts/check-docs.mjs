// 可选离线复核。仅读取本地 Markdown 快照，输出契约 ID 和字段名，不输出原始报文。
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { strict as assert } from 'node:assert'
import { ops, events } from './contracts.mjs'
import { parseJSON } from '../src/core/json.ts'
import { validateInput, validateResult } from '../src/resources/validate.ts'
import { parse, xml } from '../src/callbacks/codec.ts'
import { resolveEvent } from '../src/callbacks/events.ts'
import runtime from '../src/generated/routes.ts'

const root = process.argv[2]
assert(root, '请提供含 doc/store 的本地文档快照目录')
const stats = {
  routes: 0,
  events: 0,
  requests: 0,
  requestDifferences: 0,
  responses: 0,
  responseDifferences: 0,
  invalidJSON: 0,
  callbackExamples: 0,
  callbackFragments: 0,
}
const source = (file) => readFileSync(join(root, file), 'utf8')
const examples = [
  ['requests', /请求示例[^\n]*\s*\x60{3}(?:json)?[ ]*\n([\s\S]*?)\n\x60{3}/, validateInput],
  ['responses', /返回示例[^\n]*\s*\x60{3}(?:json)?[ ]*\n([\s\S]*?)\n\x60{3}/, validateResult],
]
for (const [i, op] of ops.entries()) {
  const doc = source(op.doc)
  assert(doc.includes(op.method + ' https://api.weixin.qq.com' + op.path), op.id)
  assert.equal(runtime[i].name, op.name)
  assert.equal(runtime[i].role, op.role)
  stats.routes++
  for (const [kind, pattern, validate] of examples) {
    const body = doc.match(pattern)?.[1]?.trim()
    if (!body?.startsWith('{')) continue
    let data
    try {
      data = parseJSON(body)
    } catch {
      stats.invalidJSON++
      continue
    }
    stats[kind]++
    try {
      validate(runtime[i], data)
    } catch (error) {
      if (!Array.isArray(error.fields)) throw error
      stats[kind === 'requests' ? 'requestDifferences' : 'responseDifferences']++
      console.warn(kind, op.id, error.fields.join(','))
    }
  }
}
for (const e of events) {
  const doc = source(e.doc)
  assert(doc.includes(e.event), e.role + ' ' + e.event)
  stats.events++
  const body = doc.match(examples[0][1])?.[1]?.trim()
  if (!body?.startsWith('{')) continue
  let data
  try {
    data = parse(body, true)
  } catch {
    stats.callbackFragments++
    continue
  }
  if (!data.Event) {
    stats.callbackFragments++
    continue
  }
  assert.equal(data.Event, e.event, e.doc)
  resolveEvent(e.role, data, false)
  resolveEvent(e.role, parse(xml(data)), true)
  stats.callbackExamples++
}
console.log(stats)
if (stats.responseDifferences || !stats.responses || !stats.requests) process.exitCode = 1
