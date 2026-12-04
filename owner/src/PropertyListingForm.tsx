import { useState, type FormEvent } from 'react'
import { createListing, type User } from '@shared'

const options = [
  'Wi-Fi',
  'Furnished',
  'Kitchen access',
  'Cooking utensils',
  'Attached bathroom',
  'Balcony',
  'Lift',
  'Parking',
  'Air conditioning',
  'Security',
  'Utilities included',
]
const renterTypes = [
  'Male student',
  'Female student',
  'Family',
  'Bachelor',
  'Professional',
  'Any renter',
]
const list = (form: FormData, name: string) => form.getAll(name).map(String)

export function PropertyListingForm({ user }: { user: User | null }) {
  const [photos, setPhotos] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  async function readPhotos(files: FileList | null) {
    if (!files) return
    try {
      const selected = Array.from(files).slice(0, 5)
      if (
        selected.some(
          (file) => !file.type.startsWith('image/') || file.size > 200_000,
        )
      )
        throw new Error('Use up to five image files, each under 200 KB.')
      setPhotos(
        await Promise.all(
          selected.map(
            (file) =>
              new Promise<string>((resolve, reject) => {
                const reader = new FileReader()
                reader.onload = () => resolve(String(reader.result))
                reader.onerror = reject
                reader.readAsDataURL(file)
              }),
          ),
        ),
      )
      setMessage('')
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : 'Could not read photos',
      )
    }
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const seats = Number(data.get('availableSeats'))
    const capacity = Number(data.get('peoplePerRoom'))
    if (seats > capacity * Number(data.get('totalRooms'))) {
      setMessage('Available seats exceed the stated room capacity.')
      return
    }
    setBusy(true)
    try {
      await createListing({
        title: String(data.get('title')).trim(),
        area: String(data.get('area')).trim(),
        rent: Number(data.get('rent')),
        seats,
        type: String(data.get('propertyType')),
        authorUid: user?.uid ?? 'local-owner',
        authorName: String(data.get('ownerName')).trim(),
        authorRole: 'Owner',
        description: String(data.get('description')).trim(),
        amenities: list(data, 'amenities'),
        image: photos[0] ?? '',
        photos,
        contact: String(data.get('contact')).trim(),
        rentBasis: String(data.get('rentBasis')),
        deposit: Number(data.get('deposit') || 0),
        utilities: String(data.get('utilities') || ''),
        smoking: String(data.get('smoking')),
        sleepSchedule: String(data.get('sleepSchedule')),
        cleanliness: Number(data.get('cleanliness')),
        guestPreference: String(data.get('guestPreference')),
        address: String(data.get('address')).trim(),
        totalRooms: Number(data.get('totalRooms')),
        bathrooms: Number(data.get('bathrooms')),
        attachedBathroom: data.has('attachedBathroom'),
        peoplePerRoom: capacity,
        availableSeats: seats,
        furnished: data.has('furnished'),
        cookingAccess: data.has('cookingAccess'),
        cookingAccessories: data.has('cookingAccessories'),
        preferredRenters: list(data, 'preferredRenters'),
        restrictions: String(data.get('restrictions')).trim(),
        genderPreference: String(data.get('genderPreference')),
      })
      form.reset()
      setPhotos([])
      setMessage(
        'Listing submitted. An admin must approve it before renters can see it.',
      )
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : 'Could not submit listing',
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="listing-editor">
      <h2>Publish a property or room</h2>
      <p>
        Provide the details renters need to decide. Your listing enters the
        admin review queue.
      </p>
      <form className="listing-form" onSubmit={submit}>
        <label>
          Listing title
          <input
            name="title"
            required
            maxLength={120}
            placeholder="Two furnished rooms in Dhanmondi"
          />
        </label>
        <label>
          Owner or property name
          <input
            name="ownerName"
            required
            defaultValue={user?.displayName ?? ''}
          />
        </label>
        <label>
          Contact phone or email
          <input name="contact" required />
        </label>
        <label>
          Property type
          <select name="propertyType">
            <option>Room for rent</option>
            <option>Flat for rent</option>
            <option>Hostel seat</option>
            <option>Hotel room</option>
          </select>
        </label>
        <label>
          Area and city
          <input
            name="area"
            required
            placeholder="Savar, Mirpur, Mohammadpur…"
            list="owner-area-suggestions"
          />
          <datalist id="owner-area-suggestions">
            <option value="Savar" />
            <option value="Birulia, Savar" />
            <option value="Mirpur 10, Dhaka" />
            <option value="Mohammadpur, Dhaka" />
            <option value="Dhanmondi, Dhaka" />
          </datalist>
        </label>
        <label>
          Full address
          <input name="address" required />
        </label>
        <label>
          Monthly rent (৳)
          <input name="rent" type="number" min="1" required />
        </label>
        <label>
          Total rooms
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
          People allowed per room
          <input
            name="peoplePerRoom"
            type="number"
            min="1"
            defaultValue="1"
            required
          />
        </label>
        <label>
          Available renter seats
          <input
            name="availableSeats"
            type="number"
            min="1"
            defaultValue="1"
            required
          />
        </label>
        <label>
          Gender preference
          <select name="genderPreference">
            <option value="any">Any</option>
            <option value="male">Male</option>
            <option value="female">Female</option>
            <option value="family">Family</option>
          </select>
        </label>
        <fieldset>
          <legend>Preferred renters</legend>
          {renterTypes.map((item) => (
            <label key={item}>
              <input type="checkbox" name="preferredRenters" value={item} />
              {item}
            </label>
          ))}
        </fieldset>
        <fieldset>
          <legend>Facilities</legend>
          {options.map((item) => (
            <label key={item}>
              <input type="checkbox" name="amenities" value={item} />
              {item}
            </label>
          ))}
        </fieldset>
        <fieldset>
          <legend>Room and kitchen details</legend>
          <label>
            <input type="checkbox" name="attachedBathroom" />
            Attached bathroom
          </label>
          <label>
            <input type="checkbox" name="furnished" />
            Furniture provided
          </label>
          <label>
            <input type="checkbox" name="cookingAccess" />
            Cooking allowed
          </label>
          <label>
            <input type="checkbox" name="cookingAccessories" />
            Cooking accessories provided
          </label>
        </fieldset>
        <label>
          Restrictions
          <textarea
            name="restrictions"
            rows={3}
            placeholder="Smoking, pets, guests, curfew, or none"
          />
        </label>
        <label>
          Property description
          <textarea
            name="description"
            rows={5}
            required
            minLength={20}
            placeholder="Describe the rooms, costs, availability and household."
          />
        </label>
        <label>
          Photos (up to 5, 200 KB each)
          <input
            type="file"
            accept="image/*"
            multiple
            onChange={(event) => void readPhotos(event.target.files)}
          />
        </label>
        {photos.length > 0 && (
          <div className="photo-preview">
            {photos.map((photo, index) => (
              <img
                key={index}
                src={photo}
                alt={`Property preview ${index + 1}`}
              />
            ))}
          </div>
        )}
        <button className="primary" type="submit" disabled={busy}>
          {busy ? 'Submitting…' : 'Submit for admin review'}
        </button>
      </form>
      {message && <p role="status">{message}</p>}
    </section>
  )
}
