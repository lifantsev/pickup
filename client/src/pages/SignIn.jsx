import { useEffect, useRef, useState } from "react"
import { loadGoogleScript } from "../loadGoogleScript"
import './SignIn.css'

const clientID = import.meta.env.VITE_GOOGLE_CLIENT_ID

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
    const [showPassword, setShowPassword] = useState(false)
    const [submitting, setSubmitting] = useState(false)
    const [formError, setFormError] = useState(null)

    const registering = mode === 'register'
    const busy = submitting || signingIn

    function switchMode() {
        setMode(registering ? 'signin' : 'register')
        setShowPassword(false)
        setFormError(null)
        if (status !== 'error') setError(null)
    }

    async function submitEmailForm(event) {
        event.preventDefault()
        setSubmitting(true)
        setFormError(null)
        if (status !== 'error') setError(null)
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
            setFormError(null)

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
        <main className="sign-in">
            <div className="sign-in-brand">pickup</div>

            <div className="sign-in-content">
                <h1>{registering ? 'Create account' : 'Sign in'}</h1>
                <div className="sign-in-google" ref={buttonRef} inert={busy} />
                {status === 'loading' && <p className="state-message" role="status">Loading Google sign-in…</p>}
                {signingIn && <p className="state-message" role="status">Signing you in…</p>}
                {error && <p className="state-message bad" role="alert">{error}</p>}

                <p className="sign-in-or"><span>or</span></p>

                <form onSubmit={submitEmailForm}>
                    {registering && (
                        <div className="sign-in-field">
                            <label htmlFor="sign-in-name">
                                Name <span className="sign-in-hint">(optional)</span>
                            </label>
                            <input
                                id="sign-in-name"
                                type="text"
                                autoComplete="name"
                                maxLength={60}
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                            />
                        </div>
                    )}
                    <div className="sign-in-field">
                        <label htmlFor="sign-in-email">Email</label>
                        <input
                            id="sign-in-email"
                            type="email"
                            required
                            autoComplete="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                        />
                    </div>
                    <div className="sign-in-field">
                        <label htmlFor="sign-in-password">
                            Password {registering && <span className="sign-in-hint">(8 or more characters)</span>}
                        </label>
                        <div className="sign-in-password">
                            <input
                                id="sign-in-password"
                                type={showPassword ? 'text' : 'password'}
                                required
                                autoComplete={registering ? 'new-password' : 'current-password'}
                                autoCapitalize="none"
                                spellCheck={false}
                                minLength={registering ? 8 : undefined}
                                maxLength={128}
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                            />
                            <button
                                type="button"
                                className="sign-in-show"
                                aria-label={showPassword ? 'Hide password' : 'Show password'}
                                onClick={() => setShowPassword(!showPassword)}
                            >
                                {showPassword ? 'Hide' : 'Show'}
                            </button>
                        </div>
                    </div>
                    {formError && <p className="state-message bad" role="alert">{formError}</p>}
                    <button type="submit" className="btn btn-red sign-in-submit" disabled={busy}>
                        {submitting ? 'Please wait…' : registering ? 'Create account' : 'Sign in'}
                    </button>
                </form>

                <p className="sign-in-switch">
                    {registering ? 'Already have an account? ' : 'New here? '}
                    <button type="button" disabled={busy} onClick={switchMode}>
                        {registering ? 'Sign in' : 'Create an account'}
                    </button>
                </p>
            </div>
        </main>
    )
}

export default SignIn
