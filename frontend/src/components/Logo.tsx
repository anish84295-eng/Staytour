import { useId } from 'react'
import { Link } from 'react-router-dom'

export function LogoMark({ className = 'h-10 w-10' }: { className?: string }) {
  // Unique ids: the logo appears more than once on a page.
  const uid = useId().replace(/:/g, '')
  const bg = `st-bg-${uid}`
  const gold = `st-gold-${uid}`
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={bg} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#17655c" />
          <stop offset="1" stopColor="#0a2f2b" />
        </linearGradient>
        <linearGradient id={gold} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e3c58f" />
          <stop offset="1" stopColor="#b8935a" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="38" height="38" rx="11" fill={`url(#${bg})`} stroke="#b8935a" strokeOpacity="0.55" />
      {/* archway = a place to stay */}
      <path d="M12 29V19a8 8 0 0 1 16 0v10" fill="none" stroke={`url(#${gold})`} strokeWidth="2" strokeLinecap="round" />
      <path d="M9 29h22" stroke={`url(#${gold})`} strokeWidth="2" strokeLinecap="round" />
      {/* dot = location */}
      <circle cx="20" cy="19.5" r="3" fill={`url(#${gold})`} />
    </svg>
  )
}

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-2.5" aria-label="Staytour home">
      <LogoMark />
      <span
        className={`font-display text-[1.75rem] font-semibold leading-none tracking-wide ${
          light ? 'text-white' : 'text-ink'
        }`}
      >
        Stay<span className="italic text-gold">tour</span>
      </span>
    </Link>
  )
}
