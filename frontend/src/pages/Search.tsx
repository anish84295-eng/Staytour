import { useState, type FormEvent, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CalendarDays, MapPin, Search as SearchIcon, Users } from 'lucide-react'
import { Logo } from '../components/Logo'
import StayCard from '../components/StayCard'
import UserNav from '../components/UserNav'
import type { Stay } from '../data/stays'
import { useApi } from '../lib/useApi'

const categories = ['All', 'Hotel', 'Resort', 'Farmhouse', 'Villa', 'Palace', 'Homestay']
const popular = ['Bali', 'Jaipur', 'Dubai', 'Kyoto', 'Alibaug', 'Lake District']

function Field({ label, icon, children }: { label: string; icon: ReactNode; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1 rounded-2xl border border-stone-200 px-4 py-3 focus-within:border-brand-600">
      <span className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-stone-500">
        {icon}
        {label}
      </span>
      {children}
    </label>
  )
}

const inputClass = 'w-full bg-transparent text-base text-ink outline-none placeholder:text-stone-500'

export default function Search() {
  const [params, setParams] = useSearchParams()
  const where = params.get('where') ?? ''
  const category = params.get('category') ?? 'All'
  const checkIn = params.get('checkIn') ?? ''
  const checkOut = params.get('checkOut') ?? ''
  const guests = params.get('guests') ?? '2'

  const [form, setForm] = useState({ where, checkIn, checkOut, guests })
  const [sort, setSort] = useState('recommended')

  function update(next: Record<string, string>) {
    const clean: Record<string, string> = {}
    for (const [k, v] of Object.entries(next)) {
      if (v && v !== 'All') clean[k] = v
    }
    setParams(clean)
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    update({ ...form, category })
  }

  const query = new URLSearchParams()
  if (where.trim()) query.set('q', where.trim())
  if (category !== 'All') query.set('category', category)
  if (checkIn && checkOut) {
    query.set('check_in', checkIn)
    query.set('check_out', checkOut)
  }
  const { data, error, loading } = useApi<Stay[]>(`/stays?${query.toString()}`)
  let results = data ?? []
  if (sort === 'rating') {
    results = [...results].sort((a, b) => Number(b.rating) - Number(a.rating))
  }

  return (
    <div className="min-h-screen bg-sand">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5">
        <Logo />
        <UserNav />
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-20">
        <form onSubmit={submit} className="rounded-3xl bg-white p-4 shadow-xl shadow-black/10 md:p-5">
          <div className="grid gap-3 md:grid-cols-[1.6fr_1fr_1fr_1fr_auto]">
            <Field label="Where" icon={<MapPin size={14} />}>
              <input
                className={inputClass}
                type="text"
                placeholder="City, area or country"
                value={form.where}
                onChange={(e) => setForm({ ...form, where: e.target.value })}
              />
            </Field>
            <Field label="Check-in" icon={<CalendarDays size={14} />}>
              <input
                className={inputClass}
                type="date"
                value={form.checkIn}
                onChange={(e) => setForm({ ...form, checkIn: e.target.value })}
              />
            </Field>
            <Field label="Check-out" icon={<CalendarDays size={14} />}>
              <input
                className={inputClass}
                type="date"
                value={form.checkOut}
                onChange={(e) => setForm({ ...form, checkOut: e.target.value })}
              />
            </Field>
            <Field label="Guests" icon={<Users size={14} />}>
              <select
                className={inputClass}
                value={form.guests}
                onChange={(e) => setForm({ ...form, guests: e.target.value })}
              >
                {[1, 2, 3, 4, 5, 6, 8, 10].map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? 'guest' : 'guests'}
                  </option>
                ))}
              </select>
            </Field>
            <button
              type="submit"
              className="flex items-center justify-center gap-2 rounded-2xl bg-brand-700 px-8 py-4 font-medium text-white transition-colors hover:bg-brand-600"
            >
              <SearchIcon size={18} />
              Search
            </button>
          </div>
        </form>

        {/* Filters */}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2">
            {categories.map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={category === c}
                onClick={() => update({ where, checkIn, checkOut, guests, category: c })}
                className={`rounded-full border px-4 py-1.5 text-sm transition-colors ${
                  category === c
                    ? 'border-brand-700 bg-brand-700 text-white'
                    : 'border-stone-200 bg-white text-stone-700 hover:border-brand-600'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2 text-sm text-stone-600">
            Sort by
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-ink outline-none focus:border-brand-600"
            >
              <option value="recommended">Recommended</option>
              <option value="rating">Top rated</option>
            </select>
          </label>
        </div>

        <h1 className="mt-8 font-display text-4xl font-semibold md:text-5xl">
          {where ? (
            <>
              Stays in <span className="capitalize">{where}</span>
            </>
          ) : (
            'All stays'
          )}
        </h1>
        <p className="mt-2 text-stone-600">
          {loading && !data ? 'Searching…' : `${results.length} ${results.length === 1 ? 'stay' : 'stays'} found`}
          {category !== 'All' && ` · ${category}`}
          {checkIn && checkOut && ` · ${checkIn} to ${checkOut}`}
        </p>

        {error && <p className="mt-8 rounded-2xl bg-red-50 px-5 py-4 text-red-700">{error}</p>}

        {results.length > 0 && (
          <div className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {results.map((s) => (
              <StayCard key={s.id} stay={s} />
            ))}
          </div>
        )}

        {data && results.length === 0 && !error && (
          <div className="mt-8 rounded-3xl border border-dashed border-stone-300 bg-white p-10 text-center">
            <p className="font-display text-3xl font-semibold">No stays found</p>
            <p className="mt-2 text-stone-600">Try another place or remove the category filter.</p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {popular.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => {
                    setForm({ ...form, where: p })
                    update({ where: p, checkIn, checkOut, guests })
                  }}
                  className="rounded-full border border-stone-200 px-4 py-1.5 text-sm hover:border-brand-600"
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
