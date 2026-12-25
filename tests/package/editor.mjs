import assert from 'node:assert/strict'
import { join } from 'node:path'
import ts from 'typescript'

/**
 * 用有效的消费端代码检查已安装包的类型提示。
 * @param {string} dir
 * @param {'mts' | 'cts'} extension
 */
export function verifyEditor(dir, extension) {
  const file = join(dir, 'editor.' + extension)
  const imports =
    extension === 'mts'
      ? "import * as SDK from 'westore.js'\nimport * as C from 'westore.js/callbacks'"
      : "import SDK = require('westore.js')\nimport C = require('westore.js/callbacks')"
  const code = `${imports}
const app=new SDK.WeStore()
const configured=new SDK.WeStore({timeout:100})
const call=app.product.getList({page_size:1},{timeout:500})
call.withResponse().then(({data})=>data.product_ids)
const talent=SDK.WeStore.forTalent({appId:'a',accessToken:'t'})
talent.window.getProductList({page_size:1})
const callback=new C.Callback({appId:'a',token:'t',encodingAESKey:'key'})
const platform=new C.Callback({appId:'a',token:'t',encodingAESKey:'key',componentAppId:'p',receiverUsername:'gh_a'})
callback.on('channels_ec_order_pay',event=>{void event.order_info?.order_id})
`
  const options = {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.NodeNext,
    types: ['node'],
    strict: true,
    skipLibCheck: true,
  }
  const service = ts.createLanguageService({
    ...ts.sys,
    useCaseSensitiveFileNames: () => ts.sys.useCaseSensitiveFileNames,
    getCompilationSettings: () => options,
    getCurrentDirectory: () => dir,
    getDefaultLibFileName: ts.getDefaultLibFilePath,
    getScriptFileNames: () => [file],
    getScriptVersion: (path) => (path === file ? String(code.length) : '1'),
    getScriptSnapshot(path) {
      const source = path === file ? code : ts.sys.readFile(path)
      if (source !== undefined) return ts.ScriptSnapshot.fromString(source)
    },
  })
  /** @param {string} prefix */
  function position(prefix) {
    const index = code.indexOf(prefix)
    assert.notEqual(index, -1, prefix)
    return index + prefix.length
  }
  /**
   * @param {string} prefix
   * @param {string[]} expected
   * @param {string[]} [excluded]
   */
  function completions(prefix, expected, excluded = []) {
    const list = service.getCompletionsAtPosition(file, position(prefix), {})?.entries ?? []
    const names = new Set(list.map((item) => item.name))
    for (const item of expected) assert(names.has(item), prefix + ' missing ' + item)
    for (const item of excluded) assert(!names.has(item), prefix + ' unexpected ' + item)
  }
  /**
   * @param {string} prefix
   * @param {RegExp} pattern
   */
  function hover(prefix, pattern) {
    const info = service.getQuickInfoAtPosition(file, position(prefix))
    assert.match(ts.displayPartsToString(info?.documentation), pattern, prefix)
  }
  /**
   * @param {string} prefix
   * @param {string} entry
   */
  function declaration(prefix, entry) {
    const definitions = service.getDefinitionAtPosition(file, position(prefix)) ?? []
    const target = join('westore.js', 'dist', entry + '.d.cts')
    assert(
      definitions.some((d) => d.fileName.endsWith(target) && d.textSpan.length > 0),
      prefix + ' should resolve to ' + target,
    )
  }
  try {
    assert.deepEqual(
      service.getSemanticDiagnostics(file).map((d) => d.messageText),
      [],
    )
    completions(
      'configured=new SDK.WeStore({',
      ['appId', 'appSecret', 'accessToken', 'tokenStore', 'maxRetries'],
      ['role', 'signal'],
    )
    completions("componentAppId:'p',", ['receiverUsername', 'messageFormat'])
    completions('app.', ['product', 'order', 'image', 'media', 'request'], ['window'])
    completions('talent.', ['window', 'commission'], ['order'])
    completions('app.product.', ['getList', 'get', 'stock', 'gift'])
    completions('event.order_info?.', ['order_id', 'pay_time'])
    hover('app.product.', /获取商品列表/)
    hover('app.product.getList({', /每页/)
    hover('page_size:1},{', /毫秒/)
    hover('call.', /复用/)
    declaration('app.product.', 'index')
    declaration('event.order_info?.', 'callbacks')
  } finally {
    service.dispose()
  }
}
