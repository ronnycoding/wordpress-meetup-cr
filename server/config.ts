function envNumber(name: string, fallback: number): number {
  const raw = process.env[name]
  if (raw === undefined || raw.trim() === '') return fallback
  const parsed = Number(raw)
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(`${name} debe ser un numero positivo, se recibio: ${raw}`)
  }
  return parsed
}

export const config = {
  port: envNumber('PORT', 3001),
  databasePath: process.env.DATABASE_PATH ?? './data/registrations.sqlite',
  /** Sal para el hash de IP. Obligatoria en produccion. */
  ipHashSalt: process.env.IP_HASH_SALT ?? '',
  rateLimitMax: envNumber('RATE_LIMIT_MAX', 5),
  rateLimitWindowMs: envNumber('RATE_LIMIT_WINDOW_MS', 600_000),
  /** Cuerpo maximo aceptado en POST /api/registrations. */
  maxBodyBytes: envNumber('MAX_BODY_BYTES', 4096),
  /** Solo confiar en X-Forwarded-For si hay un proxy propio delante. */
  trustProxy: process.env.TRUST_PROXY === 'true',
  staticDir: process.env.STATIC_DIR ?? './dist',
  isProduction: process.env.NODE_ENV === 'production',
}

export function assertProductionConfig(): void {
  if (config.isProduction && config.ipHashSalt.trim() === '') {
    throw new Error(
      'IP_HASH_SALT es obligatoria en produccion: sin sal el hash de IP es reversible.',
    )
  }
}
