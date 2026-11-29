// Address of the backend. For a deployed site set VITE_API_URL (in frontend/.env).
const BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://127.0.0.1:8000'

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

const TOKEN_KEY = 'staytour_token'

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export function setToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  } catch {
    // storage can be blocked (private window); the site still works without it
  }
}

export async function api<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const headers: Record<string, string> = {}
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`
  if (options.body !== undefined) headers['Content-Type'] = 'application/json'

  let res: Response
  try {
    res = await fetch(`${BASE}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    })
  } catch {
    throw new ApiError('Cannot reach the server. Is the backend running?', 0)
  }

  if (!res.ok) {
    let message = 'Something went wrong. Please try again.'
    try {
      const data = await res.json()
      if (typeof data.detail === 'string') message = data.detail
      else if (Array.isArray(data.detail)) message = firstProblem(data.detail)
    } catch {
      // keep the default message
    }
    throw new ApiError(message, res.status)
  }
  return (await res.json()) as T
}

// FastAPI sends a list of problems for bad input. Show the first one in a readable way.
function firstProblem(problems: { loc?: unknown[]; msg?: string }[]): string {
  const p = problems[0]
  if (!p?.msg) return 'Please check the details you entered.'
  if (p.msg.startsWith('Value error, ')) return p.msg.slice('Value error, '.length)
  const field = String(p.loc?.[p.loc.length - 1] ?? '')
  if (field === 'email') return 'Please enter a valid email address.'
  const label = field ? field.charAt(0).toUpperCase() + field.slice(1).replace(/_/g, ' ') : 'Input'
  return `${label}: ${p.msg.charAt(0).toLowerCase()}${p.msg.slice(1)}`
}
