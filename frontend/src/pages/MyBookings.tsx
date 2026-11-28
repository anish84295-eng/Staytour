import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { Logo } from '../components/Logo'
import UserNav from '../components/UserNav'
import { formatPrice, type Booking } from '../data/stays'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { formatDate, statusLabel, statusStyle } from '../lib/format'
import { useApi } from '../lib/useApi'

export default function MyBookings() {
  const { user, ready } = useAuth()
  const [version, setVersion] = useState(0)
  const [message, setMessage] = useState('')
  const { data, error, loading } = useApi<Booking[]>(user ? `/bookings/me?v=${version}` : null)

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

        <div className="mt-8 space-y-4">
          {data?.map((b) => {
            const canCancel = b.status !== 'cancelled' && !b.is_seed && b.check_in > today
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
