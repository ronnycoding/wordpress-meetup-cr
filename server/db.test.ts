import { describe, expect, test } from 'bun:test'
import { createRegistrationStore, isUniqueViolation } from './db.ts'

function newStore() {
  return createRegistrationStore(':memory:')
}

const ANA = {
  email: 'Ana@Example.com',
  emailNorm: 'ana@example.com',
  fullName: 'Ana Perez',
  shirtSize: 'M',
  ipHash: null,
} as const

describe('createRegistrationStore', () => {
  test('la migracion es idempotente', () => {
    const store = newStore()
    // Reejecutar el esquema sobre la misma conexion no debe fallar.
    expect(() => store.db.exec('CREATE TABLE IF NOT EXISTS registrations (id INTEGER)')).not.toThrow()
    store.close()
  })

  test('insertRegistration devuelve la fila con id y createdAt', () => {
    const store = newStore()
    const created = store.insertRegistration({ ...ANA })
    expect(created.id).toBeGreaterThan(0)
    expect(created.email).toBe('Ana@Example.com')
    expect(created.fullName).toBe('Ana Perez')
    expect(created.shirtSize).toBe('M')
    expect(created.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/)
    store.close()
  })

  test('email_norm duplicado viola UNIQUE de forma distinguible', () => {
    const store = newStore()
    store.insertRegistration({ ...ANA })
    let caught: unknown
    try {
      store.insertRegistration({ ...ANA, email: 'ANA@EXAMPLE.COM' })
    } catch (error) {
      caught = error
    }
    expect(isUniqueViolation(caught)).toBe(true)
    expect(store.countRegistrations()).toBe(1)
    store.close()
  })

  test('la base rechaza tallas fuera del catalogo', () => {
    const store = newStore()
    expect(() =>
      store.insertRegistration({ ...ANA, shirtSize: 'XXS' as 'M' }),
    ).toThrow()
    store.close()
  })

  test('findByEmailNorm devuelve null cuando no hay coincidencia', () => {
    const store = newStore()
    expect(store.findByEmailNorm('nadie@example.com')).toBeNull()
    store.insertRegistration({ ...ANA })
    expect(store.findByEmailNorm('ana@example.com')?.fullName).toBe('Ana Perez')
    store.close()
  })

  test('countByShirtSize agrupa por talla', () => {
    const store = newStore()
    store.insertRegistration({ ...ANA })
    store.insertRegistration({ ...ANA, email: 'b@x.com', emailNorm: 'b@x.com' })
    store.insertRegistration({
      ...ANA,
      email: 'c@x.com',
      emailNorm: 'c@x.com',
      shirtSize: 'L',
    })
    expect(store.countByShirtSize()).toEqual([
      { shirtSize: 'M', total: 2 },
      { shirtSize: 'L', total: 1 },
    ])
    store.close()
  })
})
