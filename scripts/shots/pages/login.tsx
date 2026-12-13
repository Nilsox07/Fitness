// Anmelden / Registrieren (ohne Sitzung). ?reset=1 = neues Passwort setzen.
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import '../../../src/index.css'
import Login from '../../../src/pages/Login'
import ResetPassword from '../../../src/pages/ResetPassword'

if (location.hash.includes('dark')) document.documentElement.classList.add('dark')
const reset = new URLSearchParams(location.search).get('reset') === '1'
createRoot(document.getElementById('root')!).render(
  <MemoryRouter>
    <div className="h-screen bg-bg">{reset ? <ResetPassword /> : <Login />}</div>
  </MemoryRouter>,
)
