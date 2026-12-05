export interface User {
  uid: string
  role?: 'client' | 'owner' | 'admin'
  displayName: string | null
  email: string | null
  photoURL: string | null
  providerData: { providerId: string }[]
}
const key = 'flatmate-local-user'
export const adminTokenKey = 'flatmate-local-admin-token'
const listeners = new Set<(user: User | null) => void>()
function current(): User | null {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null') as User | null
  } catch {
    return null
  }
}
function publish(user: User | null) {
  if (user) localStorage.setItem(key, JSON.stringify(user))
  else localStorage.removeItem(key)
  listeners.forEach((fn) => fn(user))
}
export function onAuth(callback: (user: User | null) => void): () => void {
  listeners.add(callback)
  queueMicrotask(() => callback(current()))
  return () => {
    listeners.delete(callback)
  }
}
export async function signInLocally(
  nameInput: string,
  emailInput: string,
  role: 'client' | 'owner' = 'client',
): Promise<User> {
  const name = nameInput.trim()
  const email = emailInput.trim().toLowerCase()
  if (!name) throw new Error('Name is required')
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    throw new Error('A valid email is required')
  const response = await fetch(
    `/api/users/${role}/${encodeURIComponent(email)}`,
  )
  if (!response.ok)
    throw new Error(
      'Could not check your account. Try again when the API is available.',
    )
  const profile = (await response.json()) as { status?: string } | null
  if (profile?.status === 'suspended')
    throw new Error('This account is suspended. Contact the administrator.')
  const user = {
    uid: email,
    role,
    displayName: name,
    email,
    photoURL: null,
    providerData: [{ providerId: 'local' }],
  }
  publish(user)
  return user
}
export async function signInWithGoogle(): Promise<User> {
  const name = window.prompt('Enter your name for this local demo') ?? ''
  const email = window.prompt('Enter your email') ?? ''
  return signInLocally(name, email)
}
export async function signInWithEmail(
  email: string,
  password: string,
): Promise<User> {
  const response = await fetch('/api/auth/admin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  if (!response.ok)
    throw new Error((await response.json()).error || 'Sign in failed')
  const result = (await response.json()) as User & { token: string }
  localStorage.setItem(adminTokenKey, result.token)
  const user = result
  publish(user)
  return user
}
export async function getAdminSetupStatus(): Promise<boolean> {
  const response = await fetch('/api/auth/admin/setup')
  if (!response.ok) throw new Error('Could not check admin setup')
  return ((await response.json()) as { needed: boolean }).needed
}
export async function setupAdmin(
  email: string,
  password: string,
): Promise<void> {
  const response = await fetch('/api/auth/admin/setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  if (!response.ok)
    throw new Error((await response.json()).error || 'Admin setup failed')
}
export async function verifyAdminSession(): Promise<void> {
  const response = await fetch('/api/auth/admin', {
    headers: {
      Authorization: `Bearer ${localStorage.getItem(adminTokenKey) ?? ''}`,
    },
  })
  if (!response.ok) throw new Error('Admin session expired')
}
export async function signOutUser(): Promise<void> {
  const token = localStorage.getItem(adminTokenKey)
  if (token) {
    try {
      await fetch('/api/auth/admin', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      })
    } catch {
      /* Local sign-out still works when offline. */
    }
  }
  localStorage.removeItem(adminTokenKey)
  publish(null)
}
