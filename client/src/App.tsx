import livingRoomPhoto from './assets/hero/shared-living-room.jpg'
import bedroomPhoto from './assets/hero/cozy-bedroom.jpg'
import { areaSuggestions, instituteSuggestions } from './config/choices'
import { MatchPage } from './features/matching/MatchPage'
import { RenterDashboard } from './features/account/RenterDashboard'
import { OwnerDashboard } from './features/owner/OwnerDashboard'
import { PropertyListingForm } from './features/owner/PropertyListingForm'
import { createListing, fetchListings, type ListingData } from '@shared'
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { GoogleLoginPage } from './features/account/GoogleLoginPage'
import { UserMenu } from './features/account/UserMenu'
import { useAuthContext } from './features/account/AuthContext'
import {
  BrowserRouter,
  Link,
  NavLink,
  Route,
  Routes,
  useNavigate,
  useParams,
} from 'react-router-dom'
import { filterListings, money, postTypes } from './features/listings/data'
import type { Listing, PostType } from './features/listings/data'

function RoomImage({ listing }: { listing: Listing }) {
  return (
    <div className="room-image">
      <img
        src={
          listing.image.startsWith('data:') || listing.image.startsWith('http')
            ? listing.image
            : `https://images.unsplash.com/${listing.image}?auto=format&fit=crop&w=900&q=80`
        }
        alt="Illustrative bedroom interior"
        loading="lazy"
      />
      <span
        className={`post-tag ${listing.type === 'Roommate needed' ? 'purple' : listing.type === 'Sublet needed' ? 'amber' : ''}`}
      >
        {listing.type}
      </span>
    </div>
  )
}
function Card({ listing }: { listing: Listing }) {
  return (
    <article className="room-card">
      <Link to={`/rooms/${listing.id}`} aria-label={`View ${listing.title}`}>
        <RoomImage listing={listing} />
      </Link>
      <div className="card-content">
        <p className="location">{listing.area}</p>
        <h3>
          <Link to={`/rooms/${listing.id}`}>{listing.title}</Link>
        </h3>
        <div className="amenities">
          {listing.amenities.slice(0, 2).map((a) => (
            <span key={a}>{a}</span>
          ))}
          <span>
            {listing.seats} {listing.seats === 1 ? 'seat' : 'seats'}
          </span>
        </div>
        <div className="price">
          <strong>৳{money(listing.rent)}</strong>
          <span>
            {' '}
            / month{listing.rentBasis ? ` · ${listing.rentBasis}` : ''}
          </span>
        </div>
        <div className="card-footer">
          <span className="avatar">{listing.author.slice(0, 1)}</span>
          <div>
            <strong>{listing.author}</strong>
            <small>
              {listing.role === 'Owner'
                ? 'Hostel / property owner'
                : 'Room sharer'}
            </small>
          </div>
          <Link to={`/rooms/${listing.id}`} className="details-link">
            View room
          </Link>
        </div>
      </div>
    </article>
  )
}
function Feed({
  listings,
  fetching,
  error,
  refresh,
}: {
  listings: Listing[]
  fetching: boolean
  error: string
  refresh: () => void
}) {
  const [query, setQuery] = useState('')
  const [type, setType] = useState('')
  const [maxRent, setMaxRent] = useState('')
  const [sort, setSort] = useState('recent')
  const [facility, setFacility] = useState('')
  const [restriction, setRestriction] = useState('')
  const [gender, setGender] = useState('')
  const [renter, setRenter] = useState('')
  function clearFilters() {
    setQuery('')
    setType('')
    setMaxRent('')
    setFacility('')
    setGender('')
    setRenter('')
    setRestriction('')
  }
  const hasFilters = Boolean(
    query || type || maxRent || facility || gender || renter || restriction,
  )
  const filtered = filterListings(
    listings,
    query,
    type,
    Number(maxRent) || Infinity,
  )
  const refined = filtered.filter(
    (item) =>
      (!facility || item.amenities.includes(facility)) &&
      (!gender ||
        !item.genderPreference ||
        item.genderPreference === 'any' ||
        item.genderPreference === gender) &&
      (!renter ||
        !item.preferredRenters?.length ||
        item.preferredRenters.includes('Any renter') ||
        item.preferredRenters.includes(renter)) &&
      (!restriction ||
        !item.restrictions?.toLowerCase().includes(restriction.toLowerCase())),
  )
  filtered.splice(0, filtered.length, ...refined)
  if (sort !== 'recent')
    filtered.sort((a, b) =>
      sort === 'low' ? a.rent - b.rent : b.rent - a.rent,
    )
  else
    filtered.sort((a, b) =>
      (b.createdAt ?? '').localeCompare(a.createdAt ?? ''),
    )
  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">YOUR SPACE. YOUR PEOPLE.</p>
          <h1>
            Find a room.
            <br />
            Feel at home.
          </h1>
          <p>
            Rooms from local owners. Flatmates like you.
            <br />
            Find your next place, all in one community.
          </p>
          <div className="hero-chips">
            <span>Rooms for rent</span>
            <span>Roommates</span>
            <span>Sublets</span>
          </div>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="hero-photo hero-photo-main">
            <img
              src={livingRoomPhoto}
              alt=""
              width="1200"
              height="675"
              fetchPriority="high"
            />
          </div>
          <div className="hero-photo hero-photo-secondary">
            <img src={bedroomPhoto} alt="" width="800" height="800" />
          </div>
          <div className="art-note">
            A little space.
            <br />
            <strong>A fresh start.</strong>
          </div>
        </div>
      </section>
      <section className="search-bar" aria-label="Search rooms">
        <label className="search-field">
          Where do you want to live?
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Savar, Mirpur, Mohammadpur…"
            list="feed-area-suggestions"
          />
          <datalist id="feed-area-suggestions">
            {areaSuggestions.map((area) => (
              <option key={area} value={area} />
            ))}
          </datalist>
        </label>
        <label>
          Monthly budget
          <input
            type="number"
            min="1"
            value={maxRent}
            onChange={(e) => setMaxRent(e.target.value)}
            placeholder="Any budget (৳)"
          />
        </label>
        <label>
          Looking for
          <select value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">All post types</option>
            {postTypes.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
      </section>
      <details className="filter-disclosure">
        <summary>
          More filters <span>Facilities, household & preferences</span>
        </summary>
        <section className="advanced-filters" aria-label="More filters">
          <label>
            Facility
            <select
              value={facility}
              onChange={(e) => setFacility(e.target.value)}
            >
              <option value="">Any facility</option>
              {[
                'Wi-Fi',
                'Furnished',
                'Kitchen access',
                'Cooking utensils',
                'Attached bathroom',
                'Balcony',
                'Lift',
                'Parking',
                'Security',
              ].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            Gender or household
            <select value={gender} onChange={(e) => setGender(e.target.value)}>
              <option value="">Any</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="family">Family</option>
            </select>
          </label>
          <label>
            Renter type
            <select value={renter} onChange={(e) => setRenter(e.target.value)}>
              <option value="">Any</option>
              {[
                'Male student',
                'Female student',
                'Family',
                'Bachelor',
                'Professional',
              ].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            Exclude restrictions containing
            <input
              value={restriction}
              onChange={(e) => setRestriction(e.target.value)}
              placeholder="e.g. pets"
            />
          </label>
        </section>
      </details>
      <div className="feed-layout">
        <section>
          <div className="section-heading">
            <div>
              <p className="eyebrow">FIND YOUR NEXT PLACE</p>
              <h2>Explore available rooms</h2>
            </div>
            <label className="sort-label">
              Sort by
              <select value={sort} onChange={(e) => setSort(e.target.value)}>
                <option value="recent">Newest first</option>
                <option value="low">Rent: low to high</option>
                <option value="high">Rent: high to low</option>
              </select>
            </label>
          </div>
          <div className="filter-tabs" aria-label="Post type filters">
            {['', ...postTypes].map((t) => (
              <button
                key={t}
                aria-pressed={type === t}
                onClick={() => setType(t)}
              >
                {t || 'All posts'}
              </button>
            ))}
          </div>
          <p className="results" aria-live="polite">
            {filtered.length} {filtered.length === 1 ? 'place' : 'places'} to
            explore <span>· Approved listings</span>
            {hasFilters && (
              <button
                type="button"
                className="clear-filters"
                onClick={clearFilters}
              >
                Clear filters
              </button>
            )}
          </p>
          {fetching && (
            <p className="feed-notice" role="status">
              Loading available places…
            </p>
          )}
          {error && (
            <div className="feed-notice" role="alert">
              <p>{error}</p>
              <button className="button secondary" onClick={refresh}>
                Try again
              </button>
            </div>
          )}
          {!fetching &&
            !error &&
            (filtered.length ? (
              <div className="room-grid">
                {filtered.map((p) => (
                  <Card key={p.id} listing={p} />
                ))}
              </div>
            ) : (
              <div className="empty">
                <h3>No rooms match these filters</h3>
                <p>Try a different area or a higher budget.</p>
                <button onClick={clearFilters}>Clear filters</button>
              </div>
            ))}
        </section>
        <aside className="feed-aside">
          <div className="share-card">
            <span className="little-house" aria-hidden="true">
              ⌂
            </span>
            <h2>
              Have a room.
              <br />
              Need a roommate?
            </h2>
            <p>Share your space with someone who makes it feel like home.</p>
            <Link className="button" to="/post">
              Post your room
            </Link>
            <small>For roommate and sublet posts</small>
          </div>
          <div className="owner-callout">
            <h3>Own a hostel or rental?</h3>
            <p>
              Manage your rooms and reach people looking for their next home.
            </p>
            <Link to="/owner">Open your owner dashboard</Link>
          </div>
          <div className="tips">
            <h3>A good move starts here</h3>
            <p>
              Visit the room, discuss shared costs, and get to know the people
              before making a decision.
            </p>
          </div>
        </aside>
      </div>
    </>
  )
}
function PostForm({ add }: { add: (listing: Listing) => void }) {
  const { user } = useAuthContext()
  const navigate = useNavigate()
  const role = 'Roommate'
  const [posterType, setPosterType] = useState('student')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    const data = new FormData(e.currentTarget)
    const listing: Listing = {
      id: crypto.randomUUID(),
      title: String(data.get('title')).trim(),
      area: String(data.get('area')).trim(),
      rent: Number(data.get('rent')),
      seats: Number(data.get('seats')),
      type: data.get('type') as PostType,
      author: String(data.get('author')).trim(),
      role,
      description: String(data.get('description')).trim(),
      status: 'pending',
      image: 'photo-1615874959474-d609969a20ed',
      aboutRenter: String(data.get('aboutRenter') ?? ''),
      educationalInstitute: String(
        data.get('educationalInstitute') ?? '',
      ).trim(),
      posterType,
      contact: String(data.get('contact') ?? ''),
      rentBasis: 'per seat',
      deposit: Number(data.get('deposit') ?? 0),
      utilities: String(data.get('utilities') ?? ''),
      smoking: String(data.get('smoking') ?? 'any'),
      sleepSchedule: String(data.get('sleepSchedule') ?? 'any'),
      cleanliness: Number(data.get('cleanliness') ?? 3),
      guestPreference: String(data.get('guestPreference') ?? 'any'),
      totalRooms: Number(data.get('totalRooms') ?? 1),
      bathrooms: Number(data.get('bathrooms') ?? 1),
      peoplePerRoom: Number(data.get('peoplePerRoom') ?? 1),
      attachedBathroom: data.has('attachedBathroom'),
      roommatePersonality: String(data.get('roommatePersonality') ?? ''),
      preferredRoommate: String(data.get('preferredRoommate') ?? ''),
      restrictions: String(data.get('restrictions') ?? ''),
      genderPreference: String(data.get('genderPreference') ?? 'any'),
      amenities: String(data.get('facilities') ?? '')
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean),
    }
    try {
      const id = await createListing({
        ...listing,
        authorUid: user?.uid ?? listing.author,
        authorName: listing.author,
        authorRole: 'Roommate',
      })
      add({ ...listing, id })
      navigate('/submitted')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not submit post')
    } finally {
      setBusy(false)
    }
  }
  if (!user || user.role === 'owner')
    return (
      <section className="narrow">
        <h1>Post a roommate or sublet</h1>
        <p>Sign in as a renter to submit a post for admin review.</p>
        <Link className="button" to="/login">
          Sign in as renter
        </Link>
      </section>
    )
  return (
    <section className="narrow">
      <p className="eyebrow">MAKE ROOM FOR SOMEONE NEW</p>
      <h1>Post your room</h1>
      <p className="intro">
        Find a roommate or share a sublet. Posts go through approval before
        appearing in the feed.
      </p>
      <form className="post-form" onSubmit={submit}>
        <label>
          Post type
          <select key={role} name="type">
            {['Roommate needed', 'Sublet needed'].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <label>
          Your name
          <input
            name="author"
            required
            maxLength={80}
            defaultValue={user?.displayName ?? ''}
          />
        </label>
        <label>
          Your occupation
          <select
            value={posterType}
            onChange={(e) => setPosterType(e.target.value)}
          >
            <option value="student">Student</option>
            <option value="professional">Professional</option>
            <option value="bachelor">Bachelor</option>
            <option value="family">Family</option>
          </select>
        </label>
        {posterType === 'student' && (
          <label>
            Educational institute name
            <input
              name="educationalInstitute"
              required
              maxLength={150}
              placeholder="Choose or type your institute"
              list="post-institute-suggestions"
            />
            <datalist id="post-institute-suggestions">
              {instituteSuggestions.map((institute) => (
                <option key={institute} value={institute} />
              ))}
            </datalist>
          </label>
        )}
        <label>
          Your contact phone or email
          <input name="contact" required />
        </label>
        <label>
          Post title
          <input
            name="title"
            required
            maxLength={100}
            placeholder="e.g. One seat available in our shared flat"
          />
        </label>
        <label>
          Area and city
          <input
            name="area"
            required
            maxLength={100}
            placeholder="e.g. Savar or Mirpur 10, Dhaka"
            list="post-area-suggestions"
          />
          <datalist id="post-area-suggestions">
            {areaSuggestions.map((area) => (
              <option key={area} value={area} />
            ))}
          </datalist>
        </label>
        <div className="form-row">
          <label>
            Monthly rent per room / seat (৳)
            <input name="rent" type="number" min="1" max="1000000" required />
          </label>
          <label>
            Available seats
            <input
              name="seats"
              type="number"
              min="1"
              max="50"
              defaultValue="1"
              required
            />
          </label>
        </div>
        <div className="form-row">
          <label>
            Advance/deposit (৳)
            <input name="deposit" type="number" min="0" defaultValue="0" />
          </label>
          <label>
            Utilities and shared costs
            <input
              name="utilities"
              placeholder="Split equally, included, etc."
            />
          </label>
        </div>
        <div className="form-row">
          <label>
            Rooms in the flat
            <input
              name="totalRooms"
              type="number"
              min="1"
              defaultValue="1"
              required
            />
          </label>
          <label>
            Bathrooms
            <input
              name="bathrooms"
              type="number"
              min="0"
              defaultValue="1"
              required
            />
          </label>
          <label>
            People per room
            <input
              name="peoplePerRoom"
              type="number"
              min="1"
              defaultValue="2"
              required
            />
          </label>
        </div>
        <label>
          <input type="checkbox" name="attachedBathroom" /> Attached bathroom
        </label>
        <label>
          Describe the room
          <input type="hidden" name="role" value={role} />
          <textarea
            name="description"
            rows={5}
            required
            minLength={20}
            maxLength={2000}
            placeholder="Mention facilities, shared costs, availability, and the kind of household you have."
          />
        </label>
        <label>
          About you
          <textarea
            name="aboutRenter"
            rows={3}
            placeholder="Student or professional, schedule, hobbies"
          />
        </label>
        <label>
          Roommate personality
          <textarea
            name="roommatePersonality"
            rows={3}
            placeholder="Quiet, social, tidy, study habits"
          />
        </label>
        <label>
          Preferred roommate
          <textarea
            name="preferredRoommate"
            rows={3}
            placeholder="Who would be a good match?"
          />
        </label>
        <label>
          Facilities, separated by commas
          <input name="facilities" placeholder="Wi-Fi, kitchen, furnished" />
        </label>
        <label>
          Restrictions
          <textarea
            name="restrictions"
            rows={2}
            placeholder="Guests, smoking, pets, etc."
          />
        </label>
        <div className="form-row">
          <label>
            Smoking
            <select name="smoking">
              <option value="any">No preference</option>
              <option value="no">Non-smoking</option>
              <option value="yes">Smoking allowed</option>
            </select>
          </label>
          <label>
            Sleep schedule
            <select name="sleepSchedule">
              <option value="any">No preference</option>
              <option value="early">Early</option>
              <option value="normal">Normal</option>
              <option value="late">Late</option>
            </select>
          </label>
          <label>
            Cleanliness (1–5)
            <input
              name="cleanliness"
              type="number"
              min="1"
              max="5"
              defaultValue="3"
            />
          </label>
          <label>
            Guests
            <select name="guestPreference">
              <option value="any">No preference</option>
              <option value="limited">Limited</option>
              <option value="welcome">Welcome</option>
            </select>
          </label>
        </div>
        <label>
          Roommate gender preference
          <select name="genderPreference">
            <option value="any">Any</option>
            <option value="male">Male</option>
            <option value="female">Female</option>
          </select>
        </label>
        {error && <p role="alert">{error}</p>}
        <button className="button" type="submit" disabled={busy}>
          {busy ? 'Submitting…' : 'Submit for approval'}
        </button>
      </form>
    </section>
  )
}
function Detail({
  listings,
  fetching,
  error,
}: {
  listings: Listing[]
  fetching: boolean
  error: string
}) {
  const { id } = useParams()
  const listing = listings.find((p) => p.id === id && p.status === 'approved')
  if (!listing && fetching) return <p role="status">Loading room details…</p>
  if (!listing && error)
    return (
      <div className="empty" role="alert">
        <h1>Could not load this room</h1>
        <p>{error}</p>
        <Link to="/">Back to search</Link>
      </div>
    )
  if (!listing)
    return (
      <div className="empty">
        <h1>Room unavailable</h1>
        <Link to="/">Browse available rooms</Link>
      </div>
    )
  return (
    <section className="narrow detail">
      <Link className="text-link" to="/">
        Back to all rooms
      </Link>
      <RoomImage listing={listing} />
      <p className="location">{listing.area}</p>
      <h1>{listing.title}</h1>
      <div className="price">
        <strong>৳{money(listing.rent)}</strong> / month
      </div>
      <div className="detail-facts">
        <div>
          <span>Rent basis</span>
          <strong>{listing.rentBasis || 'Ask the poster'}</strong>
        </div>
        <div>
          <span>One-time deposit</span>
          <strong>
            {listing.deposit == null
              ? 'Ask the poster'
              : `৳${money(listing.deposit)}`}
          </strong>
        </div>
        <div>
          <span>Utilities</span>
          <strong>{listing.utilities || 'Ask the poster'}</strong>
        </div>
      </div>
      <p>{listing.description}</p>
      <div className="amenities">
        {listing.amenities.map((a) => (
          <span key={a}>{a}</span>
        ))}
      </div>
      {listing.photos && listing.photos.length > 1 && (
        <div className="detail-photos">
          {listing.photos.slice(1).map((photo, index) => (
            <img src={photo} alt={`Property view ${index + 2}`} key={index} />
          ))}
        </div>
      )}
      {listing.address && (
        <p>
          <strong>Address:</strong> {listing.address}
        </p>
      )}
      {listing.totalRooms && (
        <p>
          <strong>Rooms:</strong> {listing.totalRooms} ·{' '}
          <strong>Bathrooms:</strong> {listing.bathrooms ?? 'Ask owner'} ·{' '}
          <strong>People per room:</strong>{' '}
          {listing.peoplePerRoom ?? 'Ask owner'}
        </p>
      )}
      {listing.attachedBathroom !== undefined && (
        <p>Attached bathroom: {listing.attachedBathroom ? 'Yes' : 'No'}</p>
      )}
      {listing.preferredRenters?.length ? (
        <p>
          <strong>Preferred renters:</strong>{' '}
          {listing.preferredRenters.join(', ')}
        </p>
      ) : null}
      {listing.restrictions && (
        <p>
          <strong>Restrictions:</strong> {listing.restrictions}
        </p>
      )}
      {listing.educationalInstitute && (
        <p>
          <strong>Educational institute:</strong> {listing.educationalInstitute}
        </p>
      )}
      {listing.aboutRenter && (
        <p>
          <strong>About the renter:</strong> {listing.aboutRenter}
        </p>
      )}
      {listing.roommatePersonality && (
        <p>
          <strong>Personality:</strong> {listing.roommatePersonality}
        </p>
      )}
      {listing.preferredRoommate && (
        <p>
          <strong>Preferred roommate:</strong> {listing.preferredRoommate}
        </p>
      )}
      {listing.contact && (
        <p>
          <strong>Contact:</strong>{' '}
          <a
            className="text-link"
            href={
              listing.contact.includes('@')
                ? `mailto:${listing.contact}`
                : `tel:${listing.contact.replace(/[^+\d]/g, '')}`
            }
          >
            {listing.contact}
          </a>
        </p>
      )}
      <h2>Posted by {listing.author}</h2>
      <p>
        {listing.role} · {listing.seats} available{' '}
        {listing.seats === 1 ? 'seat' : 'seats'}
      </p>
    </section>
  )
}
export default function App() {
  const [listings, setListings] = useState<Listing[]>([])
  const [fetching, setFetching] = useState(true)
  const [feedError, setFeedError] = useState('')
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const rows = await fetchListings('approved')
        if (!cancelled) {
          setListings(
            rows.map((row: ListingData & { id: string }) => ({
              ...row,
              author: row.authorName,
              role: row.authorRole,
              type: row.type as PostType,
              image: row.image || 'photo-1615874959474-d609969a20ed',
            })),
          )
          setFeedError('')
        }
      } catch {
        if (!cancelled)
          setFeedError(
            'We could not load listings. Check that the local API is running and try again.',
          )
      } finally {
        if (!cancelled) setFetching(false)
      }
    }
    void load()
    const refresh = () => {
      void load()
    }
    window.addEventListener('focus', refresh)
    const timer = window.setInterval(refresh, 30000)
    return () => {
      cancelled = true
      window.removeEventListener('focus', refresh)
      window.clearInterval(timer)
    }
  }, [revision])
  const { user, loading } = useAuthContext()
  return (
    <BrowserRouter>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="site-header">
        <Link className="brand" to="/">
          <span className="brand-mark">⌂</span>FlatMate<span>BD</span>
        </Link>
        <nav aria-label="Main navigation">
          <NavLink to="/" end>
            Find a room
          </NavLink>
          <NavLink to={user?.role === 'owner' ? '/owner' : '/dashboard'}>
            Dashboard
          </NavLink>
          {user?.role !== 'owner' && <NavLink to="/matches">For You</NavLink>}
        </nav>
        <div className="header-actions">
          <Link
            className="button header-post"
            to={user?.role === 'owner' ? '/owner/post' : '/post'}
          >
            {user?.role === 'owner' ? '+ Publish property' : '+ Post a room'}
          </Link>
          {/* Show spinner while local sign-in resolves */}
          {loading ? (
            <span className="auth-loading" aria-label="Checking sign-in…" />
          ) : user ? (
            <UserMenu />
          ) : (
            <Link className="client-login" to="/login">
              Sign in
            </Link>
          )}
        </div>
      </header>
      <main id="main" tabIndex={-1}>
        <Routes>
          <Route path="/login" element={<GoogleLoginPage />} />
          <Route
            path="/"
            element={
              <Feed
                listings={listings}
                fetching={fetching}
                error={feedError}
                refresh={() => {
                  setFetching(true)
                  setRevision((value) => value + 1)
                }}
              />
            }
          />
          <Route
            path="/dashboard"
            element={
              user?.role === 'owner' ? <OwnerDashboard /> : <RenterDashboard />
            }
          />
          <Route path="/owner" element={<OwnerDashboard />} />
          <Route
            path="/owner/post"
            element={<PropertyListingForm user={user} />}
          />
          <Route
            path="/matches"
            element={
              user?.role === 'owner' ? <OwnerDashboard /> : <MatchPage />
            }
          />
          <Route
            path="/post"
            element={
              <PostForm add={(p) => setListings((prev) => [...prev, p])} />
            }
          />
          <Route
            path="/rooms/:id"
            element={
              <Detail
                listings={listings}
                fetching={fetching}
                error={feedError}
              />
            }
          />
          <Route
            path="/submitted"
            element={
              <section className="narrow empty">
                <span className="success-mark">✓</span>
                <h1>Your post is awaiting approval</h1>
                <p>
                  An admin can review your post. It will appear in search after
                  approval.
                </p>
                <Link
                  className="button"
                  to={user?.role === 'owner' ? '/owner' : '/dashboard'}
                >
                  Back to dashboard
                </Link>
              </section>
            }
          />
          <Route
            path="*"
            element={
              <div className="empty">
                <h1>Page not found</h1>
                <Link to="/">Find a room</Link>
              </div>
            }
          />
        </Routes>
      </main>
      <footer>
        <Link className="brand" to="/">
          FlatMate<span>BD</span>
        </Link>
        <p>A place for you. People like you.</p>
        <small>
          FlatMate BD · Community listings · Photos may be illustrative
        </small>
      </footer>
    </BrowserRouter>
  )
}
