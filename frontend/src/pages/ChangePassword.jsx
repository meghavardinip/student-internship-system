
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../api'

const PasswordToggleIcon = ({ visible }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    width="18"
    height="18"
    aria-hidden="true"
  >
    <path
      d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12z"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    />
    {visible ? (
      <circle cx="12" cy="12" r="3" fill="currentColor" />
    ) : (
      <line x1="2" y1="2" x2="22" y2="22" stroke="currentColor" strokeWidth="2" />
    )}
  </svg>
)

export default function ChangePassword() {
  const [form, setForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  })

  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const [showCurrent, setShowCurrent] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)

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

  const strength = getPasswordStrength(form.newPassword)

  const handleSubmit = async (event) => {
    event.preventDefault()
    setMessage('')
    setError('')

    if (form.newPassword !== form.confirmPassword) {
      setError('New passwords do not match.')
      return
    }

    if (form.currentPassword === form.newPassword) {
      setError('Your new password must be different from your current password.')
      return
    }

    if (strength < 3) {
      setError(
        'New password is too weak. Use at least 8 characters with uppercase, lowercase, and numbers.'
      )
      return
    }

    setLoading(true)

    try {
      await api.post('/auth/change-password', {
        current_password: form.currentPassword,
        new_password: form.newPassword,
      })

      setMessage('Password changed successfully.')

      setForm({
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      })
    } catch (err) {
      setError(
        err.response?.data?.detail || 'Password change failed.'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="page-shell change-password-page">

      <div className="change-password-header">
        <div>
          <span className="change-password-eyebrow">
            ACCOUNT SETTINGS
          </span>
          <h1>Change Password</h1>
          <p>
            Keep your account secure by regularly updating your password.
          </p>
        </div>
      </div>

      <div className="change-password-layout">

        <div className="change-password-card">

          <div className="change-password-card-heading">
            <div className="change-password-icon">
              <svg
                width="25"
                height="25"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
              >
                <rect x="4" y="10" width="16" height="11" rx="2" />
                <path d="M8 10V7a4 4 0 0 1 8 0v3" />
                <circle cx="12" cy="15" r="1.5" />
              </svg>
            </div>

            <div>
              <h2>Update your password</h2>
              <p>Enter your current password and choose a new one.</p>
            </div>
          </div>

          {message && (
            <div className="change-password-message success">
              ✓ {message}
            </div>
          )}

          {error && (
            <div className="change-password-message error">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="change-password-form">

            <div className="login-field">
              <label htmlFor="current-password">
                Current Password
              </label>

              <div className="login-password-wrapper">
                <input
                  id="current-password"
                  type={showCurrent ? 'text' : 'password'}
                  value={form.currentPassword}
                  onChange={(e) => update('currentPassword', e.target.value)}
                  placeholder="Enter current password"
                  autoComplete="current-password"
                  required
                />

                <button
                  type="button"
                  className="login-password-toggle"
                  onClick={() => setShowCurrent((prev) => !prev)}
                  aria-label={showCurrent ? 'Hide password' : 'Show password'}
                >
                  <PasswordToggleIcon visible={showCurrent} />
                </button>
              </div>
            </div>

            <div className="login-field">
              <label htmlFor="new-password">
                New Password
              </label>

              <div className="login-password-wrapper">
                <input
                  id="new-password"
                  type={showNew ? 'text' : 'password'}
                  value={form.newPassword}
                  onChange={(e) => update('newPassword', e.target.value)}
                  placeholder="Enter new password"
                  autoComplete="new-password"
                  required
                />

                <button
                  type="button"
                  className="login-password-toggle"
                  onClick={() => setShowNew((prev) => !prev)}
                  aria-label={showNew ? 'Hide password' : 'Show password'}
                >
                  <PasswordToggleIcon visible={showNew} />
                </button>
              </div>

              <div className="register-strength">
                <div className="register-strength-heading">
                  <span>Password strength</span>
                  <strong>
                    {form.newPassword
                      ? strengthLabels[strength]
                      : 'Not entered'}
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
                    [form.newPassword.length >= 8, '8+ characters'],
                    [/[A-Z]/.test(form.newPassword), 'Uppercase'],
                    [/[a-z]/.test(form.newPassword), 'Lowercase'],
                    [/[0-9]/.test(form.newPassword), 'Number'],
                    [/[^A-Za-z0-9]/.test(form.newPassword), 'Special character'],
                  ].map(([met, label]) => (
                    <span key={label} className={met ? 'met' : ''}>
                      {met ? '✓' : '○'} {label}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="login-field">
              <label htmlFor="confirm-new-password">
                Confirm New Password
              </label>

              <div className="login-password-wrapper">
                <input
                  id="confirm-new-password"
                  type={showConfirm ? 'text' : 'password'}
                  value={form.confirmPassword}
                  onChange={(e) => update('confirmPassword', e.target.value)}
                  placeholder="Re-enter new password"
                  autoComplete="new-password"
                  required
                />

                <button
                  type="button"
                  className="login-password-toggle"
                  onClick={() => setShowConfirm((prev) => !prev)}
                  aria-label={showConfirm ? 'Hide password' : 'Show password'}
                >
                  <PasswordToggleIcon visible={showConfirm} />
                </button>
              </div>
            </div>

            <div className="change-password-actions">
              <button
                type="button"
                className="change-password-cancel"
                onClick={() => navigate(-1)}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="change-password-submit"
                disabled={loading}
              >
                {loading ? 'Updating...' : 'Update Password'}
                {!loading && <span>→</span>}
              </button>
            </div>

          </form>
        </div>

        <div className="change-password-tips">
          <div className="change-password-tips-icon">✦</div>
          <h3>Password security tips</h3>
          <p>Follow these practices to keep your account protected.</p>

          <div className="change-password-tip">
            <span>✓</span>
            Use at least 8 characters.
          </div>

          <div className="change-password-tip">
            <span>✓</span>
            Combine uppercase and lowercase letters.
          </div>

          <div className="change-password-tip">
            <span>✓</span>
            Include numbers and special characters.
          </div>

          <div className="change-password-tip">
            <span>✓</span>
            Avoid reusing old passwords.
          </div>
        </div>

      </div>
    </div>
  )
}
