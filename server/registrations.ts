import { normalizeEmail, validateRegistration } from '../src/shared/validation.ts'
import { config } from './config.ts'
import type { RegistrationStore } from './db.ts'
import { isUniqueViolation } from './db.ts'
import { fail, json } from './http.ts'
import type { RateLimiter } from './rate-limit.ts'

const TOO_LARGE = Symbol('too-large')

export type RegistrationsDeps = {
  store: RegistrationStore
  rateLimiter: RateLimiter
  clientIp: string
}

/** Hash salteado: la IP solo sirve para frenar abuso, no se guarda en claro. */
function hashIp(ip: string): string | null {
  if (ip === '') return null
  return new Bun.CryptoHasher('sha256')
    .update(`${config.ipHashSalt}:${ip}`)
    .digest('hex')
}

async function readJsonBody(request: Request): Promise<unknown | typeof TOO_LARGE> {
  const declared = request.headers.get('content-length')
  if (declared !== null && Number(declared) > config.maxBodyBytes) {
    return TOO_LARGE
  }

  // No basta con confiar en content-length: puede mentir o no venir.
  const raw = await request.text()
  if (raw.length > config.maxBodyBytes) {
    return TOO_LARGE
  }

  return JSON.parse(raw) as unknown
}

export async function handleCreateRegistration(
  request: Request,
  deps: RegistrationsDeps,
): Promise<Response> {
  const contentType = request.headers.get('content-type') ?? ''
  if (!contentType.toLowerCase().includes('application/json')) {
    return fail(415, 'VALIDATION_FAILED', 'El cuerpo debe ser application/json.')
  }

  const limit = deps.rateLimiter.check(deps.clientIp)
  if (!limit.allowed) {
    return fail(
      429,
      'RATE_LIMITED',
      'Demasiados registros desde esta conexion. Intenta de nuevo mas tarde.',
      { headers: { 'retry-after': String(limit.retryAfterSeconds) } },
    )
  }

  let body: unknown
  try {
    const parsed = await readJsonBody(request)
    if (parsed === TOO_LARGE) {
      return fail(413, 'VALIDATION_FAILED', 'El cuerpo de la peticion es demasiado grande.')
    }
    body = parsed
  } catch {
    return fail(422, 'VALIDATION_FAILED', 'El cuerpo no es JSON valido.')
  }

  const validated = validateRegistration(body)
  if (!validated.ok) {
    return fail(422, 'VALIDATION_FAILED', 'Revisa los datos del formulario.', {
      fields: validated.fields,
    })
  }

  const { email, fullName, shirtSize } = validated.value

  try {
    const registration = deps.store.insertRegistration({
      email,
      emailNorm: normalizeEmail(email),
      fullName,
      shirtSize,
      ipHash: hashIp(deps.clientIp),
    })
    return json(registration, 201)
  } catch (error) {
    // La deduplicacion se resuelve con la restriccion UNIQUE y no con un
    // SELECT previo: asi dos envios simultaneos no crean dos filas.
    if (isUniqueViolation(error)) {
      return fail(409, 'EMAIL_TAKEN', 'Este correo ya esta registrado.')
    }
    throw error
  }
}
