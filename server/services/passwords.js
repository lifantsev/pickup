// Password hashing for email + password sign-in, using scrypt from Node's built-in crypto (no extra
// dependency). Stored format: scrypt$N$r$p$salt$hash (salt and hash are base64).
import { scrypt, randomBytes, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const scryptAsync = promisify(scrypt)
const N = 16384
const R = 8
const P = 1
const KEY_LENGTH = 64

export async function hashPassword(password) {
  const salt = randomBytes(16)
  const key = await scryptAsync(password, salt, KEY_LENGTH, { N, r: R, p: P })
  return ['scrypt', N, R, P, salt.toString('base64'), key.toString('base64')].join('$')
}

export async function verifyPassword(password, stored) {
  const [scheme, n, r, p, salt, hash] = String(stored ?? '').split('$')
  if (scheme !== 'scrypt' || !salt || !hash) return false
  const expected = Buffer.from(hash, 'base64')
  const key = await scryptAsync(password, Buffer.from(salt, 'base64'), expected.length, {
    N: Number(n),
    r: Number(r),
    p: Number(p),
  })
  return key.length === expected.length && timingSafeEqual(key, expected)
}

// A hash of a random password, checked when the email isn't registered so that a login for an
// unknown email takes as long as one for a known email.
export const DUMMY_HASH = await hashPassword(randomBytes(16).toString('hex'))
