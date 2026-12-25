import WeStore, { type TokenProvider } from 'westore.js'

export function forMerchant(appId: string, authorizerAccessToken: TokenProvider) {
  return new WeStore({ appId, authorizerAccessToken })
}

export function forPartners(
  supplierId: string,
  supplierToken: TokenProvider,
  talentId: string,
  talentToken: TokenProvider,
) {
  return {
    supplier: WeStore.forSupplier({ appId: supplierId, accessToken: supplierToken }),
    talent: WeStore.forTalent({ appId: talentId, accessToken: talentToken }),
  }
}
