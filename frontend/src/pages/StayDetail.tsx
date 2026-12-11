import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Car, Check, MapPin, Maximize2, Star, X } from 'lucide-react'
import { Logo } from '../components/Logo'
import PayBox from '../components/PayBox'
import UserNav from '../components/UserNav'
import { Stars } from '../components/Stars'
import { formatPrice, lowestPrice, type Booking, type Review, type Stay } from '../data/stays'
import { formatDate } from '../lib/format'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useApi } from '../lib/useApi'

const fieldClass =
  'w-full rounded-2xl border border-stone-200 bg-white px-4 py-3 text-base text-ink outline-none focus:border-brand-600'

function jumpTo(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
}

export default function StayDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [params] = useSearchParams()

  const [viewer, setViewer] = useState(false)
  const [roomIndex, setRoomIndex] = useState(0)
  const [checkIn, setCheckIn] = useState(params.get('checkIn') ?? '')
  const [checkOut, setCheckOut] = useState(params.get('checkOut') ?? '')
  const [guests, setGuests] = useState('2')
  const [message, setMessage] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [booked, setBooked] = useState<Booking | null>(null)
  const [version, setVersion] = useState(0)

  // Ask the backend how many rooms are free for the chosen dates.
  const datesOk = checkIn !== '' && checkOut !== '' && checkOut > checkIn
  const dates = datesOk ? `&check_in=${checkIn}&check_out=${checkOut}` : ''
  const { data: stay, error, loading } = useApi<Stay>(`/stays/${id}?v=${version}${dates}`)
  const { data: reviews } = useApi<Review[]>(`/stays/${id}/reviews`)

  useEffect(() => {
    if (!viewer) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setViewer(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [viewer])

  if (!stay) {
    return (
      <div className="grid min-h-screen place-items-center px-4 text-center">
        <div>
          <h1 className="font-display text-4xl font-semibold">
            {loading ? 'Loading…' : error === 'Stay not found.' ? 'Stay not found' : 'Something went wrong'}
          </h1>
          {!loading && error && <p className="mt-2 text-stone-600">{error}</p>}
          <Link to="/" className="mt-4 inline-block text-brand-700 hover:underline">
            Back to home
          </Link>
        </div>
      </div>
    )
  }

  const room = stay.rooms[Math.min(roomIndex, stay.rooms.length - 1)]
  const today = new Date().toISOString().slice(0, 10)
  const nights = datesOk ? Math.round((new Date(checkOut).getTime() - new Date(checkIn).getTime()) / 86400000) : 0
  const total = nights * room.price

  async function reserve(e: FormEvent) {
    e.preventDefault()
    setMessage('')
    if (!user) {
      navigate(`/login?next=${encodeURIComponent(`/stays/${id}`)}`)
      return
    }
    if (nights < 1) {
      setMessage('Please choose check-in and check-out dates (at least 1 night).')
      return
    }
    setBusy(true)
    try {
      const b = await api<Booking>('/bookings', {
        method: 'POST',
        body: { room_id: room.id, check_in: checkIn, check_out: checkOut, guests: Number(guests) },
      })
      setBooked(b) // pending: the guest pays next
      setVersion((v) => v + 1) // reload the room counts
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Booking failed.')
    } finally {
      setBusy(false)
    }
  }

  const soldOutForDates = room.available === 0

  async function joinWaitlist() {
    setMessage('')
    setNotice('')
    if (!user) {
      navigate(`/login?next=${encodeURIComponent(`/stays/${id}?checkIn=${checkIn}&checkOut=${checkOut}`)}`)
      return
    }
    setBusy(true)
    try {
      await api('/waitlist', { method: 'POST', body: { room_id: room.id, check_in: checkIn, check_out: checkOut } })
      setNotice("You're on the waitlist. We'll notify you if a room becomes free.")
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Could not join the waitlist.')
    } finally {
      setBusy(false)
    }
  }

  const when = datesOk ? 'for your dates' : 'tonight'

  return (
    <div className="min-h-screen bg-sand">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5">
        <Logo />
        <UserNav />
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-20">
        {/* Photo */}
        <div className="grid h-72 grid-rows-[minmax(0,1fr)] gap-3 md:h-[26rem] md:grid-cols-[2fr_1fr]">
          <div
            role="button"
            tabIndex={0}
            onClick={() => setViewer(true)}
            onKeyDown={(e) => e.key === 'Enter' && setViewer(true)}
            className="relative cursor-zoom-in overflow-hidden rounded-3xl"
            style={{ background: stay.bg }}
          >
            <img
              src={stay.image}
              alt={`${stay.name}, ${stay.place}`}
              className="absolute inset-0 h-full w-full object-cover object-[center_40%]"
              onError={(e) => (e.currentTarget.style.display = 'none')}
            />
            <span className="absolute left-5 top-5 rounded-full bg-white/90 px-3 py-1 text-xs font-medium text-brand-700">
              {stay.type}
            </span>
          </div>

          {/* two small tiles, like a booking site: map and rooms */}
          <div className="hidden min-h-0 grid-rows-[minmax(0,1fr)_minmax(0,1fr)] gap-3 md:grid">
            <button
              type="button"
              onClick={() => jumpTo('location')}
              className="group relative overflow-hidden rounded-3xl bg-stone-100 text-left"
            >
              <iframe
                title={`Map of ${stay.place}`}
                src={`https://maps.google.com/maps?q=${encodeURIComponent(stay.place)}&z=10&output=embed`}
                className="pointer-events-none absolute inset-0 h-full w-full border-0"
                loading="lazy"
                tabIndex={-1}
              />
              <span className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/70 to-transparent px-5 pb-4 pt-10 text-sm font-semibold text-white">
                View map <MapPin size={16} />
              </span>
            </button>
            <button
              type="button"
              onClick={() => setViewer(true)}
              className="group relative overflow-hidden rounded-3xl text-left"
              style={{ background: stay.bg }}
            >
              <img
                src={stay.image}
                alt=""
                aria-hidden
                className="absolute inset-0 h-full w-full scale-125 object-cover object-bottom transition group-hover:scale-150"
                onError={(e) => (e.currentTarget.style.display = 'none')}
              />
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-5 pb-4 pt-10 text-sm font-semibold text-white">
                <span className="flex items-center justify-between">
                  View photo <Maximize2 size={16} />
                </span>
              </span>
            </button>
          </div>
        </div>

        <div className="mt-10 grid gap-10 lg:grid-cols-[1.6fr_1fr]">
          {/* Details */}
          <div>
            <h1 className="font-display text-4xl font-semibold md:text-5xl">{stay.name}</h1>
            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-stone-600">
              <span className="flex items-center gap-1.5">
                <MapPin size={16} />
                {stay.place}
              </span>
              <span className="flex items-center gap-1.5">
                <Star size={16} className="fill-gold text-gold" />
                <span className="font-medium text-ink">{stay.reviews === 0 ? 'New' : stay.rating}</span>
                {stay.reviews > 0 && <span>({stay.reviews} reviews)</span>}
              </span>
            </div>

            <p className="mt-6 text-lg leading-relaxed text-stone-700">{stay.description}</p>

            <h2 className="mt-10 font-display text-3xl font-semibold">What this place offers</h2>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {stay.amenities.map((a) => (
                <li key={a} className="flex items-center gap-3 text-stone-700">
                  <Check size={18} className="text-brand-700" />
                  {a}
                </li>
              ))}
            </ul>

            <h2 id="rooms" className="mt-10 scroll-mt-6 font-display text-3xl font-semibold">Rooms</h2>
            <div className="mt-4 space-y-3">
              {stay.rooms.map((r, i) => {
                const soldOut = r.available === 0
                return (
                  <button
                    key={r.id}
                    type="button"
                    aria-pressed={roomIndex === i}
                    onClick={() => {
                      setRoomIndex(i)
                      setNotice('')
                      setMessage('')
                    }}
                    className={`flex w-full items-center justify-between gap-4 rounded-2xl border bg-white p-5 text-left transition-colors ${soldOut ? 'opacity-75' : ''} ${
                      roomIndex === i ? 'border-brand-700 ring-2 ring-brand-700/15' : 'border-stone-200 hover:border-brand-600'
                    }`}
                  >
                    <div>
                      <p className="text-lg font-semibold">{r.name}</p>
                      <p className="text-sm text-stone-600">{r.beds}</p>
                      <p className={`mt-2 text-sm ${soldOut ? 'text-red-700' : r.available <= 2 ? 'text-amber-700' : 'text-brand-700'}`}>
                        {soldOut
                          ? `Sold out ${when}`
                          : `${r.available} of ${r.total} rooms available ${when} · ${r.total - r.available} sold`}
                      </p>
                    </div>
                    <p className="shrink-0 text-right">
                      <span className="text-xl font-semibold">{formatPrice(r.price, stay.currency)}</span>
                      <span className="block text-sm text-stone-600">/ night</span>
                    </p>
                  </button>
                )
              })}
            </div>

            <h2 className="mt-10 font-display text-3xl font-semibold">Guest reviews</h2>
            <p className="mt-1 flex items-center gap-2 text-stone-600">
              <Stars value={Number(stay.rating)} />
              <span>
                {stay.rating} from {stay.reviews} reviews
              </span>
            </p>
            <div className="mt-4 space-y-4">
              {reviews?.length === 0 && <p className="text-stone-600">No written reviews yet.</p>}
              {reviews?.map((r) => (
                <article key={r.id} className="rounded-2xl border border-stone-200 bg-white p-5">
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-medium">{r.author}</p>
                    <p className="text-sm text-stone-500">{formatDate(r.created_at.slice(0, 10))}</p>
                  </div>
                  <div className="mt-1">
                    <Stars value={r.rating} size={14} />
                  </div>
                  {r.comment && <p className="mt-3 whitespace-pre-line text-stone-700">{r.comment}</p>}
                </article>
              ))}
            </div>

            <h2 id="location" className="mt-10 scroll-mt-6 font-display text-3xl font-semibold">Location</h2>
            <div className="mt-4 overflow-hidden rounded-3xl border border-stone-200 bg-white">
              <iframe
                title={`Map of ${stay.place}`}
                src={`https://maps.google.com/maps?q=${encodeURIComponent(stay.place)}&z=11&output=embed`}
                className="h-64 w-full border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
              <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-sm">
                <p className="flex items-center gap-2 text-stone-700">
                  <MapPin size={16} />
                  {stay.name}, {stay.place}
                </p>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${stay.name}, ${stay.place}`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-brand-700 hover:underline"
                >
                  Open in Google Maps
                </a>
              </div>
            </div>
            {stay.amenities.some((a) => /pickup/i.test(a)) && (
              <p className="mt-3 flex items-start gap-3 rounded-2xl bg-brand-50 px-5 py-4 text-sm text-brand-900">
                <Car size={18} className="mt-0.5 shrink-0" />
                <span>
                  <b>Airport / station pickup available.</b> Share your arrival time and flight or train number with the property after booking and they will arrange your ride.
                </span>
              </p>
            )}
          </div>

          {/* Booking box */}
          <aside className="lg:sticky lg:top-6 lg:self-start">
            {booked && booked.status === 'pending' ? (
              <PayBox
                booking={booked}
                onPaid={(b) => {
                  setBooked(b)
                  setVersion((v) => v + 1)
                }}
                onReleased={() => {
                  setBooked(null)
                  setVersion((v) => v + 1)
                }}
              />
            ) : booked ? (
              <div className="rounded-3xl bg-white p-6 shadow-xl shadow-black/10">
                <p className="text-sm font-medium uppercase tracking-wide text-brand-700">Booking confirmed</p>
                <p className="mt-2 font-display text-4xl font-semibold">{booked.code}</p>
                <p className="mt-3 text-stone-700">
                  {booked.room_name}, {booked.nights} {booked.nights === 1 ? 'night' : 'nights'}
                </p>
                <p className="text-stone-600">
                  {booked.check_in} to {booked.check_out}
                </p>
                <p className="mt-3 text-lg font-semibold">{formatPrice(booked.total_amount, booked.currency)}</p>
                <p className="mt-1 text-xs text-stone-500">Paid with the test payment method. No real money was taken.</p>
                <Link
                  to="/bookings"
                  className="mt-5 block rounded-2xl bg-brand-700 px-6 py-3 text-center font-medium text-white hover:bg-brand-600"
                >
                  View my bookings
                </Link>
                <button
                  type="button"
                  onClick={() => setBooked(null)}
                  className="mt-3 w-full text-center text-sm text-stone-600 hover:text-ink"
                >
                  Book another stay
                </button>
              </div>
            ) : (
              <form onSubmit={reserve} className="rounded-3xl bg-white p-6 shadow-xl shadow-black/10">
                <p>
                  <span className="text-2xl font-semibold">{formatPrice(room.price, stay.currency)}</span>
                  <span className="text-stone-600"> / night</span>
                </p>
                <p className="mt-1 text-sm text-stone-600">{room.name}</p>

                <div className="mt-5 grid grid-cols-2 gap-3">
                  <label className="text-xs font-medium uppercase tracking-wide text-stone-500">
                    Check-in
                    <input
                      className={`${fieldClass} mt-1 normal-case`}
                      type="date"
                      min={today}
                      value={checkIn}
                      onChange={(e) => {
                        setCheckIn(e.target.value)
                        setMessage('')
                        setNotice('')
                      }}
                    />
                  </label>
                  <label className="text-xs font-medium uppercase tracking-wide text-stone-500">
                    Check-out
                    <input
                      className={`${fieldClass} mt-1 normal-case`}
                      type="date"
                      min={checkIn || today}
                      value={checkOut}
                      onChange={(e) => {
                        setCheckOut(e.target.value)
                        setMessage('')
                        setNotice('')
                      }}
                    />
                  </label>
                </div>

                <label className="mt-3 block text-xs font-medium uppercase tracking-wide text-stone-500">
                  Guests
                  <select className={`${fieldClass} mt-1 normal-case`} value={guests} onChange={(e) => setGuests(e.target.value)}>
                    {[1, 2, 3, 4, 5, 6, 8, 10].map((n) => (
                      <option key={n} value={n}>
                        {n} {n === 1 ? 'guest' : 'guests'}
                      </option>
                    ))}
                  </select>
                </label>

                {nights > 0 && (
                  <div className="mt-5 space-y-2 border-t border-stone-200 pt-4 text-sm text-stone-700">
                    <p className="flex justify-between">
                      <span>
                        {formatPrice(room.price, stay.currency)} × {nights} {nights === 1 ? 'night' : 'nights'}
                      </span>
                      <span>{formatPrice(total, stay.currency)}</span>
                    </p>
                    <p className="flex justify-between text-base font-semibold text-ink">
                      <span>Total</span>
                      <span>{formatPrice(total, stay.currency)}</span>
                    </p>
                  </div>
                )}

                {soldOutForDates ? (
                  <>
                    <button
                      type="button"
                      onClick={joinWaitlist}
                      disabled={busy || !datesOk || !!notice}
                      className="mt-5 w-full rounded-2xl bg-gold px-8 py-4 font-medium text-ink transition-colors hover:brightness-95 disabled:opacity-60"
                    >
                      {busy ? 'Please wait…' : notice ? 'On the waitlist' : 'Join the waitlist'}
                    </button>
                    <p className="mt-3 text-center text-xs text-stone-500">
                      {datesOk ? 'This room is sold out for your dates.' : 'Sold out tonight. Choose your dates to check or join the waitlist.'}
                    </p>
                  </>
                ) : (
                  <>
                    <button
                      type="submit"
                      disabled={busy}
                      className="mt-5 w-full rounded-2xl bg-brand-700 px-8 py-4 font-medium text-white transition-colors hover:bg-brand-600 disabled:opacity-60"
                    >
                      {busy ? 'Booking…' : user ? 'Reserve and pay' : 'Log in to reserve'}
                    </button>
                    <p className="mt-3 text-center text-xs text-stone-500">You won't be charged. Test payments only.</p>
                  </>
                )}

                {notice && (
                  <p role="status" className="mt-4 rounded-xl bg-brand-50 px-4 py-3 text-sm text-brand-700">
                    {notice}
                  </p>
                )}

                {message && (
                  <p role="status" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
                    {message}
                  </p>
                )}
              </form>
            )}
            <p className="mt-4 text-center text-sm text-stone-600">
              Starting from {formatPrice(lowestPrice(stay), stay.currency)} / night
            </p>
          </aside>
        </div>
      </main>
      {viewer && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/90 p-4"
          role="dialog"
          aria-label={`${stay.name} photo`}
          onClick={() => setViewer(false)}
        >
          <button
            type="button"
            aria-label="Close photo"
            onClick={() => setViewer(false)}
            className="absolute right-4 top-4 grid h-11 w-11 place-items-center rounded-full bg-white/15 text-white hover:bg-white/30"
          >
            <X size={22} />
          </button>
          <img
            src={stay.image}
            alt={`${stay.name}, ${stay.place}`}
            className="max-h-[92vh] max-w-[96vw] rounded-2xl object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  )
}
