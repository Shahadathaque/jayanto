import { useEffect, useState } from 'react'
import {
  approveListing,
  fetchListings,
  rejectListing,
  type ListingData,
} from '@shared'

type Row = ListingData & { id: string }
export function ListingReview() {
  const [rows, setRows] = useState<Row[]>([])
  const [status, setStatus] = useState<ListingData['status'] | 'all'>('pending')
  const [selected, setSelected] = useState<string | null>(null)
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  async function refresh() {
    try {
      setRows(await fetchListings())
      setLoadError(false)
      setError('')
    } catch (cause) {
      setLoadError(true)
      setError(
        cause instanceof Error ? cause.message : 'Could not load listings',
      )
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => {
    void refresh()
  }, [])
  async function review(next: 'approved' | 'rejected') {
    if (!selected) return
    if (next === 'rejected' && !reason.trim()) {
      setError('Enter a rejection reason.')
      return
    }
    setBusy(true)
    try {
      if (next === 'approved') await approveListing(selected)
      else await rejectListing(selected, reason.trim())
      setSelected(null)
      setReason('')
      setError('')
      await refresh()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Review failed')
    } finally {
      setBusy(false)
    }
  }
  const active = rows.find((row) => row.id === selected)
  const pendingCount = rows.filter((row) => row.status === 'pending').length
  return (
    <section className="live-listings">
      <h2>
        {pendingCount} {pendingCount === 1 ? 'post' : 'posts'} awaiting approval
      </h2>
      <p>
        Select a pending post below, then approve or reject it. Approved posts
        appear in public search.
      </p>
      <label>
        Show{' '}
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as typeof status)
            setSelected(null)
            setReason('')
            setError('')
          }}
        >
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="all">All</option>
        </select>
      </label>
      {loading && <p role="status">Loading posts…</p>}
      {error && (
        <div role="alert">
          <p>{error}</p>
          {loadError && (
            <button onClick={() => void refresh()}>Try again</button>
          )}
        </div>
      )}
      <div className="live-listing-grid">
        {rows
          .filter((row) => status === 'all' || row.status === status)
          .map((row) => (
            <button
              type="button"
              key={row.id}
              className={selected === row.id ? 'selected' : ''}
              aria-pressed={selected === row.id}
              disabled={busy}
              onClick={() => {
                setSelected(row.id)
                setReason('')
                setError('')
              }}
            >
              <strong>{row.title}</strong>
              <span>
                {row.area} · ৳{row.rent} · {row.type}
              </span>
              <small>
                {row.authorRole} · {row.status}
              </small>
            </button>
          ))}
      </div>
      {!loading &&
        !error &&
        !rows.some((row) => status === 'all' || row.status === status) && (
          <p>No {status === 'all' ? '' : status} posts in this view.</p>
        )}
      {active && (
        <div className="live-listing-detail">
          <h3>{active.title}</h3>
          <p>{active.description}</p>
          {active.propertyType && (
            <p>
              <strong>Property type:</strong> {active.propertyType}
            </p>
          )}
          <p>
            <strong>Submitted by:</strong> {active.authorName} (
            {active.authorRole}) · {active.contact || 'No contact supplied'}
          </p>
          <p>
            <strong>Address:</strong> {active.address || active.area}
          </p>
          <p>
            <strong>Rooms:</strong> {active.totalRooms ?? '—'} ·{' '}
            <strong>Bathrooms:</strong> {active.bathrooms ?? '—'} ·{' '}
            <strong>People per room:</strong> {active.peoplePerRoom ?? '—'} ·{' '}
            <strong>Available seats:</strong> {active.seats}
          </p>
          <p>
            <strong>Facilities:</strong>{' '}
            {active.amenities.join(', ') || 'None listed'}
          </p>
          <p>
            <strong>Preferred renters:</strong>{' '}
            {active.preferredRenters?.join(', ') || 'Any'} ·{' '}
            <strong>Gender:</strong> {active.genderPreference || 'Any'}
          </p>
          <p>
            <strong>Restrictions:</strong>{' '}
            {active.restrictions || 'None listed'}
          </p>
          {active.aboutRenter && (
            <p>
              <strong>About renter:</strong> {active.aboutRenter}
            </p>
          )}
          {active.preferredRoommate && (
            <p>
              <strong>Roommate preference:</strong> {active.preferredRoommate}
            </p>
          )}
          {active.photos?.length ? (
            <div className="review-photos">
              {active.photos.map((photo, index) => (
                <img
                  key={index}
                  src={photo}
                  alt={`Listing photo ${index + 1}`}
                />
              ))}
            </div>
          ) : null}
          {active.status === 'pending' && (
            <>
              <label>
                Reason if rejecting
                <textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  rows={3}
                />
              </label>
              <div className="review-actions">
                <button
                  className="primary"
                  type="button"
                  disabled={busy}
                  onClick={() => void review('approved')}
                >
                  Approve
                </button>
                <button
                  className="danger"
                  type="button"
                  disabled={busy}
                  onClick={() => void review('rejected')}
                >
                  Reject
                </button>
              </div>
            </>
          )}
          {active.rejectionReason && (
            <p>
              <strong>Rejection reason:</strong> {active.rejectionReason}
            </p>
          )}
        </div>
      )}
    </section>
  )
}
