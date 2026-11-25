import { useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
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
import { formatPrice, stays } from '../data/stays'

// Sample numbers for the design. Real numbers will come from the backend later.
const weekRevenue = [
  { day: 'Mon', value: 1800 },
  { day: 'Tue', value: 2400 },
  { day: 'Wed', value: 1900 },
  { day: 'Thu', value: 3100 },
  { day: 'Fri', value: 4200 },
  { day: 'Sat', value: 5200 },
  { day: 'Sun', value: 3900 },
]

const bookings = [
  { id: 'ST-1042', guest: 'Aarav Mehta', stay: 'The Marigold Haveli', dates: '10 Jan – 13 Jan', amount: formatPrice(28500, 'INR'), status: 'Confirmed' },
  { id: 'ST-1041', guest: 'Emily Clarke', stay: 'Cedar Lane Villa', dates: '12 Jan – 15 Jan', amount: formatPrice(720, 'GBP'), status: 'Checked in' },
  { id: 'ST-1040', guest: 'Yuki Tanaka', stay: 'Maple Garden Stay', dates: '14 Jan – 16 Jan', amount: formatPrice(36000, 'JPY'), status: 'Pending' },
  { id: 'ST-1039', guest: 'Omar Hassan', stay: 'Skyline Suites', dates: '15 Jan – 18 Jan', amount: formatPrice(2340, 'AED'), status: 'Confirmed' },
  { id: 'ST-1038', guest: 'Sofia Rossi', stay: 'Bamboo Pool Retreat', dates: '16 Jan – 20 Jan', amount: formatPrice(720, 'USD'), status: 'Cancelled' },
]

const statusStyle: Record<string, string> = {
  Confirmed: 'bg-brand-50 text-brand-700',
  'Checked in': 'bg-gold/15 text-[#7a5a28]',
  Pending: 'bg-amber-50 text-amber-700',
  Cancelled: 'bg-red-50 text-red-700',
}

const menu = [
  { label: 'Overview', icon: LayoutDashboard },
  { label: 'Bookings', icon: CalendarCheck },
  { label: 'Properties', icon: Building2 },
  { label: 'Rooms', icon: BedDouble },
  { label: 'Reviews', icon: Star },
  { label: 'Settings', icon: Settings },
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

function Sidebar({ onClose }: { onClose?: () => void }) {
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
          <a
            key={m.label}
            href="#"
            onClick={(e) => e.preventDefault()}
            className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm transition-colors ${
              i === 0 ? 'bg-white/10 text-gold' : 'hover:bg-white/5 hover:text-white'
            }`}
          >
            <m.icon size={18} />
            {m.label}
          </a>
        ))}
      </nav>
      <Link to="/" className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm hover:bg-white/5 hover:text-white">
        <LogOut size={18} />
        Log out
      </Link>
    </div>
  )
}

export default function Dashboard() {
  const [params] = useSearchParams()
  const isAdmin = params.get('role') === 'admin'
  const [open, setOpen] = useState(false)

  const totalRooms = stays.reduce((n, s) => n + s.rooms.reduce((m, r) => m + r.total, 0), 0)
  const availableRooms = stays.reduce((n, s) => n + s.rooms.reduce((m, r) => m + r.available, 0), 0)
  const soldRooms = totalRooms - availableRooms
  const occupancy = Math.round((soldRooms / totalRooms) * 100)
  const maxRevenue = Math.max(...weekRevenue.map((d) => d.value))
  const weekTotal = weekRevenue.reduce((n, d) => n + d.value, 0)

  return (
    <div className="min-h-screen bg-sand lg:grid lg:grid-cols-[260px_1fr]">
      {/* Sidebar (desktop) */}
      <aside className="hidden lg:block">
        <div className="sticky top-0 h-screen">
          <Sidebar />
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
            <Sidebar onClose={() => setOpen(false)} />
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
                  {isAdmin ? 'A' : 'O'}
                </span>
              </div>
            </div>

            <div className="pb-4 pt-10 md:pt-14">
              <p className="text-sm uppercase tracking-[0.2em] text-gold">
                {isAdmin ? 'Admin dashboard' : 'Owner dashboard'}
              </p>
              <h1 className="mt-3 max-w-2xl font-display text-4xl font-semibold leading-tight md:text-6xl">
                Welcome back, {isAdmin ? 'Admin' : 'Owner'}.
              </h1>
              <p className="mt-3 max-w-lg text-stone-200">
                {isAdmin
                  ? 'See how every property on Staytour is performing today.'
                  : 'See how your properties are performing today.'}
              </p>
            </div>
          </div>
        </section>

        <main className="relative z-10 -mt-20 px-5 pb-16 sm:px-8">
          {/* KPI cards */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Kpi label="Rooms available" value={String(availableRooms)} note={`of ${totalRooms} total rooms`} icon={<BedDouble size={18} />} />
            <Kpi label="Rooms sold" value={String(soldRooms)} note="booked for today" icon={<CalendarCheck size={18} />} />
            <Kpi label="Occupancy" value={`${occupancy}%`} note="+4% vs last week" icon={<TrendingUp size={18} />} />
            {isAdmin ? (
              <Kpi label="Total users" value="1,284" note="+36 this week" icon={<Users size={18} />} />
            ) : (
              <Kpi label="Revenue (7 days)" value={`$${weekTotal.toLocaleString('en-US')}`} note="USD equivalent" icon={<TrendingUp size={18} />} />
            )}
          </div>

          <div className="mt-6 grid gap-6 xl:grid-cols-[1.2fr_1fr]">
            {/* Revenue chart */}
            <section className="rounded-3xl bg-white p-6 shadow-lg shadow-black/5">
              <h2 className="font-display text-2xl font-semibold">Revenue this week</h2>
              <p className="text-sm text-stone-500">USD equivalent</p>
              <div className="mt-6 flex h-52 items-end gap-3">
                {weekRevenue.map((d) => (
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
            <section className="rounded-3xl bg-white p-6 shadow-lg shadow-black/5">
              <h2 className="font-display text-2xl font-semibold">Rooms: available vs sold</h2>
              <div className="mt-5 space-y-5">
                {stays.map((s) => {
                  const total = s.rooms.reduce((n, r) => n + r.total, 0)
                  const free = s.rooms.reduce((n, r) => n + r.available, 0)
                  const sold = total - free
                  return (
                    <div key={s.id}>
                      <div className="flex items-baseline justify-between gap-3 text-sm">
                        <p className="font-medium">{s.name}</p>
                        <p className="shrink-0 text-stone-500">
                          {sold} sold · {free} free
                        </p>
                      </div>
                      <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-stone-200">
                        <div className="h-full rounded-full bg-gold" style={{ width: `${(sold / total) * 100}%` }} />
                      </div>
                    </div>
                  )
                })}
              </div>
            </section>
          </div>

          {/* Recent bookings */}
          <section className="mt-6 rounded-3xl bg-white p-6 shadow-lg shadow-black/5">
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
                  {bookings.map((b) => (
                    <tr key={b.id}>
                      <td className="py-4 pr-4 font-medium">{b.id}</td>
                      <td className="py-4 pr-4">{b.guest}</td>
                      <td className="py-4 pr-4 text-stone-600">{b.stay}</td>
                      <td className="py-4 pr-4 text-stone-600">{b.dates}</td>
                      <td className="py-4 pr-4">{b.amount}</td>
                      <td className="py-4">
                        <span className={`rounded-full px-3 py-1 text-xs font-medium ${statusStyle[b.status]}`}>
                          {b.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <p className="mt-8 text-center text-xs text-stone-500">© Staytour · Demo project: sample data only</p>
        </main>
      </div>
    </div>
  )
}
