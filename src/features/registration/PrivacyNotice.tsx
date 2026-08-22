import { ORGANIZERS_CONTACT, RETENTION_DAYS } from './privacy.ts'

export type PrivacyNoticeProps = {
  accepted: boolean
  error: string | null
  onToggle: (accepted: boolean) => void
}

/**
 * El aviso va junto al formulario y no tras un enlace: el consentimiento
 * tiene que ser informado en el momento del envio.
 */
export function PrivacyNotice({ accepted, error, onToggle }: PrivacyNoticeProps) {
  return (
    <section className="privacy-notice" aria-labelledby="privacy-heading">
      <h2 id="privacy-heading">Que hacemos con tus datos</h2>
      <ul>
        <li>
          Guardamos tu <strong>correo</strong>, tu <strong>nombre completo</strong>{' '}
          y tu <strong>talla de camiseta</strong>.
        </li>
        <li>
          Guardamos ademas un <strong>codigo derivado de tu direccion IP</strong>{' '}
          (no la direccion en si) solo para evitar registros automatizados.
        </li>
        <li>
          Los usamos unicamente para organizar el meetup y pedir las camisetas.
          No los compartimos ni los usamos para enviarte publicidad.
        </li>
        <li>
          Los borramos a mas tardar <strong>{RETENTION_DAYS} dias despues del
          evento</strong>. Si queres que los borremos antes, escribinos a{' '}
          <a href={`mailto:${ORGANIZERS_CONTACT}`}>{ORGANIZERS_CONTACT}</a>.
        </li>
      </ul>
      <p className="privacy-law">
        Tratamos tus datos conforme a la Ley 8968 de Proteccion de la Persona
        frente al Tratamiento de sus Datos Personales.
      </p>

      <div className="consent">
        <label className="consent-label" htmlFor="consent">
          <input
            id="consent"
            type="checkbox"
            checked={accepted}
            aria-invalid={error !== null}
            aria-describedby={error !== null ? 'consent-error' : undefined}
            onChange={(event) => onToggle(event.target.checked)}
          />
          <span>Entiendo y acepto que guarden estos datos.</span>
        </label>
        {error !== null && (
          <p className="field-error" id="consent-error">
            {error}
          </p>
        )}
      </div>
    </section>
  )
}
