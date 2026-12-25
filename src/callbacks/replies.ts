import { z } from 'zod'
import { CallbackError } from '../core/errors.js'
import { replies } from '../generated/events.js'

const status = { errcode: z.number().int().safe().default(0), errmsg: z.string().default('ok') }
const amount = z.number().int().safe().nonnegative()
const nonBlank = z.string().refine((value) => value.trim().length > 0)
const member = z
  .object({
    ...status,
    info: z.discriminatedUnion('is_vip', [
      z
        .object({
          is_vip: z.literal(true),
          identity: nonBlank,
          outer_userid: z.string().optional(),
        })
        .strict(),
      z
        .object({
          is_vip: z.literal(false),
          identity: z.string().optional(),
          outer_userid: z.string().optional(),
        })
        .strict(),
    ]),
  })
  .strict()
const discount = z
  .object({
    ...status,
    info: z
      .object({
        vip_discounted_price: amount,
        product_infos: z.array(
          z
            .object({ product_id: nonBlank, sku_id: nonBlank, vip_discounted_price: amount })
            .strict(),
        ),
        unuse_shop_discount: z.union([z.literal(0), z.literal(1)]).optional(),
      })
      .strict(),
  })
  .strict()
const useDiscount = z.object({ ...status, result: z.union([z.literal(1), z.literal(2)]) }).strict()
const delegation = z
  .object({
    resultcode: z.number().int().safe().default(0),
    resultmsg: z.string().default('success'),
  })
  .strict()

interface ReplyStatus {
  errcode?: number
  errmsg?: string
}
/** 已入会时须提供 identity。 */
export type MemberReply = ReplyStatus & {
  info: { outer_userid?: string } & (
    { is_vip: true; identity: string } | { is_vip: false; identity?: string }
  )
}
/** 下单页会员优惠，金额单位为分。 */
export type DiscountReply = ReplyStatus & {
  info: {
    vip_discounted_price: number
    product_infos: { product_id: string; sku_id: string; vip_discounted_price: number }[]
    unuse_shop_discount?: 0 | 1
  }
}
/** result 为 1 时允许下单，为 2 时拒绝。 */
export type UseDiscountReply = ReplyStatus & { result: 1 | 2 }
/** 委托打单关系确认，省略时默认成功。 */
export type DelegationReply = { resultcode?: number; resultmsg?: string }
const models = {
  MemberReply: member,
  DiscountReply: discount,
  UseDiscountReply: useDiscount,
  DelegationReply: delegation,
}
type ReplyModels = {
  MemberReply: MemberReply
  DiscountReply: DiscountReply
  UseDiscountReply: UseDiscountReply
  DelegationReply: DelegationReply
}
type Contracts = (typeof replies)[number]
type Contract<K> = Extract<Contracts, { event: K }>
export type ReplyFor<K extends string> = K extends Contracts['event']
  ? ReplyModels[Contract<K>['model']] | (Contract<K>['required'] extends true ? never : void)
  : void | 'success'

export function replyFor(name: string, value: unknown) {
  const reply = replies.find((r) => r.event === name)
  if (!reply) {
    if (value === undefined || value === 'success') return
    throw new CallbackError('reply')
  }
  const checked = models[reply.model].safeParse(!reply.required && value === undefined ? {} : value)
  if (!checked.success) throw new CallbackError('reply')
  return checked.data
}
