import type { Stay } from './stays'

export type Guide = {
  tagline: string
  overview: string
  bestTime: string
  highlights: string[]
  gettingThere: string
}

// Travel guides, written by hand. A stay's place looks like "Jaipur, India".
export const guides: Record<string, Guide> = {
  jaipur: {
    tagline: 'The Pink City of palaces and bazaars',
    overview:
      'Jaipur is the gateway to Rajasthan: sandstone forts on the hills, royal palaces in the old city and busy bazaars selling block prints, jewellery and blue pottery.',
    bestTime: 'October to March, when days are sunny and the evenings are cool.',
    highlights: ['Amber Fort', 'City Palace', 'Hawa Mahal', 'Jantar Mantar', 'Johari Bazaar'],
    gettingThere:
      'Jaipur International Airport (JAI) is about 13 km from the old city. Jaipur Junction is the main railway station, with fast trains from Delhi and Mumbai.',
  },
  dubai: {
    tagline: 'A skyline city by the desert and the sea',
    overview:
      'Dubai mixes record-breaking towers and shopping malls with old creek-side souks, beaches and desert camps a short drive from downtown.',
    bestTime: 'November to March, when it is warm but not too hot.',
    highlights: ['Burj Khalifa', 'Dubai Mall and the fountain show', 'Al Fahidi old quarter', 'Desert safari', 'Palm Jumeirah'],
    gettingThere:
      'Dubai International Airport (DXB) is about 15 to 25 minutes from most downtown hotels. The Dubai Metro and taxis cover the city.',
  },
  kyoto: {
    tagline: 'Temples, tea houses and quiet gardens',
    overview:
      'For over a thousand years Kyoto was the capital of Japan. Today it keeps its wooden machiya houses, geisha districts, shrines and some of the most beautiful gardens in the country.',
    bestTime: 'Late March to May for cherry blossom, and November for autumn leaves.',
    highlights: ['Fushimi Inari Shrine', 'Kinkaku-ji (Golden Pavilion)', 'Arashiyama bamboo grove', 'Gion district', 'Kiyomizu-dera'],
    gettingThere:
      'Fly into Kansai International Airport (KIX) and take the Haruka express to Kyoto Station in about 75 minutes. Shinkansen bullet trains also stop at Kyoto Station.',
  },
  bali: {
    tagline: 'Rice terraces, temples and surf beaches',
    overview:
      'Bali is a small island with a lot to do: green rice fields around Ubud, cliff-top temples, surf beaches in the south and volcano sunrise treks.',
    bestTime: 'April to October, the dry season.',
    highlights: ['Ubud rice terraces', 'Uluwatu Temple', 'Tanah Lot', 'Seminyak beach', 'Mount Batur sunrise'],
    gettingThere:
      'Ngurah Rai International Airport (DPS) is the only airport. Most villas can arrange a private transfer, which is easier than finding a taxi late at night.',
  },
  'lake district': {
    tagline: 'England’s lakes, fells and stone villages',
    overview:
      'The Lake District is a national park of deep lakes, steep hills and slate villages. It is made for walking, boating and long pub lunches.',
    bestTime: 'May to September for long days, or October for autumn colours.',
    highlights: ['Windermere', 'Grasmere', 'Scafell Pike', 'Keswick and Derwentwater', 'Ullswater'],
    gettingThere:
      'Take a train to Oxenholme Lake District station, then the branch line to Windermere. The nearest airports are Manchester and Carlisle. A car makes the smaller valleys easier.',
  },
  alibaug: {
    tagline: 'A beach weekend close to Mumbai',
    overview:
      'Alibaug is a slow coastal town of coconut palms, quiet beaches and old sea forts. It is where Mumbai families go for a weekend away.',
    bestTime: 'October to March. The monsoon is green but the sea is rough.',
    highlights: ['Alibaug and Kihim beaches', 'Kolaba Fort', 'Nagaon beach', 'Murud-Janjira Fort', 'Fresh seafood'],
    gettingThere:
      'Take the ferry from the Gateway of India to Mandwa jetty (about an hour), then a short road transfer. By road it is about 2 to 3 hours from Mumbai.',
  },
}

export function cityOf(place: string) {
  return place.split(',')[0].trim()
}

export function countryOf(place: string) {
  return place.split(',').slice(1).join(',').trim()
}

export function slugOf(city: string) {
  return city.toLowerCase().replace(/\s+/g, '-')
}

export function guideFor(city: string): Guide {
  return (
    guides[city.toLowerCase()] ?? {
      tagline: 'A place worth the journey',
      overview: `Find a comfortable stay in ${city} and explore the area at your own pace.`,
      bestTime: 'Check the local weather before you travel.',
      highlights: [],
      gettingThere: 'Ask your host about the easiest way to arrive.',
    }
  )
}

export type Destination = { slug: string; city: string; country: string; stays: Stay[] }

// Group stays by city.
export function groupByCity(stays: Stay[]): Destination[] {
  const map = new Map<string, Destination>()
  for (const s of stays) {
    const city = cityOf(s.place)
    const slug = slugOf(city)
    const d = map.get(slug) ?? { slug, city, country: countryOf(s.place), stays: [] }
    d.stays.push(s)
    map.set(slug, d)
  }
  return [...map.values()]
}

export function offersPickup(stay: Stay) {
  return stay.amenities.some((a) => /pickup/i.test(a))
}
