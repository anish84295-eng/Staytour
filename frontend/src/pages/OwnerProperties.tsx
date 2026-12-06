import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { Eye, EyeOff, Pencil, Plus, Trash2 } from 'lucide-react'
import { Logo } from '../components/Logo'
import UserNav from '../components/UserNav'
import { formatPrice } from '../data/stays'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useApi } from '../lib/useApi'

type RoomRow = { id: number; name: string; beds: string; price: number; units: number; units_with_bookings: number }
type Property = {
  id: number; slug: string; name: string; place: string; category: string; currency: string; image: string
  description: string; amenities: string[]; is_active: boolean; rating: string; reviews: number; rooms: RoomRow[]
}
type RoomDraft = { name: string; beds: string; price: string; units: string }

const CATEGORIES = ['Hotel', 'Resort', 'Farmhouse', 'Villa', 'Palace', 'Homestay']
const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'AED', 'JPY']
const PHOTOS = [1, 2, 3, 4, 5, 6].map((n) => `/images/stay-${n}.jpg`)
const AMENITIES = ['Wi-Fi', 'Pool', 'Breakfast', 'Parking', 'Air conditioning', 'Spa', 'Restaurant', 'Garden', 'Pet friendly']
const input = 'w-full rounded-xl border border-stone-200 bg-white px-4 py-3 text-sm outline-none focus:border-brand-600'
const btn = 'rounded-full px-5 py-2.5 text-sm font-medium transition-colors disabled:opacity-50'
const CLOUD = import.meta.env.VITE_CLOUDINARY_CLOUD as string | undefined
const PRESET = import.meta.env.VITE_CLOUDINARY_PRESET as string | undefined

// Sends the photo to Cloudinary. The returned link is cropped to 3:2 around the main subject, so every photo fits.
async function uploadPhoto(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Please choose an image file.')
  if (file.size > 10 * 1024 * 1024) throw new Error('The photo must be smaller than 10 MB.')
  const form = new FormData()
  form.append('file', file)
  form.append('upload_preset', PRESET ?? '')
  let res: Response
  try {
    res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD}/image/upload`, { method: 'POST', body: form })
  } catch {
    throw new Error('Could not upload the photo. Check your internet and try again.')
  }
  if (!res.ok) throw new Error('The photo upload was refused. Please try another photo.')
  const data = (await res.json()) as { secure_url: string }
  return data.secure_url.replace('/upload/', '/upload/c_fill,w_1200,h_800,g_auto,q_auto,f_auto/')
}

const emptyRoom: RoomDraft = { name: '', beds: '', price: '', units: '1' }

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block text-sm font-medium text-stone-700">
      {label}
      <div className="mt-1.5 font-normal">{children}</div>
    </label>
  )
}

function PropertyForm({ existing, onDone, onCancel }: { existing?: Property; onDone: () => void; onCancel: () => void }) {
  const [name, setName] = useState(existing?.name ?? '')
  const [place, setPlace] = useState(existing?.place ?? '')
  const [category, setCategory] = useState(existing?.category ?? 'Hotel')
  const [currency, setCurrency] = useState(existing?.currency ?? 'INR')
  const [image, setImage] = useState(existing?.image ?? PHOTOS[0])
  const [description, setDescription] = useState(existing?.description ?? '')
  const [amenities, setAmenities] = useState<string[]>(existing?.amenities ?? [])
  const [custom, setCustom] = useState('')
  const [rooms, setRooms] = useState<RoomDraft[]>([{ ...emptyRoom }])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)

  async function onFile(file: File | undefined) {
    if (!file) return
    setError('')
    setUploading(true)
    try {
      setImage(await uploadPhoto(file))
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setUploading(false)
    }
  }

  const toggle = (a: string) => setAmenities((l) => (l.includes(a) ? l.filter((x) => x !== a) : [...l, a]))
  const setRoom = (i: number, patch: Partial<RoomDraft>) => setRooms((l) => l.map((r, j) => (j === i ? { ...r, ...patch } : r)))

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const common = { name, place, category, currency, image, description, amenities }
      if (existing) {
        await api(`/owner/properties/${existing.id}`, { method: 'PUT', body: common })
      } else {
        await api('/owner/properties', {
          method: 'POST',
          body: { ...common, rooms: rooms.map((r) => ({ name: r.name, beds: r.beds, price: Number(r.price), units: Number(r.units) })) },
        })
      }
      onDone()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const allAmenities = [...AMENITIES, ...amenities.filter((a) => !AMENITIES.includes(a))]

  return (
    <form onSubmit={submit} className="space-y-5 rounded-3xl bg-white p-6 shadow-lg shadow-black/5">
      <h2 className="font-display text-2xl font-semibold">{existing ? `Edit ${existing.name}` : 'Add a new property'}</h2>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Property name"><input className={input} value={name} onChange={(e) => setName(e.target.value)} required minLength={3} maxLength={80} /></Field>
        <Field label="Place (City, Country)"><input className={input} value={place} onChange={(e) => setPlace(e.target.value)} placeholder="Jaipur, India" required /></Field>
        <Field label="Type">
          <select className={input} value={category} onChange={(e) => setCategory(e.target.value)}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
        </Field>
        <Field label="Currency">
          <select className={input} value={currency} onChange={(e) => setCurrency(e.target.value)}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select>
        </Field>
      </div>
      <Field label="Photo">
        <div className="grid grid-cols-3 gap-2 md:grid-cols-6">
          {PHOTOS.map((p) => (
            <button type="button" key={p} onClick={() => setImage(p)} className={`overflow-hidden rounded-xl border-2 ${image === p ? 'border-brand-600' : 'border-transparent'}`}>
              <img src={p} alt="" className="aspect-[4/3] w-full object-cover" />
            </button>
          ))}
        </div>
        {CLOUD && PRESET && (
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <label className={`${btn} cursor-pointer border border-stone-300`}>
              {uploading ? 'Uploading…' : 'Upload your own photo'}
              <input type="file" accept="image/*" className="hidden" disabled={uploading} onChange={(e) => onFile(e.target.files?.[0])} />
            </label>
            {!PHOTOS.includes(image) && <img src={image} alt="Your photo" className="h-16 w-24 rounded-lg object-cover" />}
          </div>
        )}
        <input className={`${input} mt-2`} value={PHOTOS.includes(image) ? '' : image} onChange={(e) => setImage(e.target.value || PHOTOS[0])} placeholder="Or paste an https:// link, or /images/your-photo.jpg" />
      </Field>
      <Field label="Description">
        <textarea className={input} rows={3} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={2000} />
      </Field>
      <Field label="Amenities">
        <div className="flex flex-wrap gap-2">
          {allAmenities.map((a) => (
            <button type="button" key={a} onClick={() => toggle(a)} className={`rounded-full border px-3 py-1.5 text-sm ${amenities.includes(a) ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-stone-200 text-stone-600'}`}>{a}</button>
          ))}
        </div>
        <div className="mt-2 flex gap-2">
          <input className={input} value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="Other amenity" maxLength={40} />
          <button type="button" className={`${btn} border border-stone-300`} onClick={() => { const c = custom.trim(); if (c && !amenities.includes(c)) setAmenities([...amenities, c]); setCustom('') }}>Add</button>
        </div>
      </Field>

      {!existing && (
        <div>
          <p className="text-sm font-medium text-stone-700">Rooms</p>
          <div className="mt-2 space-y-3">
            {rooms.map((r, i) => (
              <div key={i} className="grid gap-2 rounded-2xl bg-sand p-3 md:grid-cols-[2fr_2fr_1fr_1fr_auto]">
                <input className={input} placeholder="Room name" value={r.name} onChange={(e) => setRoom(i, { name: e.target.value })} required />
                <input className={input} placeholder="Beds, e.g. 1 king bed" value={r.beds} onChange={(e) => setRoom(i, { beds: e.target.value })} required />
                <input className={input} type="number" min={1} placeholder="Price / night" value={r.price} onChange={(e) => setRoom(i, { price: e.target.value })} required />
                <input className={input} type="number" min={1} max={100} placeholder="How many" value={r.units} onChange={(e) => setRoom(i, { units: e.target.value })} required />
                <button type="button" aria-label="Remove room" disabled={rooms.length === 1} onClick={() => setRooms((l) => l.filter((_, j) => j !== i))} className="p-2 text-stone-500 disabled:opacity-30"><Trash2 size={18} /></button>
              </div>
            ))}
          </div>
          {rooms.length < 10 && (
            <button type="button" onClick={() => setRooms([...rooms, { ...emptyRoom }])} className="mt-2 flex items-center gap-1 text-sm text-brand-700"><Plus size={16} /> Add another room type</button>
          )}
        </div>
      )}
      {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      <div className="flex gap-3">
        <button disabled={busy || uploading} className={`${btn} bg-brand-700 text-white hover:bg-brand-900`}>{busy ? 'Saving…' : existing ? 'Save changes' : 'Add property'}</button>
        <button type="button" onClick={onCancel} className={`${btn} border border-stone-300`}>Cancel</button>
      </div>
    </form>
  )
}

function RoomEditor({ stay, room, onChanged, onError }: { stay: Property; room: RoomRow; onChanged: () => void; onError: (m: string) => void }) {
  const [editing, setEditing] = useState(false)
  const [d, setD] = useState({ name: room.name, beds: room.beds, price: String(room.price), units: String(room.units) })

  async function save() {
    try {
      await api(`/owner/properties/${stay.id}/rooms/${room.id}`, { method: 'PUT', body: { name: d.name, beds: d.beds, price: Number(d.price), units: Number(d.units) } })
      setEditing(false)
      onError('')
      onChanged()
    } catch (e) { onError((e as Error).message) }
  }
  async function remove() {
    if (!confirm(`Delete room type "${room.name}"?`)) return
    try { await api(`/owner/properties/${stay.id}/rooms/${room.id}`, { method: 'DELETE' }); onError(''); onChanged() } catch (e) { onError((e as Error).message) }
  }

  if (!editing)
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-sand px-4 py-3 text-sm">
        <span><b>{room.name}</b> · {room.beds} · {room.units} room{room.units > 1 ? 's' : ''} · {formatPrice(room.price, stay.currency)}/night</span>
        <span className="flex gap-1">
          <button onClick={() => setEditing(true)} aria-label="Edit room" className="p-2 text-stone-600"><Pencil size={16} /></button>
          <button onClick={remove} aria-label="Delete room" className="p-2 text-stone-600"><Trash2 size={16} /></button>
        </span>
      </div>
    )
  return (
    <div className="grid gap-2 rounded-xl bg-sand p-3 md:grid-cols-[2fr_2fr_1fr_1fr_auto]">
      <input className={input} value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} />
      <input className={input} value={d.beds} onChange={(e) => setD({ ...d, beds: e.target.value })} />
      <input className={input} type="number" min={1} value={d.price} onChange={(e) => setD({ ...d, price: e.target.value })} />
      <input className={input} type="number" min={1} max={100} value={d.units} onChange={(e) => setD({ ...d, units: e.target.value })} />
      <span className="flex gap-2"><button onClick={save} className={`${btn} bg-brand-700 text-white`}>Save</button><button onClick={() => setEditing(false)} className={`${btn} border border-stone-300`}>×</button></span>
    </div>
  )
}

function AddRoom({ stay, onChanged }: { stay: Property; onChanged: () => void }) {
  const [open, setOpen] = useState(false)
  const [d, setD] = useState<RoomDraft>({ ...emptyRoom })
  const [err, setErr] = useState('')
  if (!open) return <button onClick={() => setOpen(true)} className="flex items-center gap-1 text-sm text-brand-700"><Plus size={16} /> Add room type</button>
  async function add() {
    try {
      await api(`/owner/properties/${stay.id}/rooms`, { method: 'POST', body: { name: d.name, beds: d.beds, price: Number(d.price), units: Number(d.units) } })
      setOpen(false); setD({ ...emptyRoom }); setErr(''); onChanged()
    } catch (e) { setErr((e as Error).message) }
  }
  return (
    <div>
      <div className="grid gap-2 rounded-xl bg-sand p-3 md:grid-cols-[2fr_2fr_1fr_1fr_auto]">
        <input className={input} placeholder="Room name" value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} />
        <input className={input} placeholder="Beds" value={d.beds} onChange={(e) => setD({ ...d, beds: e.target.value })} />
        <input className={input} type="number" min={1} placeholder="Price" value={d.price} onChange={(e) => setD({ ...d, price: e.target.value })} />
        <input className={input} type="number" min={1} max={100} placeholder="How many" value={d.units} onChange={(e) => setD({ ...d, units: e.target.value })} />
        <span className="flex gap-2"><button onClick={add} className={`${btn} bg-brand-700 text-white`}>Add</button><button onClick={() => setOpen(false)} className={`${btn} border border-stone-300`}>×</button></span>
      </div>
      {err && <p className="mt-2 text-sm text-red-700">{err}</p>}
    </div>
  )
}

export default function OwnerProperties() {
  const { user, ready } = useAuth()
  const [version, setVersion] = useState(0)
  const [mode, setMode] = useState<'list' | 'new' | number>('list')
  const [error, setError] = useState('')
  const { data, error: loadError, loading } = useApi<Property[]>(user ? `/owner/properties?v=${version}` : null)

  if (!ready) return null
  if (!user) return <Navigate to="/login?next=/owner/properties" replace />
  if (user.role === 'customer') return <Navigate to="/" replace />

  const refresh = () => setVersion((v) => v + 1)
  const done = () => { setMode('list'); setError(''); refresh() }

  async function toggleActive(p: Property) {
    try { await api(`/owner/properties/${p.id}`, { method: 'PUT', body: { is_active: !p.is_active } }); setError(''); refresh() } catch (e) { setError((e as Error).message) }
  }
  async function remove(p: Property) {
    if (!confirm(`Delete "${p.name}" for good?`)) return
    try { await api(`/owner/properties/${p.id}`, { method: 'DELETE' }); setError(''); refresh() } catch (e) { setError((e as Error).message) }
  }

  return (
    <div className="min-h-screen bg-sand">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5"><Logo /><UserNav /></header>
      <main className="mx-auto max-w-4xl space-y-6 px-4 pb-16">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <Link to="/dashboard" className="text-sm text-brand-700">← Dashboard</Link>
            <h1 className="font-display text-4xl font-semibold">My properties</h1>
          </div>
          {mode === 'list' && <button onClick={() => setMode('new')} className={`${btn} flex items-center gap-2 bg-brand-700 text-white hover:bg-brand-900`}><Plus size={16} /> Add property</button>}
        </div>
        {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
        {mode === 'new' && <PropertyForm onDone={done} onCancel={() => setMode('list')} />}
        {loading && <p className="text-stone-600">Loading…</p>}
        {loadError && <p className="text-red-700">{loadError}</p>}
        {data?.length === 0 && mode === 'list' && <p className="rounded-3xl bg-white p-8 text-center text-stone-600">You have no properties yet. Add your first one!</p>}
        {data?.map((p) =>
          mode === p.id ? (
            <PropertyForm key={p.id} existing={p} onDone={done} onCancel={() => setMode('list')} />
          ) : (
            <section key={p.id} className="space-y-3 rounded-3xl bg-white p-6 shadow-lg shadow-black/5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex gap-4">
                  {p.image && <img src={p.image} alt="" className="h-20 w-28 rounded-xl object-cover" />}
                  <div>
                    <h2 className="text-lg font-semibold">{p.name} {!p.is_active && <span className="ml-2 rounded-full bg-stone-200 px-2 py-0.5 text-xs">Hidden</span>}</h2>
                    <p className="text-sm text-stone-600">{p.place} · {p.category} · {p.currency}</p>
                    <Link to={`/stays/${p.slug}`} className="text-sm text-brand-700">View public page</Link>
                  </div>
                </div>
                <div className="flex gap-1">
                  <button onClick={() => setMode(p.id)} aria-label="Edit property" className="p-2 text-stone-600"><Pencil size={18} /></button>
                  <button onClick={() => toggleActive(p)} aria-label={p.is_active ? 'Hide property' : 'Show property'} title={p.is_active ? 'Hide' : 'Show'} className="p-2 text-stone-600">{p.is_active ? <EyeOff size={18} /> : <Eye size={18} />}</button>
                  <button onClick={() => remove(p)} aria-label="Delete property" className="p-2 text-stone-600"><Trash2 size={18} /></button>
                </div>
              </div>
              {p.rooms.map((r) => <RoomEditor key={r.id} stay={p} room={r} onChanged={refresh} onError={setError} />)}
              <AddRoom stay={p} onChanged={refresh} />
            </section>
          ),
        )}
      </main>
    </div>
  )
}
