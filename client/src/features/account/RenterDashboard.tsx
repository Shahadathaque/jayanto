import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  fetchListings,
  getRecommendations,
  getSearchProfile,
  type ListingData,
  type Recommendation,
  type SearchProfile,
} from '@shared'
import { useAuthContext } from './AuthContext'

type Row = ListingData & { id: string }
export function RenterDashboard() {
  const { user, loading } = useAuthContext()
  const [posts, setPosts] = useState<Row[]>([])
  const [fetching, setFetching] = useState(true)
  const [error, setError] = useState('')
  const [profile, setProfile] = useState<SearchProfile | null>(null)
  const [recommendations, setRecommendations] = useState<Recommendation[]>([])
  const [matchLoading, setMatchLoading] = useState(true)
  useEffect(() => {
    if (!user) return
    let cancelled = false
    fetchListings()
      .then((rows) => {
        if (!cancelled)
          setPosts(
            rows.filter(
              (row) =>
                ['Student', 'Roommate'].includes(row.authorRole) &&
                (row.authorUid === user.uid ||
                  row.authorName === user.displayName),
            ),
          )
      })
      .catch((cause) => {
        if (!cancelled)
          setError(
            cause instanceof Error
              ? cause.message
              : 'Could not load your posts',
          )
      })
      .finally(() => {
        if (!cancelled) setFetching(false)
      })
    return () => {
      cancelled = true
    }
  }, [user])
  useEffect(() => {
    if (!user) return
    let cancelled = false
    getSearchProfile(user.uid)
      .then(async (saved) => {
        if (cancelled) return
        setProfile(saved)
        if (saved) {
          const matches = await getRecommendations(user.uid)
          if (!cancelled) setRecommendations(matches.slice(0, 3))
        }
      })
      .catch((cause) => {
        if (!cancelled)
          setError(
            cause instanceof Error ? cause.message : 'Could not load matches',
          )
      })
      .finally(() => {
        if (!cancelled) setMatchLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [user])
  if (loading)
    return (
      <section className="narrow">
        <p>Loading dashboard…</p>
      </section>
    )
  if (!user)
    return (
      <section className="narrow renter-dashboard">
        <h1>Your renter dashboard</h1>
        <p>Sign in to see your posts and their review status.</p>
        <Link className="button" to="/login">
          Sign in
        </Link>
      </section>
    )
  return (
    <section className="narrow renter-dashboard">
      <p className="eyebrow">YOUR RENTAL SPACE</p>
      <h1>Welcome, {user.displayName || user.email}</h1>
      <p>
        Manage your roommate and sublet posts, and continue looking for a place.
      </p>
      <p>
        Pending means an admin has not reviewed the post yet. It stays hidden
        from search until an admin approves it.
      </p>
      <div className="dashboard-actions">
        <Link className="button" to="/post">
          + Create a post
        </Link>
        <Link className="button secondary" to="/matches">
          Find my matches
        </Link>
        <Link className="button secondary" to="/">
          Browse all rooms
        </Link>
      </div>
      <section className="dashboard-match-preview">
        <div className="dashboard-preview-heading">
          <div>
            <p className="eyebrow">MADE FOR YOUR SEARCH</p>
            <h2>
              {profile ? 'Recommended for you' : 'Create your renter profile'}
            </h2>
            <p>
              {profile
                ? `Based on your ${profile.area} search and ৳${profile.budgetMax.toLocaleString()} monthly budget.`
                : 'Add your budget, area and preferences to see matching rooms and roommates.'}
            </p>
          </div>
          <Link className="button" to="/matches">
            {profile ? 'See all matches' : 'Create profile'}
          </Link>
        </div>
        {matchLoading && <p>Finding your matches…</p>}
        {profile && !matchLoading && !recommendations.length && (
          <p>
            No matches yet. You can widen your budget or area in your profile.
          </p>
        )}
        <div className="dashboard-recommendations">
          {recommendations.map((item) => (
            <Link
              to={`/rooms/${item.listingId}`}
              key={item.listingId}
              className="dashboard-recommendation"
            >
              <span className="dashboard-recommendation-score">
                {item.score}% match
              </span>
              <strong>{item.listing.title}</strong>
              <span>
                {item.listing.area} · ৳
                {Number(item.listing.rent).toLocaleString()} / month
              </span>
              <small>{item.reasons.slice(0, 2).join(' · ')}</small>
            </Link>
          ))}
        </div>
      </section>
      <div className="dashboard-stats">
        <div>
          <strong>{posts.length}</strong>
          <span>Total posts</span>
        </div>
        <div>
          <strong>
            {posts.filter((row) => row.status === 'pending').length}
          </strong>
          <span>Awaiting review</span>
        </div>
        <div>
          <strong>
            {posts.filter((row) => row.status === 'approved').length}
          </strong>
          <span>Published</span>
        </div>
      </div>
      <h2>Your posts</h2>
      {fetching && <p>Loading posts…</p>}
      {error && <p role="alert">{error}</p>}
      {!fetching && !posts.length && (
        <div className="dashboard-empty">
          <p>You have not posted a room or roommate request yet.</p>
          <Link to="/post">Create your first post</Link>
        </div>
      )}
      <div className="dashboard-posts">
        {posts.map((row) => (
          <article key={row.id}>
            <div>
              <h3>{row.title}</h3>
              <p>
                {row.area} · ৳{row.rent.toLocaleString()} / month · {row.type}
              </p>
            </div>
            <span className={`dashboard-status ${row.status}`}>
              {row.status}
            </span>
            {row.rejectionReason && (
              <p>
                <strong>Admin feedback:</strong> {row.rejectionReason}
              </p>
            )}
            {row.status === 'approved' && (
              <Link to={`/rooms/${row.id}`}>View published post</Link>
            )}
          </article>
        ))}
      </div>
    </section>
  )
}
