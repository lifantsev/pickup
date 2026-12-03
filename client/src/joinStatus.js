export const hasStarted = (game) => new Date(game.time) <= new Date()

// What a game's Join button should show, and the action a click takes (none: not clickable). Your own status wins over the game's.
export function joinStatus(game) {
  if (game.viewerStatus === 'host') return { label: 'HOSTING', kind: 'mine' }
  if (game.viewerStatus === 'joined') return { label: 'JOINED', kind: 'mine', action: 'leave' }
  if (game.status === 'canceled') return { label: 'CANCELED', kind: 'closed' }
  if (hasStarted(game)) return { label: 'STARTED', kind: 'closed' }
  if (game.viewerStatus === 'waitlisted') return { label: 'WAITLISTED', kind: 'mine', action: 'leaveWaitlist' }
  if (game.playerCount >= game.maxPlayers) return { label: 'JOIN WAITLIST', kind: 'waitlist', action: 'joinWaitlist' }
  return { label: 'JOIN', kind: 'open', action: 'join' }
}

// Whether the game still takes players, whoever is looking (the "Only Joinable Games" filter).
export const isJoinable = (game) => joinStatus({ ...game, viewerStatus: 'none' }).kind === 'open'
