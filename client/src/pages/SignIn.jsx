import { useEffect, useRef, useState } from "react"
import { loadGoogleScript } from "../loadGoogleScript"
import soccerPitch from '../assets/images/soccer-pitch.svg'
import './Onboarding.css'

const clientID = import.meta.env.VITE_GOOGLE_CLIENT_ID

function SignIn({ onSignedIn }) {
    const buttonRef = useRef(null)
    const [status, setStatus] = useState('loading') // 'loading', 'ready', 'error'
    const [signingIn, setSigningIn] = useState(false)
    const [error, setError] = useState(null)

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

                    <div ref={buttonRef} inert={signingIn} />

                    {status === 'loading' && <p role="status">Loading Google sign-in…</p>}
                    {signingIn && <p role="status">Signing you in…</p>}
                    {error && <p role="alert">{error}</p>}

                    <p style={{
                        marginTop: 16,
                        paddingTop: 10,
                        borderTop: '1px solid var(--border-2)',
                        color: 'var(--muted-2)',
                        fontSize: 12,
                    }}>
                        New to pickup? Signing in with Google creates your account.
                    </p>
                </div>

                <img className="pickup-profile-setup__court" src={soccerPitch} alt="" />
            </div>
        </main>
    )
}

export default SignIn
