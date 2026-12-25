import { RequestValidationError } from '../core/errors.js'
import type { Operation, Values } from '../core/operation.js'

export function conditions(o: Operation, p: Values) {
  const bad = (...fields: string[]): never => {
    throw new RequestValidationError(o.name, fields)
  }
  const present = (v: unknown) =>
    v !== undefined && v !== null && v !== '' && (!Array.isArray(v) || v.length > 0)
  const one = (obj: Values, keys: string[]) => {
    if (keys.filter((k) => present(obj[k])).length !== 1) bad(...keys)
  }
  for (const keys of o.one ?? []) one(p, keys)
  if (o.any && !o.any.some((k) => present(p[k]))) bad(...o.any)
  const range = (lo: unknown, hi: unknown, max: number, key: string) => {
    if (typeof lo !== 'number' || typeof hi !== 'number' || lo < 0 || hi < lo || hi - lo > max)
      bad(key)
  }
  if (o.time === 'order') {
    if (!p.create_time_range && !p.update_time_range) bad('create_time_range', 'update_time_range')
    for (const k of ['create_time_range', 'update_time_range']) {
      const v = p[k] as Values | undefined
      if (v) range(v.start_time, v.end_time, 7 * 86400, k)
    }
  }
  if (o.time === 'afterSale' || o.time === 'commission') {
    const keys = ['create', 'update'].map((k) =>
      o.time === 'afterSale'
        ? (['begin_' + k + '_time', 'end_' + k + '_time'] as const)
        : ([k + '_time_gt', k + '_time_lt'] as const),
    )
    const selected = keys.filter(([lo, hi]) => lo in p || hi in p)
    if (selected.length !== 1) bad(...keys.flat())
    const [lo, hi] = selected[0]!
    range(p[lo], p[hi], o.time === 'afterSale' ? 86400 : Infinity, lo)
    if (o.time === 'commission' && p[lo] === p[hi]) bad(lo, hi)
  }
  if (o.name === 'headSupplier.order.getList' && !p.order_id)
    one(p, ['create_time_range', 'update_time_range'])
  if (o.name === 'window.getProductList' && 'page_index' in p && 'last_buffer' in p)
    bad('page_index', 'last_buffer')
  if (o.name === 'league.item.getList' && Number(p.page_index ?? 1) * Number(p.page_size) > 5000)
    bad('page_index', 'page_size')
  if (o.name === 'order.search' && !Object.keys(p.search_condition as Values).length)
    bad('search_condition')
  if (
    o.name.startsWith('promoter.') &&
    o.one?.length === 2 &&
    p.product_id !== undefined &&
    !p.shop_appid
  )
    bad('shop_appid')
  if (
    o.name === 'promoter.getPromoteProductDetail' &&
    (p.plan_type === 3 || p.plan_type === 4) &&
    !p.head_supplier_appid
  )
    bad('head_supplier_appid')
  if (['product.add', 'product.update'].includes(o.name)) {
    if (p.deliver_method === 3 && !present(p.deliver_acct_type)) bad('deliver_acct_type')
    if (Array.isArray(p.deliver_acct_type) && p.deliver_acct_type.some((n) => n < 1 || n > 4))
      bad('deliver_acct_type')
  }
  if (['logistics.ewaybill.createOrder', 'logistics.ewaybill.preCreateOrder'].includes(o.name)) {
    const list = p.ec_order_list as Values[]
    if (!list.length) bad('ec_order_list')
    for (const v of list) {
      if (v.ewaybill_order_code !== undefined || v.ewaybill_order_appid !== undefined) {
        if (
          !String(v.ewaybill_order_code ?? '').trim() ||
          !String(v.ewaybill_order_appid ?? '').trim()
        )
          bad('ewaybill_order_code', 'ewaybill_order_appid')
        if (
          v.ec_order_id !== undefined ||
          v.ds_order_id !== undefined ||
          v.supply_order_id !== undefined
        )
          bad('ec_order_id', 'ds_order_id', 'supply_order_id')
      } else if (o.role === 'supplier') {
        if ('ec_order_id' in v) bad('ec_order_id')
        one(v, ['ds_order_id', 'supply_order_id'])
      } else {
        if ('ds_order_id' in v || 'supply_order_id' in v || !present(v.ec_order_id))
          bad('ec_order_id')
      }
    }
  }
  if (o.file && o.query.upload_type) {
    const url = o.file === 'file' ? 'file_url' : 'img_url'
    if (p.upload_type === 0) {
      if (!(o.file in p) || url in p) bad(o.file, url)
      if (o.name === 'image.upload' && !(Number(p.width) > 0 && Number(p.height) > 0))
        bad('width', 'height')
    } else if (!p[url] || o.file in p) bad(url, o.file)
  }
}
