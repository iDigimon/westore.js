import { Callback, type CallbackOptions } from 'westore.js/callbacks'

const credentials = { appId: 'shop', token: 'token', encodingAESKey: 'A'.repeat(43) }
const platform = { ...credentials, componentAppId: 'platform', receiverUsername: 'gh_shop' }

const shop: typeof credentials & { role?: 'shop' } = credentials
new Callback({ ...shop, messageFormat: 'json' }).on('channels_ec_order_pay', () => {})
new Callback({ ...platform, messageFormat: 'xml' }).on('channels_ec_order_pay', () => {})
const supplier: CallbackOptions<'supplier'> = {
  ...credentials,
  role: 'supplier',
  messageFormat: 'xml',
}
new Callback(supplier).on('dropship_order_new', () => {})
new Callback({ ...platform, role: 'wxa' }).on('channels_ec_order_use_vip_discount', () => ({
  result: 1,
}))

// @ts-expect-error An explicit non-shop type parameter requires the matching runtime role.
new Callback<'wxa'>(credentials)
// @ts-expect-error A platform receiver must pin the authorizer's original username.
new Callback({ ...credentials, componentAppId: 'platform' })
// @ts-expect-error Platform messages use XML.
new Callback({ ...platform, messageFormat: 'json' })
// @ts-expect-error Direct shop messages use JSON.
new Callback({ ...credentials, messageFormat: 'xml' })
// @ts-expect-error Direct talent messages use JSON.
new Callback({ ...credentials, role: 'talent', messageFormat: 'xml' })
// @ts-expect-error reject misspelled receiver bindings
new Callback({ ...credentials, receiverUserName: 'typo' })
