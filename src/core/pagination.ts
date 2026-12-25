import { AbortError, ResponseValidationError } from './errors.js'
import type { Pagination, Values } from './operation.js'
import { record } from './json.js'

/** 每个迭代器有自己的页码和已用游标。提前退出时不会预取下一页。 */
export async function* iteratePages(
  operation: string,
  page: Pagination,
  first: unknown,
  initial: Values,
  signal: AbortSignal | undefined,
  fetchPage: (params: Values) => Promise<unknown>,
) {
  const { cursor, more, items, index } = page
  const byIndex = cursor === 'page_index' || (index && initial[index] !== undefined)
  const seen = new Set([initial[cursor]])
  let pageIndex = Number(initial.page_index ?? 1)
  let data = first
  while (record(data)) {
    const values = data[items] ?? []
    const entries = Array.isArray(values) ? values : [values]
    for (const item of entries) {
      if (signal?.aborted) throw new AbortError(operation)
      yield item
    }
    if (signal?.aborted) throw new AbortError(operation)
    const flag = more ? data[more] : undefined
    if (flag === false || flag === 'false' || flag === 0) return
    const hasMore = flag === true || flag === 'true' || flag === 1
    const next = data[cursor]
    // 达人橱窗显式按页码查询时也依赖 last_buffer 判断结束或重复。
    if (cursor !== 'page_index') {
      if (!next && !hasMore) return
      if (!next || seen.has(next)) throw new ResponseValidationError(operation, [cursor])
      seen.add(next)
    }
    if (byIndex) {
      if (more && !hasMore) return
      if (!entries.length) {
        if (hasMore) throw new ResponseValidationError(operation, [items])
        return
      }
      data = await fetchPage({ ...initial, page_index: ++pageIndex })
    } else {
      data = await fetchPage({ ...initial, [cursor]: next })
    }
  }
}
