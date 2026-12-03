// The real places sample games are held. Coordinates come from OpenStreetMap (Dec 2026), and each
// sport below is one the park's own page or OpenStreetMap lists there. games.js only uses unlit
// courts in daylight.
export const VENUES = {
  // UCLA
  wooden: { name: 'John Wooden Center', address: 'Bruin Plaza, Los Angeles, CA 90095', lat: 34.0716, lng: -118.4454 },
  im: { name: 'UCLA Intramural Field', address: 'Bruin Walk, Los Angeles, CA 90095', lat: 34.0721, lng: -118.4469 },
  sunset: { name: 'Sunset Canyon Recreation Center', address: '111 Easton Dr, Los Angeles, CA 90095', lat: 34.0748, lng: -118.4523 },
  latc: { name: 'Los Angeles Tennis Center', address: 'Charles E. Young Dr W, Los Angeles, CA 90095', lat: 34.0701, lng: -118.4485 },
  hitch: { name: 'Hitch Basketball Courts', address: 'De Neve Dr, Los Angeles, CA 90095', lat: 34.0738, lng: -118.4535 },
  wilson: { name: 'Wilson Plaza', address: 'Westwood Plaza, Los Angeles, CA 90095', lat: 34.0722, lng: -118.4443 },
  // Westside
  westwood: { name: 'Westwood Recreation Center', address: '1350 S Sepulveda Blvd, Los Angeles, CA 90025', lat: 34.0532, lng: -118.4481 },
  stoner: { name: 'Stoner Recreation Center', address: '1835 Stoner Ave, Los Angeles, CA 90025', lat: 34.0382, lng: -118.4541 },
  cheviot: { name: 'Cheviot Hills Recreation Center', address: '2551 Motor Ave, Los Angeles, CA 90064', lat: 34.0459, lng: -118.4102 },
  penmar: { name: 'Penmar Recreation Center', address: '1341 Lake St, Venice, CA 90291', lat: 34.006, lng: -118.4576 },
  marvista: { name: 'Mar Vista Recreation Center', address: '11430 Woodbine St, Los Angeles, CA 90066', lat: 34.0178, lng: -118.4281 },
  culver: { name: 'Veterans Memorial Park', address: '4117 Overland Ave, Culver City, CA 90230', lat: 34.012, lng: -118.4024 },
  memorial: { name: 'Memorial Park', address: '1401 Olympic Blvd, Santa Monica, CA 90404', lat: 34.0211, lng: -118.4805 },
  reed: { name: 'Reed Park', address: '1133 7th St, Santa Monica, CA 90403', lat: 34.0225, lng: -118.4958 },
  clover: { name: 'Clover Park', address: '2600 Ocean Park Blvd, Santa Monica, CA 90405', lat: 34.0165, lng: -118.4566 },
  oceanpark: { name: 'Ocean Park North Courts', address: '100 Hollister Ave, Santa Monica, CA 90405', lat: 34.0018, lng: -118.4886 },
  venice: { name: 'Venice Beach Recreation Center', address: '1800 Ocean Front Walk, Venice, CA 90291', lat: 33.9856, lng: -118.4733 },
  // Central LA and downtown
  panpacific: { name: 'Pan Pacific Park', address: '7600 Beverly Blvd, Los Angeles, CA 90036', lat: 34.0748, lng: -118.3548 },
  macarthur: { name: 'MacArthur Park', address: '2230 W 6th St, Los Angeles, CA 90057', lat: 34.0595, lng: -118.2772 },
  vista: { name: 'Vista Hermosa Natural Park', address: '100 N Toluca St, Los Angeles, CA 90026', lat: 34.0611, lng: -118.2569 },
}
