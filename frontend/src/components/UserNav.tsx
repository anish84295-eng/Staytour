import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import NotificationBell from './NotificationBell'

// Top-right links: Log in / Sign up, or My bookings / Dashboard / Log out.
export default function UserNav({ light = false }: { light?: boolean }) {
  const { user, ready, logout } = useAuth()
  const navigate = useNavigate()
  const link = light ? 'text-white' : 'text-stone-700 hover:text-ink'
  const pill = light ? 'bg-white text-brand-700' : 'bg-brand-700 text-white hover:bg-brand-600'

  if (!ready) return <div className="h-9 w-24" />

  if (!user) {
    return (
      <div className="flex items-center gap-3 sm:gap-4">
        <Link to="/destinations" className={`hidden text-sm sm:block ${link}`}>
          Destinations
        </Link>
        <Link to="/login" className={`hidden text-sm sm:block ${link}`}>
          Log in
        </Link>
        <Link to="/signup" className={`rounded-full px-5 py-2 text-sm font-medium ${pill}`}>
          Sign up
        </Link>
      </div>
    )
  }

  return (
    <div className="flex items-center gap-3 sm:gap-4">
      <Link to="/destinations" className={`hidden text-sm md:block ${link}`}>
        Destinations
      </Link>
      <NotificationBell light={light} />
      <Link to="/bookings" className={`hidden text-sm sm:block ${link}`}>
        My bookings
      </Link>
      {user.role !== 'customer' && (
        <Link to="/dashboard" className={`hidden text-sm sm:block ${link}`}>
          Dashboard
        </Link>
      )}
      <Link to="/settings" className={`hidden text-sm sm:block ${link}`}>
        Settings
      </Link>
      <button
        type="button"
        onClick={() => {
          logout()
          navigate('/')
        }}
        className={`rounded-full px-5 py-2 text-sm font-medium ${pill}`}
      >
        Log out
      </button>
    </div>
  )
}
