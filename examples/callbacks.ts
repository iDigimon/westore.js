import {
  Callback,
  type CallbackOptions,
  type CallbackInput,
  type VerificationQuery,
} from 'westore.js/callbacks'

/** saveOnce 在数据库中按账号与订单号做幂等写入。不要在回调中无条件发货。 */
export function orderReceiver(
  options: CallbackOptions<'shop'>,
  saveOnce: (appId: string, id: string) => Promise<void>,
) {
  const { appId } = options
  const receiver = new Callback(options)
  receiver.on('channels_ec_order_pay', async (event) => {
    const id = event.order_info?.order_id
    if (id === undefined || !String(id).trim()) throw new Error('支付事件缺少订单号')
    await saveOnce(appId, String(id))
  })
  return {
    get: (query: VerificationQuery) => receiver.verifyUrl(query),
    post: (request: CallbackInput) => receiver.dispatch(request),
  }
}
