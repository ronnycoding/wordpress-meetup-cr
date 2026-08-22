import { useState } from 'react'
import { RegistrationForm } from './features/registration/RegistrationForm.tsx'
import type { RegistrationFormValues } from './features/registration/RegistrationForm.tsx'
import './App.css'
import './features/registration/registration.css'

const EMPTY_VALUES: RegistrationFormValues = {
  email: '',
  fullName: '',
  shirtSize: '',
}

function App() {
  const [values, setValues] = useState<RegistrationFormValues>(EMPTY_VALUES)

  return (
    <section id="center">
      <div className="intro">
        <h1>Registro al meetup</h1>
        <p>
          Aparta tu cupo y contanos tu talla de camiseta para pedir la cantidad
          correcta.
        </p>
      </div>

      <RegistrationForm
        values={values}
        errors={{}}
        formError={null}
        isSubmitting={false}
        onChange={(field, value) =>
          setValues((current) => ({ ...current, [field]: value }))
        }
        onBlur={() => {}}
        onSubmit={(event) => event.preventDefault()}
      />
    </section>
  )
}

export default App
