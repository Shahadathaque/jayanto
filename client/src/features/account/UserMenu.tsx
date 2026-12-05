/**
 * UserMenu – shown in the site header when a user is signed in.
 * Displays the user's Google photo (or initials fallback) and a dropdown
 * with links to their profile and a sign-out option.
 */

import { useState, useRef, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useAuthContext } from './AuthContext'

export function UserMenu() {
  const { user, logout } = useAuthContext()
  const [open, setOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    function handleKey(event: KeyboardEvent) {
      if (
        event.key === 'Escape' &&
        menuRef.current?.querySelector('[role="menu"]')
      ) {
        setOpen(false)
        menuRef.current?.querySelector('button')?.focus()
      }
    }
    document.addEventListener('mousedown', handleClick)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('mousedown', handleClick)
      document.removeEventListener('keydown', handleKey)
    }
  }, [])

  if (!user) return null

  const displayName = user.displayName ?? user.email ?? 'User'
  const initials = displayName
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  async function handleLogout() {
    setOpen(false)
    await logout()
  }

  return (
    <div className="user-menu-wrapper" ref={menuRef}>
      <button
        className="user-avatar-btn"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={`Account menu for ${displayName}`}
        type="button"
      >
        {user.photoURL ? (
          <img
            className="user-avatar-img"
            src={user.photoURL}
            alt={displayName}
            referrerPolicy="no-referrer"
          />
        ) : (
          <span className="user-avatar-initials" aria-hidden="true">
            {initials}
          </span>
        )}
      </button>

      {open && (
        <div className="user-dropdown" role="menu">
          <div className="user-dropdown-header">
            <strong>{displayName}</strong>
            <small>{user.email}</small>
          </div>
          <hr className="user-dropdown-divider" />
          <Link
            className="user-dropdown-item"
            to={user.role === 'owner' ? '/owner' : '/matches'}
            role="menuitem"
            onClick={() => setOpen(false)}
          >
            {user.role === 'owner' ? 'Owner dashboard' : 'My profile & matches'}
          </Link>
          <Link
            className="user-dropdown-item"
            to={user.role === 'owner' ? '/owner' : '/dashboard'}
            role="menuitem"
            onClick={() => setOpen(false)}
          >
            Dashboard
          </Link>
          <hr className="user-dropdown-divider" />
          <button
            className="user-dropdown-item user-dropdown-signout"
            onClick={handleLogout}
            role="menuitem"
            type="button"
          >
            Sign out
          </button>
        </div>
      )}
    </div>
  )
}
