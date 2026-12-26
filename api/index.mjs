import { handle } from './_lib/core.mjs'
import { defaultStore } from './_lib/store.mjs'
const store = defaultStore()
export default async function handler(req, res) {
  const secret = process.env.JWT_SECRET
  if (!secret) return res.status(500).json({ message: 'Server not configured' })
  const url = new URL(req.url, 'http://x')
  let body = req.body || {}
  if (typeof body === 'string') { try { body = JSON.parse(body) } catch { body = {} } }
  if (req.method === 'GET') body = Object.fromEntries(url.searchParams)
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '')
  try {
    const out = await store.transact(state => {
      try { const r = handle(state, req.method, url.pathname, body, token, secret); return { result: r, changed: !!r.changed } }
      catch (e) { return { result: { status: e.status || 500, body: { message: e.message } }, changed: false } }
    })
    res.status(out.status).json(out.body)
  } catch (e) { res.status(500).json({ message: e.message }) }
}
