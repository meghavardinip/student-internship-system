
import { useContext, useEffect, useState } from 'react'
import api from '../api'
import { AuthContext } from '../AuthContext'

const decisionClass = (decision) =>
  `decision-pill ${decision?.toLowerCase()}`

const formatDate = (value) => {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString()
}

export default function Approvals() {
  const { user } = useContext(AuthContext)

  const [approvals, setApprovals] = useState([])
  const [history, setHistory] = useState([])
  const [form, setForm] = useState({
    application_id: '',
    faculty_id: '',
    revision_no: '',
    approval_date: '',
    decision: 'Pending',
  })

  const [selectedApp, setSelectedApp] = useState(null)
  const [message, setMessage] = useState({ text: '', type: '' })
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [historyLoading, setHistoryLoading] = useState(false)

  const isAdmin = user?.role === 'Admin'
  const isFaculty = user?.role === 'Faculty'

  const notify = (text, type = 'success') => {
    setMessage({ text, type })
  }

  const loadApprovals = async () => {
    if (!user) return

    setLoading(true)

    try {
      const endpoint =
        isFaculty && user.faculty_id
          ? `/approvals/faculty/${user.faculty_id}`
          : '/approvals'

      const response = await api.get(endpoint)
      setApprovals(response.data.data || [])
    } catch (error) {
      notify(
        error.response?.data?.detail || 'Unable to load approval records.',
        'error'
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (user) loadApprovals()
  }, [user])

  const submitApproval = async (event) => {
    event.preventDefault()

    if (!form.application_id || !form.faculty_id) {
      notify('Please enter both Application ID and Faculty ID.', 'error')
      return
    }

    setSubmitting(true)

    try {
      await api.post('/approvals', {
        application_id: Number(form.application_id),
        faculty_id: Number(form.faculty_id),
        revision_no: Number(form.revision_no || 1),
        approval_date: form.approval_date || null,
        decision: form.decision,
      })

      notify('Faculty assignment created successfully.')

      setForm({
        application_id: '',
        faculty_id: '',
        revision_no: '',
        approval_date: '',
        decision: 'Pending',
      })

      await loadApprovals()
    } catch (error) {
      notify(
        error.response?.data?.detail || 'Unable to create approval record.',
        'error'
      )
    } finally {
      setSubmitting(false)
    }
  }

  const updateDecision = async (row, decision) => {
    if (row.decision !== 'Pending') {
      notify('This approval has already been decided.', 'error')
      return
    }

    const confirmed = window.confirm(
      `Are you sure you want to ${decision.toLowerCase()} application #${row.application_id}?`
    )

    if (!confirmed) return

    try {
      await api.put(
        `/approvals/${row.application_id}/${row.faculty_id}/${row.revision_no}`,
        { decision }
      )

      notify(`Application ${decision.toLowerCase()} successfully.`)
      await loadApprovals()
    } catch (error) {
      notify(
        error.response?.data?.detail || 'Unable to update decision.',
        'error'
      )
    }
  }

  const viewHistory = async (applicationId) => {
    setHistoryLoading(true)
    setSelectedApp(applicationId)
    setHistory([])

    try {
      const response = await api.get(
        `/approvals/${applicationId}/history`
      )

      setHistory(response.data.data || [])
    } catch (error) {
      notify(
        error.response?.data?.detail || 'Unable to load approval history.',
        'error'
      )
    } finally {
      setHistoryLoading(false)
    }
  }

  const pendingCount = approvals.filter(
    (row) => row.decision === 'Pending'
  ).length

  const approvedCount = approvals.filter(
    (row) => row.decision === 'Approved'
  ).length

  const rejectedCount = approvals.filter(
    (row) => row.decision === 'Rejected'
  ).length

  return (
    <div className="page-shell approvals-page">

      <div className="approvals-intro">
        <div>
          <h2>Approval Management</h2>
          <p>
            {isAdmin
              ? 'Assign faculty members and monitor application review progress.'
              : 'Review your assigned applications and submit approval decisions.'}
          </p>
        </div>

        <div className="approvals-total">
          <span>Total Records</span>
          <strong>{approvals.length}</strong>
        </div>
      </div>

      {message.text && (
        <div className={`approvals-alert ${message.type}`}>
          <span>{message.type === 'success' ? '✓' : '!'}</span>
          {message.text}
          <button onClick={() => setMessage({ text: '', type: '' })}>
            ×
          </button>
        </div>
      )}

      <div className="approval-stats">
        <div className="approval-stat-card">
          <span className="approval-stat-icon purple">▤</span>
          <div>
            <span>Total Assignments</span>
            <strong>{approvals.length}</strong>
          </div>
        </div>

        <div className="approval-stat-card">
          <span className="approval-stat-icon orange">◷</span>
          <div>
            <span>Pending</span>
            <strong>{pendingCount}</strong>
          </div>
        </div>

        <div className="approval-stat-card">
          <span className="approval-stat-icon green">✓</span>
          <div>
            <span>Approved</span>
            <strong>{approvedCount}</strong>
          </div>
        </div>

        <div className="approval-stat-card">
          <span className="approval-stat-icon red">×</span>
          <div>
            <span>Rejected</span>
            <strong>{rejectedCount}</strong>
          </div>
        </div>
      </div>

      {isAdmin && (
        <section className="approvals-panel">
          <div className="approvals-panel-heading">
            <div>
              <h3>Assign Faculty to Application</h3>
              <p>Create a new approval assignment for an application.</p>
            </div>
            <span className="approval-heading-icon">＋</span>
          </div>

          <form className="approval-assignment-form" onSubmit={submitApproval}>
            <div className="approval-field">
              <label htmlFor="approval-application">Application ID</label>
              <input
                id="approval-application"
                type="number"
                min="1"
                value={form.application_id}
                onChange={(event) =>
                  setForm({ ...form, application_id: event.target.value })
                }
                placeholder="Enter application ID"
                required
              />
            </div>

            <div className="approval-field">
              <label htmlFor="approval-faculty">Faculty ID</label>
              <input
                id="approval-faculty"
                type="number"
                min="1"
                value={form.faculty_id}
                onChange={(event) =>
                  setForm({ ...form, faculty_id: event.target.value })
                }
                placeholder="Enter faculty ID"
                required
              />
            </div>

            <div className="approval-field">
              <label htmlFor="approval-date">Assignment Date</label>
              <input
                id="approval-date"
                type="date"
                value={form.approval_date}
                onChange={(event) =>
                  setForm({ ...form, approval_date: event.target.value })
                }
              />
            </div>

            <div className="approval-field">
              <label htmlFor="approval-decision">Initial Decision</label>
              <select
                id="approval-decision"
                value={form.decision}
                onChange={(event) =>
                  setForm({ ...form, decision: event.target.value })
                }
              >
                <option value="Pending">Pending</option>
                <option value="Approved">Approved</option>
                <option value="Rejected">Rejected</option>
              </select>
            </div>

            <button
              className="approval-primary-button"
              type="submit"
              disabled={submitting}
            >
              {submitting ? 'Creating...' : '+ Create Assignment'}
            </button>
          </form>
        </section>
      )}

      <section className="approvals-panel">
        <div className="approvals-panel-heading">
          <div>
            <h3>{isAdmin ? 'All Approval Records' : 'My Assigned Applications'}</h3>
            <p>
              {isAdmin
                ? 'Track faculty assignments and their decisions.'
                : 'Review applications assigned to your faculty account.'}
            </p>
          </div>

          <span className="approvals-record-count">
            {approvals.length} Records
          </span>
        </div>

        <div className="approvals-table-wrap">
          {loading ? (
            <div className="approvals-empty">
              <div className="loading-spinner" />
              <p>Loading approval records...</p>
            </div>
          ) : (
            <table className="approvals-table">
              <thead>
                <tr>
                  <th>Application ID</th>
                  <th>Faculty</th>
                  <th>Revision</th>
                  <th>Approval Date</th>
                  <th>Decision</th>
                  <th>History</th>
                  {isFaculty && <th>Review Action</th>}
                </tr>
              </thead>

              <tbody>
                {approvals.map((row) => (
                  <tr
                    key={`${row.application_id}-${row.faculty_id}-${row.revision_no}`}
                  >
                    <td className="approval-id">
                      #{row.application_id}
                    </td>

                    <td className="approval-faculty">
                      {row.faculty_name || `Faculty #${row.faculty_id}`}
                    </td>

                    <td>
                      <span className="revision-badge">
                        v{row.revision_no}
                      </span>
                    </td>

                    <td>{formatDate(row.approval_date)}</td>

                    <td>
                      <span className={decisionClass(row.decision)}>
                        {row.decision}
                      </span>
                    </td>

                    <td>
                      <button
                        className="approval-history-button"
                        onClick={() => viewHistory(row.application_id)}
                      >
                        View History
                      </button>
                    </td>

                    {isFaculty && (
                      <td>
                        {row.decision === 'Pending' ? (
                          <div className="approval-actions">
                            <button
                              className="approval-approve-button"
                              onClick={() => updateDecision(row, 'Approved')}
                            >
                              Approve
                            </button>

                            <button
                              className="approval-reject-button"
                              onClick={() => updateDecision(row, 'Rejected')}
                            >
                              Reject
                            </button>
                          </div>
                        ) : (
                          <span className="approval-completed">
                            Completed
                          </span>
                        )}
                      </td>
                    )}
                  </tr>
                ))}

                {!approvals.length && (
                  <tr>
                    <td
                      colSpan={isFaculty ? 7 : 6}
                      className="approvals-empty"
                    >
                      <span className="approval-empty-icon">✓</span>
                      <strong>No approval records found</strong>
                      <p>
                        {isFaculty
                          ? 'Applications assigned to you will appear here.'
                          : 'Create an assignment to begin the approval process.'}
                      </p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {selectedApp !== null && (
        <section className="approvals-panel approval-history-panel">
          <div className="approvals-panel-heading">
            <div>
              <h3>Revision History</h3>
              <p>
                Complete decision history for application #{selectedApp}.
              </p>
            </div>

            <button
              className="approval-close-button"
              onClick={() => {
                setSelectedApp(null)
                setHistory([])
              }}
            >
              ×
            </button>
          </div>

          {historyLoading ? (
            <div className="approvals-empty">
              <div className="loading-spinner" />
              <p>Loading revision history...</p>
            </div>
          ) : (
            <div className="approval-history-list">
              {history.map((row) => (
                <div
                  className="approval-history-item"
                  key={`${row.faculty_id}-${row.revision_no}`}
                >
                  <div className="history-revision">
                    v{row.revision_no}
                  </div>

                  <div className="history-details">
                    <strong>
                      {row.faculty_name || `Faculty #${row.faculty_id}`}
                    </strong>
                    <span>{formatDate(row.approval_date)}</span>
                  </div>

                  <span className={decisionClass(row.decision)}>
                    {row.decision}
                  </span>
                </div>
              ))}

              {!history.length && (
                <div className="approvals-empty">
                  No revision history found.
                </div>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  )
}

