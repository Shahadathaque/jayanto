import { areaSuggestions, instituteSuggestions } from '../../config/choices'
import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  getRecommendations,
  getSearchProfile,
  saveSearchProfile,
  sendRecommendationFeedback,
  type Recommendation,
  type SearchProfile,
} from '@shared'
import { useAuthContext } from '../account/AuthContext'

const facilities = [
  'Wi-Fi',
  'Furnished',
  'Kitchen access',
  'Cooking utensils',
  'Attached bathroom',
  'Balcony',
  'Lift',
  'Security',
]
const defaults: SearchProfile = {
  mode: 'both',
  area: 'Dhaka',
  budgetMin: 0,
  budgetMax: 12000,
  renterType: 'student',
  educationalInstitute: '',
  gender: 'undisclosed',
  facilities: [],
  smoking: 'any',
  sleepSchedule: 'any',
  cleanliness: 3,
  guestPreference: 'any',
  about: '',
}

export function MatchPage() {
  const { user, loading } = useAuthContext()
  const [profile, setProfile] = useState<SearchProfile>(defaults)
  const [results, setResults] = useState<Recommendation[]>([])
  const [savedProfile, setSavedProfile] = useState<SearchProfile | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [view, setView] = useState<'loading' | 'form' | 'results'>('loading')
  const [feedback, setFeedback] = useState<Record<string, string>>({})
  const [pendingAction, setPendingAction] = useState<string | null>(null)
  useEffect(() => {
    if (!user) return
    let cancelled = false
    getSearchProfile(user.uid)
      .then(async (saved) => {
        if (cancelled) return
        if (!saved) {
          setView('form')
          return
        }
        setProfile(saved)
        setSavedProfile(saved)
        const matches = await getRecommendations(user.uid)
        if (!cancelled) {
          setResults(matches)
          setFeedback(
            Object.fromEntries(
              matches
                .filter((item) => item.feedback)
                .map((item) => [item.listingId, item.feedback!]),
            ),
          )
          setView('results')
        }
      })
      .catch((cause) => {
        if (!cancelled) {
          setError(
            cause instanceof Error
              ? cause.message
              : 'Could not load recommendations',
          )
          setView('form')
        }
      })
    return () => {
      cancelled = true
    }
  }, [user])
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!user) return
    setBusy(true)
    setError('')
    try {
      await saveSearchProfile(user.uid, profile)
      const matches = await getRecommendations(user.uid)
      setResults(matches)
      setFeedback(
        Object.fromEntries(
          matches
            .filter((item) => item.feedback)
            .map((item) => [item.listingId, item.feedback!]),
        ),
      )
      setSavedProfile(profile)
      setView('results')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Matching failed')
    } finally {
      setBusy(false)
    }
  }
  async function act(
    listingId: string,
    action: 'saved' | 'dismissed' | 'contacted',
  ) {
    if (!user || pendingAction) return
    setPendingAction(listingId)
    setError('')
    try {
      await sendRecommendationFeedback(user.uid, listingId, action)
      setFeedback((current) => ({ ...current, [listingId]: action }))
      if (action === 'dismissed')
        setResults((current) =>
          current.filter((item) => item.listingId !== listingId),
        )
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Could not save feedback',
      )
    } finally {
      setPendingAction(null)
    }
  }
  const update = <K extends keyof SearchProfile>(
    key: K,
    value: SearchProfile[K],
  ) => setProfile((current) => ({ ...current, [key]: value }))
  if (loading)
    return (
      <section className="match-page">
        <p>Loading…</p>
      </section>
    )
  if (!user)
    return (
      <section className="match-page">
        <h1>Find your best matches</h1>
        <p>Sign in to save your preferences and see recommendations.</p>
        <Link className="button" to="/login">
          Sign in
        </Link>
      </section>
    )
  return (
    <div className="match-page">
      <div className="match-hero">
        <div>
          <p className="eyebrow">YOUR NEXT PLACE, MADE PERSONAL</p>
          <h1>
            {view === 'results'
              ? `Your best matches, ${user.displayName || 'friend'}`
              : 'Tell us what home looks like to you'}
          </h1>
          <p>
            {view === 'results'
              ? 'These places fit your saved profile. Review the reasons, compare the costs and choose what to explore.'
              : 'Create your renter profile once. We will use it to find rooms, flats or existing-room roommates that fit your needs.'}
          </p>
        </div>
        <div className="match-hero-mark" aria-hidden="true">
          ✦
        </div>
      </div>
      <div className="match-steps" aria-label="Matching steps">
        <span className="active">1 · Your profile</span>
        <span className={view === 'results' ? 'active' : ''}>
          2 · Recommendations
        </span>
      </div>
      {view === 'loading' && (
        <div className="match-loading" role="status">
          Loading your saved profile and recommendations…
        </div>
      )}
      {view === 'results' && (
        <div className="match-profile-summary">
          <div>
            <span>Your search</span>
            <strong>
              {profile.mode === 'room'
                ? 'New room or flat'
                : profile.mode === 'join_roommate'
                  ? 'Join a roommate'
                  : 'Rooms and roommates'}
            </strong>
          </div>
          <div>
            <span>Area</span>
            <strong>{profile.area}</strong>
          </div>
          <div>
            <span>Monthly budget</span>
            <strong>
              ৳{profile.budgetMin.toLocaleString()}–৳
              {profile.budgetMax.toLocaleString()}
            </strong>
          </div>
          <button type="button" onClick={() => setView('form')}>
            Edit profile
          </button>
        </div>
      )}
      {view === 'form' && (
        <div className="match-form-intro">
          <p className="eyebrow">STEP 1 OF 2</p>
          <h2>Your renter profile</h2>
          <p>
            Required details help us exclude unsuitable places. Lifestyle and
            facility choices improve the ranking.
          </p>
          <Link to="/post">
            Already have a room? Post it to find a roommate →
          </Link>
        </div>
      )}
      {view === 'form' && (
        <form className="match-form" onSubmit={submit}>
          <div className="match-identity">
            <span>Profile for</span>
            <strong>{user.displayName || 'Renter'}</strong>
            <small>{user.email}</small>
          </div>
          <fieldset>
            <legend>What are you looking for?</legend>
            <label>
              <input
                type="radio"
                name="mode"
                checked={profile.mode === 'room'}
                onChange={() => update('mode', 'room')}
              />
              A new room, flat, hostel, or hotel room
            </label>
            <label>
              <input
                type="radio"
                name="mode"
                checked={profile.mode === 'join_roommate'}
                onChange={() => update('mode', 'join_roommate')}
              />
              Join someone already living in a room
            </label>
            <label>
              <input
                type="radio"
                name="mode"
                checked={profile.mode === 'both'}
                onChange={() => update('mode', 'both')}
              />
              Show both
            </label>
          </fieldset>
          <label>
            Preferred area
            <input
              list="match-area-suggestions"
              value={profile.area}
              onChange={(e) => update('area', e.target.value)}
              required
              placeholder="Savar, Mirpur, Mohammadpur…"
            />
            <datalist id="match-area-suggestions">
              {areaSuggestions.map((area) => (
                <option key={area} value={area} />
              ))}
            </datalist>
          </label>
          <label>
            Minimum monthly budget (৳)
            <input
              type="number"
              min="0"
              value={profile.budgetMin}
              onChange={(e) => update('budgetMin', Number(e.target.value))}
              required
            />
          </label>
          <label>
            Maximum monthly budget (৳)
            <input
              type="number"
              min={Math.max(1, profile.budgetMin)}
              value={profile.budgetMax}
              onChange={(e) => update('budgetMax', Number(e.target.value))}
              required
            />
          </label>
          <label>
            About you
            <select
              value={profile.renterType}
              onChange={(e) =>
                update(
                  'renterType',
                  e.target.value as SearchProfile['renterType'],
                )
              }
            >
              <option value="student">Student</option>
              <option value="professional">Professional</option>
              <option value="family">Family</option>
              <option value="bachelor">Bachelor</option>
              <option value="any">Other</option>
            </select>
          </label>
          {profile.renterType === 'student' && (
            <label>
              Educational institute name
              <input
                list="match-institute-suggestions"
                value={profile.educationalInstitute ?? ''}
                onChange={(e) => update('educationalInstitute', e.target.value)}
                required
                maxLength={150}
                placeholder="Choose or type your institute"
              />
              <datalist id="match-institute-suggestions">
                {instituteSuggestions.map((institute) => (
                  <option key={institute} value={institute} />
                ))}
              </datalist>
            </label>
          )}
          <label>
            Gender for listing eligibility
            <select
              value={profile.gender}
              onChange={(e) =>
                update('gender', e.target.value as SearchProfile['gender'])
              }
            >
              <option value="undisclosed">Prefer not to say</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
            </select>
          </label>
          <fieldset>
            <legend>Facilities you value</legend>
            {facilities.map((facility) => (
              <label key={facility}>
                <input
                  type="checkbox"
                  checked={profile.facilities.includes(facility)}
                  onChange={(e) =>
                    update(
                      'facilities',
                      e.target.checked
                        ? [...profile.facilities, facility]
                        : profile.facilities.filter(
                            (item) => item !== facility,
                          ),
                    )
                  }
                />
                {facility}
              </label>
            ))}
          </fieldset>
          <label>
            Smoking
            <select
              value={profile.smoking}
              onChange={(e) => update('smoking', e.target.value)}
            >
              <option value="any">No preference</option>
              <option value="no">Non-smoking</option>
              <option value="yes">Smoking allowed</option>
            </select>
          </label>
          <label>
            Sleep schedule
            <select
              value={profile.sleepSchedule}
              onChange={(e) => update('sleepSchedule', e.target.value)}
            >
              <option value="any">No preference</option>
              <option value="early">Early</option>
              <option value="normal">Normal</option>
              <option value="late">Late</option>
            </select>
          </label>
          <label>
            Cleanliness preference (1–5)
            <input
              type="number"
              min="1"
              max="5"
              value={profile.cleanliness}
              onChange={(e) => update('cleanliness', Number(e.target.value))}
            />
          </label>
          <label>
            Guests
            <select
              value={profile.guestPreference}
              onChange={(e) => update('guestPreference', e.target.value)}
            >
              <option value="any">No preference</option>
              <option value="limited">Limited guests</option>
              <option value="welcome">Guests welcome</option>
            </select>
          </label>
          <label>
            About you and your ideal roommate
            <textarea
              rows={3}
              value={profile.about}
              onChange={(e) => update('about', e.target.value)}
              placeholder="Your habits, schedule, and what matters to you"
            />
          </label>
          <button className="button" type="submit" disabled={busy}>
            {busy ? 'Finding matches…' : 'Find my matches'}
          </button>
          {savedProfile && (
            <button
              className="button secondary"
              type="button"
              disabled={busy}
              onClick={() => {
                setProfile(savedProfile)
                setView('results')
                setError('')
              }}
            >
              Cancel changes
            </button>
          )}
        </form>
      )}
      {error && <p role="alert">{error}</p>}
      {view === 'results' && (
        <section className="match-results">
          <div className="match-results-heading">
            <div>
              <p className="eyebrow">STEP 2 OF 2 · RANKED FOR YOU</p>
              <h2>
                {results.length
                  ? `${results.length} matches for you`
                  : 'No eligible matches yet'}
              </h2>
            </div>
            <button type="button" onClick={() => setView('form')}>
              Change preferences
            </button>
          </div>
          <p>
            Scores compare the preferences each post provides. They are
            compatibility scores, not a guarantee. The reasons show explicit
            preference matches; a demo model may also affect the order.
          </p>
          {!results.length && (
            <p>
              Try a wider area, budget, or search mode. New owner and roommate
              posts appear after admin approval.
            </p>
          )}
          {results.map(({ listing, score, reasons, method }, index) => (
            <article key={listing.id} className="match-result">
              {listing.image ? (
                <div className="match-result-image">
                  <img
                    src={
                      listing.image.startsWith('data:') ||
                      listing.image.startsWith('http')
                        ? listing.image
                        : `https://images.unsplash.com/${listing.image}?auto=format&fit=crop&w=800&q=80`
                    }
                    alt={listing.title}
                    loading="lazy"
                  />
                </div>
              ) : (
                <div
                  className="match-result-image match-image-placeholder"
                  aria-hidden="true"
                >
                  ⌂
                </div>
              )}
              <div>
                <p className="eyebrow">
                  {index === 0 ? '★ TOP MATCH · ' : ''}
                  {['Student', 'Roommate'].includes(listing.authorRole)
                    ? 'JOIN AN EXISTING ROOM'
                    : 'ROOM OR PROPERTY'}
                </p>
                <h3>{listing.title}</h3>
                <div className="match-tags">
                  <span>{listing.propertyType || listing.type}</span>
                  <span>
                    {listing.authorRole === 'Owner'
                      ? 'Owner listing'
                      : 'Existing room'}
                  </span>
                </div>
                <p>
                  {listing.area} · ৳{Number(listing.rent).toLocaleString()}{' '}
                  {listing.rentBasis || 'per month'} · {listing.seats} available
                </p>
                {listing.propertyType && (
                  <p>
                    <strong>Property:</strong> {listing.propertyType}
                  </p>
                )}
                <p className="match-description">{listing.description}</p>
                <ul>
                  {reasons.map((reason) => (
                    <li key={reason}>{reason}</li>
                  ))}
                </ul>
                {listing.restrictions && (
                  <p>
                    <strong>Restrictions:</strong> {listing.restrictions}
                  </p>
                )}
                <Link to={`/rooms/${listing.id}`}>See full details</Link>
              </div>
              <div className="match-score">
                <strong>{score}%</strong>
                <span>compatibility</span>
                <small>
                  {method === 'rules'
                    ? 'Preference score'
                    : method === 'rules-and-synthetic-model'
                      ? 'Demo model + rules'
                      : 'Feedback-trained model + rules'}
                </small>
                <button
                  type="button"
                  disabled={
                    pendingAction !== null || feedback[listing.id] === 'saved'
                  }
                  onClick={() => void act(listing.id, 'saved')}
                >
                  {feedback[listing.id] === 'saved' ? 'Saved ✓' : 'Save'}
                </button>
                <button
                  type="button"
                  disabled={pendingAction !== null}
                  onClick={() => void act(listing.id, 'dismissed')}
                >
                  Dismiss
                </button>
                {listing.contact && (
                  <a
                    href={
                      listing.contact.includes('@')
                        ? `mailto:${listing.contact}`
                        : `tel:${listing.contact}`
                    }
                    onClick={() => void act(listing.id, 'contacted')}
                  >
                    Contact
                  </a>
                )}
                {feedback[listing.id] && <small>{feedback[listing.id]}</small>}
              </div>
            </article>
          ))}
        </section>
      )}
    </div>
  )
}
