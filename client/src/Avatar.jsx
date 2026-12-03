// A round initials bubble for a person, shared by Game Details and the Discover cards.
// Change it here and both places update.

// [background, text] color pairs. Each person always gets the same pair (picked from their id).
const AVATARS = [
  ['#E3E9F5', '#2F62B0'],
  ['#F3E6D8', '#7A4A1E'],
  ['#E0F0E6', '#22663F'],
  ['#EEE6F7', '#5B3B8C'],
  ['#F7E3E6', '#9A2F45'],
  ['#E6EEF2', '#2D5A70'],
]

export const initials = (name) =>
  name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

export const avatarColors = (userId) =>
  AVATARS[[...String(userId)].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % AVATARS.length]

// `you` draws your own bubble in black so you can spot yourself.
function Avatar({ userId, name, size = 38, you = false, className }) {
  const [bg, fg] = you ? ['#121316', '#FFFFFF'] : avatarColors(userId)
  return (
    <span
      className={className}
      title={name}
      style={{
        flex: 'none',
        width: size,
        height: size,
        borderRadius: 999,
        background: bg,
        color: fg,
        display: 'grid',
        placeItems: 'center',
        fontSize: size > 40 ? 17 : size < 32 ? 11 : 13,
        fontWeight: 700,
      }}
    >
      {initials(name)}
    </span>
  )
}

export default Avatar
