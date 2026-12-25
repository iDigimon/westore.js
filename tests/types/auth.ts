import WeStore, { type AccountOptions, type WeStoreOptions } from 'westore.js'

const misspelled = { app_id: 'other', authorizer_access_token: 'other', timeout: 500 }
// @ts-expect-error valid timeout must not hide misspelled credential fields
new WeStore(misspelled)
// @ts-expect-error invalid external credential option
new WeStore({ appId: 'shop', accessToken: 'token', authorizer_access_token: 'other' })
// @ts-expect-error client configuration keys are checked on role factories too
WeStore.forSupplier({ appId: 'supplier', appSecret: 'secret', maxRetry: 1 })
// @ts-expect-error the client does not accept a request-scoped signal
WeStore.forLeague({ appId: 'league', accessToken: 'token', signal: new AbortController().signal })

const delegated = new WeStore({ appId: 'shop', authorizerAccessToken: 'token', timeout: 500 })
// @ts-expect-error the inferred delegated client cannot issue its own token
void delegated.auth.fetchToken()
void new WeStore({ timeout: 100 }).auth.fetchToken()

declare const shopOptions: WeStoreOptions
declare const talentOptions: AccountOptions<'talent'>
void new WeStore(shopOptions).auth.getToken()
void WeStore.forTalent(talentOptions).auth.getToken()

// Generic factories can pass their options through without losing credential inference.
function createShop<T extends WeStoreOptions>(options: T) {
  return new WeStore(options)
}
function createSupplier<T extends AccountOptions<'supplier'>>(options: T) {
  return WeStore.forSupplier(options)
}
void createShop({ appId: 'shop', appSecret: 'secret' }).auth.fetchToken()
const supplier = createSupplier({ appId: 'supplier', accessToken: 'token' })
// @ts-expect-error an external token is still an external token after wrapping
void supplier.auth.fetchToken()

new WeStore({
  appId: 'shop',
  accessToken: 'token',
  onRequest(details) {
    const operation: string = details.operation
    void operation
  },
})
