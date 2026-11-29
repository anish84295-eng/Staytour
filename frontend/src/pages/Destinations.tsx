import { Link } from 'react-router-dom'
import { MapPin } from 'lucide-react'
import { Logo } from '../components/Logo'
import UserNav from '../components/UserNav'
import { groupByCity, guideFor } from '../data/destinations'
import { formatPrice, lowestPrice, type Stay } from '../data/stays'
import { useApi } from '../lib/useApi'

export default function Destinations() {
  const { data, error, loading } = useApi<Stay[]>('/stays')
  const places = data ? groupByCity(data) : []

  return (
    <div className="min-h-screen bg-sand">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5">
        <Logo />
        <UserNav />
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-20">
        <h1 className="font-display text-4xl font-semibold md:text-6xl">Destinations</h1>
        <p className="mt-2 max-w-xl text-lg text-stone-600">Pick a place, read a short guide and find where to stay.</p>

        {error && <p className="mt-8 rounded-2xl bg-red-50 px-5 py-4 text-red-700">{error}</p>}
        {loading && !data && <p className="mt-8 text-stone-600">Loading…</p>}

        <div className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {places.map((d) => {
            const first = d.stays[0]
            const from = Math.min(...d.stays.map(lowestPrice))
            return (
              <Link
                key={d.slug}
                to={`/destinations/${d.slug}`}
                className="group overflow-hidden rounded-3xl bg-white shadow-lg shadow-black/5 transition-shadow hover:shadow-xl"
              >
                <div className="relative h-60 overflow-hidden" style={{ background: first.bg }}>
                  <img
                    src={first.image}
                    alt={`${d.city}, ${d.country}`}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    onError={(e) => (e.currentTarget.style.display = 'none')}
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent p-5 pt-16">
                    <p className="flex items-center gap-1.5 text-sm text-white/85">
                      <MapPin size={14} />
                      {d.country}
                    </p>
                    <h2 className="font-display text-3xl font-semibold text-white">{d.city}</h2>
                  </div>
                </div>
                <div className="p-5">
                  <p className="text-stone-700">{guideFor(d.city).tagline}</p>
                  <p className="mt-3 text-sm text-stone-500">
                    {d.stays.length} {d.stays.length === 1 ? 'stay' : 'stays'} · from {formatPrice(from, first.currency)} / night
                  </p>
                </div>
              </Link>
            )
          })}
        </div>
      </main>
    </div>
  )
}
