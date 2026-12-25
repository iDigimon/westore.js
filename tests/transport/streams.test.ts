import assert from 'node:assert/strict'
import { createReadStream } from 'node:fs'
import { Readable } from 'node:stream'
import { setImmediate } from 'node:timers/promises'
import { test } from 'node:test'
import WeStore, {
  AbortError,
  ConfigurationError,
  ConnectionError,
  RequestValidationError,
  TimeoutError,
  type Transport,
} from 'westore.js'

const auth = { appId: 'shop', accessToken: 'token' }
const upload = (data: Readable | ReadableStream<Uint8Array>) => ({
  media: { filename: 'image.png', size: 3, data },
})
const consume: Transport = {
  async send({ data }) {
    await new Response(data).arrayBuffer()
    return Response.json({})
  },
}

test('pre-aborted calls and invalid parameters release streams before authentication', async () => {
  let credentials = 0
  const client = new WeStore({
    appId: auth.appId,
    accessToken() {
      credentials++
      return auth.accessToken
    },
    transport: consume,
  })
  for (const reason of ['signal', 'options', 'params', 'filename', 'size']) {
    let cancelled = 0
    const web = new ReadableStream<Uint8Array>({
      cancel() {
        cancelled++
      },
    })
    // Opening this file fails asynchronously, even if parameter validation fails first.
    const node = createReadStream(new URL('./absent-upload.png', import.meta.url))
    const closed = new Promise<void>((resolve) => node.once('close', resolve))
    for (const source of [node, web]) {
      const { media } = upload(source)
      if (reason === 'filename') media.filename = ''
      if (reason === 'size') media.size = 0
      const params = { media, ...(reason === 'params' ? { invalid: true } : {}) }
      const options =
        reason === 'signal'
          ? { signal: AbortSignal.abort() }
          : reason === 'options'
            ? { timeout: 0 }
            : {}
      await assert.rejects(
        client.qualification.uploadImage(params, options),
        reason === 'signal'
          ? AbortError
          : reason === 'options'
            ? ConfigurationError
            : RequestValidationError,
      )
    }
    assert(node.destroyed)
    await closed
    assert.equal(cancelled, 1)
    assert.equal(web.locked, false)
  }
  assert.equal(credentials, 0)
})

test('Node streams are closed on partial consumption and when autoDestroy is disabled', async () => {
  for (const partial of [false, true]) {
    const source = new Readable({
      autoDestroy: false,
      read() {
        this.push(Buffer.from('abc'))
        if (!partial) this.push(null)
      },
    })
    const client = new WeStore({
      ...auth,
      transport: partial
        ? {
            async send({ data }) {
              assert(data instanceof ReadableStream)
              const reader = data.getReader()
              await reader.read() // multipart header
              assert.equal(Buffer.from((await reader.read()).value!).toString(), 'abc')
              reader.releaseLock()
              return Response.json({})
            },
          }
        : consume,
    })
    await client.qualification.uploadImage(upload(source))
    assert(source.destroyed)
  }
})

test('upload snapshots mutable bytes before awaiting the token', async () => {
  const bytes = Buffer.from('old')
  let files = 0
  let reads = 0
  const client = new WeStore({
    ...auth,
    transport: {
      async send({ data, headers }) {
        const form = await new Response(data, { headers }).formData()
        const file = form.get('media')
        assert(file instanceof Blob)
        assert.equal(await file.text(), 'old')
        return Response.json({})
      },
    },
  })
  const pending = client.qualification.uploadImage({
    get media() {
      files++
      return {
        filename: 'a.png',
        get data() {
          reads++
          return bytes
        },
      }
    },
  })
  bytes.write('new')
  await pending
  assert.equal(files, 1)
  assert.equal(reads, 1)
})

test('a Node stream error while waiting for credentials rejects without sending', async () => {
  const credential = Promise.withResolvers<string>()
  let sent = false
  const client = new WeStore({
    appId: auth.appId,
    accessToken: () => credential.promise,
    transport: {
      async send() {
        sent = true
        return Response.json({})
      },
    },
  })
  const source = new Readable({ read() {} })
  const request = client.qualification.uploadImage(upload(source))
  source.destroy(new Error('private path'))
  await setImmediate()
  credential.resolve('token')
  await assert.rejects(request, { name: 'RequestValidationError', fields: ['media'] })
  assert.equal(sent, false)
})

test('failed or cancelled credentials release the upload without reading it', async () => {
  for (const abort of [false, true]) {
    let reads = 0
    const source = new Readable({
      read() {
        reads++
      },
    })
    const credential = Promise.withResolvers<string>()
    const client = new WeStore({
      appId: auth.appId,
      accessToken: () => credential.promise,
      transport: consume,
    })
    const ac = new AbortController()
    const pending = client.qualification.uploadImage(upload(source), { signal: ac.signal })
    if (abort) ac.abort()
    else credential.reject(new Error('private credential error'))
    await assert.rejects(pending, abort ? AbortError : ConfigurationError)
    assert(source.destroyed)
    credential.resolve('token')
    await setImmediate()
    assert.equal(reads, 0)
  }
})

test('timeout and cancellation interrupt pending Node and Web upload reads', async () => {
  const node = new Readable({ read() {} })
  const client = new WeStore({ ...auth, transport: consume })
  await assert.rejects(
    client.qualification.uploadImage(upload(node), { timeout: 30 }),
    TimeoutError,
  )
  assert(node.destroyed)

  const reading = Promise.withResolvers<void>()
  let cancelled = false
  const source = new ReadableStream<Uint8Array>(
    {
      pull() {
        reading.resolve()
      },
      cancel() {
        cancelled = true
      },
    },
    { highWaterMark: 0 },
  )
  const ac = new AbortController()
  const pending = client.qualification.uploadImage(upload(source), { signal: ac.signal })
  await reading.promise
  ac.abort()
  await assert.rejects(pending, AbortError)
  assert(cancelled)
  assert.equal(source.locked, false)
})

test('response readers cancel in-flight and late responses from a custom transport', async () => {
  for (const late of [false, true]) {
    const started = Promise.withResolvers<void>()
    const gate = Promise.withResolvers<void>()
    let cancelled = false
    const source = new ReadableStream<Uint8Array>(
      {
        pull() {
          started.resolve()
        },
        cancel() {
          cancelled = true
        },
      },
      { highWaterMark: 0 },
    )
    const client = new WeStore({
      ...auth,
      transport: {
        async send() {
          if (late) {
            started.resolve()
            await gate.promise
          }
          return new Response(source)
        },
      },
    })
    const ac = new AbortController()
    const pending = client.shop.getInfo({ signal: ac.signal })
    await started.promise
    ac.abort()
    await assert.rejects(pending, AbortError)
    gate.resolve()
    await setImmediate()
    assert(cancelled)
    assert.equal(source.locked, false)
  }
})

test('unused streams are released on an early response or a transport failure', async () => {
  for (const fail of [true, false]) {
    let cancelled = 0
    const data = new ReadableStream<Uint8Array>({
      cancel() {
        cancelled++
        throw new Error('cleanup failed')
      },
    })
    const client = new WeStore({
      ...auth,
      transport: {
        async send() {
          if (fail) throw new Error('unavailable')
          return Response.json({ errcode: 0 })
        },
      },
    })
    const call = client.qualification.uploadImage(upload(data))
    if (fail) await assert.rejects(call, ConnectionError)
    else assert.equal((await call).errcode, 0)
    assert.equal(cancelled, 1)
    assert.equal(data.locked, false)
  }
})

test('Web uploads preserve existing readers and release their own readers after errors', async () => {
  const client = new WeStore({ ...auth, transport: consume })
  const source = new ReadableStream<Uint8Array>(
    {
      pull(controller) {
        controller.error(new Error('private path'))
      },
    },
    { highWaterMark: 0 },
  )
  const reader = source.getReader()
  await assert.rejects(client.qualification.uploadImage(upload(source)), RequestValidationError)
  assert(source.locked)
  reader.releaseLock()
  await assert.rejects(client.qualification.uploadImage(upload(source)), {
    name: 'RequestValidationError',
    fields: ['media'],
  })
  assert.equal(source.locked, false)
})

test('a response over the size limit is cancelled even without Content-Length', async () => {
  let cancelled = false
  const chunk = new Uint8Array(1024 * 1024)
  const source = new ReadableStream({
    pull(controller) {
      controller.enqueue(chunk)
    },
    cancel() {
      cancelled = true
    },
  })
  const client = new WeStore({
    ...auth,
    transport: {
      async send() {
        return new Response(source)
      },
    },
  })
  await assert.rejects(client.shop.getInfo(), { name: 'ResponseValidationError', fields: ['size'] })
  assert(cancelled)
  assert.equal(source.locked, false)
})
