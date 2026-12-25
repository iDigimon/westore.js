import assert from 'node:assert/strict'
import { getEventListeners } from 'node:events'
import { test } from 'node:test'
import WeStore, {
  AbortError,
  ConfigurationError,
  MemoryTokenStore,
  TimeoutError,
  type TokenRecord,
  type TokenStore,
  type Transport,
} from 'westore.js'

const secret = { appId: 'app', appSecret: 'secret' }
const token = (value: string, ttl = 7200) => Response.json({ access_token: value, expires_in: ttl })

test('misspelled credentials cannot select the environment account', (t) => {
  const previous = { id: process.env.WESTORE_APP_ID, secret: process.env.WESTORE_APP_SECRET }
  t.after(() => {
    if (previous.id === undefined) delete process.env.WESTORE_APP_ID
    else process.env.WESTORE_APP_ID = previous.id
    if (previous.secret === undefined) delete process.env.WESTORE_APP_SECRET
    else process.env.WESTORE_APP_SECRET = previous.secret
  })
  process.env.WESTORE_APP_ID = 'env'
  process.env.WESTORE_APP_SECRET = 'env-secret'
  assert.equal(new WeStore({ timeout: 500 }).role, 'shop')
  for (const options of [
    { app_id: 'other', authorizer_access_token: 'private', timeout: 500 },
    { role: 'shop' },
    { [Symbol('appId')]: 'other' },
    Object.defineProperty({}, 'app_id', { value: 'other' }),
    { ...secret, token_type: 'stable' },
    { ...secret, transport: {} },
    { ...secret, tokenStore: { get() {} } },
    { ...secret, onRequest: 'invalid' },
  ])
    assert.throws(() => new WeStore(options as never), ConfigurationError)
  assert.throws(() => WeStore.forSupplier({ ...secret, maxRetry: 1 } as never), ConfigurationError)
})

test('shared token stores coalesce matching refreshes and keep other accounts separate', async () => {
  let calls = 0
  const transport: Transport = {
    async send() {
      return token('issued-' + ++calls)
    },
  }
  const options = { ...secret, transport, tokenStore: new MemoryTokenStore() }
  const results = await Promise.all([
    new WeStore(options).auth.getToken(),
    new WeStore(options).auth.getToken(),
    new WeStore({ ...options, appId: 'other' }).auth.getToken(),
    new WeStore({ ...options, tokenType: 'stable' }).auth.getToken(),
    WeStore.forSupplier(options).auth.getToken(),
    new WeStore({ ...secret, transport }).auth.getToken(),
  ])
  assert.equal(calls, 5)
  assert.equal(results[0], results[1])
  assert.equal(new Set(results).size, 5)
})

test('each shared refresh subscriber has its own timeout and cancellation', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const started = Promise.withResolvers<AbortSignal>()
  const ready = Promise.withResolvers<Response>()
  let calls = 0
  const transport: Transport = {
    async send({ signal }) {
      calls++
      started.resolve(signal)
      return ready.promise
    },
  }
  const options = { ...secret, transport, tokenStore: new MemoryTokenStore(), timeout: 5 }
  const short = new WeStore(options)
  const long = new WeStore(options)
  const controller = new AbortController()
  const timedOut = assert.rejects(short.auth.getToken(), TimeoutError)
  const cancelled = assert.rejects(short.auth.getToken({ signal: controller.signal }), AbortError)
  const survivor = long.auth.getToken({ timeout: 500 })
  const signal = await started.promise
  controller.abort()
  t.mock.timers.tick(5)
  await Promise.all([timedOut, cancelled])
  assert.equal(signal.aborted, false)
  ready.resolve(token('shared'))
  assert.equal(await survivor, 'shared')
  assert.equal(calls, 1)
})

test('last cancellation aborts transport, detaches listeners and permits a new refresh', async () => {
  const started = Promise.withResolvers<AbortSignal>()
  const late = Promise.withResolvers<Response>()
  let calls = 0
  const client = new WeStore({
    ...secret,
    transport: {
      async send({ signal }) {
        if (++calls > 1) return token('new')
        started.resolve(signal)
        return late.promise
      },
    },
  })
  const controller = new AbortController()
  const stop = (event: Event) => event.stopImmediatePropagation()
  controller.signal.addEventListener('abort', stop)
  const pending = client.auth.getToken({ signal: controller.signal })
  const signal = await started.promise
  controller.abort()
  // A replacement started in the same turn must not inherit the cancelled refresh.
  const replacement = client.auth.getToken()
  late.resolve(token('obsolete'))
  await assert.rejects(pending, AbortError)
  assert(signal.aborted)
  assert.deepEqual(getEventListeners(controller.signal, 'abort'), [stop])
  assert.equal(await replacement, 'new')
  await new Promise<void>((resolve) => setImmediate(resolve))
  assert.equal(await client.auth.getToken(), 'new')
  assert.equal(calls, 2)
})

test('cancelling before the refresh starts avoids the store and transport', async () => {
  const controller = new AbortController()
  let calls = 0
  const client = new WeStore({
    ...secret,
    tokenStore: {
      get() {
        calls++
        return undefined
      },
      set() {},
      deleteIfVersion() {},
    },
    transport: {
      async send() {
        calls++
        return token('unused')
      },
    },
  })
  const pending = client.auth.getToken({ signal: controller.signal })
  controller.abort()
  await assert.rejects(pending, AbortError)
  assert.equal(calls, 0)
})

test('malformed cache records are replaced before use', async () => {
  const expiresAt = Date.now() + 60000
  const valid = { token: 'old', version: 'v', expiresAt, refreshAt: expiresAt - 1000 }
  for (const invalid of [
    { token: '  ' },
    { version: 7 },
    { version: ' ' },
    { expiresAt: Infinity },
    { refreshAt: String(expiresAt) },
    { refreshAt: expiresAt + 1 },
  ]) {
    const tokenStore: TokenStore = {
      get: () => ({ ...valid, ...invalid }) as TokenRecord,
      set() {},
      deleteIfVersion() {},
    }
    const client = new WeStore({
      ...secret,
      tokenStore,
      transport: {
        async send() {
          return token('fresh')
        },
      },
    })
    assert.equal(await client.auth.getToken(), 'fresh')
  }
})

test('credentials that expire during storage never reach a business request', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 1000 })
  let saved: TokenRecord | undefined
  const tokenStore: TokenStore = {
    get: () => saved,
    set(_key, record) {
      if (!saved) t.mock.timers.tick(1000)
      saved = record
    },
    deleteIfVersion() {},
  }
  const paths: string[] = []
  const client = new WeStore({
    ...secret,
    tokenStore,
    transport: {
      async send({ path }) {
        paths.push(path)
        return token('v' + paths.length, 1)
      },
    },
  })
  await assert.rejects(client.shop.getInfo(), ConfigurationError)
  assert.equal(await client.auth.getToken(), 'v2')
  assert.deepEqual(paths, ['/cgi-bin/token', '/cgi-bin/token'])
})

test('a cached token expiring before delivery never reaches a business request', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 1000 })
  let calls = 0
  const client = new WeStore({
    ...secret,
    tokenStore: {
      get() {
        // Advance the clock after the cache hit, before the shared promise settles.
        queueMicrotask(() => queueMicrotask(() => t.mock.timers.tick(1000)))
        return { token: 'cached', version: '1', expiresAt: 2000, refreshAt: 1900 }
      },
      set() {},
      deleteIfVersion() {},
    },
    transport: {
      async send() {
        calls++
        return Response.json({ errcode: 0 })
      },
    },
  })
  await assert.rejects(client.shop.getInfo(), ConfigurationError)
  assert.equal(calls, 0)
})

test('failed cache writes release all waiters and allow a new refresh', async () => {
  let calls = 0
  let saved: TokenRecord | undefined
  const tokenStore: TokenStore = {
    get: () => saved,
    async set(_key, record) {
      if (calls === 1) throw new Error('private store error')
      saved = record
    },
    deleteIfVersion() {},
  }
  const options = {
    ...secret,
    tokenStore,
    transport: {
      async send() {
        return token('v' + ++calls)
      },
    },
  }
  const first = new WeStore(options)
  const second = new WeStore(options)
  await Promise.all(
    [first, second].map((client) =>
      assert.rejects(client.auth.getToken(), (error) => {
        assert(error instanceof ConfigurationError)
        assert.doesNotMatch(error.message, /private/)
        return true
      }),
    ),
  )
  assert.equal(await second.auth.getToken(), 'v2')
  assert.equal(await first.auth.getToken(), 'v2')
  assert.equal(calls, 2)
})

test('cancelling while saving cannot let a late write overwrite a newer credential', async () => {
  const writing = Promise.withResolvers<void>()
  const release = Promise.withResolvers<void>()
  let saved: TokenRecord | undefined
  let calls = 0
  const client = new WeStore({
    ...secret,
    tokenStore: {
      get: () => saved,
      async set(_key, record) {
        writing.resolve()
        await release.promise
        saved = record
      },
      deleteIfVersion() {},
    },
    transport: {
      async send() {
        return token('v' + ++calls)
      },
    },
  })
  const controller = new AbortController()
  const first = client.auth.getToken({ signal: controller.signal })
  await writing.promise
  controller.abort()
  await assert.rejects(first, AbortError)
  const second = client.auth.getToken()
  release.resolve()
  assert.equal(await second, 'v1')
  assert.equal(await client.auth.getToken(), 'v1')
  assert.equal(calls, 1)
})

test('the client keeps the transport, store and observer it validated', async () => {
  let sends = 0
  let observations = 0
  const reads = { transport: 0, tokenStore: 0, onRequest: 0 }
  const client = new WeStore({
    ...secret,
    get transport() {
      reads.transport++
      return {
        async send() {
          sends++
          return token('cached')
        },
      }
    },
    get tokenStore() {
      reads.tokenStore++
      return new MemoryTokenStore()
    },
    get onRequest() {
      reads.onRequest++
      return () => {
        observations++
      }
    },
  })
  assert.deepEqual(reads, { transport: 1, tokenStore: 1, onRequest: 1 })
  assert.equal(await client.auth.getToken(), 'cached')
  assert.equal(await client.auth.getToken(), 'cached')
  assert.equal(sends, 1)
  assert.equal(observations, 1)
})

test('a failed invalidation is sanitized and never replays the request', async () => {
  let attempts = 0
  const client = new WeStore({
    ...secret,
    maxRetries: 2,
    tokenStore: {
      get() {
        return undefined
      },
      set() {},
      deleteIfVersion() {
        throw new Error('private details')
      },
    },
    transport: {
      async send({ path }) {
        if (path === '/cgi-bin/token') return token('bad')
        attempts++
        return Response.json({ errcode: 40014 })
      },
    },
  })
  await assert.rejects(client.shop.getInfo(), (error) => {
    assert(error instanceof ConfigurationError)
    assert.doesNotMatch(error.message, /private/)
    return true
  })
  assert.equal(attempts, 1)
})
