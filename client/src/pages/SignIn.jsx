import { useEffect, useRef, useState } from "react"
import { loadGoogleScript } from "../loadGoogleScript"
import soccerPitch from '../assets/images/soccer-pitch.svg'
import './Onboarding.css'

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
        let observer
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

                const host = buttonRef.current
                let lastWidth = 0

                function renderGoogleButton() {
                    const width = host.clientWidth
                    if (!width || width === lastWidth) return

                    lastWidth = width
                    host.replaceChildren()
                    window.google.accounts.id.renderButton(host, {
                        theme: 'outline',
                        size: 'large',
                        text: 'signin_with',
                        width: String(width),
                    })
                }

                renderGoogleButton()
                observer = new ResizeObserver(renderGoogleButton)
                observer.observe(host)

                setStatus('ready')
            })
            .catch(() => {
                if (cancelled) return
                setError("Couldn't load Google sign-in. Check your connection and refresh.")
                setStatus('error')
            })

        return () => {
            cancelled = true
            observer?.disconnect()
        }
    }, [])

    return (
        <main className="pickup-profile-setup">
            <div className="pickup-profile-setup__brand">pickup</div>
            <h1>Sign in</h1>

            <div className="pickup-profile-setup__layout">
                <div style={{ width: '100%', maxWidth: 400 }}>
                    <p className="msg" style={{ marginTop: 0 }}>
                        Sign in to join, comment or create a game.
                    </p>

                    <div ref={buttonRef} inert={signingIn || submitting} />

                    {status === 'loading' && <p role="status">Loading Google sign-in…</p>}
                    {signingIn && <p role="status">Signing you in…</p>}
                    {error && <p role="alert">{error}</p>}

                    <form
                        onSubmit={submitEmailForm}
                        style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 24 }}
                    >
                        <h2 style={{ fontSize: 20, fontWeight: 700 }}>
                            {mode === 'register' ? 'Create an account' : 'Sign in with email'}
                        </h2>
                        {mode === 'register' && (
                            <input
                                type="text"
                                aria-label="Name (optional)"
                                placeholder="Name (optional)"
                                autoComplete="name"
                                maxLength={60}
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                style={fieldStyle}
                            />
                        )}
                        <input
                            type="email"
                            aria-label="Email"
                            required
                            placeholder="Email"
                            autoComplete="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            style={fieldStyle}
                        />
                        <input
                            type="password"
                            aria-label="Password"
                            required
                            placeholder={mode === 'register' ? 'Password (8+ characters)' : 'Password'}
                            autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                            minLength={mode === 'register' ? 8 : undefined}
                            maxLength={128}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            style={fieldStyle}
                        />
                        {formError && <p role="alert" style={{ margin: 0 }}>{formError}</p>}
                        <button
                            type="submit"
                            disabled={submitting || signingIn}
                            style={{ ...fieldStyle, background: 'var(--live)', color: '#fff' }}
                        >
                            {submitting ? 'Please wait…' : mode === 'register' ? 'Create account' : 'Sign in'}
                        </button>
                        <button
                            type="button"
                            disabled={submitting || signingIn}
                            onClick={() => {
                                setMode(mode === 'register' ? 'signin' : 'register')
                                setFormError(null)
                            }}
                            style={{
                                background: 'none',
                                border: 0,
                                padding: 0,
                                textAlign: 'left',
                                textDecoration: 'underline',
                            }}
                        >
                            {mode === 'register' ? 'Already have an account? Sign in' : 'New here? Create an account'}
                        </button>
                    </form>
                </div>

                <img className="pickup-profile-setup__court" src={soccerPitch} alt="" />
            </div>
        </main>
    )
}

export default SignIn
