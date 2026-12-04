import test from 'node:test'
import assert from 'node:assert/strict'
import { recommend } from './matching.js'
const profile = { mode: 'both', area: 'Dhanmondi', budgetMin: 3000, budgetMax: 9000, renterType: 'student', educationalInstitute: 'Example University', gender: 'male', facilities: ['Wi-Fi'], smoking: 'no', sleepSchedule: 'normal', cleanliness: 4, guestPreference: 'limited' }
const owner = { id: 'owner', status: 'approved', authorRole: 'Owner', type: 'Room for rent', area: 'Dhanmondi, Dhaka', rent: 7000, seats: 1, amenities: ['Wi-Fi'], preferredRenters: ['Male student'], genderPreference: 'male', smoking: 'no', sleepSchedule: 'normal', cleanliness: 4, guestPreference: 'limited' }
const roommate = { ...owner, id: 'roommate', authorRole: 'Student', type: 'Roommate needed', rent: 6000 }
test('three search modes route owner and existing-room posts correctly', () => {
  assert.deepEqual(recommend({ ...profile, mode: 'room' }, [owner, roommate]).map(x => x.listingId), ['owner'])
  assert.deepEqual(recommend({ ...profile, mode: 'join_roommate' }, [owner, roommate]).map(x => x.listingId), ['roommate'])
  assert.equal(recommend(profile, [owner, roommate]).length, 2)
})
test('hard constraints remove unavailable, over-budget, wrong-area, and incompatible posts', () => {
  const bad = [{...owner,id:'full',seats:0},{...owner,id:'expensive',rent:12000},{...owner,id:'far',area:'Uttara'},{...owner,id:'wrong-gender',genderPreference:'female'},{...owner,id:'pending',status:'pending'}]
  assert.deepEqual(recommend(profile,[owner,...bad]).map(x=>x.listingId),['owner'])
})
test('student profile requires educational institute', () => {
  assert.throws(() => recommend({...profile, educationalInstitute:''}, [owner]), /Educational institute name/)
})
test('gender and family eligibility are respected', () => {
  assert.equal(recommend({...profile, gender:'undisclosed'}, [owner]).length, 0)
  assert.equal(recommend({...profile, gender:'female'}, [owner]).length, 0)
  assert.equal(recommend({...profile, renterType:'student'}, [{...owner,genderPreference:'family',preferredRenters:[]}]).length, 0)
})
test('matching habits and facilities increase the ranked score', () => {
  const weak = {...owner,id:'weak',amenities:[],smoking:'yes',sleepSchedule:'late',cleanliness:1,guestPreference:'welcome'}
  const results = recommend(profile,[weak,owner])
  assert.equal(results[0].listingId,'owner')
  assert.ok(results[0].score > results[1].score)
  assert.ok(results[0].reasons.includes('Has Wi-Fi'))
})
