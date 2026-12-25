// Tests must only use injected transports or the explicit loopback HTTP server.
import net from 'node:net'
const connect = net.Socket.prototype.connect
net.Socket.prototype.connect = function (...args) {
  const target = Array.isArray(args[0]) ? args[0][0] : args[0]
  if (typeof target === 'object' && target?.host === '127.0.0.1') return connect.apply(this, args)
  if (typeof target === 'number' && args[1] === '127.0.0.1') return connect.apply(this, args)
  throw new Error('External network disabled in tests')
}
