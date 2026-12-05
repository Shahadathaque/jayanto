import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchListings, type ListingData } from '@shared'
import { useAuthContext } from '../account/AuthContext'

type Row = ListingData & { id: string }

export function OwnerDashboard() {
  const { user, loading } = useAuthContext()
  const [posts, setPosts] = useState<Row[]>([])
  const [error, setError] = useState('')
  const [fetching, setFetching] = useState(true)

  useEffect(() => {
    if (!user || user.role !== 'owner') return
    let cancelled = false
    fetchListings()
      .then((rows) => {
        if (!cancelled)
          setPosts(
            rows.filter(
              (row) => row.authorRole === 'Owner' && row.authorUid === user.uid,
            ),
          )
      })
      .catch((cause) => {
        if (!cancelled)
          setError(
            cause instanceof Error ? cause.message : 'Could not load posts',
          )
      })
      .finally(() => {
        if (!cancelled) setFetching(false)
      })
    return () => {
      cancelled = true
    }
  }, [user])

  if (loading) return <section className="narrow">Loading dashboard…</section>
  if (!user || user.role !== 'owner')
    return (
      <section className="narrow owner-dashboard">
        <h1>Owner dashboard</h1>
        <p>Sign in as an owner to publish and manage your property posts.</p>
        <Link className="button" to="/login?role=owner">
          Sign in as owner
        </Link>
      </section>
    )

  const pending = posts.filter((post) => post.status === 'pending').length
  const approved = posts.filter((post) => post.status === 'approved').length
  return (
    <section className="narrow owner-dashboard">
      <p className="eyebrow">OWNER WORKSPACE</p>
      <h1>Welcome, {user.displayName || user.email}</h1>
      <p>
        Publish rooms, flats, hostel seats or hotel rooms. Admin reviews each
        new post before it appears in search.
      </p>
      <div className="dashboard-actions">
        <Link className="button" to="/owner/post">
          + Publish a property
        </Link>
        <Link className="button secondary" to="/">
          View public listings
        </Link>
      </div>
      <div className="dashboard-stats">
        <div>
          <strong>{posts.length}</strong>
          <span>Total posts</span>
        </div>
        <div>
          <strong>{pending}</strong>
          <span>Awaiting admin review</span>
        </div>
        <div>
          <strong>{approved}</strong>
          <span>Published</span>
        </div>
      </div>
      <h2>Your posts</h2>
      {error && <p role="alert">{error}</p>}
      {fetching ? (
        <p>Loading posts…</p>
      ) : posts.length ? (
        <div className="dashboard-posts">
          {posts.map((post) => (
            <article key={post.id}>
              <div>
                <h3>{post.title}</h3>
                <p>
                  {post.area} · ৳{post.rent.toLocaleString()} / month ·{' '}
                  {post.type}
                </p>
                {post.rejectionReason && (
                  <p>
                    <strong>Admin feedback:</strong> {post.rejectionReason}
                  </p>
                )}
              </div>
              {post.status === 'approved' && (
                <Link className="text-link" to={`/rooms/${post.id}`}>
                  View published post
                </Link>
              )}
              <span className={`dashboard-status ${post.status}`}>
                {post.status}
              </span>
            </article>
          ))}
        </div>
      ) : (
        <p className="dashboard-empty">You have not posted a property yet.</p>
      )}
    </section>
  )
}
