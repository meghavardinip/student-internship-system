
import { useContext, useState } from 'react'
import api from '../api'
import { AuthContext } from '../AuthContext'

const remarkTypes = [
  'General',
  'Correction',
  'Query',
  'Clarification',
  'Final',
]

const formatDate = (value) => {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString()
}

const remarkTypeClass = (type) =>
  `remark-type-pill ${type?.toLowerCase()}`

export default function Remarks() {
  const { user } = useContext(AuthContext)

  const isAdmin = user?.role === 'Admin'
  const isFaculty = user?.role === 'Faculty'

  const [keys, setKeys] = useState({
    application_id: '',
    faculty_id: '',
    revision_no: '',
  })

  const [remarks, setRemarks] = useState([])

  const [form, setForm] = useState({
    application_id: '',
    revision_no: '',
    remark_type: 'General',
    remark_text: '',
    remark_date: '',
  })

  const [message, setMessage] = useState({ text: '', type: '' })
  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const notify = (text, type = 'success') => {
    setMessage({ text, type })
  }

  const loadRemarks = async (lookup = keys) => {
    if (
      !lookup.application_id ||
      !lookup.revision_no ||
      (isAdmin && !lookup.faculty_id)
    ) {
      notify(
        isAdmin
          ? 'Enter Application ID, Faculty ID, and Revision Number.'
          : 'Enter Application ID and Revision Number.',
        'error'
      )
      return
    }

    setLoading(true)

    try {
      const response = await api.get(
        `/remarks/${lookup.application_id}/${isAdmin ? lookup.faculty_id : user.faculty_id}/${lookup.revision_no}`
      )

      setRemarks(response.data.data || [])
      setKeys(lookup)
      setMessage({ text: '', type: '' })
    } catch (error) {
      setRemarks([])
      notify(
        error.response?.data?.detail || 'Unable to load remarks.',
        'error'
      )
    } finally {
      setLoading(false)
    }
  }

  const createRemark = async (event) => {
    event.preventDefault()

    if (!form.application_id || !form.revision_no || !form.remark_text.trim()) {
      notify('Complete the application, revision, and remark fields.', 'error')
      return
    }

    setSubmitting(true)

    try {
      await api.post('/remarks', {
        application_id: Number(form.application_id),
        revision_no: Number(form.revision_no),
        remark_type: form.remark_type,
        remark_text: form.remark_text.trim(),
        remark_date: form.remark_date || null,
      })

      notify('Remark added successfully.')

      const lookup = {
        application_id: form.application_id,
        faculty_id: user.faculty_id,
        revision_no: form.revision_no,
      }

      setForm({
        application_id: '',
        revision_no: '',
        remark_type: 'General',
        remark_text: '',
        remark_date: '',
      })

      await loadRemarks(lookup)
    } catch (error) {
      notify(
        error.response?.data?.detail || 'Unable to create remark.',
        'error'
      )
    } finally {
      setSubmitting(false)
    }
  }

  const deleteRemark = async (id) => {
    if (!window.confirm(`Delete remark #${id}?`)) return

    try {
      await api.delete(`/remarks/${id}`)
      notify('Remark deleted successfully.')
      await loadRemarks()
    } catch (error) {
      notify(
        error.response?.data?.detail || 'Unable to delete remark.',
        'error'
      )
    }
  }

  if (!isAdmin && !isFaculty) {
    return (
      <div className="page-shell remarks-page">
        <div className="remarks-intro">
          <div>
            <h2>Remarks & Feedback</h2>
            <p>Review comments and feedback related to internship applications.</p>
          </div>
        </div>

        <section className="remarks-panel remarks-access-notice">
          <span className="remarks-notice-icon">ⓘ</span>
          <div>
            <h3>Remarks are not directly available</h3>
            <p>
              Your current account does not have permission to access
              faculty remarks. You can check your application progress
              from the Applications section.
            </p>
          </div>
        </section>
      </div>
    )
  }

  return (
    <div className="page-shell remarks-page">

      <div className="remarks-intro">
        <div>
          <h2>Remarks & Feedback</h2>
          <p>
            {isAdmin
              ? 'Review and manage remarks submitted during application evaluation.'
              : 'Add feedback, request corrections, and record review comments.'}
          </p>
        </div>

        <div className="remarks-total">
          <span>Loaded Remarks</span>
          <strong>{remarks.length}</strong>
        </div>
      </div>

      {message.text && (
        <div className={`remarks-alert ${message.type}`}>
          <span>{message.type === 'success' ? '✓' : '!'}</span>
          {message.text}
          <button onClick={() => setMessage({ text: '', type: '' })}>
            ×
          </button>
        </div>
      )}

      <section className="remarks-panel">
        <div className="remarks-panel-heading">
          <div>
            <h3>Find Remarks</h3>
            <p>Retrieve remarks linked to a specific application revision.</p>
          </div>
          <span className="remarks-heading-icon">⌕</span>
        </div>

        <form
          className="remarks-search-form"
          onSubmit={(event) => {
            event.preventDefault()
            loadRemarks()
          }}
        >
          <div className="remarks-field">
            <label htmlFor="remarks-app-id">Application ID</label>
            <input
              id="remarks-app-id"
              type="number"
              min="1"
              value={keys.application_id}
              onChange={(event) =>
                setKeys({ ...keys, application_id: event.target.value })
              }
              placeholder="Enter application ID"
              required
            />
          </div>

          {isAdmin && (
            <div className="remarks-field">
              <label htmlFor="remarks-faculty-id">Faculty ID</label>
              <input
                id="remarks-faculty-id"
                type="number"
                min="1"
                value={keys.faculty_id}
                onChange={(event) =>
                  setKeys({ ...keys, faculty_id: event.target.value })
                }
                placeholder="Enter faculty ID"
                required
              />
            </div>
          )}

          <div className="remarks-field">
            <label htmlFor="remarks-revision">Revision Number</label>
            <input
              id="remarks-revision"
              type="number"
              min="1"
              value={keys.revision_no}
              onChange={(event) =>
                setKeys({ ...keys, revision_no: event.target.value })
              }
              placeholder="Enter revision number"
              required
            />
          </div>

          <button
            type="submit"
            className="remarks-primary-button"
            disabled={loading}
          >
            {loading ? 'Loading...' : 'Search Remarks'}
          </button>
        </form>
      </section>

      {isFaculty && (
        <section className="remarks-panel">
          <div className="remarks-panel-heading">
            <div>
              <h3>Add a Remark</h3>
              <p>Submit a comment for one of your assigned approval revisions.</p>
            </div>
            <span className="remarks-heading-icon">＋</span>
          </div>

          <form className="remark-create-form" onSubmit={createRemark}>
            <div className="remarks-field">
              <label htmlFor="remark-application">Application ID</label>
              <input
                id="remark-application"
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

            <div className="remarks-field">
              <label htmlFor="remark-revision">Revision Number</label>
              <input
                id="remark-revision"
                type="number"
                min="1"
                value={form.revision_no}
                onChange={(event) =>
                  setForm({ ...form, revision_no: event.target.value })
                }
                placeholder="Enter revision number"
                required
              />
            </div>

            <div className="remarks-field">
              <label htmlFor="remark-type">Remark Type</label>
              <select
                id="remark-type"
                value={form.remark_type}
                onChange={(event) =>
                  setForm({ ...form, remark_type: event.target.value })
                }
              >
                {remarkTypes.map((type) => (
                  <option key={type} value={type}>{type}</option>
                ))}
              </select>
            </div>

            <div className="remarks-field">
              <label htmlFor="remark-date">Date</label>
              <input
                id="remark-date"
                type="date"
                value={form.remark_date}
                onChange={(event) =>
                  setForm({ ...form, remark_date: event.target.value })
                }
              />
            </div>

            <div className="remarks-field remarks-text-field">
              <label htmlFor="remark-text">Remark / Feedback</label>
              <textarea
                id="remark-text"
                value={form.remark_text}
                onChange={(event) =>
                  setForm({ ...form, remark_text: event.target.value })
                }
                placeholder="Write your feedback or review comment..."
                rows={4}
                required
              />
            </div>

            <button
              type="submit"
              className="remarks-primary-button"
              disabled={submitting}
            >
              {submitting ? 'Submitting...' : '+ Submit Remark'}
            </button>
          </form>
        </section>
      )}

      <section className="remarks-panel">
        <div className="remarks-panel-heading">
          <div>
            <h3>Remark Records</h3>
            <p>
              {remarks.length
                ? `Showing ${remarks.length} remarks for the selected revision.`
                : 'Search for an application revision to view its remarks.'}
            </p>
          </div>

          <span className="remarks-record-count">
            {remarks.length} Records
          </span>
        </div>

        <div className="remarks-table-wrap">
          {loading ? (
            <div className="remarks-empty">
              <div className="loading-spinner" />
              <p>Loading remarks...</p>
            </div>
          ) : (
            <table className="remarks-table">
              <thead>
                <tr>
                  <th>Remark ID</th>
                  <th>Type</th>
                  <th>Date</th>
                  <th>Remark / Feedback</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {remarks.map((row) => (
                  <tr key={row.remark_id}>
                    <td className="remark-id">#{row.remark_id}</td>
                    <td>
                      <span className={remarkTypeClass(row.remark_type)}>
                        {row.remark_type}
                      </span>
                    </td>
                    <td>{formatDate(row.remark_date)}</td>
                    <td className="remark-content">{row.remark_text}</td>
                    <td>
                      <button
                        className="remark-delete-button"
                        onClick={() => deleteRemark(row.remark_id)}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}

                {!remarks.length && (
                  <tr>
                    <td colSpan="5" className="remarks-empty">
                      <span className="remarks-empty-icon">☷</span>
                      <strong>No remarks to display</strong>
                      <p>
                        Search using an application ID and revision number
                        to view existing remarks.
                      </p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  )
}


