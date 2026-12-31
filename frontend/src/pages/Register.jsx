
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import api from '../api'

const initial = {
  username: '',
  first_name: '',
  last_name: '',
  email: '',
  gender: 'Male',
  password: '',
  confirmPassword: '',
  dept: '',
  cgpa: '',
  year_of_study: '',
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
        <div className={`login-logo-title ${light ? 'light' : ''}`}>SIMS</div>
        <div className={`login-logo-subtitle ${light ? 'light' : ''}`}>
          Internship OS
        </div>
      </div>
    </div>
  )
}

export default function Register() {
  const [form, setForm] = useState(initial)
  const [error, setError] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()

  const update = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  const getPasswordStrength = (password) => {
    let strength = 0
    if (password.length >= 8) strength++
    if (/[A-Z]/.test(password)) strength++
    if (/[a-z]/.test(password)) strength++
    if (/[0-9]/.test(password)) strength++
    if (/[^A-Za-z0-9]/.test(password)) strength++
    return strength
  }

  const strengthLabels = [
    'Very Weak', 'Weak', 'Fair', 'Good', 'Strong', 'Very Strong',
  ]

  const strengthClasses = [
    'very-weak', 'weak', 'fair', 'good', 'strong', 'very-strong',
  ]

  const strength = getPasswordStrength(form.password)

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')

    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    if (strength < 3) {
      setError(
        'Password is too weak. Use at least 8 characters with uppercase, lowercase, and numbers.'
      )
      return
    }

    const payload = {
      role: 'Student',
      username: form.username || undefined,
      first_name: form.first_name,
      last_name: form.last_name,
      email: form.email,
      gender: form.gender,
      password: form.password,
      dept: form.dept,
      cgpa: Number(form.cgpa),
      year_of_study: Number(form.year_of_study),
    }

    setLoading(true)

    try {
      await api.post('/auth/register', payload)
      navigate('/login', { replace: true })
    } catch (err) {
      setError(err.response?.data?.detail || 'Registration failed.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login-page register-page">

      <section className="login-artwork">
        <div className="login-artwork-content">
          <SimsLogo light />

          <div className="login-hero">
            <div className="login-platform-tag">
              <span>✦</span>
              University Internship Platform
            </div>

            <h1>
              Start your internship journey with SIMS.
            </h1>

            <p>
              Create your student account and manage your internship
              applications, faculty approvals, and academic progress
              through one centralized platform.
            </p>

            <div className="login-highlights">
              <div className="login-highlight">
                <strong>Apply</strong>
                <span>Find Opportunities</span>
              </div>

              <div className="login-highlight">
                <strong>Track</strong>
                <span>Application Status</span>
              </div>

              <div className="login-highlight">
                <strong>Manage</strong>
                <span>Approvals</span>
              </div>
            </div>
          </div>

          <div className="login-footer">
            © 2026 SIMS • Academic Internship Operating System
          </div>
        </div>
      </section>

      <section className="login-form-section register-form-section">
        <div className="login-card register-card">

          <div className="login-mobile-logo">
            <SimsLogo />
          </div>

          <div className="login-tabs">
            <Link to="/login" className="login-tab">
              Sign In
            </Link>
            <div className="login-tab active">
              Register
            </div>
          </div>

          <div className="login-heading">
            <h2>Create account</h2>
            <p>
              Enter your details to create your student internship account.
            </p>
          </div>

          {error && <div className="login-error">{error}</div>}

          <form onSubmit={handleSubmit} className="register-form">

            <div className="register-fields-grid">

              <div className="login-field">
                <label htmlFor="first_name">First Name</label>
                <input
                  id="first_name"
                  value={form.first_name}
                  onChange={(e) => update('first_name', e.target.value)}
                  placeholder="First name"
                  required
                />
              </div>

              <div className="login-field">
                <label htmlFor="last_name">Last Name</label>
                <input
                  id="last_name"
                  value={form.last_name}
                  onChange={(e) => update('last_name', e.target.value)}
                  placeholder="Last name"
                  required
                />
              </div>

            </div>

            <div className="login-field">
              <label htmlFor="email">University Email</label>
              <input
                id="email"
                type="email"
                value={form.email}
                onChange={(e) => update('email', e.target.value)}
                placeholder="Enter your email"
                autoComplete="email"
                required
              />
            </div>

            <div className="login-field">
              <label htmlFor="username">Username (Optional)</label>
              <input
                id="username"
                value={form.username}
                onChange={(e) => update('username', e.target.value)}
                placeholder="Leave blank to use email"
                autoComplete="username"
              />
            </div>

            <div className="register-fields-grid">

              <div className="login-field">
                <label htmlFor="gender">Gender</label>
                <select
                  id="gender"
                  value={form.gender}
                  onChange={(e) => update('gender', e.target.value)}
                >
                  <option>Male</option>
                  <option>Female</option>
                  <option>Other</option>
                </select>
              </div>

              <div className="login-field">
                <label htmlFor="dept">Department</label>
                <input
                  id="dept"
                  value={form.dept}
                  onChange={(e) => update('dept', e.target.value)}
                  placeholder="e.g. CSE"
                  required
                />
              </div>

              <div className="login-field">
                <label htmlFor="cgpa">CGPA</label>
                <input
                  id="cgpa"
                  type="number"
                  min="0"
                  max="10"
                  step="0.01"
                  value={form.cgpa}
                  onChange={(e) => update('cgpa', e.target.value)}
                  placeholder="Enter CGPA"
                  required
                />
              </div>

              <div className="login-field">
                <label htmlFor="year_of_study">Year of Study</label>
                <input
                  id="year_of_study"
                  type="number"
                  min="1"
                  max="6"
                  value={form.year_of_study}
                  onChange={(e) => update('year_of_study', e.target.value)}
                  placeholder="e.g. 3"
                  required
                />
              </div>

            </div>

            <div className="login-field">
              <label htmlFor="register-password">Password</label>

              <div className="login-password-wrapper">
                <input
                  id="register-password"
                  type={showPassword ? 'text' : 'password'}
                  value={form.password}
                  onChange={(e) => update('password', e.target.value)}
                  placeholder="Create a password"
                  autoComplete="new-password"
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

              <div className="register-strength">
                <div className="register-strength-heading">
                  <span>Password strength</span>
                  <strong>
                    {form.password ? strengthLabels[strength] : 'Not entered'}
                  </strong>
                </div>

                <div className="register-strength-track">
                  <div
                    className={`register-strength-fill strength-${strengthClasses[strength]}`}
                    style={{ width: `${(strength / 5) * 100}%` }}
                  />
                </div>

                <div className="register-password-rules">
                  {[
                    [form.password.length >= 8, '8+ characters'],
                    [/[A-Z]/.test(form.password), 'Uppercase'],
                    [/[a-z]/.test(form.password), 'Lowercase'],
                    [/[0-9]/.test(form.password), 'Number'],
                    [/[^A-Za-z0-9]/.test(form.password), 'Special character'],
                  ].map(([met, label]) => (
                    <span key={label} className={met ? 'met' : ''}>
                      {met ? '✓' : '○'} {label}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="login-field">
              <label htmlFor="confirm-password">Confirm Password</label>

              <div className="login-password-wrapper">
                <input
                  id="confirm-password"
                  type={showConfirmPassword ? 'text' : 'password'}
                  value={form.confirmPassword}
                  onChange={(e) => update('confirmPassword', e.target.value)}
                  placeholder="Re-enter your password"
                  autoComplete="new-password"
                  required
                />

                <button
                  type="button"
                  className="login-password-toggle"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                >
                  {showConfirmPassword ? '◉' : '◎'}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="login-submit"
              disabled={loading}
            >
              {loading ? 'Creating account...' : 'Create Student Account'}
              {!loading && <span>→</span>}
            </button>

          </form>

          <div className="login-bottom">
            <span>Already registered?</span>
            <Link to="/login">Sign in here</Link>
          </div>

          <div className="login-security-note">
            <span>🔒</span>
            Secure student registration
          </div>

        </div>
      </section>
    </div>
  )
}

