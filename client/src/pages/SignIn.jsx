import { useEffect, useRef, useState } from "react"
import { loadGoogleScript } from "../loadGoogleScript"

const clientID = import.meta.env.VITE_GOOGLE_CLIENT_ID

const fieldStyle = {
    height: 44,
    padding: '0 14px',
    borderRadius: 8,
    border: '1px solid #cfcfd5',
    background: '#fff',
    font: 'inherit',
}

function SignIn({ onSignedIn }) {
    const buttonRef = useRef(null)
    const [status, setStatus] = useState('loading') // 'loading', 'ready', 'error'
    const [signingIn, setSigningIn] = useState(false)
    const [error, setError] = useState(null)

    // Email + password form (an alternative to Google)
    const [mode, setMode] = useState('signin') // 'signin' or 'register'
    const [name, setName] = useState('')
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [submitting, setSubmitting] = useState(false)
    const [formError, setFormError] = useState(null)

    async function submitEmailForm(event) {
        event.preventDefault()
        setSubmitting(true)
        setFormError(null)
        try {
            const res = await fetch(`/api/auth/${mode === 'register' ? 'register' : 'login'}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify(mode === 'register' ? { name, email, password } : { email, password }),
            })
            const data = await res.json().catch(() => ({}))
            if (!res.ok) throw new Error(data.error || 'Something went wrong. Please try again.')
            onSignedIn(data.user)
        } catch (err) {
            setFormError(err.message)
            setSubmitting(false)
        }
    }

    useEffect( () => {
        let cancelled = false
        // We define this inside the effect so that it can access the `cancelled` variable.
        async function handleCredentialResponse(response) {
            if (cancelled) return
            setError(null)

            if (!response?.credential) {
                setError('Google did not return a credential. Please try again.')
                return
            }

            setSigningIn(true)
            try {
                const res = await fetch('/api/auth/google', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    credentials: 'include',
                    body: JSON.stringify({ credential: response.credential }),
                })
                if (cancelled) return
                if (!res.ok) throw new Error(`HTTP ${res.status}\nServer rejected sign-in`)

                // TODO: sign-in succeeded. Update auth state or navigate here.
                const { user } = await res.json()
                if (!cancelled) onSignedIn(user)

            } catch {
                if (!cancelled) setError('Sign-in failed. Please try again.')
            } finally {
                if (!cancelled) setSigningIn(false)
            }
        }

        if (!clientID) {
            setError('Google client ID is not configured (missing VITE_GOOGLE_CLIENT_ID).')
            setStatus('error')
            return
        }

        loadGoogleScript()
            .then(() => {
                if (cancelled || !buttonRef.current) return

                window.google.accounts.id.initialize({
                    client_id: clientID,
                    callback: handleCredentialResponse
                })

                buttonRef.current.innerHTML = '' // Avoid double-rendering the button if this effect runs again.
                window.google.accounts.id.renderButton(buttonRef.current, {
                    theme: "outline",
                    size: "large",
                    text: "signin_with"
                })

                setStatus('ready')
            })
            .catch(() => {
                if (cancelled) return
                setError("Couldn't load Google sign-in. Check your connection and refresh.")
                setStatus('error')
            })

        return () => { cancelled = true }
    }, [])

    return (
        <div style={{ maxWidth: 1350, margin: '0 auto', padding: 32 }}>
            <h1 style={{ fontSize: 32, fontWeight: 800, letterSpacing: '-0.05em', lineHeight: 1.2, marginBottom: 150 }}>
                pickup
            </h1>
            <h1 style={{ maxWidth: 600, lineHeight: 0.99, fontSize: 84, fontWeight: 800, letterSpacing: '-0.05em' }}>
                Play pickup tonight.
            </h1>
            <div class="msg" style={{ maxWidth: 450 }}>
                Sign in with Google, or use your email and password.
            </div>

            {status === 'loading' && <p>Loading Google sign-in...</p>}
            {signingIn && <p>Signing you in...</p>}
            {error && <p role='alert' style={{ color: 'crimson' }}>{error}</p>}

            <div ref={buttonRef} style={{ display: 'inline-block', maxWidth: 450 }} />

            <p style={{ maxWidth: 450, margin: '24px 0 12px', fontWeight: 700, color: '#6b6e76' }}>or</p>
            <form onSubmit={submitEmailForm} style={{ maxWidth: 450, display: 'flex', flexDirection: 'column', gap: 12 }}>
                <h2 style={{ fontSize: 20, fontWeight: 700 }}>{mode === 'register' ? 'Create an account' : 'Sign in with email'}</h2>
                {mode === 'register' && (
                    <input type="text" placeholder="Name (optional)" autoComplete="name" maxLength={60} value={name}
                        onChange={(e) => setName(e.target.value)} style={fieldStyle} />
                )}
                <input type="email" required placeholder="Email" autoComplete="email" value={email}
                    onChange={(e) => setEmail(e.target.value)} style={fieldStyle} />
                <input type="password" required placeholder={mode === 'register' ? 'Password (8+ characters)' : 'Password'}
                    autoComplete={mode === 'register' ? 'new-password' : 'current-password'} minLength={mode === 'register' ? 8 : undefined}
                    maxLength={128} value={password} onChange={(e) => setPassword(e.target.value)} style={fieldStyle} />
                {formError && <p role="alert" style={{ margin: 0, color: 'crimson' }}>{formError}</p>}
                <button type="submit" disabled={submitting} style={{ ...fieldStyle, background: '#121316', color: '#fff', fontWeight: 700, cursor: 'pointer', opacity: submitting ? 0.6 : 1 }}>
                    {submitting ? 'Please wait...' : mode === 'register' ? 'Create account' : 'Sign in'}
                </button>
                <button type="button" onClick={() => { setMode(mode === 'register' ? 'signin' : 'register'); setFormError(null) }}
                    style={{ background: 'none', border: 0, padding: 0, textAlign: 'left', textDecoration: 'underline', cursor: 'pointer', font: 'inherit' }}>
                    {mode === 'register' ? 'Already have an account? Sign in' : 'New here? Create an account'}
                </button>
            </form>
        </div>
    )
}

export default SignIn