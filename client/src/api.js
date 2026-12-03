// Calls the API and returns the parsed JSON (null for 204). Throws an Error with the server's
// message on failure, which the page shows as feedback.
export async function api(method, url, body) {
  const res = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  if (!res.ok) {
    const { error } = await res.json().catch(() => ({}))
    throw new Error(error || 'Something went wrong. Please try again.')
  }
  return res.status === 204 ? null : res.json()
}

export const gameUrl = (gameId) => `/api/game-details/${encodeURIComponent(gameId)}`

// Deletes the game and everything attached to it. Host only; there is no undo.
export const deleteGame = (gameId) => api('DELETE', gameUrl(gameId))

// All resolve to { players, waitlist }: the lists after the change.
export const joinGame = (gameId) => api('POST', `${gameUrl(gameId)}/join`)
export const leaveGame = (gameId) => api('DELETE', `${gameUrl(gameId)}/join`)
export const joinWaitlist = (gameId) => api('POST', `${gameUrl(gameId)}/waitlist`)
export const leaveWaitlist = (gameId) => api('DELETE', `${gameUrl(gameId)}/waitlist`)
