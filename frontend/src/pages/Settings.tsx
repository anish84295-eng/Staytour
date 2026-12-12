import { useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { Logo } from '../components/Logo'
import UserNav from '../components/UserNav'
import { api } from '../lib/api'
import { useAuth, type User } from '../lib/auth'

const input =
  'w-full rounded-2xl border border-stone-200 bg-white px-4 py-3 text-base text-ink outline-none focus:border-brand-600 disabled:bg-stone-100 disabled:text-stone-500'

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block text-sm font-medium text-stone-700">
      {label}
      <div className="mt-1.5 font-normal">{children}</div>
    </label>
  )
}

function Message({ kind, text }: { kind: 'ok' | 'error'; text: string }) {
  if (!text) return null
  return (
    <p className={`rounded-2xl px-4 py-3 text-sm ${kind === 'ok' ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'}`}>
      {text}
    </p>
  )
}

function ProfileForm({ user, readOnly }: { user: User; readOnly: boolean }) {
  const { refresh } = useAuth()
  const [name, setName] = useState(user.name)
  const [phone, setPhone] = useState(user.phone ?? '')
  const [busy, setBusy] = useState(false)
  const [ok, setOk] = useState('')
  const [error, setError] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    setOk('')
    setError('')
    setBusy(true)
    try {
      await api<User>('/auth/me', { method: 'PUT', body: { name, phone } })
      await refresh()
      setOk('Your details are saved.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-3xl bg-white p-6 shadow-lg shadow-black/5">
      <h2 className="font-display text-2xl font-semibold">Your details</h2>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Full name">
          <input className={input} value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={100} disabled={readOnly} />
        </Field>
        <Field label="Phone (with country code)">
          <input className={input} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98765 43210" required disabled={readOnly} />
        </Field>
        <Field label="Email (cannot be changed)">
          <input className={input} value={user.email} disabled />
        </Field>
        <Field label="Account type">
          <input className={`${input} capitalize`} value={user.role === 'customer' ? 'Guest' : user.role} disabled />
        </Field>
      </div>
      <Message kind="ok" text={ok} />
      <Message kind="error" text={error} />
      {!readOnly && (
        <button disabled={busy} className="rounded-full bg-brand-700 px-6 py-3 text-sm font-medium text-white hover:bg-brand-600 disabled:opacity-60">
          {busy ? 'Saving…' : 'Save details'}
        </button>
      )}
    </form>
  )
}

function PasswordForm({ readOnly }: { readOnly: boolean }) {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  const [busy, setBusy] = useState(false)
  const [ok, setOk] = useState('')
  const [error, setError] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    setOk('')
    setError('')
    if (next !== again) {
      setError('The two new passwords do not match.')
      return
    }
    setBusy(true)
    try {
      await api('/auth/change-password', { method: 'POST', body: { current_password: current, new_password: next } })
      setCurrent('')
      setNext('')
      setAgain('')
      setOk('Password changed. Use the new one next time you log in.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not change the password.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-3xl bg-white p-6 shadow-lg shadow-black/5">
      <h2 className="font-display text-2xl font-semibold">Change password</h2>
      <div className="grid gap-4 md:grid-cols-3">
        <Field label="Current password">
          <input type="password" className={input} value={current} onChange={(e) => setCurrent(e.target.value)} required autoComplete="current-password" disabled={readOnly} />
        </Field>
        <Field label="New password (8+ characters)">
          <input type="password" className={input} value={next} onChange={(e) => setNext(e.target.value)} required minLength={8} maxLength={72} autoComplete="new-password" disabled={readOnly} />
        </Field>
        <Field label="New password again">
          <input type="password" className={input} value={again} onChange={(e) => setAgain(e.target.value)} required minLength={8} maxLength={72} autoComplete="new-password" disabled={readOnly} />
        </Field>
      </div>
      <Message kind="ok" text={ok} />
      <Message kind="error" text={error} />
      {!readOnly && (
        <button disabled={busy} className="rounded-full bg-brand-700 px-6 py-3 text-sm font-medium text-white hover:bg-brand-600 disabled:opacity-60">
          {busy ? 'Changing…' : 'Change password'}
        </button>
      )}
    </form>
  )
}

export default function Settings() {
  const { user, ready } = useAuth()
  if (!ready) return null
  if (!user) return <Navigate to="/login" replace />
  const demo = user.email.endsWith('@staytour.demo')

  return (
    <div className="min-h-screen bg-sand">
      <header className="mx-auto flex max-w-4xl items-center justify-between px-4 py-5">
        <Logo />
        <UserNav />
      </header>
      <main className="mx-auto max-w-4xl space-y-6 px-4 pb-20">
        <div>
          <h1 className="font-display text-4xl font-semibold">Settings</h1>
          <p className="mt-1 text-stone-600">Manage your account details and password.</p>
        </div>
        {demo && (
          <p className="rounded-2xl bg-gold/15 px-4 py-3 text-sm text-[#7a5a28]">
            This is a shared demo account. You can edit the name and phone (they reset every day), but the password stays the same so others can log in.{' '}
            <Link to="/signup" className="font-medium underline">Create your own account</Link> to try changing the password.
          </p>
        )}
        <ProfileForm user={user} readOnly={false} />
        <PasswordForm readOnly={demo} />
      </main>
    </div>
  )
}
