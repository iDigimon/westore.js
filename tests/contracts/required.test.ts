import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { RequestValidationError, ResponseValidationError } from 'westore.js'
import operations from '../../src/generated/routes.js'
import { validateInput, validateResult } from '../../src/resources/validate.js'
import type { Field, Fields, Values } from '../../src/core/operation.js'

function fixtures<T>(name: string): T[] {
  return readFileSync('tests/fixtures/' + name + '.jsonl', 'utf8')
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line))
}

// 原报文可省略整个可选对象。为这些分支补齐最小样例后，先校验完整报文，再逐项删除。
function example(field: Field): unknown {
  switch (field.type) {
    case 'object':
      return {}
    case 'objects':
      return [{}]
    case 'integer':
    case 'intId':
      return 1
    case 'string':
      return 'example'
    case 'boolean':
      return false
    case 'array':
      return []
    default:
      assert.fail('Missing example for ' + field.type)
  }
}

function completeBranch(parent: Values, fields: Fields, path: string[]) {
  for (const key of path) {
    const field = fields[key]!
    const value = (parent[key] ??= example(field))
    if (!field.fields) break
    if (Array.isArray(value)) parent = value[0] ??= {}
    else parent = value as Values
    fields = field.fields
  }
}

function removeField(sample: Values, path: string[]) {
  let parent = sample
  const parts: string[] = []
  for (const key of path.slice(0, -1)) {
    parts.push(key)
    const value = parent[key]
    if (Array.isArray(value)) parts.push('0')
    parent = (Array.isArray(value) ? value[0] : value) as Values
  }
  const key = path.at(-1)!
  assert(Object.hasOwn(parent, key), path.join('.'))
  delete parent[key]
  return [...parts, key].join('.')
}

test('every required field is enforced, including optional objects and array elements', () => {
  const routes = fixtures<{ id: string; input: Values; result: Values }>('routes')
  const samples = new Map(routes.map((route) => [route.id, route]))
  const contracts = fixtures<{ id: string; role: string; name: string }>('contracts')
  const byRole = new Map(operations.map((op) => [op.role + ':' + op.name, op]))
  const byId = new Map(contracts.map(({ id, role, name }) => [id, byRole.get(role + ':' + name)]))
  const checked = { top: 0, nested: 0 }
  for (const [id, ...required] of fixtures<[string, ...string[]]>('required')) {
    const op = byId.get(id)!
    const { input, result } = samples.get(id)!
    if (op.file && input[op.file] === '@file')
      input[op.file] = { filename: 'test.png', data: Buffer.from('test') }
    for (const entry of required) {
      const [section, ...path] = entry.split('.')
      if (path.length > 1) {
        assert(section === 'query' || section === 'body' || section === 'result')
        completeBranch(section === 'result' ? result : input, op[section], path)
      }
    }
    validateInput(op, input)
    validateResult(op, result)
    for (const entry of required) {
      const [section, ...path] = entry.split('.')
      const response = section === 'result'
      const validate = response ? validateResult : validateInput
      const ErrorClass = response ? ResponseValidationError : RequestValidationError
      const incomplete = structuredClone(response ? result : input)
      const field = removeField(incomplete, path)
      assert.throws(
        () => validate(op, incomplete),
        (error) => error instanceof ErrorClass && error.fields.includes(field),
        id + ' ' + field,
      )
      checked[path.length === 1 ? 'top' : 'nested']++
    }
  }
  assert.deepEqual(checked, { top: 775, nested: 578 })
})
