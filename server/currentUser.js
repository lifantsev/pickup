// The id of the signed-in user making this request (req.session.userId, set by routes/auth.js),
// or null when nobody is signed in. There's no stand-in user: a signed-out request can't read or
// change anyone's data.
export async function currentUserId(req) {
  return req?.session?.userId ?? null
}
