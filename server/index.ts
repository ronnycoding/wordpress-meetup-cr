import { createFetchHandler, resolveClientIp } from './app.ts'
import { assertProductionConfig, config } from './config.ts'
import { createRegistrationStore } from './db.ts'
import { fail } from './http.ts'
import { createRateLimiter } from './rate-limit.ts'

assertProductionConfig()

const store = createRegistrationStore(config.databasePath)
const rateLimiter = createRateLimiter({
  max: config.rateLimitMax,
  windowMs: config.rateLimitWindowMs,
})
const handle = createFetchHandler({ store, rateLimiter })

const server = Bun.serve({
  port: config.port,
  async fetch(request, bunServer) {
    try {
      const socketAddress = bunServer.requestIP(request)?.address ?? ''
      return await handle(request, resolveClientIp(request, socketAddress))
    } catch (error) {
      // El detalle va al log del servidor, nunca al cliente.
      console.error('[api] error no controlado', error)
      return fail(500, 'INTERNAL', 'Algo salio mal. Intenta de nuevo en un momento.')
    }
  },
})

console.log(`[api] escuchando en http://localhost:${server.port}`)
console.log(`[api] base de datos: ${config.databasePath}`)

function shutdown(signal: string) {
  console.log(`[api] ${signal} recibido, cerrando`)
  server.stop()
  store.close()
  process.exit(0)
}

process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))
