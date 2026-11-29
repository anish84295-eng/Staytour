import { useEffect, useState, type FormEvent } from 'react'
import { CreditCard, Lock } from 'lucide-react'
import { formatPrice, type Booking } from '../data/stays'
import { api } from '../lib/api'

type Props = {
  booking: Booking
  onPaid: (b: Booking) => void
  onReleased: () => void // booking cancelled or the time ran out
}

// Pay for a pending booking with the Test payment provider. No real money is used.
export default function PayBox({ booking, onPaid, onReleased }: Props) {
  const [card, setCard] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [secondsLeft, setSecondsLeft] = useState(() => secondsUntil(booking.expires_at))

  useEffect(() => {
    const t = setInterval(() => setSecondsLeft(secondsUntil(booking.expires_at)), 1000)
    return () => clearInterval(t)
  }, [booking.expires_at])

  const expired = secondsLeft <= 0

  async function pay(e: FormEvent) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const b = await api<Booking>(`/payments/${booking.id}/pay`, {
        method: 'POST',
        body: { provider: 'test', card_number: card },
      })
      onPaid(b)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment failed.')
    } finally {
      setBusy(false)
    }
  }

  async function release() {
    setBusy(true)
    try {
      await api(`/bookings/${booking.id}/cancel`, { method: 'POST' })
    } catch {
      // already released: nothing to do
    }
    setBusy(false)
    onReleased()
  }

  const mm = String(Math.floor(Math.max(0, secondsLeft) / 60)).padStart(2, '0')
  const ss = String(Math.max(0, secondsLeft) % 60).padStart(2, '0')

  return (
    <form onSubmit={pay} className="rounded-3xl bg-white p-6 shadow-xl shadow-black/10">
      <p className="text-sm font-medium uppercase tracking-wide text-brand-700">Complete your payment</p>
      <p className="mt-2 font-display text-3xl font-semibold">{booking.code}</p>
      <p className="mt-1 text-stone-700">
        {booking.stay_name}, {booking.room_name}
      </p>
      <p className="text-sm text-stone-600">
        {booking.check_in} to {booking.check_out} · {booking.nights} {booking.nights === 1 ? 'night' : 'nights'}
      </p>
      <p className="mt-3 text-2xl font-semibold">{formatPrice(booking.total_amount, booking.currency)}</p>

      <p className={`mt-3 rounded-xl px-4 py-2 text-sm ${expired ? 'bg-red-50 text-red-700' : 'bg-gold/15 text-[#7a5a28]'}`}>
        {expired ? 'Time is over. The room was released.' : `Room held for you: ${mm}:${ss}`}
      </p>

      {!expired && (
        <>
          <label className="mt-5 block text-xs font-medium uppercase tracking-wide text-stone-500">
            Card number (test)
            <span className="mt-1 flex items-center gap-3 rounded-2xl border border-stone-200 px-4 py-3 normal-case focus-within:border-brand-600">
              <CreditCard size={18} className="text-stone-500" />
              <input
                className="w-full bg-transparent text-base tracking-wider text-ink outline-none"
                inputMode="numeric"
                autoComplete="off"
                placeholder="4242 4242 4242 4242"
                maxLength={23}
                value={card}
                onChange={(e) => setCard(e.target.value.replace(/[^\d ]/g, ''))}
              />
            </span>
          </label>

          <div className="mt-3 flex flex-wrap gap-2 text-xs">
            <button type="button" onClick={() => setCard('4242 4242 4242 4242')} className="rounded-full border border-stone-300 px-3 py-1.5 hover:bg-stone-50">
              Use success card
            </button>
            <button type="button" onClick={() => setCard('4000 0000 0000 0002')} className="rounded-full border border-stone-300 px-3 py-1.5 hover:bg-stone-50">
              Use declined card
            </button>
          </div>

          <button
            type="submit"
            disabled={busy || card.replace(/\s/g, '').length < 12}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-brand-700 px-8 py-4 font-medium text-white hover:bg-brand-600 disabled:opacity-60"
          >
            <Lock size={16} />
            {busy ? 'Processing…' : `Pay ${formatPrice(booking.total_amount, booking.currency)}`}
          </button>
          <p className="mt-3 text-center text-xs text-stone-500">Test mode: no real money is charged.</p>
        </>
      )}

      {error && (
        <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <button type="button" onClick={release} disabled={busy} className="mt-4 w-full text-center text-sm text-stone-600 hover:text-ink">
        {expired ? 'Back' : 'Cancel and release the room'}
      </button>
    </form>
  )
}

function secondsUntil(iso: string | null) {
  if (!iso) return 15 * 60
  return Math.floor((new Date(iso).getTime() - Date.now()) / 1000)
}
