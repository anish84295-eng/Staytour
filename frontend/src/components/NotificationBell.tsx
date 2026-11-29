import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell } from 'lucide-react'
import { api } from '../lib/api'
import { useApi } from '../lib/useApi'

type Note = { id: number; kind: string; title: string; body: string; link: string | null; is_read: boolean; created_at: string }
type Inbox = { unread: number; items: Note[] }

function ago(iso: string) {
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000))
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} min ago`
  if (mins < 1440) return `${Math.round(mins / 60)} h ago`
  return `${Math.round(mins / 1440)} d ago`
}

// Bell icon with an unread badge. It checks for new messages every 30 seconds.
export default function NotificationBell({ light = false }: { light?: boolean }) {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [version, setVersion] = useState(0)
  const box = useRef<HTMLDivElement>(null)
  const { data } = useApi<Inbox>(`/notifications?v=${version}`, 30000)

  useEffect(() => {
    function away(e: MouseEvent) {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', away)
    return () => document.removeEventListener('mousedown', away)
  }, [])

  async function openNote(n: Note) {
    setOpen(false)
    if (!n.is_read) {
      try {
        await api(`/notifications/${n.id}/read`, { method: 'POST' })
      } catch {
        // not important: the link still opens
      }
      setVersion((v) => v + 1)
    }
    if (n.link) navigate(n.link)
  }

  async function readAll() {
    try {
      await api('/notifications/read-all', { method: 'POST' })
    } catch {
      // ignore
    }
    setVersion((v) => v + 1)
  }

  const unread = data?.unread ?? 0

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
        aria-expanded={open}
        className={`relative grid h-10 w-10 place-items-center rounded-full ${light ? 'text-white hover:bg-white/15' : 'text-stone-700 hover:bg-stone-200/60'}`}
      >
        <Bell size={20} />
        {unread > 0 && (
          <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-gold px-1 text-[10px] font-semibold text-ink">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed inset-x-3 top-16 z-50 overflow-hidden rounded-2xl border border-stone-200 bg-white text-ink shadow-xl shadow-black/15 sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96">
          <div className="flex items-center justify-between border-b border-stone-100 px-4 py-3">
            <p className="font-medium">Notifications</p>
            {unread > 0 && (
              <button type="button" onClick={readAll} className="text-sm text-brand-700 hover:underline">
                Mark all read
              </button>
            )}
          </div>
          <ul className="max-h-96 overflow-y-auto">
            {data?.items.length === 0 && <li className="px-4 py-8 text-center text-sm text-stone-500">Nothing here yet.</li>}
            {data?.items.map((n) => (
              <li key={n.id}>
                <button
                  type="button"
                  onClick={() => openNote(n)}
                  className={`block w-full px-4 py-3 text-left hover:bg-stone-50 ${n.is_read ? '' : 'bg-brand-50/60'}`}
                >
                  <span className="flex items-start justify-between gap-3">
                    <span className="font-medium">{n.title}</span>
                    <span className="shrink-0 text-xs text-stone-500">{ago(n.created_at)}</span>
                  </span>
                  <span className="mt-0.5 block text-sm text-stone-600">{n.body}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
