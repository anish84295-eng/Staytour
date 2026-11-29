import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { Logo } from '../components/Logo'
import PayBox from '../components/PayBox'
import ReviewForm from '../components/ReviewForm'
import UserNav from '../components/UserNav'
import { formatPrice, type Booking, type WaitlistItem } from '../data/stays'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { formatDate, paymentLabel, statusLabel, statusStyle } from '../lib/format'
import { useApi } from '../lib/useApi'

export default function MyBookings() {
  const { user, ready } = useAuth()
  const [version, setVersion] = useState(0)
  const [message, setMessage] = useState('')
  const [paying, setPaying] = useState<number | null>(null)
  const [reviewing, setReviewing] = useState<number | null>(null)
  const { data, error, loading } = useApi<Booking[]>(user ? `/bookings/me?v=${version}` : null)
  const { data: waitlist } = useApi<WaitlistItem[]>(user ? `/waitlist/me?v=${version}` : null)

  if (!ready) return null
  if (!user) return <Navigate to="/login?next=/bookings" replace />

  const today = new Date().toISOString().slice(0, 10)

  async function cancel(id: number) {
    setMessage('')
    try {
      await api(`/bookings/${id}/cancel`, { method: 'POST' })
      setVersion((v) => v + 1)
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Could not cancel.')
    }
  }

  async function leaveWaitlist(id: number) {
    try {
      await api(`/waitlist/${id}/leave`, { method: 'POST' })
      setVersion((v) => v + 1)
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Could not leave the waitlist.')
    }
  }

  return (
    <div className="min-h-screen bg-sand">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5">
        <Logo />
        <UserNav />
      </header>

      <main className="mx-auto max-w-3xl px-4 pb-20">
        <h1 className="font-display text-4xl font-semibold md:text-5xl">My bookings</h1>
        <p className="mt-2 text-stone-600">Hello {user.name}. Here are your stays.</p>

        {error && <p className="mt-6 rounded-2xl bg-red-50 px-5 py-4 text-red-700">{error}</p>}
        {message && <p className="mt-6 rounded-2xl bg-red-50 px-5 py-4 text-red-700">{message}</p>}
        {loading && !data && <p className="mt-8 text-stone-600">Loading…</p>}

        {data && data.length === 0 && (
          <div className="mt-8 rounded-3xl border border-dashed border-stone-300 bg-white p-10 text-center">
            <p className="font-display text-3xl font-semibold">No bookings yet</p>
            <p className="mt-2 text-stone-600">Find a place you love and book it.</p>
            <Link to="/" className="mt-5 inline-block rounded-full bg-brand-700 px-6 py-3 text-white hover:bg-brand-600">
              Browse stays
            </Link>
          </div>
        )}

        {waitlist && waitlist.length > 0 && (
          <section className="mt-8">
            <h2 className="font-display text-3xl font-semibold">Your waitlist</h2>
            <div className="mt-3 space-y-3">
              {waitlist.map((w) => (
                <article key={w.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-5">
                  <div>
                    <p className="font-medium">
                      {w.stay_name} · {w.room_name}
                    </p>
                    <p className="text-sm text-stone-600">
                      {formatDate(w.check_in)} – {formatDate(w.check_out)}
                    </p>
                    <p className={`mt-1 text-sm ${w.status === 'notified' ? 'font-medium text-brand-700' : 'text-stone-500'}`}>
                      {w.status === 'notified' ? 'A room is free now. Book it before someone else does.' : 'Waiting for a room to be free'}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    {w.status === 'notified' && (
                      <Link
                        to={`/stays/${w.stay_id}?checkIn=${w.check_in}&checkOut=${w.check_out}`}
                        className="rounded-full bg-brand-700 px-5 py-2 text-sm font-medium text-white hover:bg-brand-600"
                      >
                        Book now
                      </Link>
                    )}
                    <button type="button" onClick={() => leaveWaitlist(w.id)} className="text-sm text-stone-600 hover:text-red-700">
                      Leave
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        <div className="mt-8 space-y-4">
          {data?.map((b) => {
            const canCancel = b.status !== 'cancelled' && b.status !== 'pending' && !b.is_seed && b.check_in > today
            if (paying === b.id && b.status === 'pending') {
              return (
                <PayBox
                  key={b.id}
                  booking={b}
                  onPaid={() => {
                    setPaying(null)
                    setVersion((v) => v + 1)
                  }}
                  onReleased={() => {
                    setPaying(null)
                    setVersion((v) => v + 1)
                  }}
                />
              )
            }
            return (
              <article key={b.id} className="rounded-3xl bg-white p-6 shadow-lg shadow-black/5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm text-stone-500">{b.code}</p>
                    <h2 className="font-display text-3xl font-semibold">
                      <Link to={`/stays/${b.stay_id}`} className="hover:underline">
                        {b.stay_name}
                      </Link>
                    </h2>
                    <p className="text-stone-600">{b.room_name}</p>
                  </div>
                  <span className={`rounded-full px-3 py-1 text-xs font-medium ${statusStyle[b.status] ?? ''}`}>
                    {statusLabel[b.status] ?? b.status}
                  </span>
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-stone-700">
                  <p>
                    {formatDate(b.check_in)} – {formatDate(b.check_out)} · {b.nights} {b.nights === 1 ? 'night' : 'nights'} ·{' '}
                    {b.guests} {b.guests === 1 ? 'guest' : 'guests'}
                  </p>
                  <p className="text-lg font-semibold text-ink">{formatPrice(b.total_amount, b.currency)}</p>
                </div>
                {b.status !== 'cancelled' || b.payment_status === 'refunded' ? (
                  <p className="mt-1 text-sm text-stone-500">{paymentLabel[b.payment_status] ?? b.payment_status}</p>
                ) : null}
                {b.can_review && reviewing !== b.id && (
                  <button
                    type="button"
                    onClick={() => setReviewing(b.id)}
                    className="mt-4 rounded-full border border-gold px-5 py-2 text-sm font-medium text-[#7a5a28] hover:bg-gold/10"
                  >
                    Write a review
                  </button>
                )}
                {reviewing === b.id && (
                  <ReviewForm
                    bookingId={b.id}
                    onCancel={() => setReviewing(null)}
                    onDone={() => {
                      setReviewing(null)
                      setVersion((v) => v + 1)
                    }}
                  />
                )}
                {b.status === 'pending' && (
                  <button
                    type="button"
                    onClick={() => setPaying(b.id)}
                    className="mt-4 rounded-full bg-brand-700 px-5 py-2 text-sm font-medium text-white hover:bg-brand-600"
                  >
                    Pay now
                  </button>
                )}
                {canCancel && (
                  <button
                    type="button"
                    onClick={() => cancel(b.id)}
                    className="mt-4 rounded-full border border-stone-300 px-5 py-2 text-sm text-stone-700 hover:border-red-400 hover:text-red-700"
                  >
                    Cancel booking
                  </button>
                )}
              </article>
            )
          })}
        </div>
      </main>
    </div>
  )
}
