import type { WeStore } from 'westore.js'

/** 按秒查询最近一小时内发生更新的订单。 */
export async function recentOrders(shop: WeStore, end = Math.floor(Date.now() / 1000)) {
  const page = shop.order.getList({
    update_time_range: { start_time: end - 3600, end_time: end },
    page_size: 50,
  })
  return page.withResponse()
}
