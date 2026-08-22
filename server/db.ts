import { Database, SQLiteError } from 'bun:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import type { Registration, ShirtSize } from '../src/shared/registration.ts'
import { SHIRT_SIZES } from '../src/shared/registration.ts'

// Migracion idempotente: arrancar dos veces es seguro.
// El CHECK se genera desde SHIRT_SIZES para que catalogo y base no se separen.
const SHIRT_SIZE_CHECK = SHIRT_SIZES.map((size) => `'${size}'`).join(',')

const SCHEMA = `
CREATE TABLE IF NOT EXISTS registrations (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  email       TEXT    NOT NULL,
  email_norm  TEXT    NOT NULL UNIQUE,
  full_name   TEXT    NOT NULL,
  shirt_size  TEXT    NOT NULL CHECK (shirt_size IN (${SHIRT_SIZE_CHECK})),
  created_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  ip_hash     TEXT
);

CREATE INDEX IF NOT EXISTS idx_registrations_created_at
  ON registrations (created_at);
`

type RegistrationRow = {
  id: number
  email: string
  full_name: string
  shirt_size: ShirtSize
  created_at: string
}

function toRegistration(row: RegistrationRow): Registration {
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    shirtSize: row.shirt_size,
    createdAt: row.created_at,
  }
}

export type NewRegistration = {
  email: string
  emailNorm: string
  fullName: string
  shirtSize: ShirtSize
  ipHash: string | null
}

export type RegistrationStore = {
  db: Database
  insertRegistration: (row: NewRegistration) => Registration
  findByEmailNorm: (emailNorm: string) => Registration | null
  countRegistrations: () => number
  countByShirtSize: () => Array<{ shirtSize: ShirtSize; total: number }>
  close: () => void
}

/** `true` cuando el fallo es la violacion de UNIQUE sobre email_norm. */
export function isUniqueViolation(error: unknown): boolean {
  return error instanceof SQLiteError && error.code === 'SQLITE_CONSTRAINT_UNIQUE'
}

/**
 * Unica puerta de acceso a SQL del proyecto. Los handlers HTTP consumen
 * estas sentencias preparadas y no escriben SQL suelto.
 */
export function createRegistrationStore(path: string): RegistrationStore {
  if (path !== ':memory:') {
    mkdirSync(dirname(path), { recursive: true })
  }

  const db = new Database(path, { create: true })
  db.exec('PRAGMA journal_mode = WAL')
  db.exec('PRAGMA foreign_keys = ON')
  db.exec(SCHEMA)

  // Preparadas una sola vez, no por peticion.
  // bun:sqlite exige el prefijo $ en los parametros nombrados.
  type InsertParams = {
    $email: string
    $emailNorm: string
    $fullName: string
    $shirtSize: ShirtSize
    $ipHash: string | null
  }

  const insertStatement = db.query<RegistrationRow, InsertParams>(`
    INSERT INTO registrations (email, email_norm, full_name, shirt_size, ip_hash)
    VALUES ($email, $emailNorm, $fullName, $shirtSize, $ipHash)
    RETURNING id, email, full_name, shirt_size, created_at
  `)

  const findStatement = db.query<RegistrationRow, [string]>(`
    SELECT id, email, full_name, shirt_size, created_at
    FROM registrations
    WHERE email_norm = ?
  `)

  const countStatement = db.query<{ total: number }, []>(
    'SELECT COUNT(*) AS total FROM registrations',
  )

  const sizeStatement = db.query<{ shirt_size: ShirtSize; total: number }, []>(`
    SELECT shirt_size, COUNT(*) AS total
    FROM registrations
    GROUP BY shirt_size
    ORDER BY total DESC
  `)

  return {
    db,
    insertRegistration(row) {
      const inserted = insertStatement.get({
        $email: row.email,
        $emailNorm: row.emailNorm,
        $fullName: row.fullName,
        $shirtSize: row.shirtSize,
        $ipHash: row.ipHash,
      })
      if (inserted === null) {
        throw new Error('El INSERT no devolvio ninguna fila')
      }
      return toRegistration(inserted)
    },
    findByEmailNorm(emailNorm) {
      const found = findStatement.get(emailNorm)
      return found === null ? null : toRegistration(found)
    },
    countRegistrations() {
      return countStatement.get()?.total ?? 0
    },
    countByShirtSize() {
      return sizeStatement
        .all()
        .map((row) => ({ shirtSize: row.shirt_size, total: row.total }))
    },
    close() {
      db.close()
    },
  }
}
