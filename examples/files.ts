import type { WeStore } from 'westore.js'

export async function uploadImage(shop: WeStore, data: Buffer, width: number, height: number) {
  const result = await shop.image.upload({
    upload_type: 0,
    resp_type: 1,
    width,
    height,
    media: { filename: 'product.png', data, contentType: 'image/png' },
  })
  return result.pic_file?.img_url
}

export function downloadMedia(shop: WeStore, mediaId: string) {
  return shop.media.get({ media_id: mediaId })
}
