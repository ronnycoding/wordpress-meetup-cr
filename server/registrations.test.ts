import { beforeEach, describe, expect, test } from 'bun:test'
import { createFetchHandler, resolveClientIp } from './app.ts'
import type { ApiError, Registration } from '../src/shared/registration.ts'
import type { RegistrationStore } from './db.ts'
import { createRegistrationStore } from './db.ts'
import { createRateLimiter } from './rate-limit.ts'

const URL_REGISTRATIONS = 'http://localhost/api/registrations'

let store: RegistrationStore
let handle: ReturnType<typeof createFetchHandler>

// Base nueva por prueba: el orden de ejecucion no puede importar.
beforeEach(() => {
  store = createRegistrationStore(':memory:')
  handle = createFetchHandler({
    store,
    rateLimiter: createRateLimiter({ max: 100, windowMs: 60_000 }),
  })
})

function post(body: unknown, init: RequestInit = {}) {
  return new Request(URL_REGISTRATIONS, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
    ...init,
  })
}

const VALID = { email: 'Ana@Example.com', fullName: 'Ana Perez', shirtSize: 'M' }

describe('POST /api/registrations', () => {
  test('201 crea el registro y lo persiste', async () => {
    const response = await handle(post(VALID), '1.1.1.1')
    expect(response.status).toBe(201)

    const created = (await response.json()) as Registration
    expect(created.id).toBeGreaterThan(0)
    expect(created.email).toBe('Ana@Example.com')

    expect(store.countRegistrations()).toBe(1)
    expect(store.findByEmailNorm('ana@example.com')?.fullName).toBe('Ana Perez')
  })

  test('409 con el mismo correo en otra capitalizacion y con espacios', async () => {
    await handle(post(VALID), '1.1.1.1')
    const response = await handle(
      post({ ...VALID, email: '  ANA@example.COM  ' }),
      '1.1.1.1',
    )
    expect(response.status).toBe(409)
    expect(((await response.json()) as ApiError).error.code).toBe('EMAIL_TAKEN')
    expect(store.countRegistrations()).toBe(1)
  })

  test('422 con errores por campo y sin escribir nada', async () => {
    const response = await handle(
      post({ email: 'nope', fullName: 'A', shirtSize: 'XXS' }),
      '1.1.1.1',
    )
    expect(response.status).toBe(422)

    const body = (await response.json()) as ApiError
    expect(body.error.code).toBe('VALIDATION_FAILED')
    expect(Object.keys(body.error.fields ?? {}).sort()).toEqual([
      'email',
      'fullName',
      'shirtSize',
    ])
    expect(store.countRegistrations()).toBe(0)
  })

  test('422 con JSON malformado, no 500', async () => {
    const response = await handle(post('{oops'), '1.1.1.1')
    expect(response.status).toBe(422)
    expect(store.countRegistrations()).toBe(0)
  })

  test('rechaza una talla fuera del catalogo aunque llegue directo a la API', async () => {
    const response = await handle(post({ ...VALID, shirtSize: 'XXS' }), '1.1.1.1')
    expect(response.status).toBe(422)
    expect(store.countRegistrations()).toBe(0)
  })

  test('415 si el content-type no es JSON', async () => {
    const response = await handle(
      new Request(URL_REGISTRATIONS, {
        method: 'POST',
        headers: { 'content-type': 'text/plain' },
        body: 'hola',
      }),
      '1.1.1.1',
    )
    expect(response.status).toBe(415)
  })

  test('413 con un cuerpo sobredimensionado', async () => {
    const response = await handle(
      post({ ...VALID, fullName: 'a'.repeat(20_000) }),
      '1.1.1.1',
    )
    expect(response.status).toBe(413)
    expect(store.countRegistrations()).toBe(0)
  })

  test('405 en metodos distintos de POST', async () => {
    const response = await handle(new Request(URL_REGISTRATIONS), '1.1.1.1')
    expect(response.status).toBe(405)
    expect(response.headers.get('allow')).toBe('POST')
  })

  test('429 al superar el rate limit, con Retry-After', async () => {
    const limited = createFetchHandler({
      store,
      rateLimiter: createRateLimiter({ max: 1, windowMs: 60_000 }),
    })
    expect((await limited(post(VALID), '9.9.9.9')).status).toBe(201)

    const response = await limited(
      post({ ...VALID, email: 'otra@example.com' }),
      '9.9.9.9',
    )
    expect(response.status).toBe(429)
    expect(((await response.json()) as ApiError).error.code).toBe('RATE_LIMITED')
    expect(Number(response.headers.get('retry-after'))).toBeGreaterThan(0)
  })

  test('el rate limit es por IP', async () => {
    const limited = createFetchHandler({
      store,
      rateLimiter: createRateLimiter({ max: 1, windowMs: 60_000 }),
    })
    expect((await limited(post(VALID), '1.1.1.1')).status).toBe(201)
    expect(
      (await limited(post({ ...VALID, email: 'b@x.com' }), '2.2.2.2')).status,
    ).toBe(201)
  })

  test('8 envios simultaneos del mismo correo crean una sola fila', async () => {
    const responses = await Promise.all(
      Array.from({ length: 8 }, () => handle(post(VALID), '1.1.1.1')),
    )
    const statuses = responses.map((response) => response.status).sort()
    expect(statuses.filter((status) => status === 201)).toHaveLength(1)
    expect(statuses.filter((status) => status === 409)).toHaveLength(7)
    expect(store.countRegistrations()).toBe(1)
  })

  test('ninguna respuesta de error filtra SQL ni rutas de archivos', async () => {
    const bodies = await Promise.all([
      handle(post({ email: 'x' }), '1.1.1.1').then((r) => r.text()),
      handle(post('{roto'), '1.1.1.1').then((r) => r.text()),
    ])
    for (const body of bodies) {
      expect(body).not.toInclude('SQLITE')
      expect(body).not.toInclude('/Users/')
      expect(body).not.toInclude('server/')
    }
  })
})

describe('GET /api/health', () => {
  test('responde ok con el conteo actual', async () => {
    await handle(post(VALID), '1.1.1.1')
    const response = await handle(new Request('http://localhost/api/health'), '1.1.1.1')
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ status: 'ok', registrations: 1 })
  })
})

describe('resolveClientIp', () => {
  test('ignora X-Forwarded-For cuando no se confia en el proxy', () => {
    // TRUST_PROXY es false por defecto: si se leyera la cabecera, cualquiera
    // podria rotarla y saltarse el rate limit.
    const request = new Request(URL_REGISTRATIONS, {
      headers: { 'x-forwarded-for': '6.6.6.6' },
    })
    expect(resolveClientIp(request, '1.1.1.1')).toBe('1.1.1.1')
  })
})
