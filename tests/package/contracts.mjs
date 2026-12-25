import { readFileSync } from 'node:fs'
function read(name) {
  return readFileSync('tests/fixtures/' + name + '.jsonl', 'utf8')
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line))
}
// Type-check every reference input against the installed declarations.
export function contractConsumer() {
  const routes = new Map(read('routes').map((r) => [r.id, r.input]))
  const clients = {
    shop: 'new WeStore',
    supplier: 'WeStore.forSupplier',
    wxa: 'WeStore.forWxa',
    talent: 'WeStore.forTalent',
    league: 'WeStore.forLeague',
  }
  const code = ["import WeStore from 'westore.js'"]
  for (const [role, factory] of Object.entries(clients)) {
    for (const mode of ['appSecret', 'authorizerAccessToken'])
      code.push(
        'const ' + role + mode + ' = ' + factory + "({appId:'account'," + mode + ":'credential'})",
      )
  }
  for (const c of read('contracts')) {
    const input = JSON.stringify(routes.get(c.id)).replace(
      '"@file"',
      "{filename:'f.png',data:Buffer.from('data')}",
    )
    const arg = c.body.length + c.query.length ? input : ''
    code.push(c.role + 'appSecret.' + c.name + '(' + arg + ')')
    if (!c.delegated) code.push('// @ts-expect-error delegated callers cannot access this method')
    code.push(c.role + 'authorizerAccessToken.' + c.name + '(' + arg + ')')
  }
  return code.join('\n') + '\n'
}
