
import { useContext, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import api from '../api'
import { AuthContext } from '../AuthContext'

const redirectForRole = (role) => {
  if (role === 'Admin') return '/dashboard'
  if (role === 'Faculty') return '/approvals'
  return '/applications'
}

function SimsLogo({ light = false }) {
  return (
    <div className="login-logo">
      <div className="login-logo-mark">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
          <path d="M12 3L21 7.5L12 12L3 7.5L12 3Z" fill="white" />
          <path d="M3 12.5L12 17L21 12.5" stroke="white" strokeWidth="2" strokeLinecap="round" />
          <path d="M3 17L12 21.5L21 17" stroke="#DCEBFF" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </div>
      <div>
        <div className={light ? 'login-logo-title light' : 'login-logo-title'}>SIMS</div>
        <div className={light ? 'login-logo-subtitle light' : 'login-logo-subtitle'}>
          Internship OS
        </div>
      </div>
    </div>
  )
}

export default function Login() {
  const { login, setNotification } = useContext(AuthContext)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const navigate = useNavigate()

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setLoading(true)

    try {
      const res = await api.post('/auth/login', {
        identifier: username,
        password,
      })

      const user = res.data.user
      localStorage.setItem('sims_token', res.data.access_token)

      login(user)

      setNotification({
        message: `Logged in successfully as ${user.role}`,
        type: 'success',
      })

      navigate(redirectForRole(user.role), { replace: true })
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        'Login failed. Please check your credentials.'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login-page">

      {/* Left branding panel */}
      <section className="login-artwork">
        <div className="login-artwork-content">

          <SimsLogo light />

          <div className="login-hero">
            <div className="login-platform-tag">
              <span>✦</span>
              University Internship Platform
            </div>

            <h1>
              Streamline every internship from application to academic approval.
            </h1>

            <p>
              Role-separated governance for Students, Faculty Advisors,
              and Career Office Administrators — crafted with clarity
              and auditability.
            </p>

            <div className="login-highlights">
              <div className="login-highlight">
                <strong>98%</strong>
                <span>Placement Clarity</span>
              </div>

              <div className="login-highlight">
                <strong>3 Roles</strong>
                <span>Strict Governance</span>
              </div>

              <div className="login-highlight">
                <strong>100%</strong>
                <span>Audit Trail</span>
              </div>
            </div>
          </div>

          <div className="login-footer">
            © 2026 SIMS • Academic Internship Operating System
          </div>

        </div>
      </section>

      {/* Right login panel */}
      <section className="login-form-section">

        <div className="login-card">

          <div className="login-mobile-logo">
            <SimsLogo />
          </div>

          <div className="login-tabs">
            <div className="login-tab active">Sign In</div>
            <Link to="/register" className="login-tab">
              Register
            </Link>
          </div>

          <div className="login-heading">
            <h2>Welcome back</h2>
            <p>
              Sign in with your university credentials to access your
              internship portal.
            </p>
          </div>

          {error && (
            <div className="login-error">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="login-form">

            <div className="login-field">
              <label htmlFor="username">University Username</label>
              <input
                id="username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter your username"
                autoComplete="username"
                required
              />
            </div>

            <div className="login-field">
              <label htmlFor="password">Password</label>

              <div className="login-password-wrapper">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  required
                />

                <button
                  type="button"
                  className="login-password-toggle"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? '◉' : '◎'}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="login-submit"
              disabled={loading}
            >
              {loading ? 'Signing in...' : 'Sign In to SIMS'}
              {!loading && <span>→</span>}
            </button>

          </form>

          <div className="login-bottom">
            <span>New to SIMS?</span>
            <Link to="/register">Create a student account</Link>
          </div>

          <div className="login-security-note">
            <span>🔒</span>
            Secure access for Students, Faculty and Administrators
          </div>

        </div>
      </section>

    </div>
  )
}

