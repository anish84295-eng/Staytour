import { Star } from 'lucide-react'

// Read-only stars, for example 4 out of 5.
export function Stars({ value, size = 16 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex gap-0.5" role="img" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={size} className={n <= Math.round(value) ? 'fill-gold text-gold' : 'text-stone-300'} />
      ))}
    </span>
  )
}

// Stars the guest can click to choose a rating.
export function StarPicker({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <div className="inline-flex gap-1" role="radiogroup" aria-label="Your rating">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} ${n === 1 ? 'star' : 'stars'}`}
          onClick={() => onChange(n)}
          className="p-0.5"
        >
          <Star size={28} className={n <= value ? 'fill-gold text-gold' : 'text-stone-300 hover:text-gold'} />
        </button>
      ))}
    </div>
  )
}
