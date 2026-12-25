import { readFileSync } from 'node:fs'

// The Node.js distribution index also contains prereleases and is not sorted by semver.
const latest = new Map()
const order = new Intl.Collator('en', { numeric: true })
for (const { version } of JSON.parse(readFileSync(0, 'utf8'))) {
  const match = /^v(\d+)\.\d+\.\d+$/.exec(version)
  if (!match) continue
  const major = Number(match[1])
  if (major < 22) continue
  const release = version.slice(1)
  if (!latest.has(major) || order.compare(release, latest.get(major)) > 0)
    latest.set(major, release)
}

// Node 24 runs the same tests with coverage and is also the build runtime.
const tooling = latest.get(24)
if (!tooling) throw new Error('Missing Node.js 24 release')
const extra = new Set(['22.0.0'])
for (let major = 22; major <= Math.max(...latest.keys()); major++) {
  const release = latest.get(major)
  if (!release) throw new Error(`Missing Node.js ${major} release`)
  if (release !== tooling) extra.add(release)
}

const tests = Array.from(extra, (version) => ({ script: 'test', 'node-version': version }))
console.log(`tooling=${tooling}`)
console.log(`tests=${JSON.stringify(tests)}`)
console.log(`runtimes=${[...extra].join(' ')}`)
