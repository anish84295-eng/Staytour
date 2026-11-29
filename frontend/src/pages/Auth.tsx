import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Eye, EyeOff, Lock, Mail, User } from 'lucide-react'
import { Logo } from '../components/Logo'
import PhoneInput from '../components/PhoneInput'
import { useAuth } from '../lib/auth'

type Mode = 'login' | 'signup'

// Demo accounts so a recruiter can try every role with one click.
const demoAccounts = [
  { label: 'Guest / Customer', email: 'guest@staytour.demo' },
  { label: 'Owner', email: 'owner@staytour.demo' },
  { label: 'Admin', email: 'admin@staytour.demo' },
]

const inputWrap =
  'flex items-center gap-3 rounded-2xl border border-stone-200 bg-white px-4 py-3.5 focus-within:border-brand-600 focus-within:ring-2 focus-within:ring-brand-600/15'
const inputClass = 'w-full bg-transparent text-base text-ink outline-none placeholder:text-stone-500'

export default function Auth({ mode }: { mode: Mode }) {
  const isLogin = mode === 'login'
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const { login, register } = useAuth()
  const [busy, setBusy] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState('customer')
  const [show, setShow] = useState(false)
  const [message, setMessage] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    setMessage('')
    setBusy(true)
    try {
      const user = isLogin
        ? await login(email.trim(), password)
        : await register(name.trim(), email.trim(), phone.trim(), password, role as 'customer' | 'owner')
      const next = params.get('next')
      if (next && next.startsWith('/') && !next.startsWith('//')) navigate(next)
      else navigate(user.role === 'customer' ? '/' : '/dashboard')
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Something went wrong.')
    } finally {
      setBusy(false)
    }
  }

  function fillDemo(demoEmail: string) {
    setEmail(demoEmail)
    setPassword('Demo@12345')
    setMessage('')
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      {/* Photo side (desktop only) */}
      <aside className="relative hidden overflow-hidden bg-ink lg:block">
        <img
          src="/images/hero-1.webp"
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
          style={{ objectPosition: '50% 55%' }}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(8,14,13,0.55) 0%, rgba(8,14,13,0.1) 40%, rgba(8,14,13,0.8) 100%)',
          }}
        />
        <div className="relative z-10 flex h-full flex-col justify-between p-12">
          <Logo light />
          <div>
            <p className="text-sm uppercase tracking-[0.2em] text-gold">Hotels · Villas · Palaces</p>
            <p className="mt-4 max-w-md text-balance font-display text-5xl font-semibold leading-[1.05] text-white">
              Your next stay is waiting.
            </p>
            <p className="mt-4 max-w-sm text-stone-200">
              Book beautiful places anywhere in the world, in your own currency.
            </p>
          </div>
        </div>
      </aside>

      {/* Form side */}
      <main className="flex flex-col px-5 py-8 sm:px-10">
        <div className="lg:hidden">
          <Logo />
        </div>

        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">
          <h1 className="font-display text-4xl font-semibold md:text-5xl">
            {isLogin ? 'Welcome back' : 'Create your account'}
          </h1>
          <p className="mt-2 text-stone-600">
            {isLogin ? 'Log in to manage your bookings.' : 'Join Staytour to book or list a stay.'}
          </p>

          {isLogin && (
            <div className="mt-8 rounded-2xl border border-gold/40 bg-gold/10 p-4">
              <p className="text-sm font-medium text-ink">Just exploring? Try a demo account</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {demoAccounts.map((d) => (
                  <button
                    key={d.label}
                    type="button"
                    onClick={() => fillDemo(d.email)}
                    className="rounded-full border border-gold/60 bg-white px-4 py-1.5 text-sm text-ink transition-colors hover:bg-gold/20"
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <form onSubmit={submit} className="mt-8 space-y-4">
            {!isLogin && (
              <label className={inputWrap}>
                <User size={18} className="text-stone-500" />
                <input
                  className={inputClass}
                  type="text"
                  placeholder="Full name"
                  autoComplete="name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
            )}

            <label className={inputWrap}>
              <Mail size={18} className="text-stone-500" />
              <input
                className={inputClass}
                type="email"
                placeholder="Email address"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>

            {!isLogin && <PhoneInput onChange={setPhone} wrapClass={inputWrap} inputClass={inputClass} />}

            <label className={inputWrap}>
              <Lock size={18} className="text-stone-500" />
              <input
                className={inputClass}
                type={show ? 'text' : 'password'}
                placeholder="Password"
                autoComplete={isLogin ? 'current-password' : 'new-password'}
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setShow((v) => !v)}
                aria-label={show ? 'Hide password' : 'Show password'}
                className="text-stone-500 hover:text-ink"
              >
                {show ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </label>

            {!isLogin && (
              <fieldset>
                <legend className="mb-2 text-sm text-stone-600">I want to</legend>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { v: 'customer', t: 'Book stays' },
                    { v: 'owner', t: 'List my property' },
                  ].map((r) => (
                    <button
                      key={r.v}
                      type="button"
                      aria-pressed={role === r.v}
                      onClick={() => setRole(r.v)}
                      className={`rounded-2xl border px-4 py-3 text-sm transition-colors ${
                        role === r.v
                          ? 'border-brand-700 bg-brand-700 text-white'
                          : 'border-stone-200 text-stone-700 hover:border-brand-600'
                      }`}
                    >
                      {r.t}
                    </button>
                  ))}
                </div>
              </fieldset>
            )}

            {isLogin && (
              <div className="text-right">
                <span className="text-sm text-stone-500">Forgot password? Coming soon</span>
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-2xl bg-brand-700 px-8 py-4 font-medium text-white transition-colors hover:bg-brand-600 disabled:opacity-60"
            >
              {busy ? 'Please wait…' : isLogin ? 'Log in' : 'Create account'}
            </button>

            {message && (
              <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
                {message}
              </p>
            )}
          </form>

          <p className="mt-8 text-center text-sm text-stone-600">
            {isLogin ? "Don't have an account? " : 'Already have an account? '}
            <Link to={isLogin ? '/signup' : '/login'} className="font-medium text-brand-700 hover:underline">
              {isLogin ? 'Sign up' : 'Log in'}
            </Link>
          </p>
        </div>

        <p className="text-center text-xs text-stone-500">© Staytour · Demo project: test payments only</p>
      </main>
    </div>
  )
}
