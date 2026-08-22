import type { FormEvent } from 'react'
import { SHIRT_SIZES, SHIRT_SIZE_LABELS } from '../../shared/registration.ts'
import type { FieldErrors, ShirtSize } from '../../shared/registration.ts'
import { PrivacyNotice } from './PrivacyNotice.tsx'

/**
 * Los valores del formulario admiten talla vacia (estado inicial);
 * RegistrationInput no, porque el servidor nunca recibe una talla vacia.
 */
export type RegistrationFormValues = {
  email: string
  fullName: string
  shirtSize: ShirtSize | ''
}

export type RegistrationFormProps = {
  values: RegistrationFormValues
  errors: FieldErrors
  formError: string | null
  isSubmitting: boolean
  consentAccepted: boolean
  consentError: string | null
  onConsentChange: (accepted: boolean) => void
  onChange: (field: keyof RegistrationFormValues, value: string) => void
  onBlur: (field: keyof RegistrationFormValues) => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
}

/**
 * Componente de presentacion: no hace peticiones ni guarda estado propio.
 * La logica de envio vive en useRegistrationForm.
 */
export function RegistrationForm({
  values,
  errors,
  formError,
  isSubmitting,
  consentAccepted,
  consentError,
  onConsentChange,
  onChange,
  onBlur,
  onSubmit,
}: RegistrationFormProps) {
  return (
    <form className="registration-form" onSubmit={onSubmit} noValidate>
      <p className="form-hint">
        Todos los campos son obligatorios.
      </p>

      <div className="field">
        <label htmlFor="email">Correo electronico</label>
        <input
          id="email"
          name="email"
          type="email"
          value={values.email}
          autoComplete="email"
          inputMode="email"
          aria-invalid={errors.email !== undefined}
          aria-describedby={errors.email !== undefined ? 'email-error' : undefined}
          onChange={(event) => onChange('email', event.target.value)}
          onBlur={() => onBlur('email')}
        />
        {errors.email !== undefined && (
          <p className="field-error" id="email-error">
            {errors.email}
          </p>
        )}
      </div>

      <div className="field">
        <label htmlFor="fullName">Nombre completo</label>
        <input
          id="fullName"
          name="fullName"
          type="text"
          value={values.fullName}
          autoComplete="name"
          aria-invalid={errors.fullName !== undefined}
          aria-describedby={
            errors.fullName !== undefined ? 'fullName-error' : undefined
          }
          onChange={(event) => onChange('fullName', event.target.value)}
          onBlur={() => onBlur('fullName')}
        />
        {errors.fullName !== undefined && (
          <p className="field-error" id="fullName-error">
            {errors.fullName}
          </p>
        )}
      </div>

      {/* Radios y no un select: menos toques en movil y todas las tallas a la vista. */}
      <fieldset
        className="field sizes"
        aria-invalid={errors.shirtSize !== undefined}
        aria-describedby={
          errors.shirtSize !== undefined ? 'shirtSize-error' : undefined
        }
      >
        <legend>Talla de camiseta</legend>
        <div className="size-options">
          {SHIRT_SIZES.map((size) => (
            <label className="size-option" key={size} htmlFor={`size-${size}`}>
              <input
                id={`size-${size}`}
                type="radio"
                name="shirtSize"
                value={size}
                checked={values.shirtSize === size}
                onChange={(event) => onChange('shirtSize', event.target.value)}
                onBlur={() => onBlur('shirtSize')}
              />
              <span>{SHIRT_SIZE_LABELS[size]}</span>
            </label>
          ))}
        </div>
        {errors.shirtSize !== undefined && (
          <p className="field-error" id="shirtSize-error">
            {errors.shirtSize}
          </p>
        )}
      </fieldset>

      <PrivacyNotice
        accepted={consentAccepted}
        error={consentError}
        onToggle={onConsentChange}
      />

      {/* Los errores de formulario se anuncian sin robar el foco. */}
      <div className="form-status" role="status" aria-live="polite">
        {formError !== null && <p className="form-error">{formError}</p>}
      </div>

      <button className="submit" type="submit" disabled={isSubmitting}>
        {isSubmitting ? 'Enviando...' : 'Registrarme'}
      </button>
    </form>
  )
}
