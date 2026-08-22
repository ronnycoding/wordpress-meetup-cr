import { SHIRT_SIZES } from './registration.ts'
import type { FieldErrors, RegistrationInput, ShirtSize } from './registration.ts'

export const MAX_EMAIL_LENGTH = 254
export const MIN_FULL_NAME_LENGTH = 2
export const MAX_FULL_NAME_LENGTH = 120

// Deliberadamente permisiva: la RFC 5322 completa rechaza correos validos
// mas a menudo de lo que atrapa erratas reales.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

/** Clave de deduplicacion: mismo correo escrito distinto es el mismo correo. */
export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase()
}

/** Colapsa espacios internos y recorta los extremos. */
export function normalizeFullName(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ')
}

export type ValidationResult =
  | { ok: true; value: RegistrationInput }
  | { ok: false; fields: FieldErrors }

function isShirtSize(value: unknown): value is ShirtSize {
  return (
    typeof value === 'string' &&
    (SHIRT_SIZES as readonly string[]).includes(value)
  )
}

function asRecord(input: unknown): Record<string, unknown> {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    return {}
  }
  return input as Record<string, unknown>
}

/**
 * Valida entrada no confiable. Nunca lanza: cualquier basura devuelve ok:false.
 * El cliente la usa para feedback inmediato, el servidor como frontera de confianza.
 */
export function validateRegistration(input: unknown): ValidationResult {
  const source = asRecord(input)
  const fields: FieldErrors = {}

  const email = typeof source.email === 'string' ? source.email.trim() : ''
  if (email.length === 0) {
    fields.email = 'El correo es obligatorio.'
  } else if (email.length > MAX_EMAIL_LENGTH) {
    fields.email = `El correo no puede superar los ${MAX_EMAIL_LENGTH} caracteres.`
  } else if (!EMAIL_PATTERN.test(email)) {
    fields.email = 'Escribe un correo valido, por ejemplo nombre@ejemplo.com.'
  }

  const fullName =
    typeof source.fullName === 'string' ? normalizeFullName(source.fullName) : ''
  if (fullName.length === 0) {
    fields.fullName = 'El nombre completo es obligatorio.'
  } else if (fullName.length < MIN_FULL_NAME_LENGTH) {
    fields.fullName = `El nombre debe tener al menos ${MIN_FULL_NAME_LENGTH} caracteres.`
  } else if (fullName.length > MAX_FULL_NAME_LENGTH) {
    fields.fullName = `El nombre no puede superar los ${MAX_FULL_NAME_LENGTH} caracteres.`
  }

  const shirtSize = source.shirtSize
  if (shirtSize === undefined || shirtSize === null || shirtSize === '') {
    fields.shirtSize = 'Elige una talla.'
  } else if (!isShirtSize(shirtSize)) {
    fields.shirtSize = 'Elige una talla valida de la lista.'
  }

  if (Object.keys(fields).length > 0) {
    return { ok: false, fields }
  }

  // Se conserva el correo tal como lo escribio la persona;
  // la forma normalizada solo se usa como clave de unicidad.
  return { ok: true, value: { email, fullName, shirtSize: shirtSize as ShirtSize } }
}
