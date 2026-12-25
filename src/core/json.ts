/** Node 22's reviver exposes the original JSON token before Number rounding.
 * An untyped extension keeps its exact decimal digits. A declared integer must
 * still pass the schema's safe integer check.
 */
export function parseJSON(input: string): unknown {
  return JSON.parse(input, (_key: string, value: unknown, context?: { source: string }) => {
    if (typeof value !== 'number') return value
    if (!Number.isFinite(value)) throw new RangeError('Non-finite JSON number')
    if (Number.isInteger(value) && !Number.isSafeInteger(value)) {
      if (!context || !/^-?\d+$/.test(context.source)) throw new RangeError('Unsafe JSON number')
      return context.source
    }
    return value
  })
}
