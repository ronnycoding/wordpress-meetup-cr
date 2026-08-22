import { join, normalize } from 'node:path'
import { config } from './config.ts'
import type { RegistrationStore } from './db.ts'
import { fail, json } from './http.ts'
import type { RateLimiter } from './rate-limit.ts'
import { handleCreateRegistration } from './registrations.ts'

export type AppDeps = {
  store: RegistrationStore
  rateLimiter: RateLimiter
}

/**
 * X-Forwarded-For solo se lee cuando hay un proxy propio delante:
 * de lo contrario cualquiera puede falsificarlo y saltarse el rate limit.
 */
export function resolveClientIp(request: Request, socketAddress: string): string {
  if (!config.trustProxy) return socketAddress
  const forwarded = request.headers.get('x-forwarded-for')
  if (forwarded === null) return socketAddress
  return forwarded.split(',')[0]?.trim() ?? socketAddress
}

/** Evita que `GET /../../etc/passwd` escape del directorio estatico. */
function resolveStaticPath(pathname: string): string | null {
  const relative = normalize(decodeURIComponent(pathname)).replace(/^(\.\.[/\\])+/, '')
  if (relative.includes('..')) return null
  return join(config.staticDir, relative)
}

async function serveStatic(pathname: string): Promise<Response> {
  const filePath = resolveStaticPath(pathname === '/' ? '/index.html' : pathname)
  if (filePath !== null) {
    const file = Bun.file(filePath)
    if (await file.exists()) {
      return new Response(file)
    }
  }

  // Fallback SPA: cualquier ruta desconocida devuelve el index.
  const index = Bun.file(join(config.staticDir, 'index.html'))
  if (await index.exists()) {
    return new Response(index, { headers: { 'content-type': 'text/html' } })
  }

  return new Response('Not found', { status: 404 })
}

export function createFetchHandler(deps: AppDeps) {
  return async function handle(request: Request, clientIp = ''): Promise<Response> {
    const url = new URL(request.url)

    if (url.pathname === '/api/health') {
      if (request.method !== 'GET') {
        return fail(405, 'VALIDATION_FAILED', 'Metodo no permitido.', {
          headers: { allow: 'GET' },
        })
      }
      return json({ status: 'ok', registrations: deps.store.countRegistrations() })
    }

    if (url.pathname === '/api/registrations') {
      if (request.method !== 'POST') {
        return fail(405, 'VALIDATION_FAILED', 'Metodo no permitido.', {
          headers: { allow: 'POST' },
        })
      }
      return handleCreateRegistration(request, {
        store: deps.store,
        rateLimiter: deps.rateLimiter,
        clientIp,
      })
    }

    if (url.pathname.startsWith('/api/')) {
      return fail(404, 'VALIDATION_FAILED', 'Recurso no encontrado.')
    }

    if (config.isProduction) {
      return serveStatic(url.pathname)
    }

    // En desarrollo Vite sirve el front; aqui solo vive la API.
    return fail(404, 'VALIDATION_FAILED', 'Recurso no encontrado.')
  }
}
