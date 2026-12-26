export type Role = 'Freelancer' | 'Pelanggan biasa'
type Profile = { name: string; email: string; role: Role }
type Account = Profile & { salt: string; verifier: string }

const session = 'tb.demo.session'

export function currentProfile(): Profile | null {
  try {
    return JSON.parse(sessionStorage.getItem(session) || 'null')
  } catch {
    return null
  }
}

export function logout() {
  sessionStorage.removeItem(session)
  location.replace('/')
}

async function derive(password: string, salt: string) {
  const encoder = new TextEncoder()
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({
    name: 'PBKDF2', salt: encoder.encode(salt), iterations: 600000, hash: 'SHA-256',
  }, key, 256)
  return btoa(String.fromCharCode(...new Uint8Array(bits)))
}

export async function authenticate(data: FormData, role: Role | null) {
  const email = String(data.get('email')).trim().toLowerCase()
  const password = String(data.get('password'))
  const key = 'tb.demo.account.' + email
  let account: Account | null = JSON.parse(localStorage.getItem(key) || 'null')
  if (role) {
    if (account) return 'Email sudah terdaftar. Silakan masuk.'
    const name = String(data.get('name')).trim()
    if (!name) return 'Isi nama Anda.'
    const salt = crypto.randomUUID()
    account = { name, email, role, salt, verifier: await derive(password, salt) }
    localStorage.setItem(key, JSON.stringify(account))
  } else if (!account || await derive(password, account.salt) !== account.verifier) {
    return 'Email atau kata sandi salah. Pastikan akun sudah terdaftar di browser ini.'
  }
  sessionStorage.setItem(session, JSON.stringify({ name: account.name, role: account.role, email }))
  location.replace('/')
}
