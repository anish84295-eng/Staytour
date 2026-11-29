// Types and helpers for stays. The stays themselves now come from the backend (GET /stays).

export type Room = {
  id: number
  name: string
  beds: string
  price: number // per night, in the stay's currency
  total: number // rooms of this type
  available: number // rooms still free for the chosen dates
}

export type Stay = {
  id: string // the slug used in the web address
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

export type Booking = {
  id: number
  code: string
  stay_id: string
  stay_name: string
  room_name: string
  guest_name: string
  check_in: string
  check_out: string
  nights: number
  guests: number
  total_amount: number
  currency: string
  status: string
  is_seed: boolean
  payment_status: string // unpaid | paid | refunded
  can_review: boolean
  expires_at: string | null
  created_at: string
}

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

export type Review = {
  id: number
  author: string
  rating: number
  comment: string
  created_at: string
}

export type WaitlistItem = {
  id: number
  stay_id: string
  stay_name: string
  room_name: string
  check_in: string
  check_out: string
  status: string // waiting | notified
}
