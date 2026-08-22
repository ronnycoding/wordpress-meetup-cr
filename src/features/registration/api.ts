import type {
  ApiError,
  ApiErrorCode,
  FieldErrors,
  Registration,
  RegistrationInput,
} from '../../shared/registration.ts'

export type SubmitResult =
  | { ok: true; registration: Registration }
  | {
      ok: false
      error: { code: ApiErrorCode; message: string; fields?: FieldErrors }
    }

const NETWORK_ERROR = {
  ok: false as const,
  error: {
    code: 'INTERNAL' as const,
    message:
      'No pudimos conectar con el servidor. Revisa tu conexion e intenta de nuevo.',
  },
}

function isApiError(body: unknown): body is ApiError {
  return (
    typeof body === 'object' &&
    body !== null &&
    'error' in body &&
    typeof (body as ApiError).error?.message === 'string'
  )
}

/**
 * Devuelve un resultado discriminado en vez de lanzar: la UI trata un 409
 * y un fallo de red por el mismo camino, sin try/catch en el componente.
 */
export async function submitRegistration(
  input: RegistrationInput,
  signal?: AbortSignal,
): Promise<SubmitResult> {
  let response: Response
  try {
    // Ruta relativa: en desarrollo la resuelve el proxy de Vite.
    response = await fetch('/api/registrations', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(input),
      signal,
    })
  } catch {
    return NETWORK_ERROR
  }

  let body: unknown
  try {
    body = await response.json()
  } catch {
    return NETWORK_ERROR
  }

  if (response.ok) {
    return { ok: true, registration: body as Registration }
  }

  if (isApiError(body)) {
    return { ok: false, error: body.error }
  }

  // El servidor respondio algo que no sigue el contrato: no se muestra crudo.
  return {
    ok: false,
    error: {
      code: 'INTERNAL',
      message: 'Algo salio mal. Intenta de nuevo en un momento.',
    },
  }
}
