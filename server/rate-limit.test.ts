import { describe, expect, test } from 'bun:test'
import { createRateLimiter } from './rate-limit.ts'

describe('createRateLimiter', () => {
  // El reloj se inyecta en vez de esperar en tiempo real: sin esperas,
  // sin pruebas inestables.
  test('permite hasta el maximo y bloquea el siguiente', () => {
    const limiter = createRateLimiter({ max: 2, windowMs: 1000 })
    expect(limiter.check('ip', 0).allowed).toBe(true)
    expect(limiter.check('ip', 100).allowed).toBe(true)
    expect(limiter.check('ip', 200).allowed).toBe(false)
  })

  test('devuelve los segundos que faltan para reintentar', () => {
    const limiter = createRateLimiter({ max: 1, windowMs: 10_000 })
    limiter.check('ip', 0)
    const blocked = limiter.check('ip', 2_000)
    expect(blocked.allowed).toBe(false)
    if (blocked.allowed) return
    expect(blocked.retryAfterSeconds).toBe(8)
  })

  test('la ventana expira y vuelve a permitir', () => {
    const limiter = createRateLimiter({ max: 1, windowMs: 1000 })
    expect(limiter.check('ip', 0).allowed).toBe(true)
    expect(limiter.check('ip', 500).allowed).toBe(false)
    expect(limiter.check('ip', 1_001).allowed).toBe(true)
  })

  test('un rechazo no consume cuota adicional', () => {
    const limiter = createRateLimiter({ max: 1, windowMs: 1000 })
    limiter.check('ip', 0)
    limiter.check('ip', 100)
    limiter.check('ip', 200)
    // Si los rechazos contaran, la ventana se extenderia sola y nunca abriria.
    expect(limiter.check('ip', 1_001).allowed).toBe(true)
  })

  test('las claves son independientes entre si', () => {
    const limiter = createRateLimiter({ max: 1, windowMs: 1000 })
    expect(limiter.check('a', 0).allowed).toBe(true)
    expect(limiter.check('b', 0).allowed).toBe(true)
    expect(limiter.check('a', 1).allowed).toBe(false)
  })
})
