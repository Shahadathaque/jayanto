import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuthContext } from './AuthContext'

export function GoogleLoginPage() {
  const { login, user, loading } = useAuthContext()
  const location = useLocation()
  const [role, setRole] = useState<'renter' | 'owner'>(
    new URLSearchParams(location.search).get('role') === 'owner'
      ? 'owner'
      : 'renter',
  )
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const navigate = useNavigate()
  if (
    !loading &&
    user &&
    (role === 'owner' ? user.role === 'owner' : user.role !== 'owner')
  )
    return <Navigate to={role === 'owner' ? '/owner' : '/matches'} replace />
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      await login(name, email, role === 'owner' ? 'owner' : 'client')
      navigate(role === 'owner' ? '/owner' : '/matches', { replace: true })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not continue')
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="login-layout">
      <aside className="login-intro">
        <p className="eyebrow">FIND YOUR PLACE</p>
        <h1>
          A home that
          <br />
          fits your life.
        </h1>
        <p>
          Create a local renter profile, tell us what you need, and see
          recommended rooms and roommates.
        </p>
        <ul>
          <li>Compare rent, facilities and restrictions</li>
          <li>Choose rooms, existing roommates, or both</li>
          <li>See why each match appears</li>
        </ul>
        <Link className="text-link" to="/">
          Browse rooms first
        </Link>
      </aside>
      <div className="onboarding-card login-card">
        <span className="login-symbol" aria-hidden="true">
          ⌂
        </span>
        <p className="eyebrow">STEP 1 · START HERE</p>
        <h2 className="login-title">Let's get to know you</h2>
        <p className="login-subtitle">Choose how you’ll use FlatMate BD.</p>
        <div
          className="role-choice"
          role="group"
          aria-label="Choose account type"
        >
          <button
            type="button"
            aria-pressed={role === 'renter'}
            onClick={() => setRole('renter')}
          >
            <strong>I'm a renter</strong>
            <span>Find a room, flat or roommate</span>
          </button>
          <button
            type="button"
            aria-pressed={role === 'owner'}
            onClick={() => setRole('owner')}
          >
            <strong>I'm an owner</strong>
            <span>Publish rooms and manage property</span>
          </button>
        </div>
        <>
          <p className="login-subtitle">
            {role === 'owner'
              ? 'Enter your name and email to manage property posts here.'
              : 'Enter your name and email. Next, add your budget, area and living preferences.'}
          </p>
          <form className="local-login-form" onSubmit={submit}>
            <label>
              Your name
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                autoComplete="name"
                required
                maxLength={80}
                placeholder="Your full name"
              />
            </label>
            <label>
              Email address
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
                required
                placeholder="you@example.com"
              />
            </label>
            {error && (
              <p className="login-error" role="alert">
                {error}
              </p>
            )}
            <button
              className="google-signin-btn"
              type="submit"
              disabled={busy || loading}
            >
              {busy
                ? 'Continuing…'
                : role === 'owner'
                  ? 'Continue to owner dashboard →'
                  : 'Continue to my profile →'}
            </button>
          </form>
        </>
        <p className="login-legal">
          This local demo stores your sign-in in this browser. It does not
          verify email ownership.
        </p>
      </div>
    </section>
  )
}
