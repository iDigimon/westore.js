import { writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'

// Node 22.0.0 的 require 仍需 CJS。ESM 只转出同一份类和类型，保证跨入口 instanceof 可用。
const require = createRequire(import.meta.url)
for (const name of ['index', 'callbacks']) {
  const source = './' + name + '.cjs'
  const target = 'dist/' + name
  const sdk = require('../dist/' + name + '.cjs')
  const names = Object.keys(sdk).filter((key) => key !== 'default')
  let js = `import sdk from '${source}'\nexport const { ${names.join(', ')} } = sdk\n`
  let types = `export * from '${source}'\n`
  if (name === 'index') {
    js += 'export default sdk.default\n'
    types += `export { WeStore as default } from '${source}'\n`
  }
  writeFileSync(target + '.js', js)
  writeFileSync(target + '.d.ts', types)
}
