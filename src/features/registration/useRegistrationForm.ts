import { useCallback, useEffect, useRef, useState } from 'react'
import { validateRegistration } from '../../shared/validation.ts'
import type { FieldErrors, Registration, RegistrationInput } from '../../shared/registration.ts'
import { submitRegistration } from './api.ts'
import type { RegistrationFormValues } from './RegistrationForm.tsx'

const EMPTY_VALUES: RegistrationFormValues = {
  email: '',
  fullName: '',
  shirtSize: '',
}

function errorsFor(
  values: RegistrationFormValues,
  only?: ReadonlySet<keyof RegistrationFormValues>,
): FieldErrors {
  const result = validateRegistration(values)
  if (result.ok) return {}
  if (only === undefined) return result.fields

  const visible: FieldErrors = {}
  for (const field of Object.keys(result.fields) as Array<keyof FieldErrors>) {
    if (only.has(field)) {
      visible[field] = result.fields[field]
    }
  }
  return visible
}

export function useRegistrationForm() {
  const [values, setValues] = useState<RegistrationFormValues>(EMPTY_VALUES)
  const [touched, setTouched] = useState<ReadonlySet<keyof RegistrationFormValues>>(
    new Set(),
  )
  const [errors, setErrors] = useState<FieldErrors>({})
  const [consentAccepted, setConsentAccepted] = useState(false)
  const [consentError, setConsentError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submittedRegistration, setSubmittedRegistration] =
    useState<Registration | null>(null)

  // Evita setState despues de desmontar y descarta respuestas en vuelo.
  const abortRef = useRef<AbortController | null>(null)
  useEffect(() => () => abortRef.current?.abort(), [])

  const handleChange = useCallback(
    (field: keyof RegistrationFormValues, value: string) => {
      const next = { ...values, [field]: value }
      setValues(next)
      // Solo se re-evaluan los campos ya tocados: nadie ve un error
      // por un campo que todavia no ha terminado de escribir.
      setErrors(errorsFor(next, touched))
      setFormError(null)
    },
    [touched, values],
  )

  const handleBlur = useCallback(
    (field: keyof RegistrationFormValues) => {
      const nextTouched = new Set(touched).add(field)
      setTouched(nextTouched)
      setErrors(errorsFor(values, nextTouched))
    },
    [touched, values],
  )

  const handleSubmit = useCallback(
    async (event: { preventDefault: () => void }) => {
      event.preventDefault()
      // Doble clic rapido: el segundo envio se ignora.
      if (isSubmitting) return

      // El consentimiento se valida aparte: no es un dato que se guarde,
      // es la condicion para poder guardar los demas.
      if (!consentAccepted) {
        setConsentError('Necesitamos tu confirmacion para guardar estos datos.')
        setFormError('Revisa los datos marcados antes de enviar.')
        return
      }

      const validated = validateRegistration(values)
      if (!validated.ok) {
        setTouched(new Set(['email', 'fullName', 'shirtSize']))
        setErrors(validated.fields)
        setFormError('Revisa los datos marcados antes de enviar.')
        return
      }

      abortRef.current?.abort()
      const controller = new AbortController()
      abortRef.current = controller

      setIsSubmitting(true)
      setFormError(null)

      const result = await submitRegistration(
        validated.value satisfies RegistrationInput,
        controller.signal,
      )

      if (controller.signal.aborted) return
      setIsSubmitting(false)

      if (result.ok) {
        setSubmittedRegistration(result.registration)
        return
      }

      switch (result.error.code) {
        case 'EMAIL_TAKEN':
          setErrors({ email: 'Este correo ya esta registrado.' })
          setTouched((current) => new Set(current).add('email'))
          setFormError(null)
          break
        case 'VALIDATION_FAILED':
          setErrors(result.error.fields ?? {})
          setTouched(new Set(['email', 'fullName', 'shirtSize']))
          setFormError(result.error.message)
          break
        default:
          // Los valores se conservan: el error es recuperable reintentando.
          setFormError(result.error.message)
      }
    },
    [consentAccepted, isSubmitting, values],
  )

  const handleConsentChange = useCallback((accepted: boolean) => {
    setConsentAccepted(accepted)
    if (accepted) setConsentError(null)
  }, [])

  const resetForm = useCallback(() => {
    abortRef.current?.abort()
    abortRef.current = null
    setValues(EMPTY_VALUES)
    setConsentAccepted(false)
    setConsentError(null)
    setTouched(new Set())
    setErrors({})
    setFormError(null)
    setIsSubmitting(false)
    setSubmittedRegistration(null)
  }, [])

  return {
    values,
    errors,
    consentAccepted,
    consentError,
    formError,
    isSubmitting,
    submittedRegistration,
    handleChange,
    handleConsentChange,
    handleBlur,
    handleSubmit,
    resetForm,
  }
}
