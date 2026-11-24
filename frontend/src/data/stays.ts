export type Room = {
  name: string
  beds: string
  price: number // per night, in the stay's currency
  total: number // rooms of this type
  available: number // rooms still free (total - sold)
}

export type Stay = {
  id: string
  name: string
  place: string
  type: string
  currency: string // ISO code: USD, INR, GBP...
  rating: string
  reviews: number
  image: string
  bg: string
  description: string
  amenities: string[]
  rooms: Room[]
}

// Sample data for the design. Real data will come from the backend later.
export const stays: Stay[] = [
  {
    id: 'bamboo-pool-retreat',
    name: 'Bamboo Pool Retreat',
    place: 'Bali, Indonesia',
    type: 'Villa',
    currency: 'USD',
    rating: '4.8',
    reviews: 214,
    image: '/images/stay-1.jpg',
    bg: 'linear-gradient(135deg,#7fb685,#2f5d3a)',
    description:
      'Handcrafted bamboo pavilions around a private pool, surrounded by rice terraces. Slow mornings, tropical breakfasts and quiet evenings.',
    amenities: ['Private pool', 'Free Wi-Fi', 'Breakfast included', 'Air conditioning', 'Airport pickup', 'Garden'],
    rooms: [
      { name: 'Bamboo Pavilion', beds: '1 king bed', price: 180, total: 6, available: 2 },
      { name: 'Pool Villa', beds: '2 queen beds', price: 290, total: 4, available: 3 },
    ],
  },
  {
    id: 'marigold-haveli',
    name: 'The Marigold Haveli',
    place: 'Jaipur, India',
    type: 'Palace',
    currency: 'INR',
    rating: '4.8',
    reviews: 168,
    image: '/images/stay-2.jpg',
    bg: 'linear-gradient(135deg,#d9a066,#7a3e2b)',
    description:
      'A restored royal haveli with sandstone courtyards, carved balconies and a rooftop view of the Pink City. Rajasthani dinners are served in the garden.',
    amenities: ['Courtyard garden', 'Free Wi-Fi', 'Breakfast included', 'Air conditioning', 'Station pickup', 'Spa'],
    rooms: [
      { name: 'Heritage Room', beds: '1 king bed', price: 9500, total: 10, available: 4 },
      { name: 'Royal Suite', beds: '1 king bed + lounge', price: 16500, total: 3, available: 1 },
    ],
  },
  {
    id: 'cedar-lane-villa',
    name: 'Cedar Lane Villa',
    place: 'Lake District, UK',
    type: 'Villa',
    currency: 'GBP',
    rating: '4.9',
    reviews: 97,
    image: '/images/stay-3.jpg',
    bg: 'linear-gradient(135deg,#9db4c0,#3d5a6c)',
    description:
      'A lakeside stone villa with mountain views, log fires and a private jetty. Walk straight out onto the fells or take a boat across the water.',
    amenities: ['Lake view', 'Free Wi-Fi', 'Fireplace', 'Free parking', 'Kitchen', 'Pets welcome'],
    rooms: [
      { name: 'Lakeview Room', beds: '1 king bed', price: 240, total: 3, available: 1 },
      { name: 'Family Suite', beds: '2 double beds', price: 360, total: 2, available: 2 },
    ],
  },
  {
    id: 'skyline-suites',
    name: 'Skyline Suites',
    place: 'Dubai, UAE',
    type: 'Hotel',
    currency: 'AED',
    rating: '4.7',
    reviews: 532,
    image: '/images/stay-4.jpg',
    bg: 'linear-gradient(135deg,#e3c58f,#8a6a3a)',
    description:
      'High-floor suites in the heart of downtown with a rooftop pool, a gym and views of the tallest tower in the world.',
    amenities: ['Rooftop pool', 'Free Wi-Fi', 'Gym', 'Air conditioning', 'Airport pickup', 'Restaurant'],
    rooms: [
      { name: 'City Suite', beds: '1 king bed', price: 780, total: 40, available: 12 },
      { name: 'Skyline Penthouse', beds: '2 king beds', price: 1900, total: 5, available: 0 },
    ],
  },
  {
    id: 'maple-garden-stay',
    name: 'Maple Garden Stay',
    place: 'Kyoto, Japan',
    type: 'Homestay',
    currency: 'JPY',
    rating: '4.8',
    reviews: 143,
    image: '/images/stay-5.jpg',
    bg: 'linear-gradient(135deg,#d99aa0,#7d3f50)',
    description:
      'A traditional wooden house next to a quiet garden. Tatami rooms, tea in the morning and a short walk to the old temples.',
    amenities: ['Japanese garden', 'Free Wi-Fi', 'Tatami rooms', 'Tea service', 'Station pickup', 'Bicycles'],
    rooms: [
      { name: 'Tatami Room', beds: '2 futons', price: 18000, total: 4, available: 3 },
      { name: 'Garden Suite', beds: '3 futons', price: 27000, total: 2, available: 1 },
    ],
  },
  {
    id: 'palm-grove-farmhouse',
    name: 'Palm Grove Farmhouse',
    place: 'Alibaug, India',
    type: 'Farmhouse',
    currency: 'INR',
    rating: '4.6',
    reviews: 121,
    image: '/images/stay-6.jpg',
    bg: 'linear-gradient(135deg,#e8a56a,#9a4a3a)',
    description:
      'A relaxed farmhouse with a pool among coconut palms, a short drive from the beach. Ideal for family weekends and small groups.',
    amenities: ['Swimming pool', 'Free Wi-Fi', 'Home-cooked meals', 'Free parking', 'Lawn', 'Pets welcome'],
    rooms: [
      { name: 'Garden Room', beds: '1 queen bed', price: 6200, total: 5, available: 2 },
      { name: 'Pool-side Suite', beds: '1 king bed', price: 8900, total: 3, available: 3 },
    ],
  },
]

export function formatPrice(amount: number, currency: string) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amount)
}

export function lowestPrice(stay: Stay) {
  return Math.min(...stay.rooms.map((r) => r.price))
}
