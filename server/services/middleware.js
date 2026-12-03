import 'dotenv/config'

const allowedOrigin = process.env.ALLOWED_ORIGINS
if (!allowedOrigin) throw new Error('ALLOWED_ORIGINS is not set in .env')

// Middleware for forgery checks on login, logout
export function requireSameOrigin(req, res, next) {
    if (!req.is('json')) return res.status(403).json({ error: 'Expected JSON body' })
    if (req.get('Origin') !== allowedOrigin) return res.status(403).json({ error: 'Origin not allowed' })
    next()
}
