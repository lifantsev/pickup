import {
  TbBallAmericanFootball,
  TbBallBaseball,
  TbBallBasketball,
  TbBallFootball,
  TbBallTennis,
  TbBallVolleyball,
  TbDots,
  TbMapPin,
  TbPingPong,
  TbPlayVolleyball,
} from 'react-icons/tb'

// One outline icon per sport, all in the same style: Tabler icons (24px grid, 2px lines, round
// ends). Tabler has no badminton, pickleball, ultimate or spikeball, so those four are drawn
// below the same way.

// Shared settings so the hand-drawn icons match Tabler's.
function Outline({ children, size = '1em', ...props }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      {children}
    </svg>
  )
}

// A shuttlecock: a cork at the bottom and feathers fanning up.
const Badminton = (props) => (
  <Outline {...props}>
    <path d="M9 17a3 3 0 0 0 6 0Z" />
    <path d="M9 17 6 5h12l-3 12" />
    <path d="M10.5 17 10 5M13.5 17 14 5M7 9h10" />
  </Outline>
)

// A paddle with a ball beside it.
const Pickleball = (props) => (
  <Outline {...props}>
    <rect x="4" y="3" width="10" height="12" rx="5" />
    <path d="M9 15v6" />
    <circle cx="18" cy="17" r="3" />
  </Outline>
)

// A frisbee seen at an angle, with a motion line.
const Ultimate = (props) => (
  <Outline {...props}>
    <ellipse cx="13" cy="12" rx="8" ry="4" />
    <ellipse cx="13" cy="11.5" rx="4" ry="1.5" />
    <path d="M2 18h5M3 21h3" />
  </Outline>
)

// A round net on short legs, seen from the side, with a ball above it.
const Spikeball = (props) => (
  <Outline {...props}>
    <ellipse cx="12" cy="15" rx="9" ry="3" />
    <path d="M5 17l-1 4M19 17l1 4M12 18v3" />
    <circle cx="12" cy="6" r="3" />
  </Outline>
)

const ICONS = {
  soccer: TbBallFootball,
  basketball: TbBallBasketball,
  volleyball: TbBallVolleyball,
  'beach volleyball': TbPlayVolleyball,
  tennis: TbBallTennis,
  pickleball: Pickleball,
  badminton: Badminton,
  'table tennis': TbPingPong,
  'flag football': TbBallAmericanFootball,
  ultimate: Ultimate,
  baseball: TbBallBaseball,
  spikeball: Spikeball,
  // The "Other" filter choice.
  other: TbDots,
}

// Like sportImage in sports.js: case and stray spaces don't matter, and unknown sports get a pin.
function SportIcon({ sport, ...props }) {
  const Icon = ICONS[String(sport ?? '').trim().toLowerCase()] ?? TbMapPin
  return <Icon aria-hidden="true" {...props} />
}

export default SportIcon
