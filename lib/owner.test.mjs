// Cases for isOwner(user, ownerId): may this signed-in user write?
// Only the one account named by OWNER_USER_ID may. Anything else, including a
// missing or blank OWNER_USER_ID, must answer false (fail closed).
// Run: node lib/owner.test.mjs
import { isOwner } from './owner.mjs'

const ID = '3f6c2a10-8b1e-4c55-9d2a-7e0b9c4f1a22'
const OTHER = '8d0e5b7c-1f2a-4b3c-9e4d-5a6b7c8d9e0f'

const cases = [
  // must pass: the owner's own session
  ['owner', { id: ID }, ID, true],
  ['owner, user object has more fields', { id: ID, email: 'x', role: 'authenticated' }, ID, true],

  // must fail: no session, another account, or no owner configured
  ['no user (null)', null, ID, false],
  ['no user (undefined)', undefined, ID, false],
  ['user without id', {}, ID, false],
  ['another account', { id: OTHER }, ID, false],
  ['OWNER_USER_ID unset', { id: ID }, undefined, false],
  ['OWNER_USER_ID empty', { id: ID }, '', false],
  ['OWNER_USER_ID blank', { id: ID }, '   ', false],
  ['both undefined (undefined === undefined trap)', { id: undefined }, undefined, false],
  ['both empty', { id: '' }, '', false],
  ['user id is a prefix of the owner id', { id: ID.slice(0, 8) }, ID, false],
  ['owner id is a prefix of the user id', { id: ID }, ID.slice(0, 8), false],
  ['user id with trailing space', { id: ID + ' ' }, ID, false],
  ['user id as array (loose == would match)', { id: [ID] }, ID, false],
  ['user is a bare string', ID, ID, false],
  ['user id is a number', { id: 0 }, '0', false],

  // unsure: decided here, change the test if you decide otherwise
  ['env pasted with trailing newline -> trimmed, passes', { id: ID }, ID + '\n', true],
  ['env pasted with surrounding spaces -> trimmed, passes', { id: ID }, '  ' + ID + '  ', true],
  ['env in upper case -> no match (Supabase ids are lower case)', { id: ID }, ID.toUpperCase(), false],
]

let failed = 0
for (const [name, user, ownerId, want] of cases) {
  const got = isOwner(user, ownerId)
  if (got !== want) { failed++; console.log('FAIL', name, 'got', got, 'want', want) }
}
console.log(`${cases.length - failed}/${cases.length} passed`)
if (failed) process.exit(1)
