import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import WeStore from 'westore.js'
import { firstProduct, productIds } from '../../examples/products.js'
import { recentOrders } from '../../examples/orders.js'
import { uploadImage, downloadMedia } from '../../examples/files.js'
import { orderReceiver } from '../../examples/callbacks.js'
import { forPartners, forMerchant } from '../../examples/accounts.js'
test('example calls against the local transport', async () => {
  const client = new WeStore({
    appId: 'x',
    accessToken: 'token',
    transport: {
      async send(r) {
        if (r.path.endsWith('/media/get')) return new Response('data')
        return Response.json({
          product_ids: ['x'],
          product: { title: 'sample' },
          pic_file: { img_url: 'https://example.org/a' },
          order_id_list: ['o'],
        })
      },
    },
  })
  assert.equal((await firstProduct(client))?.title, 'sample')
  assert.deepEqual(await Array.fromAsync(productIds(client, new AbortController().signal)), ['x'])
  assert.deepEqual((await recentOrders(client)).data.order_id_list, ['o'])
  assert.equal(await uploadImage(client, Buffer.from('image'), 10, 10), 'https://example.org/a')
  assert.equal((await downloadMedia(client, 'media')).toString(), 'data')
  assert.equal(forPartners('s', 't', 'a', 'b').supplier.role, 'supplier')
  assert.equal(forMerchant('shop', 'test').role, 'shop')
})
test('business sink handles duplicate payment notification exactly once', async () => {
  const paid = new Set<string>()
  const handler = orderReceiver(
    { appId: 'app', token: 'token', encodingAESKey: 'A'.repeat(43) },
    async (appId, id) => {
      paid.add(appId + '/' + id)
    },
  )
  const line = readFileSync('tests/fixtures/callback_samples.jsonl', 'utf8')
    .split('\n')
    .find((line) => line.includes('channels_ec_order_pay'))!
  const msg = JSON.parse(line).json
  for (let i = 0; i < 2; i++) assert.equal((await handler.post(msg)).status, 200)
  assert.deepEqual([...paid], ['app/9007199254740993'])
})
