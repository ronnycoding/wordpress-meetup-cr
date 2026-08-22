/**
 * Contrato compartido entre el formulario React y la API Bun.
 * Este modulo no puede depender del DOM ni de APIs de Bun/Node:
 * se ejecuta tal cual en el navegador y en el servidor.
 */

/** Catalogo unico de tallas. La UI y la base de datos derivan de aqui. */
export const SHIRT_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'] as const

export type ShirtSize = (typeof SHIRT_SIZES)[number]

/** Etiquetas legibles para la UI. */
export const SHIRT_SIZE_LABELS: Record<ShirtSize, string> = {
  XS: 'XS',
  S: 'S',
  M: 'M',
  L: 'L',
  XL: 'XL',
  XXL: '2XL',
  XXXL: '3XL',
}

/** Datos que envia el formulario. */
export type RegistrationInput = {
  email: string
  fullName: string
  shirtSize: ShirtSize
}

/** Registro ya persistido. */
export type Registration = RegistrationInput & {
  id: number
  createdAt: string
}

export type ApiErrorCode =
  | 'VALIDATION_FAILED'
  | 'EMAIL_TAKEN'
  | 'RATE_LIMITED'
  | 'INTERNAL'

/** Errores por campo, con la misma forma que RegistrationInput. */
export type FieldErrors = Partial<Record<keyof RegistrationInput, string>>

/** Cuerpo de toda respuesta de error de la API. */
export type ApiError = {
  error: {
    code: ApiErrorCode
    message: string
    fields?: FieldErrors
  }
}
