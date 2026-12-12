import { useState, type ReactNode } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import {
  Bell,
  BedDouble,
  Building2,
  CalendarCheck,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Star,
  TrendingUp,
  Users,
  X,
} from 'lucide-react'
import { Logo } from '../components/Logo'
import { Stars } from '../components/Stars'
import { formatPrice } from '../data/stays'
import { useAuth } from '../lib/auth'
import { formatDate, statusLabel, statusStyle } from '../lib/format'
import { useApi } from '../lib/useApi'

type Summary = {
  role: string
  rooms_total: number
  rooms_sold: number
  rooms_available: number
  occupancy_pct: number
  revenue_7d_usd: number
  revenue_by_day: { day: string; value: number }[]
  properties: { id: number | string; name: string; total: number; sold: number; available: number }[]
  total_users?: number | null
  recent_reviews: { stay: string; author: string; rating: number; comment: string; created_at: string }[]
  recent_bookings: {
    code: string
    guest: string
    guest_phone?: string | null
    stay: string
    check_in: string
    check_out: string
    amount: number
    currency: string
    status: string
    is_seed: boolean
  }[]
}

// target = id of the section to scroll to. No target = coming soon.
const menu = [
  { label: 'Overview', icon: LayoutDashboard, target: 'overview' },
  { label: 'Bookings', icon: CalendarCheck, target: 'bookings' },
  { label: 'Properties', icon: Building2, target: 'properties', href: '/owner/properties' },
  { label: 'Rooms', icon: BedDouble, target: 'properties' },
  { label: 'Reviews', icon: Star, target: 'reviews' },
  { label: 'Settings', icon: Settings, target: 'settings', href: '/settings' },
]

function Kpi({ label, value, note, icon }: { label: string; value: string; note: string; icon: ReactNode }) {
  return (
    <div className="rounded-3xl bg-white p-5 shadow-lg shadow-black/5">
      <div className="flex items-center justify-between text-stone-500">
        <p className="text-sm">{label}</p>
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-gold/15 text-[#7a5a28]">{icon}</span>
      </div>
      <p className="mt-3 font-display text-4xl font-semibold text-ink">{value}</p>
      <p className="mt-1 text-sm text-stone-500">{note}</p>
    </div>
  )
}

function Sidebar({ onClose, onLogout }: { onClose?: () => void; onLogout: () => void }) {
  const navigate = useNavigate()
  return (
    <div className="flex h-full flex-col bg-ink px-5 py-6 text-stone-300">
      <div className="flex items-center justify-between">
        <Logo light />
        {onClose && (
          <button type="button" onClick={onClose} aria-label="Close menu" className="p-2 text-stone-300 lg:hidden">
            <X size={20} />
          </button>
        )}
      </div>
      <nav className="mt-10 flex-1 space-y-1">
        {menu.map((m, i) => (
          <button
            key={m.label}
            type="button"
            disabled={!m.target}
            onClick={() => {
              if (m.href) { navigate(m.href); return }
              document.getElementById(m.target)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
              onClose?.()
            }}
            className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm transition-colors disabled:cursor-default disabled:opacity-50 ${
              i === 0 ? 'bg-white/10 text-gold' : 'enabled:hover:bg-white/5 enabled:hover:text-white'
            }`}
          >
            <m.icon size={18} />
            {m.label}
            {!m.target && <span className="ml-auto text-[10px] uppercase tracking-wide">Soon</span>}
          </button>
        ))}
      </nav>
      <Link to="/" className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm hover:bg-white/5 hover:text-white">
        <Building2 size={18} />
        View site
      </Link>
      <button
        type="button"
        onClick={onLogout}
        className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm hover:bg-white/5 hover:text-white"
      >
        <LogOut size={18} />
        Log out
      </button>
    </div>
  )
}

export default function Dashboard() {
  const { user, ready, logout } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const allowed = !!user && user.role !== 'customer'
  // Refresh every 10 seconds so new bookings show up live.
  const { data, error } = useApi<Summary>(allowed ? '/dashboard/summary' : null, 10000)

  if (!ready) return null
  if (!user) return <Navigate to="/login?next=/dashboard" replace />
  if (!allowed) {
    return (
      <div className="grid min-h-screen place-items-center px-4 text-center">
        <div>
          <h1 className="font-display text-4xl font-semibold">Owners and admins only</h1>
          <p className="mt-2 text-stone-600">Log in with the Owner or Admin demo account to see the dashboard.</p>
          <Link to="/" className="mt-4 inline-block text-brand-700 hover:underline">
            Back to home
          </Link>
        </div>
      </div>
    )
  }

  function doLogout() {
    logout()
    navigate('/')
  }

  const isAdmin = user.role === 'admin'
  const revenue = data?.revenue_by_day ?? []
  const maxRevenue = Math.max(1, ...revenue.map((r) => r.value))

  return (
    <div className="min-h-screen bg-sand lg:grid lg:grid-cols-[260px_1fr]">
      {/* Sidebar (desktop) */}
      <aside className="hidden lg:block">
        <div className="sticky top-0 h-screen">
          <Sidebar onLogout={doLogout} />
        </div>
      </aside>

      {/* Sidebar (phone) */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close menu"
            className="absolute inset-0 bg-black/50"
            onClick={() => setOpen(false)}
          />
          <div className="relative h-full w-72 max-w-[85%]">
            <Sidebar onClose={() => setOpen(false)} onLogout={doLogout} />
          </div>
        </div>
      )}

      <div className="min-w-0">
        {/* Banner with a resort photo */}
        <section className="relative overflow-hidden bg-ink pb-28 text-white">
          <img
            src="/images/hero-2.webp"
            alt=""
            aria-hidden="true"
            className="absolute inset-0 h-full w-full object-cover"
            style={{ objectPosition: '50% 60%' }}
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(90deg, rgba(8,14,13,0.9) 0%, rgba(8,14,13,0.6) 60%, rgba(8,14,13,0.35) 100%)',
            }}
          />
          <div className="relative z-10 px-5 pt-5 sm:px-8">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setOpen(true)}
                aria-label="Open menu"
                className="rounded-xl bg-white/10 p-2.5 lg:hidden"
              >
                <Menu size={20} />
              </button>
              <div className="ml-auto flex items-center gap-3">
                <button type="button" aria-label="Notifications" className="relative rounded-xl bg-white/10 p-2.5">
                  <Bell size={18} />
                  <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-gold" />
                </button>
                <span className="grid h-10 w-10 place-items-center rounded-full bg-gold font-medium text-ink">
                  {user.name.charAt(0).toUpperCase()}
                </span>
              </div>
            </div>

            <div className="pb-4 pt-10 md:pt-14">
              <p className="text-sm uppercase tracking-[0.2em] text-gold">
                {isAdmin ? 'Admin dashboard' : 'Owner dashboard'}
              </p>
              <h1 className="mt-3 max-w-2xl font-display text-4xl font-semibold leading-tight md:text-6xl">
                Welcome back, {user.name.split(' ')[0]}.
              </h1>
              <p className="mt-3 max-w-lg text-stone-200">
                {isAdmin
                  ? 'See how every property on Staytour is performing today.'
                  : 'See how your properties are performing today.'}
              </p>
            </div>
          </div>
        </section>

        <main id="overview" className="relative z-10 -mt-20 scroll-mt-4 px-5 pb-16 sm:px-8">
          {/* KPI cards */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Kpi label="Rooms available" value={data ? String(data.rooms_available) : '…'} note={`of ${data?.rooms_total ?? '…'} total rooms`} icon={<BedDouble size={18} />} />
            <Kpi label="Rooms sold" value={data ? String(data.rooms_sold) : '…'} note="booked tonight" icon={<CalendarCheck size={18} />} />
            <Kpi label="Occupancy" value={data ? `${data.occupancy_pct}%` : '…'} note="rooms sold tonight" icon={<TrendingUp size={18} />} />
            {isAdmin ? (
              <Kpi label="Total users" value={data?.total_users != null ? String(data.total_users) : '…'} note="registered accounts" icon={<Users size={18} />} />
            ) : (
              <Kpi label="Revenue (7 days)" value={data ? `$${data.revenue_7d_usd.toLocaleString('en-US')}` : '…'} note="USD equivalent" icon={<TrendingUp size={18} />} />
            )}
          </div>

          <div className="mt-6 grid gap-6 xl:grid-cols-[1.2fr_1fr]">
            {/* Revenue chart */}
            <section className="rounded-3xl bg-white p-6 shadow-lg shadow-black/5">
              <h2 className="font-display text-2xl font-semibold">Revenue this week</h2>
              <p className="text-sm text-stone-500">USD equivalent</p>
              <div className="mt-6 flex h-52 items-end gap-3">
                {revenue.map((d) => (
                  <div key={d.day} className="flex h-full flex-1 flex-col justify-end gap-2 text-center">
                    <div
                      className="rounded-t-xl bg-gradient-to-t from-brand-900 to-brand-600"
                      style={{ height: `${(d.value / maxRevenue) * 100}%` }}
                      title={`$${d.value}`}
                    />
                    <span className="text-xs text-stone-500">{d.day}</span>
                  </div>
                ))}
              </div>
            </section>

            {/* Rooms available vs sold */}
            <section id="properties" className="scroll-mt-6 rounded-3xl bg-white p-6 shadow-lg shadow-black/5">
              <h2 className="font-display text-2xl font-semibold">Rooms: available vs sold</h2>
              <div className="mt-5 space-y-5">
                {data?.properties.map((p) => (
                  <div key={p.id}>
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <p className="font-medium">{p.name}</p>
                      <p className="shrink-0 text-stone-500">
                        {p.sold} sold · {p.available} free
                      </p>
                    </div>
                    <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-stone-200">
                      <div className="h-full rounded-full bg-gold" style={{ width: `${p.total ? (p.sold / p.total) * 100 : 0}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Recent bookings */}
          <section id="bookings" className="mt-6 scroll-mt-6 rounded-3xl bg-white p-6 shadow-lg shadow-black/5">
            <h2 className="font-display text-2xl font-semibold">Recent bookings</h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="text-xs uppercase tracking-wide text-stone-500">
                  <tr>
                    <th className="py-3 pr-4 font-medium">Booking</th>
                    <th className="py-3 pr-4 font-medium">Guest</th>
                    <th className="py-3 pr-4 font-medium">Stay</th>
                    <th className="py-3 pr-4 font-medium">Dates</th>
                    <th className="py-3 pr-4 font-medium">Amount</th>
                    <th className="py-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {data?.recent_bookings.map((b) => (
                    <tr key={b.code}>
                      <td className="py-4 pr-4 font-medium">
                        {b.code}
                        {!b.is_seed && (
                          <span className="ml-2 rounded-full bg-gold/20 px-2 py-0.5 text-[10px] font-semibold uppercase text-[#7a5a28]">
                            Live
                          </span>
                        )}
                      </td>
                      <td className="py-4 pr-4">
                        {b.guest}
                        {b.guest_phone && <span className="block text-xs text-stone-500">{b.guest_phone}</span>}
                      </td>
                      <td className="py-4 pr-4 text-stone-600">{b.stay}</td>
                      <td className="py-4 pr-4 text-stone-600">
                        {formatDate(b.check_in)} – {formatDate(b.check_out)}
                      </td>
                      <td className="py-4 pr-4">{formatPrice(b.amount, b.currency)}</td>
                      <td className="py-4">
                        <span className={`rounded-full px-3 py-1 text-xs font-medium ${statusStyle[b.status] ?? ''}`}>
                          {statusLabel[b.status] ?? b.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!data && !error && <p className="py-6 text-center text-stone-500">Loading…</p>}
            {error && <p className="py-6 text-center text-red-700">{error}</p>}
          </section>

          <section id="reviews" className="mt-6 scroll-mt-6 rounded-3xl bg-white p-6 shadow-lg shadow-black/5">
            <h2 className="font-display text-2xl font-semibold">Latest guest reviews</h2>
            {data && data.recent_reviews.length === 0 && <p className="mt-3 text-stone-500">No reviews yet.</p>}
            <div className="mt-4 divide-y divide-stone-100">
              {data?.recent_reviews.map((r, i) => (
                <article key={i} className="py-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-medium">
                      {r.author} <span className="font-normal text-stone-500">on {r.stay}</span>
                    </p>
                    <Stars value={r.rating} size={14} />
                  </div>
                  {r.comment && <p className="mt-2 text-stone-700">{r.comment}</p>}
                </article>
              ))}
            </div>
          </section>

          <p className="mt-8 text-center text-xs text-stone-500">© Staytour · Updates every 10 seconds · Test data only</p>
        </main>
      </div>
    </div>
  )
}
