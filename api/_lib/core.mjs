import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
export const initialState = () => ({ users: [], products: [], sales: [] })
const id = () => randomBytes(9).toString('base64url')
const hash = (pw, salt = randomBytes(16).toString('hex')) => salt + ':' + scryptSync(pw, salt, 32).toString('hex')
function verify(pw, stored) { const [salt, h] = stored.split(':'); const a = Buffer.from(hash(pw, salt).split(':')[1], 'hex'), b = Buffer.from(h, 'hex'); return a.length === b.length && timingSafeEqual(a, b) }
export function signToken(user, secret) { const body = Buffer.from(JSON.stringify({ sub: user.id, exp: Date.now() + 7 * 864e5 })).toString('base64url'); return body + '.' + createHmac('sha256', secret).update(body).digest('base64url') }
export function authUser(state, token, secret) { try { const [body, sig] = token.split('.'); if (createHmac('sha256', secret).update(body).digest('base64url') !== sig) return null; const p = JSON.parse(Buffer.from(body, 'base64url')); if (p.exp < Date.now()) return null; return state.users.find(u => u.id === p.sub) || null } catch { return null } }
const pub = u => ({ id: u.id, name: u.name, email: u.email })
const cleanProduct = (b, base = {}) => {
  const name = String(b.name ?? base.name ?? '').trim()
  const price = Number(b.price ?? base.price), quantity = Number(b.quantity ?? b.stock ?? base.quantity)
  if (!name || name.length > 120) throw err(400, 'Product name required')
  if (!Number.isFinite(price) || price < 0) throw err(400, 'Price must be 0 or more')
  if (!Number.isInteger(quantity) || quantity < 0) throw err(400, 'Quantity must be a whole number 0 or more')
  return { name, price: Math.round(price * 100) / 100, quantity, description: String(b.description ?? base.description ?? '').slice(0, 500), category: String(b.category ?? base.category ?? 'General').trim().slice(0, 60) || 'General' }
}
function err(status, message) { const e = new Error(message); e.status = status; return e }
export function handle(state, method, path, body = {}, token = '', secret) {
  const seg = path.split('/').filter(Boolean) // api, v1, ...
  const route = seg.slice(2).join('/')
  if (route === 'health') return ok({ ok: true })
  if (method === 'POST' && route === 'auth/register') {
    const name = String(body.name || '').trim(), email = String(body.email || '').trim().toLowerCase(), pw = String(body.password || '')
    if (!name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || pw.length < 6) throw err(400, 'Name, valid email and 6+ character password required')
    if (state.users.some(u => u.email === email)) throw err(409, 'User already exists')
    const user = { id: id(), name, email, passwordHash: hash(pw), createdAt: new Date().toISOString() }
    state.users.push(user); return { status: 201, changed: true, body: { message: 'Register successful', token: signToken(user, secret), user: pub(user) } }
  }
  if (method === 'POST' && route === 'auth/login') {
    const user = state.users.find(u => u.email === String(body.email || '').trim().toLowerCase())
    if (!user || !verify(String(body.password || ''), user.passwordHash)) throw err(401, 'Invalid credentials')
    return ok({ message: 'Login successful', token: signToken(user, secret), user: pub(user) })
  }
  const user = authUser(state, token, secret)
  if (!user) throw err(401, 'Login required')
  const mine = () => state.products.filter(p => p.userId === user.id)
  if (route === 'products' && method === 'GET') {
    const kw = String(body.keyword || '').toLowerCase()
    return ok(mine().filter(p => !kw || p.name.toLowerCase().includes(kw)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
  }
  if (route === 'products' && method === 'POST') {
    const p = { id: id(), userId: user.id, ...cleanProduct(body), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }
    state.products.push(p); return { status: 201, changed: true, body: { message: 'Product created', product: p } }
  }
  const pm = route.match(/^products\/([^/]+)$/)
  if (pm) {
    const p = mine().find(x => x.id === pm[1]); if (!p) throw err(404, 'Product not found')
    if (method === 'GET') return ok(p)
    if (method === 'PUT') { Object.assign(p, cleanProduct(body, p), { updatedAt: new Date().toISOString() }); return { status: 200, changed: true, body: { message: 'Product updated', product: p } } }
    if (method === 'DELETE') { state.products = state.products.filter(x => x.id !== p.id); return { status: 200, changed: true, body: { message: 'Product deleted' } } }
  }
  const sm = route.match(/^products\/([^/]+)\/stock$/)
  if (sm && method === 'POST') {
    const p = mine().find(x => x.id === sm[1]); if (!p) throw err(404, 'Product not found')
    const delta = Number(body.delta); if (!Number.isInteger(delta) || delta === 0) throw err(400, 'Stock change must be a non-zero whole number')
    if (p.quantity + delta < 0) throw err(409, 'Not enough stock')
    p.quantity += delta; p.updatedAt = new Date().toISOString()
    return { status: 200, changed: true, body: { product: p } }
  }
  if (route === 'sales' && method === 'GET') return ok(state.sales.filter(s => s.userId === user.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
  if (route === 'sales' && method === 'POST') {
    const items = Array.isArray(body.items) ? body.items : []
    if (!items.length) throw err(400, 'Cart is empty')
    const lines = items.map(it => {
      const p = mine().find(x => x.id === it.productId); if (!p) throw err(404, 'Product not found')
      const qty = Number(it.quantity); if (!Number.isInteger(qty) || qty < 1) throw err(400, 'Quantity must be 1 or more')
      if (p.quantity < qty) throw err(409, `Not enough stock for ${p.name}`)
      return { p, qty }
    })
    let total = 0
    for (const { p, qty } of lines) { p.quantity -= qty; total += p.price * qty }
    const sale = { id: id(), userId: user.id, items: lines.map(({ p, qty }) => ({ productId: p.id, name: p.name, price: p.price, quantity: qty })), saleValue: Math.round(total * 100) / 100, createdAt: new Date().toISOString() }
    state.sales.push(sale); return { status: 201, changed: true, body: { message: 'Sale recorded', sale } }
  }
  if (route === 'stats' && method === 'GET') {
    const ps = mine(), ss = state.sales.filter(s => s.userId === user.id)
    return ok({ products: ps.length, totalStock: ps.reduce((a, p) => a + p.quantity, 0), stockValue: Math.round(ps.reduce((a, p) => a + p.price * p.quantity, 0) * 100) / 100, lowStock: ps.filter(p => p.quantity <= 5).length, sales: ss.length, revenue: Math.round(ss.reduce((a, s) => a + s.saleValue, 0) * 100) / 100 })
  }
  throw err(404, 'Not found')
}
const ok = body => ({ status: 200, changed: false, body })
