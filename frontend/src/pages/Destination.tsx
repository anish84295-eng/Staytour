import { Link, useParams } from 'react-router-dom'
import { Calendar, CarTaxiFront, MapPin, Sparkles } from 'lucide-react'
import { Logo } from '../components/Logo'
import StayCard from '../components/StayCard'
import UserNav from '../components/UserNav'
import { groupByCity, guideFor, offersPickup } from '../data/destinations'
import type { Stay } from '../data/stays'
import { useApi } from '../lib/useApi'

export default function Destination() {
  const { slug } = useParams()
  const { data, error, loading } = useApi<Stay[]>('/stays')
  const place = data ? groupByCity(data).find((d) => d.slug === slug) : undefined

  const header = (
    <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5">
      <Logo />
      <UserNav />
    </header>
  )

  if (!place) {
    return (
      <div className="min-h-screen bg-sand">
        {header}
        <div className="mx-auto max-w-6xl px-4 py-20 text-center">
          <h1 className="font-display text-4xl font-semibold">
            {loading ? 'Loading…' : error ? 'Something went wrong' : 'Destination not found'}
          </h1>
          {error && <p className="mt-2 text-stone-600">{error}</p>}
          <Link to="/destinations" className="mt-4 inline-block text-brand-700 hover:underline">
            All destinations
          </Link>
        </div>
      </div>
    )
  }

  const guide = guideFor(place.city)
  const first = place.stays[0]
  const pickup = place.stays.filter(offersPickup)

  return (
    <div className="min-h-screen bg-sand">
      {header}
      <main className="mx-auto max-w-6xl px-4 pb-20">
        <div className="relative h-72 overflow-hidden rounded-3xl md:h-96" style={{ background: first.bg }}>
          <img
            src={first.image}
            alt={`${place.city}, ${place.country}`}
            className="h-full w-full object-cover"
            onError={(e) => (e.currentTarget.style.display = 'none')}
          />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/65 to-transparent p-6 pt-24 md:p-10">
            <p className="flex items-center gap-1.5 text-white/85">
              <MapPin size={16} />
              {place.country}
            </p>
            <h1 className="font-display text-5xl font-semibold text-white md:text-7xl">{place.city}</h1>
            <p className="mt-1 text-lg text-white/90">{guide.tagline}</p>
          </div>
        </div>

        <div className="mt-10 grid gap-10 lg:grid-cols-[1.6fr_1fr]">
          <div>
            <p className="text-lg leading-relaxed text-stone-700">{guide.overview}</p>

            {guide.highlights.length > 0 && (
              <>
                <h2 className="mt-10 flex items-center gap-2 font-display text-3xl font-semibold">
                  <Sparkles size={22} className="text-gold" />
                  Don’t miss
                </h2>
                <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                  {guide.highlights.map((h) => (
                    <li key={h} className="rounded-2xl border border-stone-200 bg-white px-5 py-3 text-stone-800">
                      {h}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>

          <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
            <div className="rounded-3xl bg-white p-6 shadow-lg shadow-black/5">
              <p className="flex items-center gap-2 font-medium">
                <Calendar size={18} className="text-brand-700" />
                Best time to visit
              </p>
              <p className="mt-2 text-stone-700">{guide.bestTime}</p>
            </div>
            <div className="rounded-3xl bg-white p-6 shadow-lg shadow-black/5">
              <p className="flex items-center gap-2 font-medium">
                <CarTaxiFront size={18} className="text-brand-700" />
                Getting there
              </p>
              <p className="mt-2 text-stone-700">{guide.gettingThere}</p>
              {pickup.length > 0 && (
                <p className="mt-3 rounded-xl bg-brand-50 px-4 py-3 text-sm text-brand-700">
                  Airport or station pickup is offered by: {pickup.map((s) => s.name).join(', ')}.
                </p>
              )}
            </div>
          </aside>
        </div>

        <h2 className="mt-14 font-display text-3xl font-semibold md:text-4xl">
          Where to stay in {place.city}
        </h2>
        <div className="mt-6 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {place.stays.map((s) => (
            <StayCard key={s.id} stay={s} />
          ))}
        </div>
      </main>
    </div>
  )
}
