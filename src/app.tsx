import { useEffect, useState, type CSSProperties } from 'react'
import { Toaster } from 'sonner'
import { BrandMark } from './components/brand'
import { Library } from './components/library'
import { Login } from './components/login'
import { SharedFolder } from './components/shared-folder'
import { SharedVideo } from './components/shared-video'
import { Button } from './components/ui/button'
import { api, errorMessage } from './lib/api'

interface Session { authenticated: boolean; local: boolean; configured: boolean }

const toasterStyle = {
  '--normal-bg': 'var(--surface)',
  '--normal-text': 'var(--foreground)',
  '--normal-border': 'var(--hairline)',
  '--border-radius': 'var(--radius-menu)',
  fontFamily: 'var(--font-sans)',
} as CSSProperties

function OwnerApp() {
  const [session, setSession] = useState<Session | null>(null)
  const [error, setError] = useState<string | null>(null)

  function loadSession() {
    setError(null)
    void api<Session>('/api/session')
      .then(setSession)
      .catch(err => setError(errorMessage(err)))
  }

  useEffect(() => {
    loadSession()
    const unauthorized = () => setSession(previous => previous ? { ...previous, authenticated: false } : previous)
    window.addEventListener('frame:unauthorized', unauthorized)
    return () => window.removeEventListener('frame:unauthorized', unauthorized)
  }, [])

  if (error) {
    return (
      <main className="app-state">
        <p role="alert">{error}</p>
        <Button onClick={loadSession}>Try again</Button>
      </main>
    )
  }
  if (!session) {
    return (
      <div className="app-state app-state-loading" role="status">
        <BrandMark size={56} />
        <span className="sr-only">Loading…</span>
      </div>
    )
  }
  if (!session.authenticated) return <Login configured={session.configured} onLogin={loadSession} />
  return <Library local={session.local} onLogout={() => setSession({ ...session, authenticated: false })} />
}

export default function App() {
  const token = /^\/s\/([^/]+)\/?$/.exec(window.location.pathname)?.[1]
  const folderToken = /^\/f\/([^/]+)\/?$/.exec(window.location.pathname)?.[1]
  return (
    <>
      {folderToken
        ? <SharedFolder token={folderToken} />
        : token
          ? <SharedVideo token={token} />
          : <OwnerApp />}
      <Toaster
        theme="system"
        position="bottom-right"
        closeButton
        style={toasterStyle}
        toastOptions={{ classNames: { toast: 'toast', error: 'toast-error' } }}
      />
    </>
  )
}
