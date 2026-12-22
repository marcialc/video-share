import { useRef, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { BrandMark } from './brand'
import { Button } from './ui/button'
import { Input } from './ui/input'
import { api, errorMessage } from '@/lib/api'

function LoginForm({ onLogin }: { onLogin: () => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await api('/api/session', { method: 'POST', body: JSON.stringify({ password }) })
      onLogin()
    } catch (err) {
      setError(errorMessage(err))
      input.current?.focus()
      input.current?.select()
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="login-form" onSubmit={event => void submit(event)}>
      <label htmlFor="library-password">Library password</label>
      <Input
        ref={input}
        id="library-password"
        type="password"
        autoComplete="current-password"
        value={password}
        onChange={event => {
          setPassword(event.target.value)
          setError(null)
        }}
        aria-invalid={error !== null}
        aria-describedby={error !== null ? 'login-error' : undefined}
        required
        autoFocus
      />
      <p id="login-error" className="login-error" role="alert">{error}</p>
      <Button type="submit" size="lg" className="w-full" disabled={busy || !password}>
        {busy && <Loader2 className="animate-spin" />}
        {busy ? 'Opening…' : 'Open library'}
      </Button>
    </form>
  )
}

export function Login({ configured, onLogin }: { configured: boolean; onLogin: () => void }) {
  return (
    <main className="login-page">
      <div className="login-column">
        <BrandMark size={56} />
        <h1>{configured ? 'Open your library' : 'Your library is almost ready'}</h1>
        {configured
          ? <LoginForm onLogin={onLogin} />
          : (
            <p className="login-setup">
              Set the <code>ADMIN_PASSWORD</code> Cloudflare Worker secret to a password of at least 8 characters, then refresh this page.
            </p>
          )}
      </div>
    </main>
  )
}
