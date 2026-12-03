// Lowercase, without accents, so "cafe" finds "Café".
const normalize = (text) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

// Whether a game matches a search. Every word must appear somewhere, in any order, so
// "pauley basketball" finds basketball at Pauley Pavilion.
export function matchesSearch(game, query) {
  const words = normalize(query).split(/\s+/).filter(Boolean)
  if (words.length === 0) return true
  const text = normalize(
    [game.title, game.sport, game.place, game.location?.name, game.location?.address, game.skill, game.notes]
      .filter(Boolean)
      .join(' '),
  )
  return words.every((word) => text.includes(word))
}
