import 'dotenv/config'

const allowedOrigin = process.env.ALLOWED_ORIGINS
if (!allowedOrigin) throw new Error('ALLOWED_ORIGINS is not set in .env')

// Blocks requests that change data unless they come from our own site (the browser sets Origin on
// them; another site can't fake it). Unlike requireSameOrigin it doesn't need a JSON body, so it
// also covers DELETE requests. Reads (GET, HEAD) pass through.
export function sameOriginWrites(req, res, next) {
    if (req.method === 'GET' || req.method === 'HEAD') return next()
    if (req.get('Origin') !== allowedOrigin) return res.status(403).json({ error: 'Origin not allowed' })
    next()
}

// Middleware for forgery checks on login, logout
export function requireSameOrigin(req, res, next) {
    if (!req.is('json')) return res.status(403).json({ error: 'Expected JSON body' })
    if (req.get('Origin') !== allowedOrigin) return res.status(403).json({ error: 'Origin not allowed' })
    next()
}
