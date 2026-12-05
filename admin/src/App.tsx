import { useEffect, useState } from 'react'
import { onAuth, signOutUser, verifyAdminSession, type User } from '@shared'
import { AdminLoginPage } from './features/AdminLoginPage'
import { ListingReview } from './features/ListingReview'
import { UsersView } from './features/UsersView'

export default function App() {
  const [adminUser, setAdminUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [view, setView] = useState<'listings' | 'users'>('listings')

  useEffect(() => {
    const unsubscribe = onAuth(async (user) => {
      if (!user) {
        setAdminUser(null)
        setLoading(false)
        return
      }
      try {
        if (user.role === 'admin') {
          await verifyAdminSession()
          setAdminUser(user)
          setError(null)
        } else {
          await signOutUser()
          setAdminUser(null)
          setError('Access denied: sign in with an active admin account.')
        }
      } catch {
        await signOutUser()
        setAdminUser(null)
        setError('Admin session expired or API unavailable. Sign in again.')
      } finally {
        setLoading(false)
      }
    })
    return unsubscribe
  }, [])

  if (loading)
    return (
      <div className="admin-login-shell">
        <div className="admin-login-card admin-login-loading">
          Checking administrator session…
        </div>
      </div>
    )
  if (!adminUser) return <AdminLoginPage externalError={error} />

  return (
    <div className="panel">
      <aside className="sidebar">
        <a className="brand" href="/">
          ⌂ FlatMate<span>BD</span>
        </a>
        <p className="workspace-label">ADMIN WORKSPACE</p>
        <nav aria-label="Admin navigation">
          <button
            type="button"
            aria-current={view === 'listings' ? 'page' : undefined}
            onClick={() => setView('listings')}
          >
            Review posts
          </button>
          <button
            type="button"
            aria-current={view === 'users' ? 'page' : undefined}
            onClick={() => setView('users')}
          >
            Users
          </button>
        </nav>
        <div className="sidebar-bottom">
          <strong>{adminUser.email}</strong>
          <p>Administrator</p>
          <button
            className="admin-signout-btn"
            type="button"
            onClick={() => void signOutUser()}
          >
            Sign out
          </button>
        </div>
      </aside>
      <div className="workspace">
        <header>
          <span>Platform moderation</span>
          <span className="demo-badge">Review workspace</span>
        </header>
        <main>
          <p className="eyebrow">FLATMATE BD ADMIN</p>
          <h1>
            {view === 'listings' ? 'Review owner and renter posts' : 'Users'}
          </h1>
          <p className="subtitle">
            {view === 'listings'
              ? 'Approve or reject pending posts. Approved posts appear in public search and recommendations.'
              : 'Manage registered renter and owner accounts.'}
          </p>
          {view === 'listings' ? (
            <ListingReview />
          ) : (
            <UsersView currentAdminUid={adminUser.uid} />
          )}
        </main>
        <footer>FlatMate BD · Admin workspace</footer>
      </div>
    </div>
  )
}
