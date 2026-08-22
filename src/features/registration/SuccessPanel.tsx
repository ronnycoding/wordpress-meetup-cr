import { useEffect, useRef } from 'react'
import { SHIRT_SIZE_LABELS } from '../../shared/registration.ts'
import type { Registration } from '../../shared/registration.ts'

export type SuccessPanelProps = {
  registration: Registration
  onRegisterAnother: () => void
}

export function SuccessPanel({ registration, onRegisterAnother }: SuccessPanelProps) {
  const headingRef = useRef<HTMLHeadingElement>(null)

  // El formulario desaparece al enviarse: sin esto el foco se perderia
  // y un lector de pantalla no anunciaria la confirmacion.
  useEffect(() => {
    headingRef.current?.focus()
  }, [])

  return (
    <section className="success-panel" aria-labelledby="success-heading">
      <h2 id="success-heading" ref={headingRef} tabIndex={-1}>
        Listo, quedaste registrado
      </h2>
      <p>
        Te esperamos, <strong>{registration.fullName}</strong>. Apuntamos una
        camiseta talla <strong>{SHIRT_SIZE_LABELS[registration.shirtSize]}</strong> a
        nombre de <strong>{registration.email}</strong>.
      </p>
      <button className="submit secondary" type="button" onClick={onRegisterAnother}>
        Registrar a otra persona
      </button>
    </section>
  )
}
