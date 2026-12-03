// The sample people. All fictional, and every email ends in the reserved domain .test, so nothing
// can ever be sent to one. Only the two with `login` can be signed in to.
const AREAS = {
  hill: ['UCLA, Los Angeles', 34.07, -118.45],
  westwood: ['Westwood, Los Angeles', 34.06, -118.44],
  sawtelle: ['Sawtelle, Los Angeles', 34.04, -118.45],
  palms: ['Palms, Los Angeles', 34.02, -118.41],
  culver: ['Culver City', 34.02, -118.4],
  sm: ['Santa Monica', 34.02, -118.49],
  venice: ['Venice, Los Angeles', 33.99, -118.46],
  marvista: ['Mar Vista, Los Angeles', 34.0, -118.43],
  fairfax: ['Fairfax, Los Angeles', 34.07, -118.36],
  dtla: ['Downtown, Los Angeles', 34.04, -118.25],
}
const SKILL = { B: 'Beginner', I: 'Intermediate', A: 'Advanced' }
const SPORT = {
  so: 'Soccer', bb: 'Basketball', bv: 'Beach volleyball', te: 'Tennis', pi: 'Pickleball', bd: 'Badminton',
  tt: 'Table tennis', ff: 'Flag football', ul: 'Ultimate', ba: 'Baseball', sp: 'Spikeball',
}

// name | area, or - | sports with skill | bio
const ROWS = `
Marcus Bell|westwood|bb:A ff:I ba:I|Fourth-year, econ. Started the lunch run and somehow still organizing it.
Sofia Reyes|hill|so:A ul:I sp:I|Club soccer dropout, happier for it. Usually play out wide.
Priya Nair|westwood|te:I bd:I pi:I|Grad student. I plan my week around court time.
Hannah Cho|hill|pi:B sp:B bv:I so:I|Second-year. Will try any sport once, most of them twice.
Tyler Brandt|sm|bv:A sp:A bb:I|At the beach most weekends. I bring the net if there isn't one.
Ben Okafor|sawtelle|ul:A ff:I so:I|Handler. Ask me about the rules, I have opinions.
Kevin Tran|westwood|bd:A tt:A te:I|Played badminton in high school and never really stopped.
Jordan Ellis|fairfax|ff:A bb:I ba:I|QB on Sundays, spreadsheets the rest of the week.
Mei Lin|hill|tt:I bd:I pi:B|Table tennis between classes. Happy to teach.
Andre Wilson|palms|bb:A ff:A|Half court specialist.
Daniela Flores|dtla|so:A bv:I|Moved downtown for work, still looking for a regular game over here.
Sam Whitaker|culver|ba:A bb:B pi:I|Dad league catcher. Good arm, bad knees.
Aisha Karim|hill|bb:I so:I bd:B|First-year, bioengineering. Point guard if anyone's asking.
Diego Morales|marvista|so:A ul:I ba:I|
Grace Park|sm|te:A pi:A|4.5 on a good day.
Noah Feldman|venice|bb:I bv:I sp:I|Surf in the morning, hoop in the afternoon.
Chloe Nguyen|hill|bv:I sp:I ul:B|Third-year, comm. Ex setter.
Omar Haddad|westwood|so:I tt:I bb:B|PhD student. Soccer is how I leave the lab.
Emily Sandoval|sawtelle|pi:I te:B ba:B|
Jamal Carter|westwood|bb:A ff:I|Transfer from Long Beach City. Defense first.
Leah Goldberg|sm|bv:A te:I|Coach juniors during the week, play for fun on weekends.
Ryan Matsuda|palms|ba:A ul:I bb:I|
Nina Petrova|fairfax|te:A tt:I so:B|Learned on clay. Adjusting to hard courts, slowly.
Carlos Mendez|dtla|so:I bb:I ff:I|After-work games mostly. Bring pinnies, you're my hero.
Zoe Kim|hill|ul:A sp:I bd:I|Freshman year roommate talked me into ultimate and now it's my whole personality.
Ethan Brooks|westwood|ff:I bb:I ba:I|
Maya Desai|hill|bd:I tt:B te:B|Second-year, stats. Here for doubles.
Luis Ortega|culver|so:A ba:I|Center back. I talk a lot back there.
Kayla Johnson|venice|bb:A bv:I|Played D3, rehabbed a knee, back at it.
Hiro Tanaka|sawtelle|bd:A tt:I pi:I|Weeknights after six, weekends any time.
Olivia Grant|sm|pi:I bv:B te:I|Nurse on rotating shifts, so I drop in when I can.
Matt Kowalski|marvista|ff:I ba:A so:B|
Fatima Siddiqui|hill|so:I sp:B ul:I|Third-year, poli sci.
Jason Liu|westwood|bb:I tt:I bd:I sp:I|Grad student in CS. Will trade homework help for rides to the gym. Kidding. Mostly.
Alex Rivera|palms|ul:I so:I ff:B bv:I|New to LA and looking for a regular crew.
Brooke Hansen|venice|bv:A sp:A|
Isaiah Moore|dtla|bb:I ff:A|Former track kid. Fast, hands questionable.
Tessa Wong|westwood|pi:I te:I bd:B ul:B|UCLA staff. Lunch breaks and early evenings.
Nikhil Rao|hill|tt:A bd:I so:B|Fourth-year, math-cs.
Gabe Silva|marvista|so:A bv:B ul:I|Grew up on futsal.
Rachel Stein|fairfax|pi:A te:I|Recovering tennis snob.
Derek Yu|culver|ba:I bb:I tt:B|Shortstop. Have an extra glove if you need one.
Lauren Pierce|sm|ul:I bv:I ba:B|
Tariq Hassan|westwood|bb:I so:I ff:I ba:B|Second-year law. I need the cardio.
`

export const PEOPLE = ROWS.trim().split('\n').map((row) => {
  const [name, area, sports, bio] = row.split('|')
  const [homeLabel, homeLat, homeLng] = AREAS[area] ?? []
  return {
    name,
    email: `${name.toLowerCase().replace(' ', '.')}@sportsmeet.test`,
    bio,
    homeLabel,
    homeLat,
    homeLng,
    sports: sports.split(' ').map((entry) => {
      const [sport, skill] = entry.split(':')
      return { sport: SPORT[sport], skill: SKILL[skill] }
    }),
    login: name === 'Marcus Bell' || name === 'Hannah Cho',
  }
})
