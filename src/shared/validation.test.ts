import { describe, expect, test } from 'bun:test'
import type { FieldErrors } from './registration.ts'
import {
  MAX_EMAIL_LENGTH,
  MAX_FULL_NAME_LENGTH,
  normalizeEmail,
  normalizeFullName,
  validateRegistration,
} from './validation.ts'

describe('normalizeEmail', () => {
  test('recorta y pasa a minusculas', () => {
    expect(normalizeEmail('  Ana@Example.COM ')).toBe('ana@example.com')
  })
})

describe('normalizeFullName', () => {
  test('colapsa espacios internos y recorta', () => {
    expect(normalizeFullName('  Ana   Perez  Rojas ')).toBe('Ana Perez Rojas')
  })
})

describe('validateRegistration', () => {
  test('acepta una entrada valida y devuelve valores normalizados', () => {
    const result = validateRegistration({
      email: '  Ana@Example.com ',
      fullName: '  Ana   Perez ',
      shirtSize: 'M',
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    // El correo conserva la capitalizacion original: normalizar es cosa del
    // indice de unicidad, no de lo que se le muestra a la persona.
    expect(result.value.email).toBe('Ana@Example.com')
    expect(result.value.fullName).toBe('Ana Perez')
    expect(result.value.shirtSize).toBe('M')
  })

  const INVALID: Array<[string, unknown, keyof FieldErrors]> = [
    ['correo vacio', { email: '', fullName: 'Ana Perez', shirtSize: 'M' }, 'email'],
    ['correo sin arroba', { email: 'nope', fullName: 'Ana Perez', shirtSize: 'M' }, 'email'],
    ['correo sin dominio', { email: 'a@b', fullName: 'Ana Perez', shirtSize: 'M' }, 'email'],
    ['nombre vacio', { email: 'a@b.com', fullName: '   ', shirtSize: 'M' }, 'fullName'],
    ['nombre de un caracter', { email: 'a@b.com', fullName: 'A', shirtSize: 'M' }, 'fullName'],
    ['talla inexistente', { email: 'a@b.com', fullName: 'Ana Perez', shirtSize: 'XXS' }, 'shirtSize'],
    ['talla vacia', { email: 'a@b.com', fullName: 'Ana Perez', shirtSize: '' }, 'shirtSize'],
    ['talla nula', { email: 'a@b.com', fullName: 'Ana Perez', shirtSize: null }, 'shirtSize'],
    ['talla numerica', { email: 'a@b.com', fullName: 'Ana Perez', shirtSize: 42 }, 'shirtSize'],
  ]

  test.each(INVALID)('rechaza %s', (_name, input, field) => {
    const result = validateRegistration(input)
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.fields[field]).toBeString()
  })

  test('rechaza un correo mas largo que el maximo', () => {
    const email = `${'a'.repeat(MAX_EMAIL_LENGTH)}@example.com`
    const result = validateRegistration({ email, fullName: 'Ana Perez', shirtSize: 'M' })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.fields.email).toBeString()
  })

  test('rechaza un nombre mas largo que el maximo', () => {
    const result = validateRegistration({
      email: 'a@b.com',
      fullName: 'a'.repeat(MAX_FULL_NAME_LENGTH + 1),
      shirtSize: 'M',
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.fields.fullName).toBeString()
  })

  test('acumula los errores de todos los campos a la vez', () => {
    const result = validateRegistration({ email: 'x', fullName: '', shirtSize: 'ZZ' })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(Object.keys(result.fields).sort()).toEqual(['email', 'fullName', 'shirtSize'])
  })

  const GARBAGE: Array<[unknown]> = [[null], [undefined], [42], ['texto'], [[]], [[1, 2]]]

  test.each(GARBAGE)('no lanza con entrada basura: %p', (input) => {
    expect(() => validateRegistration(input)).not.toThrow()
    expect(validateRegistration(input).ok).toBe(false)
  })
})
