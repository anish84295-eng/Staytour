import { useEffect, useState, type ReactNode } from 'react'
import { CalendarDays, MapPin, Search, Star, Users } from 'lucide-react'

const categories = ['All', 'Hotel', 'Resort', 'Farmhouse', 'Villa', 'Palace', 'Homestay']

// Sample data for the design. Real data will come from the backend later.
const stays = [
  { name: 'Bamboo Pool Retreat', place: 'Bali, Indonesia', type: 'Villa', price: '$180', rating: '4.8', bg: 'linear-gradient(135deg,#7fb685,#2f5d3a)' },
  { name: 'The Marigold Haveli', place: 'Jaipur, India', type: 'Palace', price: '₹9,500', rating: '4.8', bg: 'linear-gradient(135deg,#d9a066,#7a3e2b)' },
  { name: 'Cedar Lane Villa', place: 'Lake District, UK', type: 'Villa', price: '£240', rating: '4.9', bg: 'linear-gradient(135deg,#9db4c0,#3d5a6c)' },
  { name: 'Skyline Suites', place: 'Dubai, UAE', type: 'Hotel', price: 'AED 780', rating: '4.7', bg: 'linear-gradient(135deg,#e3c58f,#8a6a3a)' },
  { name: 'Maple Garden Stay', place: 'Kyoto, Japan', type: 'Homestay', price: '¥18,000', rating: '4.8', bg: 'linear-gradient(135deg,#d99aa0,#7d3f50)' },
  { name: 'Palm Grove Farmhouse', place: 'Alibaug, India', type: 'Farmhouse', price: '₹6,200', rating: '4.6', bg: 'linear-gradient(135deg,#e8a56a,#9a4a3a)' },
]

const footerLinks: Record<string, string[]> = {
  Company: ['About', 'Contact', 'FAQ', 'Help'],
  Legal: ['Terms', 'Privacy', 'Cancellation policy'],
  Follow: ['Instagram', 'LinkedIn', 'Facebook', 'X', 'YouTube'],
}

// Hero background photos. They fade into each other every few seconds.
// "position" decides which part of the tall photo stays visible on a wide screen.
const slides = [
  { src: '/images/hero-1.webp', position: '50% 52%' },
  { src: '/images/hero-2.webp', position: '50% 58%' },
]

function Logo({ light = false }: { light?: boolean }) {
  return (
    <a href="/" className="flex items-center gap-2" aria-label="Staytour home">
      <span
        className={`grid h-9 w-9 place-items-center rounded-xl ${
          light ? 'bg-white text-brand-700' : 'bg-brand-700 text-white'
        }`}
      >
        <MapPin size={20} strokeWidth={2.2} />
      </span>
      <span
        className={`font-display text-2xl font-semibold tracking-tight ${
          light ? 'text-white' : 'text-ink'
        }`}
      >
        Staytour
      </span>
    </a>
  )
}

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

export default function App() {
  const [category, setCategory] = useState('All')
  const [slide, setSlide] = useState(0)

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
            <a href="#stays" className="hover:text-white">Destinations</a>
            <a href="#stays" className="hover:text-white">List your property</a>
          </nav>
          <div className="flex items-center gap-3">
            <a href="#" className="hidden text-sm text-white sm:block">Log in</a>
            <a href="#" className="rounded-full bg-white px-5 py-2 text-sm font-medium text-brand-700">
              Sign up
            </a>
          </div>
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
          onSubmit={(e) => e.preventDefault()}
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
              <input className={inputClass} type="text" placeholder="City, area or country" />
            </Field>
            <Field label="Check-in" icon={<CalendarDays size={14} />}>
              <input className={inputClass} type="date" />
            </Field>
            <Field label="Check-out" icon={<CalendarDays size={14} />}>
              <input className={inputClass} type="date" />
            </Field>
            <Field label="Guests" icon={<Users size={14} />}>
              <select className={inputClass} defaultValue="2">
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
        <p className="mt-2 text-stone-600">Sample stays from around the world (demo data).</p>

        <div className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {stays.map((s, i) => (
            <article key={s.name} className="group">
              <div className="relative h-64 overflow-hidden rounded-3xl">
                <div
                  className="absolute inset-0 transition-transform duration-500 group-hover:scale-105"
                  style={{ background: s.bg }}
                >
                  <img
                    src={`/images/stay-${i + 1}.webp`}
                    alt={`${s.name}, ${s.place}`}
                    loading="lazy"
                    className="h-full w-full object-cover"
                    onError={(e) => (e.currentTarget.style.display = 'none')}
                  />
                </div>
                <span className="absolute left-4 top-4 rounded-full bg-white/90 px-3 py-1 text-xs font-medium text-brand-700">
                  {s.type}
                </span>
              </div>
              <div className="mt-4 flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-lg font-semibold">{s.name}</h3>
                  <p className="text-sm text-stone-600">{s.place}</p>
                </div>
                <p className="flex items-center gap-1 text-sm font-medium">
                  <Star size={16} className="fill-gold text-gold" />
                  {s.rating}
                </p>
              </div>
              <p className="mt-2 text-sm text-stone-600">
                <span className="text-lg font-semibold text-ink">{s.price}</span> / night
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-ink text-stone-300">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div>
            <Logo light />
            <p className="mt-4 max-w-xs text-sm text-stone-400">
              Book hotels, villas, farmhouses and palaces anywhere in the world.
            </p>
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