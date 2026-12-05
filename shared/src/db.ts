export type UserPanel = 'client' | 'owner' | 'admin'
export const USER_PANEL_COLLECTIONS: Record<UserPanel, string> = {
  client: 'client_users',
  owner: 'owner_users',
  admin: 'admin_users',
}
export const serverTimestamp = () => new Date().toISOString()
export interface ListingData {
  title: string
  area: string
  rent: number
  seats: number
  amenities: string[]
  description: string
  image?: string
  photos?: string[]
  contact?: string
  rentBasis?: string
  deposit?: number
  utilities?: string
  smoking?: string
  sleepSchedule?: string
  cleanliness?: number
  guestPreference?: string
  address?: string
  totalRooms?: number
  bathrooms?: number
  attachedBathroom?: boolean
  peoplePerRoom?: number
  availableSeats?: number
  furnished?: boolean
  cookingAccess?: boolean
  cookingAccessories?: boolean
  preferredRenters?: string[]
  restrictions?: string
  genderPreference?: string
  roommatePersonality?: string
  aboutRenter?: string
  educationalInstitute?: string
  posterType?: string
  propertyType?: string
  preferredRoommate?: string
  type: string
  authorUid: string
  authorName: string
  authorRole: 'Owner' | 'Student' | 'Roommate'
  status: 'pending' | 'approved' | 'rejected'
  rejectionReason?: string
  createdAt: string
  updatedAt: string
}
export interface RequestData {
  type: 'room' | 'roommate'
  description: string
  budget?: number
  area?: string
  requesterUid: string
  requesterName: string
  requesterEmail: string
  createdAt: string
}
export interface UserProfile {
  uid: string
  displayName: string
  email: string
  photoURL: string
  provider: string
  status: 'active' | 'suspended'
  role: UserPanel
  createdAt: string
  lastLoginAt: string
}
async function api<T>(
  path: string,
  method = 'GET',
  body?: unknown,
): Promise<T> {
  const response = await fetch('/api' + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${localStorage.getItem('flatmate-local-admin-token') ?? ''}`,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!response.ok)
    throw new Error(
      (await response.json()).error || `API error ${response.status}`,
    )
  return response.json() as Promise<T>
}
export const createListing = (
  data: Omit<ListingData, 'status' | 'createdAt' | 'updatedAt'>,
) => api<string>('/listings', 'POST', data)
export const approveListing = async (id: string) => {
  await api(`/listings/${encodeURIComponent(id)}`, 'PATCH', {
    status: 'approved',
  })
}
export const rejectListing = async (id: string, reason: string) => {
  await api(`/listings/${encodeURIComponent(id)}`, 'PATCH', {
    status: 'rejected',
    rejectionReason: reason,
  })
}
export const getListing = (id: string) =>
  api<(ListingData & { id: string }) | null>(
    `/listings/${encodeURIComponent(id)}`,
  )
export const fetchListings = (status?: ListingData['status']) =>
  api<(ListingData & { id: string })[]>(
    `/listings${status ? '?status=' + status : ''}`,
  )
export const createRequest = (data: Omit<RequestData, 'createdAt'>) =>
  api<string>('/requests', 'POST', data)
export const fetchRequests = () =>
  api<(RequestData & { id: string })[]>('/requests')
export const deleteRequest = async (id: string) => {
  await api(`/requests/${encodeURIComponent(id)}`, 'DELETE')
}
export const upsertUser = async (
  data: Omit<UserProfile, 'createdAt' | 'lastLoginAt' | 'status' | 'role'> & {
    status?: UserProfile['status']
    role?: UserPanel
  },
  panel: UserPanel = 'client',
) => {
  await api(`/users/${panel}`, 'POST', data)
}
export const fetchUsers = (panel: UserPanel = 'client') =>
  api<(UserProfile & { id: string })[]>(`/users/${panel}`)
export const getUser = (uid: string, panel: UserPanel = 'client') =>
  api<(UserProfile & { id: string }) | null>(
    `/users/${panel}/${encodeURIComponent(uid)}`,
  )
export const setUserStatus = async (
  uid: string,
  status: UserProfile['status'],
  panel: UserPanel = 'client',
) => {
  await api(`/users/${panel}/${encodeURIComponent(uid)}`, 'PATCH', { status })
}
export const setUserRole = async (
  uid: string,
  role: UserPanel,
  panel: UserPanel = 'client',
) => {
  await api(`/users/${panel}/${encodeURIComponent(uid)}`, 'PATCH', { role })
}
export const removeUser = async (uid: string, panel: UserPanel = 'client') => {
  await api(`/users/${panel}/${encodeURIComponent(uid)}`, 'DELETE')
}

export type SearchMode = 'room' | 'join_roommate' | 'both'
export interface SearchProfile {
  uid?: string
  mode: SearchMode
  area: string
  budgetMin: number
  budgetMax: number
  renterType: 'student' | 'professional' | 'family' | 'bachelor' | 'any'
  educationalInstitute?: string
  gender: 'male' | 'female' | 'other' | 'undisclosed'
  facilities: string[]
  smoking: string
  sleepSchedule: string
  cleanliness: number
  guestPreference: string
  about: string
}
export interface Recommendation {
  feedback?: 'saved' | 'contacted'
  listingId: string
  listing: ListingData & { id: string }
  score: number
  method: string
  reasons: string[]
}
export const saveSearchProfile = async (
  uid: string,
  profile: SearchProfile,
) => {
  await api(`/profiles/${encodeURIComponent(uid)}`, 'PUT', profile)
}
export const getSearchProfile = (uid: string) =>
  api<SearchProfile | null>(`/profiles/${encodeURIComponent(uid)}`)
export const getRecommendations = (uid: string) =>
  api<Recommendation[]>('/recommendations', 'POST', { uid })
export const sendRecommendationFeedback = async (
  uid: string,
  listingId: string,
  action: 'saved' | 'dismissed' | 'contacted',
) => {
  await api('/feedback', 'POST', { uid, listingId, action })
}
