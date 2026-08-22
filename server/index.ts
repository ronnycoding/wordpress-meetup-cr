import { assertProductionConfig, config } from './config.ts'
import { createRegistrationStore } from './db.ts'
import { createFetchHandler } from './app.ts'
import { fail } from './http.ts'

assertProductionConfig()

const store = createRegistrationStore(config.databasePath)
const handle = createFetchHandler({ store })

const server = Bun.serve({
  port: config.port,
  async fetch(request) {
    try {
      return await handle(request)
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
