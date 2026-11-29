import { useState, type FormEvent } from 'react'
import { api } from '../lib/api'
import { StarPicker } from './Stars'

type Props = { bookingId: number; onDone: () => void; onCancel: () => void }

export default function ReviewForm({ bookingId, onDone, onCancel }: Props) {
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (rating === 0) {
      setError('Please choose a star rating.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await api('/reviews', { method: 'POST', body: { booking_id: bookingId, rating, comment } })
      onDone()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your review.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="mt-5 rounded-2xl border border-stone-200 bg-sand p-5">
      <p className="font-medium">How was your stay?</p>
      <div className="mt-2">
        <StarPicker value={rating} onChange={setRating} />
      </div>
      <textarea
        className="mt-4 w-full rounded-2xl border border-stone-200 bg-white px-4 py-3 text-base outline-none focus:border-brand-600"
        rows={4}
        maxLength={1000}
        placeholder="Tell other guests about the room, food, hosts and location (optional)"
        value={comment}
        onChange={(e) => setComment(e.target.value)}
      />
      {error && (
        <p role="alert" className="mt-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}
      <div className="mt-4 flex gap-3">
        <button
          type="submit"
          disabled={busy}
          className="rounded-full bg-brand-700 px-6 py-2.5 text-sm font-medium text-white hover:bg-brand-600 disabled:opacity-60"
        >
          {busy ? 'Saving…' : 'Submit review'}
        </button>
        <button type="button" onClick={onCancel} className="rounded-full px-4 py-2.5 text-sm text-stone-600 hover:text-ink">
          Cancel
        </button>
      </div>
    </form>
  )
}
