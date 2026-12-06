import { Link } from 'react-router-dom'
import { Star } from 'lucide-react'
import { formatPrice, lowestPrice, type Stay } from '../data/stays'

export default function StayCard({ stay }: { stay: Stay }) {
  const soldOut = stay.rooms.every((r) => r.available === 0)
  return (
    <Link to={`/stays/${stay.id}`} className="group block">
      <div className="relative h-64 overflow-hidden rounded-3xl">
        <div
          className="absolute inset-0 transition-transform duration-500 group-hover:scale-105"
          style={{ background: stay.bg }}
        >
          <img
            src={stay.image}
            alt={`${stay.name}, ${stay.place}`}
            loading="lazy"
            className="h-full w-full object-cover"
            onError={(e) => (e.currentTarget.style.display = 'none')}
          />
        </div>
        <span className="absolute left-4 top-4 rounded-full bg-white/90 px-3 py-1 text-xs font-medium text-brand-700">
          {stay.type}
        </span>
        {soldOut && (
          <span className="absolute right-4 top-4 rounded-full bg-ink/85 px-3 py-1 text-xs font-medium text-white">
            Sold out
          </span>
        )}
      </div>
      <div className="mt-4 flex items-start justify-between gap-4">
        <div>
          <h3 className="text-lg font-semibold">{stay.name}</h3>
          <p className="text-sm text-stone-600">{stay.place}</p>
        </div>
        <p className="flex items-center gap-1 text-sm font-medium">
          <Star size={16} className="fill-gold text-gold" />
          {stay.reviews === 0 ? 'New' : stay.rating}
        </p>
      </div>
      <p className="mt-2 text-sm text-stone-600">
        <span className="text-lg font-semibold text-ink">{formatPrice(lowestPrice(stay), stay.currency)}</span> / night
      </p>
    </Link>
  )
}
