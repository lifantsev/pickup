import badmintonImg from './assets/images/badminton-court.svg'
import baseballImg from './assets/images/baseball-diamond.svg'
import basketballImg from './assets/images/basketball-court.svg'
import beachVolleyballImg from './assets/images/beach-volleyball-court.svg'
import flagFootballImg from './assets/images/flag-football-field.svg'
import genericImg from './assets/images/generic-sport.svg'
import pickleballImg from './assets/images/pickleball-court.svg'
import soccerImg from './assets/images/soccer-pitch.svg'
import spikeballImg from './assets/images/spikeball-net.svg'
import tableTennisImg from './assets/images/table-tennis.svg'
import tennisImg from './assets/images/tennis-court.svg'
import ultimateImg from './assets/images/ultimate-field.svg'
import volleyballImg from './assets/images/volleyball-court.svg'

// Every sport and its artwork, in display order. To add one, add it here and to SPORTS in
// server/routes/gameDetails.js.
const sportImages = {
  Soccer: soccerImg,
  Basketball: basketballImg,
  Volleyball: volleyballImg,
  'Beach volleyball': beachVolleyballImg,
  Tennis: tennisImg,
  Pickleball: pickleballImg,
  Badminton: badmintonImg,
  'Table tennis': tableTennisImg,
  'Flag football': flagFootballImg,
  Ultimate: ultimateImg,
  Baseball: baseballImg,
  Spikeball: spikeballImg,
}

export const SPORTS = Object.keys(sportImages)

// The filter choice for every sport that isn't in SPORTS (ones a host typed in with "Other…").
export const OTHER_SPORT = 'Other'
export const isOtherSport = (sport) =>
  !SPORTS.some((name) => name.toLowerCase() === String(sport ?? '').trim().toLowerCase())

const imagesByName = new Map(Object.entries(sportImages).map(([name, image]) => [name.toLowerCase(), image]))

// Ignores case and stray spaces. Sports that aren't listed get the generic artwork.
export const sportImage = (sport) => imagesByName.get(String(sport ?? '').trim().toLowerCase()) ?? genericImg
