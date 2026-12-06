import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Logo } from '../components/Logo'
import StayCard from '../components/StayCard'
import UserNav from '../components/UserNav'
import type { Stay } from '../data/stays'
import { useApi } from '../lib/useApi'
import { CalendarDays, MapPin, Search, Users } from 'lucide-react'
import { FacebookIcon, InstagramIcon, LinkedinIcon, XIcon, YoutubeIcon } from '../components/SocialIcons'

const categories = ['All', 'Hotel', 'Resort', 'Farmhouse', 'Villa', 'Palace', 'Homestay']

const footerLinks: Record<string, string[]> = {
  Company: ['About', 'Contact', 'FAQ', 'Help'],
  Legal: ['Terms', 'Privacy', 'Cancellation policy'],
}

// Social profiles. Replace each link with your own profile when you have one.
const socials = [
  { name: 'Instagram', href: 'https://www.instagram.com/', icon: InstagramIcon },
  { name: 'LinkedIn', href: 'https://www.linkedin.com/', icon: LinkedinIcon },
  { name: 'Facebook', href: 'https://www.facebook.com/', icon: FacebookIcon },
  { name: 'X', href: 'https://x.com/', icon: XIcon },
  { name: 'YouTube', href: 'https://www.youtube.com/', icon: YoutubeIcon },
]

// Hero background photos. They fade into each other every few seconds.
// "position" decides which part of the tall photo stays visible on a wide screen.
const slides = [
  { src: '/images/hero-1.webp', position: '50% 52%' },
  { src: '/images/hero-2.webp', position: '50% 58%' },
]

function HeroSlides({ active }: { active: number }) {
  return (
    <div className="absolute inset-0" aria-hidden="true">
      {slides.map((s, i) => (
        <img
          key={s.src}
          src={s.src}
          alt=""
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-1000 ${
            i === active ? 'opacity-100' : 'opacity-0'
          }`}
          style={{ objectPosition: s.position }}
        />
      ))}
      {/* Dark layer so the white text is easy to read */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(90deg, rgba(8,14,13,0.74) 0%, rgba(8,14,13,0.45) 55%, rgba(8,14,13,0.2) 100%), linear-gradient(180deg, rgba(8,14,13,0.4) 0%, rgba(8,14,13,0) 30%, rgba(8,14,13,0.35) 100%)',
        }}
      />
    </div>
  )
}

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

const inputClass =
  'w-full bg-transparent text-base text-ink outline-none placeholder:text-stone-500'

export default function Home() {
  const [category, setCategory] = useState('All')
  const [slide, setSlide] = useState(0)
  const [where, setWhere] = useState('')
  const [checkIn, setCheckIn] = useState('')
  const [checkOut, setCheckOut] = useState('')
  const [guests, setGuests] = useState('2')
  const navigate = useNavigate()
  const { data: stays, loading, error } = useApi<Stay[]>('/stays')

  function search(e: FormEvent) {
    e.preventDefault()
    const p = new URLSearchParams()
    if (where.trim()) p.set('where', where.trim())
    if (category !== 'All') p.set('category', category)
    if (checkIn) p.set('checkIn', checkIn)
    if (checkOut) p.set('checkOut', checkOut)
    p.set('guests', guests)
    navigate(`/search?${p.toString()}`)
  }

  // Change the hero photo every 6 seconds (not if the visitor prefers reduced motion).
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const id = setInterval(() => setSlide((n) => (n + 1) % slides.length), 6000)
    return () => clearInterval(id)
  }, [slide])

  return (
    <div className="min-h-screen">
      {/* Hero */}
      <section className="relative min-h-[620px] overflow-hidden bg-ink pb-36 md:min-h-[700px] md:pb-44">
        <HeroSlides active={slide} />

        <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-4 py-6">
          <Logo light />
          <nav className="hidden items-center gap-8 text-sm text-stone-100 md:flex">
            <a href="#stays" className="hover:text-white">Stays</a>
            <Link to="/destinations" className="hover:text-white">Destinations</Link>
            <Link to="/owner/properties" className="hover:text-white">List your property</Link>
          </nav>
          <UserNav light />
        </header>

        <div className="relative z-10 mx-auto max-w-6xl px-4 pt-10 md:pt-20">
          <p className="text-sm uppercase tracking-[0.2em] text-gold">
            Hotels · Villas · Farmhouses · Palaces
          </p>
          <h1 className="mt-4 max-w-3xl text-balance font-display text-5xl font-semibold leading-[1.05] text-white md:text-7xl">
            Find a stay worth the journey.
          </h1>
          <p className="mt-5 max-w-xl text-lg text-stone-100">
            Search any city, area or country and book beautiful places to stay anywhere in the world.
          </p>
        </div>

        {/* Photo dots */}
        <div className="absolute inset-x-0 bottom-28 z-10 flex justify-center md:bottom-32">
          {slides.map((s, i) => (
            <button
              key={s.src}
              type="button"
              aria-label={`Show photo ${i + 1}`}
              aria-current={i === slide}
              onClick={() => setSlide(i)}
              className="p-3"
            >
              <span
                className={`block h-1.5 rounded-full transition-all ${
                  i === slide ? 'w-8 bg-white' : 'w-4 bg-white/50'
                }`}
              />
            </button>
          ))}
        </div>
      </section>

      {/* Search card */}
      <div className="relative z-10 mx-auto -mt-20 max-w-5xl px-4 md:-mt-24">
        <form
          onSubmit={search}
          className="rounded-3xl bg-white p-4 shadow-xl shadow-black/10 md:p-6"
        >
          <div className="mb-4 flex flex-wrap gap-2">
            {categories.map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={category === c}
                onClick={() => setCategory(c)}
                className={`rounded-full border px-4 py-1.5 text-sm transition-colors ${
                  category === c
                    ? 'border-brand-700 bg-brand-700 text-white'
                    : 'border-stone-200 text-stone-700 hover:border-brand-600'
                }`}
              >
                {c}
              </button>
            ))}
          </div>

          <div className="grid gap-3 md:grid-cols-[1.6fr_1fr_1fr_1fr_auto]">
            <Field label="Where" icon={<MapPin size={14} />}>
              <input
                className={inputClass}
                type="text"
                placeholder="City, area or country"
                value={where}
                onChange={(e) => setWhere(e.target.value)}
              />
            </Field>
            <Field label="Check-in" icon={<CalendarDays size={14} />}>
              <input className={inputClass} type="date" value={checkIn} onChange={(e) => setCheckIn(e.target.value)} />
            </Field>
            <Field label="Check-out" icon={<CalendarDays size={14} />}>
              <input className={inputClass} type="date" value={checkOut} onChange={(e) => setCheckOut(e.target.value)} />
            </Field>
            <Field label="Guests" icon={<Users size={14} />}>
              <select className={inputClass} value={guests} onChange={(e) => setGuests(e.target.value)}>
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
              <Search size={18} />
              Search
            </button>
          </div>
        </form>
      </div>

      {/* Featured stays */}
      <section id="stays" className="mx-auto max-w-6xl px-4 pb-24 pt-20">
        <h2 className="font-display text-4xl font-semibold md:text-5xl">Featured stays</h2>
        <p className="mt-2 text-stone-600">Beautiful places to stay around the world.</p>

        {error && !stays && (
          <p className="mt-10 rounded-2xl bg-red-50 px-5 py-4 text-red-700">{error}</p>
        )}
        {loading && !stays && (
          <div className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="animate-pulse">
                <div className="h-64 rounded-3xl bg-stone-200" />
                <div className="mt-4 h-5 w-2/3 rounded bg-stone-200" />
                <div className="mt-2 h-4 w-1/3 rounded bg-stone-200" />
              </div>
            ))}
          </div>
        )}
        {stays && (
          <div className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {stays.map((s) => (
              <StayCard key={s.id} stay={s} />
            ))}
          </div>
        )}
      </section>

      {/* Footer */}
      <footer className="bg-ink text-stone-300">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 md:grid-cols-[1.5fr_1fr_1fr]">
          <div>
            <Logo light />
            <p className="mt-4 max-w-xs text-sm text-stone-400">
              Book hotels, villas, farmhouses and palaces anywhere in the world.
            </p>
            <div className="mt-5 flex gap-3">
              {socials.map(({ name, href, icon: Icon }) => (
                <a
                  key={name}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={name}
                  className="grid h-10 w-10 place-items-center rounded-full border border-white/15 text-stone-300 transition-colors hover:border-gold hover:text-gold"
                >
                  <Icon size={18} />
                </a>
              ))}
            </div>
          </div>
          {Object.entries(footerLinks).map(([title, links]) => (
            <div key={title}>
              <h3 className="text-sm font-semibold text-white">{title}</h3>
              <ul className="mt-4 space-y-2 text-sm">
                {links.map((l) => (
                  <li key={l}>
                    <a href="#" className="hover:text-white">{l}</a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="border-t border-white/10 px-4 py-6 text-center text-sm text-stone-400">
          © Staytour · Demo project: test payments only
        </div>
      </footer>
    </div>
  )
}
