import { gameMiles } from './distance.js'

const HOUR = 60 * 60 * 1000

// Closest times first: games are grouped by the hour they start, and the nearest comes first within
// an hour. Games that already started go last, as do unknown distances within their hour.
export function sortGames(games, userLocation, now = new Date()) {
  const rank = (game) => {
    const start = new Date(game.time).getTime()
    return {
      game,
      start,
      started: start <= now.getTime(),
      hour: Math.floor(start / HOUR),
      miles: gameMiles(game, userLocation) ?? Number.MAX_VALUE,
    }
  }
  return games
    .map(rank)
    .sort((a, b) => a.started - b.started || a.hour - b.hour || a.miles - b.miles || a.start - b.start || a.game.id - b.game.id)
    .map(({ game }) => game)
}
