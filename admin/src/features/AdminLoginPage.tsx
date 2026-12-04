/**
 * AdminLoginPage – Email & password sign-in gate for the FlatMate BD Admin portal.
 */

import { useEffect, useState, type FormEvent } from 'react'
import { getAdminSetupStatus, setupAdmin, signInWithEmail } from '@shared'

interface AdminLoginPageProps {
  externalError?: string | null
}

function mapAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code ?? ''
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/user-not-found':
    case 'auth/wrong-password':
      return 'Invalid email or password. Please check your credentials.'
    case 'auth/invalid-email':
      return 'Please enter a valid email address.'
    case 'auth/too-many-requests':
      return 'Too many failed attempts. Please wait a moment and try again.'
    case 'auth/user-disabled':
      return 'This account has been disabled.'
    default:
      return err instanceof Error
        ? err.message
        : 'Sign-in failed. Please try again.'
  }
}

export function AdminLoginPage({ externalError }: AdminLoginPageProps) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [setupNeeded, setSetupNeeded] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const displayError = error ?? externalError ?? null

  useEffect(() => {
    getAdminSetupStatus()
      .then(setSetupNeeded)
      .catch((cause) =>
        setError(
          cause instanceof Error
            ? cause.message
            : 'Could not check admin setup',
        ),
      )
  }, [])

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      if (setupNeeded) {
        if (password !== confirmPassword)
          throw new Error('Passwords do not match')
        await setupAdmin(email.trim(), password)
        setSetupNeeded(false)
      }
      await signInWithEmail(email.trim(), password)
    } catch (err: unknown) {
      setError(mapAuthError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="admin-login-shell">
      <div className="admin-login-card">
        <div className="admin-login-brand">
          <span aria-hidden="true">⌂</span> FlatMate<span>BD</span>
        </div>
        <p className="eyebrow">SUPER ADMIN WORKSPACE</p>
        <h1>{setupNeeded ? 'Create your admin account' : 'Admin sign in'}</h1>
        <p className="admin-login-sub">
          {setupNeeded
            ? 'Set up the first local administrator. This account will approve owner and renter posts.'
            : 'Sign in with your administrator email and password to review posts and users.'}
        </p>

        {displayError && (
          <p className="u-error" role="alert">
            {displayError}
          </p>
        )}

        <form className="admin-login-form" onSubmit={handleSubmit}>
          <label>
            Admin email
            <input
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@example.com"
              disabled={busy}
            />
          </label>
          <label>
            Password
            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              disabled={busy}
              minLength={setupNeeded ? 8 : undefined}
            />
          </label>
          {setupNeeded && (
            <label>
              Confirm password
              <input
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                disabled={busy}
              />
            </label>
          )}
          <button
            className="primary admin-login-submit"
            type="submit"
            disabled={busy || setupNeeded === null}
          >
            {busy
              ? 'Please wait…'
              : setupNeeded
                ? 'Create admin and continue'
                : 'Sign in to Admin'}
          </button>
        </form>
      </div>
    </div>
  )
}
