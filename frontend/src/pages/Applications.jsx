
import { useContext, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../api'
import { AuthContext } from '../AuthContext'

const statusOptions = [
  'All',
  'Submitted',
  'Under Review',
  'Approved',
  'Rejected',
  'Withdrawn',
]

const getStatusClass = (status) =>
  `status-pill ${status?.toLowerCase().replace(/\s+/g, '-')}`

const formatDate = (value) => {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString()
}

export default function Applications() {
  const { user } = useContext(AuthContext)

  const [applications, setApplications] = useState([])
  const [filter, setFilter] = useState('All')
  const [selected, setSelected] = useState(null)
  const [internshipId, setInternshipId] = useState('')
  const [message, setMessage] = useState({ message: '', type: '' })
  const [loading, setLoading] = useState(true)
  const [detailLoading, setDetailLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const isStudent = user?.role === 'Student'
  const isAdmin = user?.role === 'Admin'
  const isFaculty = user?.role === 'Faculty'

  const loadApplications = async () => {
    if (!user) return

    setLoading(true)
    setMessage({ message: '', type: '' })

    try {
      let endpoint = '/applications'

      if (isStudent && user.student_id) {
        endpoint = `/applications/student/${user.student_id}`
      } else if (isAdmin && filter !== 'All') {
        endpoint = `/applications/status/${encodeURIComponent(filter)}`
      }

      const response = await api.get(endpoint)
      setApplications(response.data.data || [])
    } catch (error) {
      setMessage({
        type: 'error',
        message:
          error.response?.data?.detail ||
          'Unable to load applications.',
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (user && !isFaculty) {
      loadApplications()
    } else {
      setLoading(false)
    }
  }, [user, filter])

  const createApplication = async (event) => {
    event.preventDefault()

    if (!internshipId.trim() || Number(internshipId) <= 0) {
      setMessage({
        type: 'error',
        message: 'Please enter a valid internship ID.',
      })
      return
    }

    setSubmitting(true)

    try {
      await api.post('/apply', {
        internship_id: Number(internshipId),
      })

      setMessage({
        type: 'success',
        message: 'Your application has been submitted successfully.',
      })

      setInternshipId('')
      await loadApplications()
    } catch (error) {
      setMessage({
        type: 'error',
        message:
          error.response?.data?.detail ||
          'Unable to submit your application.',
      })
    } finally {
      setSubmitting(false)
    }
  }

  const updateStatus = async (applicationId, newStatus) => {
    if (!newStatus) return

    try {
      await api.put('/update', {
        application_id: applicationId,
        status: newStatus,
      })

      setMessage({
        type: 'success',
        message: 'Application status updated successfully.',
      })

      await loadApplications()
    } catch (error) {
      setMessage({
        type: 'error',
        message:
          error.response?.data?.detail ||
          'Unable to update application status.',
      })
    }
  }

  const deleteApplication = async (id) => {
    if (!window.confirm(`Delete application #${id}? This action cannot be undone.`)) {
      return
    }

    try {
      await api.delete(`/delete/${id}`)

      setMessage({
        type: 'success',
        message: 'Application deleted successfully.',
      })

      if (selected?.application_id === id) {
        setSelected(null)
      }

      await loadApplications()
    } catch (error) {
      setMessage({
        type: 'error',
        message:
          error.response?.data?.detail ||
          'Unable to delete application.',
      })
    }
  }

  const loadDetail = async (id) => {
    setDetailLoading(true)
    setSelected(null)

    try {
      const response = await api.get(`/applications/${id}/detail`)
      setSelected(response.data)
    } catch (error) {
      setMessage({
        type: 'error',
        message:
          error.response?.data?.detail ||
          'Unable to load application details.',
      })
    } finally {
      setDetailLoading(false)
    }
  }

  return (
    <div className="page-shell applications-page">

      <div className="applications-intro">
        <div>
          <h2>Applications</h2>
          <p>
            {isStudent
              ? 'Submit internship applications and track their progress.'
              : isAdmin
                ? 'Monitor, manage, and review internship applications.'
                : 'View application information associated with your approval assignments.'}
          </p>
        </div>

        <div className="applications-total">
          <span>Total Records</span>
          <strong>{applications.length}</strong>
        </div>
      </div>

      {message.message && (
        <div className={`applications-alert ${message.type}`}>
          <span>{message.type === 'success' ? '✓' : '!'}</span>
          {message.message}
          <button
            onClick={() => setMessage({ message: '', type: '' })}
            aria-label="Dismiss notification"
          >
            ×
          </button>
        </div>
      )}

      {isFaculty ? (
        <section className="applications-panel faculty-applications-notice">
          <div className="applications-notice-icon">✓</div>
          <div>
            <h3>Review assigned applications</h3>
            <p>
              Your assigned applications are available in the Approvals
              section. Open it to review application details and submit
              your decisions.
            </p>
            <Link to="/approvals" className="applications-primary-button">
              Go to Approvals →
            </Link>
          </div>
        </section>
      ) : (
        <>
          {isStudent && (
            <section className="applications-panel application-form-panel">
              <div className="applications-panel-heading">
                <div>
                  <h3>Submit a New Application</h3>
                  <p>Enter the internship ID to apply for an opportunity.</p>
                </div>
                <span className="application-heading-icon">＋</span>
              </div>

              <form
                className="application-form"
                onSubmit={createApplication}
              >
                <div className="application-form-field">
                  <label>Student</label>
                  <input
                    value={`${user?.first_name || ''} ${user?.last_name || ''}`}
                    disabled
                  />
                  <span>Your account is automatically identified.</span>
                </div>

                <div className="application-form-field">
                  <label htmlFor="internship-id">Internship ID</label>
                  <input
                    id="internship-id"
                    type="number"
                    min="1"
                    value={internshipId}
                    onChange={(event) => setInternshipId(event.target.value)}
                    placeholder="Enter internship ID"
                    required
                  />
                  <span>Enter the ID of the internship you want to apply for.</span>
                </div>

                <button
                  type="submit"
                  className="applications-primary-button"
                  disabled={submitting}
                >
                  {submitting ? 'Submitting...' : 'Submit Application →'}
                </button>
              </form>
            </section>
          )}

          <section className="applications-panel records-panel">
            <div className="applications-panel-heading records-heading">
              <div>
                <h3>Application Records</h3>
                <p>
                  {isAdmin
                    ? 'View and manage all student internship applications.'
                    : 'A list of internship applications submitted by you.'}
                </p>
              </div>

              {isAdmin && (
                <div className="application-filter">
                  <label htmlFor="application-status-filter">
                    Filter by status
                  </label>
                  <select
                    id="application-status-filter"
                    value={filter}
                    onChange={(event) => setFilter(event.target.value)}
                  >
                    {statusOptions.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="applications-table-wrap">
              {loading ? (
                <div className="applications-empty">
                  <div className="loading-spinner" />
                  <p>Loading application records...</p>
                </div>
              ) : (
                <table className="applications-table">
                  <thead>
                    <tr>
                      <th>Application ID</th>
                      <th>Student ID</th>
                      <th>Internship ID</th>
                      <th>Applied Date</th>
                      <th>Status</th>
                      <th>Details</th>
                      {isAdmin && <th>Actions</th>}
                    </tr>
                  </thead>

                  <tbody>
                    {applications.map((row) => (
                      <tr key={row.application_id}>
                        <td className="application-id-cell">
                          #{row.application_id}
                        </td>

                        <td>{row.student_id}</td>
                        <td>{row.internship_id}</td>
                        <td>{formatDate(row.applied_date)}</td>

                        <td>
                          <span className={getStatusClass(row.status)}>
                            {row.status}
                          </span>
                        </td>

                        <td>
                          <button
                            className="application-view-button"
                            onClick={() => loadDetail(row.application_id)}
                          >
                            View details
                          </button>
                        </td>

                        {isAdmin && (
                          <td>
                            <div className="application-actions">
                              <select
                                aria-label={`Change status for application ${row.application_id}`}
                                defaultValue=""
                                onChange={(event) => {
                                  updateStatus(
                                    row.application_id,
                                    event.target.value
                                  )
                                  event.target.value = ''
                                }}
                              >
                                <option value="" disabled>
                                  Update status
                                </option>
                                {statusOptions.slice(1).map((option) => (
                                  <option key={option} value={option}>
                                    {option}
                                  </option>
                                ))}
                              </select>

                              <button
                                className="application-delete-button"
                                onClick={() =>
                                  deleteApplication(row.application_id)
                                }
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    ))}

                    {!applications.length && (
                      <tr>
                        <td
                          colSpan={isAdmin ? 7 : 6}
                          className="applications-empty"
                        >
                          <span className="empty-icon">▤</span>
                          <strong>No applications found</strong>
                          <p>
                            {isStudent
                              ? 'Your submitted applications will appear here.'
                              : 'There are no applications matching this filter.'}
                          </p>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              )}
            </div>
          </section>
        </>
      )}

      {detailLoading && (
        <section className="applications-panel applications-empty">
          <div className="loading-spinner" />
          <p>Loading application details...</p>
        </section>
      )}

      {selected && (
        <section className="applications-panel application-detail-panel">
          <div className="applications-panel-heading">
            <div>
              <h3>Application Details</h3>
              <p>
                Complete information for application #{selected.application_id}.
              </p>
            </div>

            <button
              className="application-close-button"
              onClick={() => setSelected(null)}
            >
              ×
            </button>
          </div>

          <div className="application-detail-grid">
            {Object.entries(selected).map(([key, value]) => (
              <div className="application-detail-item" key={key}>
                <span>{key.replace(/_/g, ' ')}</span>
                <strong>
                  {value === null || value === undefined
                    ? '—'
                    : String(value)}
                </strong>
              </div>
            ))}
          </div>
        </section>
      )}

    </div>
  )
}

