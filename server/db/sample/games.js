// The weekly schedule sample games are made from. `day` is 0 (Sunday) to 6, and times are Los Angeles
// time. `week` 'a' or 'b' runs every other week, so the list doesn't repeat itself. `players` counts
// the host. `waitlist` is how many are waiting. `include` and `includeWaiting` name people who are
// always in. Game times fit each place's posted hours, and unlit courts finish before winter sunset.
//
// Comments are [who, text], oldest first: 'host', or a player by number. A third item, 'pin' or
// 'reply' (to the last comment that isn't a reply).
const M = 'Monday', T = 'Tuesday', W = 'Wednesday', H = 'Thursday', F = 'Friday', S = 'Saturday', U = 'Sunday'
const DAYS = [U, M, T, W, H, F, S]
const ALL = 'All levels', BEG = 'Beginner', INT = 'Intermediate', ADV = 'Advanced'

const game = (id, when, sport, venue, title, host, skill, spots, notes, more = {}) => {
  const [day, time, length] = when.split(' ')
  const [players, maxPlayers] = spots.split('/').map(Number)
  return { id, day: DAYS.indexOf(day), time, durationMin: Number(length), sport, venue, title, host, skill, players, maxPlayers, notes, week: null, waitlist: 0, include: [], includeWaiting: [], comments: [], canceled: false, ...more }
}

export const GAMES = [
  // Every week
  game('lunch-run', `${W} 12:00 90`, 'Basketball', 'hitch', 'Lunch run, full court', 'Marcus Bell', INT, '8/10', 'Games to 11, winners stay.', { comments: [['host', 'Far court. Bring water, the fountain up there is hit or miss.', 'pin'], [2, 'class lets out at 11:50, might be a few min late'], ['host', 'All good, we shoot around until 12:10.', 'reply'], [4, 'anyone have a pump? mine broke']] }),
  game('soccer-lights', `${T} 19:30 90`, 'Soccer', 'westwood', '7v7 under the lights', 'Sofia Reyes', ALL, '11/14', 'Turf field, so no metal studs. I have pinnies and one good ball.', { include: ['Hannah Cho'], comments: [[1, 'Can I bring my roommate? She played in high school.'], ['host', 'Yes! Have her join on here so I can keep count.', 'reply'], [5, 'I can keep for the first half']] }),
  game('hitting-partner', `${H} 08:00 60`, 'Tennis', 'latc', 'Looking for a hitting partner', 'Priya Nair', INT, '1/2', "Rallying first, maybe a set if there's time. I'm around a 3.5."),
  game('beginner-doubles', `${T} 17:30 90`, 'Pickleball', 'westwood', 'Beginner doubles, paddles provided', 'Hannah Cho', BEG, '5/8', "I have four spare paddles. We'll go over scoring at the start, so no experience needed.", { comments: [[1, "Never played before, is that really ok?"], ['host', "That's the whole point! Half of us are new.", 'reply']] }),
  game('saturday-4s', `${S} 10:00 120`, 'Beach volleyball', 'oceanpark', 'Saturday morning 4s', 'Tyler Brandt', INT, '8/8', "Nets go fast on Saturdays, so I'll be there at 9:30 to grab one.", { waitlist: 2, includeWaiting: ['Hannah Cho'], comments: [['host', "I'll drop a message here if we end up on a different net.", 'pin'], [3, 'Parking is easier if you come in off Barnard Way'], [5, 'bringing coffee for whoever helps set up']] }),
  game('ultimate-weekend', `${S} 14:00 120`, 'Ultimate', 'im', 'Weekend pickup, bring a light and a dark shirt', 'Ben Okafor', ALL, '9/14', 'Games to 7, then we reshuffle. New players always welcome.', { comments: [[2, 'Cleats or turf shoes?'], ['host', 'Either works on the turf.', 'reply'], [4, "I'm bringing two friends who've never played, be nice"]] }),
  game('badminton-doubles', `${S} 13:00 120`, 'Badminton', 'wooden', 'Doubles rotation', 'Kevin Tran', ADV, '6/8', 'Games to 21, winners stay for two and then rotate. I have feather shuttles.'),
  game('sunday-flag', `${U} 11:00 90`, 'Flag football', 'panpacific', 'Sunday 5v5', 'Jordan Ellis', ALL, '7/10', 'Flags and ball provided. Cleats are fine, no metal.', { comments: [['host', 'We play on the big grass area by the basketball courts.', 'pin'], [1, 'is there parking?'], [2, 'Small lot off Gardner, otherwise street. Give yourself 10 extra minutes.', 'reply']] }),
  game('casual-tt', `${M} 09:30 60`, 'Table tennis', 'wooden', 'Casual games before class', 'Mei Lin', BEG, '3/6', 'Just rallying and short games. I have extra paddles.'),
  game('half-court-3s', `${T} 18:30 60`, 'Basketball', 'westwood', '3v3 half court', 'Andre Wilson', ADV, '2/6', 'To 15 by ones and twos, call your own fouls.'),
  game('monday-runs', `${M} 19:00 120`, 'Basketball', 'westwood', 'Monday night runs', 'Marcus Bell', INT, '10/10', 'Full court 5v5. First ten get in, the rest rotate off the waitlist.', { waitlist: 3, comments: [['host', "If you can't make it, please drop so someone on the waitlist gets in.", 'pin'], [3, 'good runs last week'], [6, 'calling next with whoever lost to Andre']] }),
  game('wilson-roundnet', `${F} 15:00 90`, 'Spikeball', 'wilson', 'Roundnet on the lawn', 'Chloe Nguyen', ALL, '6/8', 'Two nets. At the bottom of Janss Steps.', { include: ['Hannah Cho'], comments: [[2, 'down to play a few and then run to my 4:30'], ['host', 'perfect, come whenever', 'reply']] }),
  game('sunday-sand', `${U} 13:00 120`, 'Beach volleyball', 'sunset', 'Sunday sand on the Hill', 'Chloe Nguyen', INT, '7/8', 'Mapes Beach courts. First come, first served, so be on time.', { include: ['Hannah Cho'] }),
  game('memorial-open', `${S} 09:00 120`, 'Pickleball', 'memorial', 'Saturday open doubles', 'Grace Park', INT, '9/12', 'Three courts going if we get enough people. Rotate every game.', { comments: [[1, "Just getting back from an ankle thing, I'll go easy on myself"], [3, 'I have a new ball to try out if people are up for it']] }),
  game('downtown-footy', `${W} 19:00 90`, 'Soccer', 'macarthur', 'After-work small-sided', 'Daniela Flores', INT, '8/10', 'Futsal-style 5v5 on the small turf. Flat shoes or turfs.', { comments: [[2, 'B/D line drops you basically at the field'], ['host', 'Seconding this, parking is rough.', 'reply']] }),
  game('friday-tennis', `${F} 17:30 90`, 'Tennis', 'cheviot', 'Friday doubles', 'Nina Petrova', ADV, '3/4', 'Need one more. 4.0 and up, please bring a can of balls.'),

  // Alternating weeks
  game('memorial-ladder', `${M} 18:30 90`, 'Pickleball', 'memorial', 'Ladder night', 'Rachel Stein', ADV, '8/8', 'Games to 11, winners move up a court, losers move down.', { week: 'a', waitlist: 2, comments: [['host', 'Balls provided. Please be warmed up by 6:30.', 'pin'], [4, 'will there be a third court this time?'], ['host', 'Trying to get one. Will post here.', 'reply']] }),
  game('monday-sand', `${M} 15:00 90`, 'Beach volleyball', 'sunset', 'Coed 4s, rotate every game', 'Chloe Nguyen', ALL, '5/8', 'Relaxed. We switch teams every game.', { week: 'b' }),
  game('cheviot-hoops', `${M} 18:00 90`, 'Basketball', 'cheviot', 'Outdoor 4v4', 'Tariq Hassan', ALL, '5/8', 'Lit court by the parking lot. Games to 11.', { week: 'b' }),
  game('hitch-3s', `${T} 14:30 75`, 'Basketball', 'hitch', 'Quick 3s before dinner', 'Aisha Karim', BEG, '4/6', 'Just learning the pick and roll over here. Very low stakes.', { week: 'a', include: ['Hannah Cho'] }),
  game('late-tt', `${T} 22:00 90`, 'Table tennis', 'wooden', 'Late night table tennis', 'Nikhil Rao', INT, '4/4', 'Best of five, rotate in. Good way to procrastinate.', { week: 'a', waitlist: 1, comments: [[1, 'loser buys boba'], [2, 'so you again?', 'reply']] }),
  game('tuesday-badminton', `${T} 16:30 120`, 'Badminton', 'wooden', 'Badminton for beginners', 'Maya Desai', BEG, '5/8', 'Rackets to share. We go over serves first.', { week: 'b' }),
  game('penmar-tennis', `${T} 18:00 90`, 'Tennis', 'penmar', 'Cardio doubles', 'Leah Goldberg', INT, '4/4', 'Short games, no-ad, quick changeovers.', { week: 'b', waitlist: 1 }),
  game('im-kickabout', `${W} 15:00 75`, 'Soccer', 'im', 'Midweek kickabout', 'Omar Haddad', BEG, '8/12', 'Small goals, no keepers, nobody keeps score. Okay, somebody always keeps score.', { week: 'a', include: ['Hannah Cho'] }),
  game('reed-hoops', `${W} 18:30 90`, 'Basketball', 'reed', '4v4 under the lights', 'Noah Feldman', INT, '6/8', 'Good rims and decent lights. Games to 11.', { week: 'a' }),
  game('wed-badminton', `${W} 12:30 90`, 'Badminton', 'wooden', 'Lunch singles', 'Hiro Tanaka', ADV, '2/4', 'Two courts if we can get them. Games to 21.', { week: 'b' }),
  game('westwood-tennis', `${W} 17:30 90`, 'Tennis', 'westwood', 'New to tennis, come rally', 'Emily Sandoval', BEG, '3/6', 'Public courts, so we may wait a few minutes for one to open up.', { week: 'b', comments: [[1, 'Do you have an extra racket?'], ['host', 'I have one spare, it is yours.', 'reply']] }),
  game('thursday-spike', `${H} 14:30 90`, 'Spikeball', 'wilson', 'Spikeball, rotating teams', 'Zoe Kim', INT, '4/4', 'One net. Games to 15.', { week: 'a', waitlist: 2 }),
  game('clover-batting', `${H} 18:30 90`, 'Baseball', 'clover', 'Infield and batting practice', 'Sam Whitaker', ALL, '7/12', 'Softball diamond, so we use soft-core balls. Gloves required, helmets provided.', { week: 'a' }),
  game('stoner-runs', `${H} 19:00 90`, 'Basketball', 'stoner', 'Thursday night runs', 'Jamal Carter', INT, '9/10', 'Full court, games to 11, win by two.', { week: 'b', comments: [['host', 'Bring a light and a dark.', 'pin'], [4, 'first time at this court, is it full size?'], ['host', 'Close enough.', 'reply']] }),
  game('vista-soccer', `${H} 19:00 90`, 'Soccer', 'vista', 'Skyline 6v6', 'Carlos Mendez', INT, '12/12', 'Turf with a view of downtown. Pinnies provided.', { week: 'b', waitlist: 3, comments: [[2, 'best view of any field in the city'], [6, 'On the waitlist, will come watch either way']] }),
  game('thursday-pickle', `${H} 17:30 90`, 'Pickleball', 'westwood', 'Intermediate round robin', 'Tessa Wong', INT, '6/8', 'Everyone plays with everyone.', { week: 'a' }),
  game('friday-hoops', `${F} 13:00 90`, 'Basketball', 'hitch', 'Friday afternoon 4v4', 'Jason Liu', ALL, '8/8', 'No games after 2:30, people have weekends to get to.', { week: 'a', waitlist: 1 }),
  game('friday-badminton', `${F} 12:00 90`, 'Badminton', 'wooden', 'Friday mixed doubles', 'Kevin Tran', INT, '5/8', 'Pairs get shuffled every two games.', { week: 'b' }),
  game('friday-flag', `${F} 14:30 90`, 'Flag football', 'im', '7v7 to kick off the weekend', 'Ethan Brooks', INT, '9/14', 'Flags provided. Two-hand touch if we run short.', { week: 'b', canceled: true, comments: [['host', "Calling this one off, we lost the field to club practice. Same time in two weeks.", 'pin'], [2, 'ah bummer, see you then']] }),
  game('venice-5s', `${S} 11:00 120`, 'Basketball', 'venice', 'Venice full court', 'Kayla Johnson', ADV, '10/10', 'It gets crowded, so we meet at 10:45 and call next together.', { week: 'a', waitlist: 2, comments: [['host', 'Meet at the bleachers.', 'pin'], [5, 'sunscreen, seriously'], [2, 'learned that one the hard way', 'reply']] }),
  game('marvista-soccer', `${S} 09:30 90`, 'Soccer', 'marvista', 'Saturday morning 5v5', 'Luis Ortega', ALL, '7/10', 'Small turf field by the parking lot.', { week: 'a' }),
  game('cheviot-baseball', `${S} 12:30 150`, 'Baseball', 'cheviot', 'Sandlot nine', 'Ryan Matsuda', INT, '14/18', "Wood bats. If we're short we close right field.", { week: 'b', comments: [['host', 'Catcher gear is covered.', 'pin'], [3, 'I can pitch a couple of innings'], [7, 'have a spare lefty glove']] }),
  game('sunset-tennis', `${S} 15:00 60`, 'Tennis', 'sunset', 'Singles, best of one set', 'Tessa Wong', INT, '2/2', 'Court is booked under my name.', { week: 'b', waitlist: 1 }),
  game('beach-spike', `${S} 13:30 90`, 'Spikeball', 'oceanpark', 'Spikeball on the sand', 'Brooke Hansen', ADV, '5/8', 'Two nets, diving encouraged.', { week: 'a' }),
  game('clover-ultimate', `${U} 09:30 120`, 'Ultimate', 'clover', 'Sunday morning disc', 'Lauren Pierce', ALL, '10/14', 'Soccer field side. Dogs welcome on the sideline.', { week: 'a', canceled: true, comments: [['host', 'Field is closed for reseeding, so no disc this time. Sorry for the late notice!', 'pin'], [1, 'Thanks for the heads up']] }),
  game('sunset-pickle', `${U} 10:30 90`, 'Pickleball', 'sunset', 'Sunday singles', 'Hiro Tanaka', INT, '2/2', 'Skinny singles to warm up, then a real game.', { week: 'a' }),
  game('penmar-baseball', `${U} 12:00 150`, 'Baseball', 'penmar', 'Sunday scrimmage', 'Matt Kowalski', ALL, '11/18', 'Coach pitch, no stealing, bring a glove.', { week: 'a' }),
  game('culver-hoops', `${U} 10:00 90`, 'Basketball', 'culver', 'Over-30 half court', 'Derek Yu', BEG, '4/6', 'Honor system on the age thing. Nobody is sprinting.', { week: 'b' }),
  game('sunday-2s', `${U} 14:00 120`, 'Beach volleyball', 'oceanpark', 'Competitive 2s', 'Leah Goldberg', ADV, '4/4', 'AA and up.', { week: 'b', canceled: true, comments: [['host', 'Canceling, wind is supposed to be brutal. Will repost.', 'pin']] }),
  game('sunday-sixes', `${U} 15:00 90`, 'Soccer', 'im', 'Sunday 6v6', 'Fatima Siddiqui', INT, '10/12', 'Bring a light and a dark.', { week: 'b', include: ['Hannah Cho'] }),
]
