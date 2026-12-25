const cap = (s) => s[0].toUpperCase() + s.slice(1)
export const typeName = (o) => (o.variant ? cap(o.role) : '') + o.name.split('.').map(cap).join('')
const primitive = {
  integer: 'number',
  integerText: 'number | string',
  number: 'number',
  boolean: 'boolean',
  string: 'string',
  json: 'JSONValue',
  array: 'JSONValue[]',
  integers: 'number[]',
  strings: 'string[]',
  id: 'string | number',
  ids: '(string | number)[]',
  intId: 'number | bigint',
  stringOrNumber: 'string | number',
  intIds: '(number | bigint)[]',
  boolText: "boolean | 'true' | 'false'",
  boolInt: 'boolean | 0 | 1',
  idOrList: 'string | number | (string | number)[]',
  upload: 'Upload',
}
const doc = (s) => s.replaceAll('*/', '* /').replaceAll('\n', ' ')
function fieldType(f, input, key) {
  if (f.enum) return f.enum.join(' | ')
  if (primitive[f.type]) return primitive[f.type]
  const obj = f.fields ? object(f.fields, input, true) : 'Record<string, JSONValue>'
  if (input && key === 'ec_order_list' && f.fields?.ewaybill_order_code) {
    // 委托凭据与本身份的订单号互斥。
    const delegated =
      '{ ewaybill_order_code: string; ewaybill_order_appid: string; ec_order_id?: never; ds_order_id?: never; supply_order_id?: never }'
    const direct = f.fields.ec_order_id
      ? '{ ec_order_id: number | bigint; ds_order_id?: never; supply_order_id?: never }'
      : '{ ec_order_id?: never } & ' + select(['ds_order_id', 'supply_order_id'], true)
    return (
      '(' +
      obj +
      ' & (' +
      delegated +
      ' | (' +
      direct +
      ' & { ewaybill_order_code?: never; ewaybill_order_appid?: never })))[]'
    )
  }
  if (f.type === 'object') return obj
  if (f.type === 'objects') return obj + '[]'
  if (f.type === 'objectOrList') return obj + ' | ' + obj + '[]'
  throw Error('Unknown field ' + f.type)
}
export function object(fields, input, nested = false) {
  let out = '{\n'
  for (const [k, f] of Object.entries(fields)) {
    if (f.doc) out += '/** ' + doc(f.doc) + ' */\n'
    out +=
      JSON.stringify(k) +
      (f.required ? '' : '?') +
      ': ' +
      fieldType(f, input, k) +
      (f.nullable ? ' | null' : '') +
      '\n'
  }
  if (nested) out += '[key: string]: unknown\n'
  return out + '}'
}
function select(keys, exclusive) {
  return (
    '(' +
    keys
      .map(
        (key) =>
          '{ ' +
          keys
            .map((k) => (k === key ? k + ': unknown' : exclusive ? k + '?: never' : ''))
            .filter(Boolean)
            .join('; ') +
          ' }',
      )
      .join(' | ') +
    ')'
  )
}
function restrictions(o) {
  const terms = (o.one ?? []).map((keys) => select(keys, true))
  if (o.any) terms.push(select(o.any, false))
  if (o.time === 'order') terms.push(select(['create_time_range', 'update_time_range'], false))
  if (o.time === 'afterSale')
    terms.push(
      '({begin_create_time:number; end_create_time:number; begin_update_time?: never; end_update_time?: never} | {begin_create_time?: never; end_create_time?: never; begin_update_time:number; end_update_time:number})',
    )
  if (o.time === 'commission')
    terms.push(
      '({create_time_gt:number; create_time_lt:number; update_time_gt?:never; update_time_lt?:never} | {update_time_gt:number; update_time_lt:number; create_time_gt?:never; create_time_lt?:never})',
    )
  if (o.name === 'headSupplier.order.getList')
    terms.push(
      '({ order_id: unknown } | ' + select(['create_time_range', 'update_time_range'], true) + ')',
    )
  if (o.name === 'window.getProductList')
    terms.push('({ page_index?: never } | { last_buffer?: never })')
  if (o.name.startsWith('promoter.') && o.one?.length === 2)
    terms.push('({ product_id?: never } | { shop_appid: string })')
  if (o.name === 'promoter.getPromoteProductDetail')
    terms.push('({ plan_type: 1 | 2 } | { plan_type: 3 | 4; head_supplier_appid: string })')
  if (o.name === 'product.add' || o.name === 'product.update')
    terms.push(
      '({ deliver_method?: 0 | 1 } | { deliver_method: 3; deliver_acct_type: [number, ...number[]] })',
    )
  if (o.query.upload_type) {
    const url = o.file === 'media' ? 'img_url' : 'file_url'
    const size = o.name === 'image.upload' ? '; width:number; height:number' : ''
    terms.push(
      '({ upload_type:0; ' +
        o.file +
        ': Upload; ' +
        url +
        '?:never' +
        size +
        ' } | { upload_type:1; ' +
        url +
        ':string; ' +
        o.file +
        '?:never })',
    )
  }
  return terms
}
export function types(o) {
  const name = typeName(o),
    fields = { ...o.query, ...o.body }
  const terms = restrictions(o)
  const noArgs = Object.keys(fields).length === 0
  const optional = !terms.length && !Object.values(fields).some((f) => f.required)
  let declarations = ''
  if (!noArgs)
    declarations +=
      '/** ' +
      doc(o.title) +
      '的请求参数。 */\nexport type ' +
      name +
      'Params = ' +
      [object(fields, true), ...terms].join(' & ') +
      '\n'
  declarations +=
    '/** ' +
    doc(o.title) +
    '的响应。 */\nexport type ' +
    name +
    'Response = ' +
    (o.binary ? 'Buffer' : 'StatusResponse & ' + object(o.result, false)) +
    '\n'
  const args =
    (noArgs ? '' : 'params' + (optional ? '?' : '') + ': ' + name + 'Params, ') +
    'options?: RequestOptions'
  const returns = o.page
    ? 'PagePromise<' + name + 'Response, ItemOf<' + name + 'Response["' + o.page.items + '"]>>'
    : 'APIPromise<' + name + 'Response>'
  return { declarations, signature: '(' + args + '): ' + returns }
}
export function tree(ops) {
  const root = {}
  for (const o of ops) {
    const path = o.name.split('.'),
      method = path.pop()
    let parent = root
    for (const k of path) {
      if (typeof parent[k] === 'string') throw Error(o.name)
      parent = parent[k] ??= {}
    }
    if (parent[method]) throw Error(o.name)
    parent[method] =
      '/** ' +
      doc(o.title) +
      ' · ' +
      o.method +
      ' ' +
      o.path +
      ' · ' +
      (o.delegated ? '支持代调用' : '仅自研') +
      (o.page ? ' · 可异步迭代' : '') +
      '\n * @see https://developers.weixin.qq.com' +
      o.doc +
      '\n */\n' +
      method +
      types(o).signature
  }
  const render = (obj) =>
    '{\n' +
    Object.entries(obj)
      .map(([k, v]) => (typeof v === 'string' ? v : 'readonly ' + k + ': ' + render(v)))
      .join('\n') +
    '\n}'
  return render(root)
}
