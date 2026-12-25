import type { WeStore } from 'westore.js'

/** 列表只返回 ID，按需要主动读取一件商品。 */
export async function firstProduct(shop: WeStore) {
  const { product_ids } = await shop.product.getList({ page_size: 10 })
  const id = product_ids?.[0]
  if (id === undefined) return
  return (await shop.product.get({ product_id: String(id) })).product
}

/** 使用调用方管理的终止信号，避免无界收集。 */
export async function* productIds(shop: WeStore, signal: AbortSignal) {
  for await (const id of shop.product.getList({ page_size: 20 }, { signal })) yield String(id)
}
