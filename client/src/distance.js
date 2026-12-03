// Straight-line distance in miles between two { lat, lng } points.
export function distanceMi(a, b) {
  const rad = (deg) => (deg * Math.PI) / 180
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2
  return 3958.8 * 2 * Math.asin(Math.min(1, Math.sqrt(h)))
}

// Miles from the user to a game, or null when either place is unknown.
export const gameMiles = (game, userLocation) =>
  userLocation && game.location?.lat != null && game.location?.lng != null
    ? distanceMi(userLocation, game.location)
    : null
