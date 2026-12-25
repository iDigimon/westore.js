import WeStore, { WeStoreError } from 'westore.js'

// 仅由 pnpm test:live 显式启动。不要把凭据、业务数据或完整请求地址打印到日志。
if (!process.env.WESTORE_APP_ID || !process.env.WESTORE_APP_SECRET) {
  console.error('请在本地设置 WESTORE_APP_ID 与 WESTORE_APP_SECRET 后再进行只读联调。')
  process.exitCode = 1
} else {
  try {
    const shop = new WeStore()
    await shop.auth.getToken()
    const page = await shop.product.getList({ page_size: 1 })
    console.log('取证与商品列表请求成功，本页商品数', page.product_ids?.length ?? 0)
  } catch (e) {
    console.error(
      '只读联调失败',
      e instanceof WeStoreError
        ? [e.name, e.operation, 'errcode' in e ? e.errcode : undefined]
        : '未知错误',
    )
    process.exitCode = 1
  }
}
