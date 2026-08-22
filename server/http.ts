import type { ApiError, ApiErrorCode, FieldErrors } from '../src/shared/registration.ts'

const JSON_HEADERS = { 'content-type': 'application/json; charset=utf-8' }

export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...JSON_HEADERS, ...headers },
  })
}

/**
 * Toda respuesta de error sale por aqui: forma unica y sin filtrar
 * mensajes de SQL, rutas de archivos ni stack traces al cliente.
 */
export function fail(
  status: number,
  code: ApiErrorCode,
  message: string,
  extra: { fields?: FieldErrors; headers?: Record<string, string> } = {},
): Response {
  const body: ApiError = { error: { code, message } }
  if (extra.fields !== undefined) {
    body.error.fields = extra.fields
  }
  return json(body, status, extra.headers ?? {})
}
