import { RegistrationForm } from './features/registration/RegistrationForm.tsx'
import { SuccessPanel } from './features/registration/SuccessPanel.tsx'
import { useRegistrationForm } from './features/registration/useRegistrationForm.ts'
import './App.css'
import './features/registration/registration.css'

function App() {
  const form = useRegistrationForm()

  return (
    <section id="center">
      <div className="intro">
        <h1>Registro al meetup</h1>
        <p>
          Aparta tu cupo y contanos tu talla de camiseta para pedir la cantidad
          correcta.
        </p>
      </div>

      {form.submittedRegistration === null ? (
        <RegistrationForm
          values={form.values}
          errors={form.errors}
          formError={form.formError}
          isSubmitting={form.isSubmitting}
          consentAccepted={form.consentAccepted}
          consentError={form.consentError}
          onConsentChange={form.handleConsentChange}
          onChange={form.handleChange}
          onBlur={form.handleBlur}
          onSubmit={form.handleSubmit}
        />
      ) : (
        <SuccessPanel
          registration={form.submittedRegistration}
          onRegisterAnother={form.resetForm}
        />
      )}
    </section>
  )
}

export default App
