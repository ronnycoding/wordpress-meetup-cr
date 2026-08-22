export type RateLimitResult =
  | { allowed: true }
  | { allowed: false; retryAfterSeconds: number }

export type RateLimiter = {
  check: (key: string, now?: number) => RateLimitResult
  reset: () => void
}

export type RateLimiterOptions = {
  max: number
  windowMs: number
}

/**
 * Ventana deslizante en memoria del proceso.
 *
 * Limitacion conocida: el estado se pierde al reiniciar y no se comparte
 * entre procesos. Con un solo proceso es suficiente para el volumen de un
 * meetup; si esto escala horizontalmente hay que moverlo a almacenamiento
 * compartido.
 */
export function createRateLimiter(options: RateLimiterOptions): RateLimiter {
  const hits = new Map<string, number[]>()

  return {
    check(key, now = Date.now()) {
      const windowStart = now - options.windowMs
      const recent = (hits.get(key) ?? []).filter((at) => at > windowStart)

      if (recent.length >= options.max) {
        // Un 429 no consume cuota adicional: no se registra este intento.
        const oldest = recent[0] as number
        const retryAfterMs = oldest + options.windowMs - now
        hits.set(key, recent)
        return {
          allowed: false,
          retryAfterSeconds: Math.max(1, Math.ceil(retryAfterMs / 1000)),
        }
      }

      recent.push(now)
      hits.set(key, recent)
      return { allowed: true }
    },
    reset() {
      hits.clear()
    },
  }
}
