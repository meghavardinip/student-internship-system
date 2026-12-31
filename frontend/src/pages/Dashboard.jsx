
import { useContext, useEffect, useState } from 'react'
import api from '../api'
import { AuthContext } from '../AuthContext'

const statCards = [
  { key: 'total_students', label: 'Students', icon: '♙', color: 'purple' },
  { key: 'total_internships', label: 'Internships', icon: '▣', color: 'blue' },
  { key: 'total_applications', label: 'Applications', icon: '▤', color: 'pink' },
  { key: 'total_approvals', label: 'Approvals', icon: '✓', color: 'green' },
]

const operationClass = (operation) => {
  switch (operation) {
    case 'INSERT':
      return 'audit-operation insert'
    case 'UPDATE':
      return 'audit-operation update'
    case 'DELETE':
      return 'audit-operation delete'
    default:
      return 'audit-operation'
  }
}

const statusClass = (status) =>
  `status-pill ${status?.toLowerCase().replace(/\s+/g, '-')}`

const formatDate = (value) => {
  if (!value) return '—'

  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString()
}

export default function Dashboard() {
  const { user } = useContext(AuthContext)

  const [stats, setStats] = useState(null)
  const [audit, setAudit] = useState([])
  const [count, setCount] = useState(0)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user) return

    let active = true

    const loadDashboard = async () => {
      setLoading(true)
      setError('')

      try {
        if (user.role === 'Admin') {
          const [statsResponse, auditResponse] = await Promise.all([
            api.get('/dashboard/stats'),
            api.get('/audit-log'),
          ])

          if (!active) return

          setStats(statsResponse.data)
          setAudit(auditResponse.data.data || [])
        } else if (user.role === 'Student') {
          const response = await api.get(
            `/applications/student/${user.student_id}`
          )

          if (!active) return
          setCount(response.data.count || 0)
        } else if (user.role === 'Faculty') {
          const response = await api.get(
            `/approvals/faculty/${user.faculty_id}`
          )

          if (!active) return
          setCount(response.data.count || 0)
        }
      } catch {
        if (active) {
          setError('Unable to load dashboard information. Please try again.')
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    loadDashboard()

    return () => {
      active = false
    }
  }, [user])

  const isAdmin = user?.role === 'Admin'
  const isStudent = user?.role === 'Student'

  const headline = isAdmin
    ? 'Admin Dashboard'
    : `${user?.role} Dashboard`

  const description = isAdmin
    ? 'Central monitoring for system activity and audit history.'
    : isStudent
      ? 'Track your internship applications and their progress.'
      : 'Manage and review your assigned internship approvals.'

  return (
    <div className="page-shell dashboard-page">
      <div className="dashboard-intro">
        <div>
          <h2>{headline}</h2>
          <p>{description}</p>
        </div>
        <span className="dashboard-role-tag">{user?.role} Workspace</span>
      </div>

      {error && <div className="dashboard-error">{error}</div>}

      {loading ? (
        <div className="dashboard-loading">
          <div className="loading-spinner" />
          <p>Loading dashboard...</p>
        </div>
      ) : isAdmin ? (
        <>
          <div className="dashboard-stats">
            {statCards.map((item) => (
              <div className="dashboard-stat-card" key={item.key}>
                <div className="stat-card-top">
                  <span className="stat-label">{item.label}</span>
                  <span className={`stat-icon ${item.color}`}>
                    {item.icon}
                  </span>
                </div>

                <div className="stat-number">
                  {stats?.[item.key] ?? 0}
                </div>

                <div className="stat-caption">
                  Total registered {item.label.toLowerCase()}
                </div>
              </div>
            ))}
          </div>

          <section className="dashboard-panel status-panel">
            <div className="panel-heading">
              <div>
                <h3>Application Status Breakdown</h3>
                <p>Overview of application progress across the system.</p>
              </div>
              <span className="panel-heading-icon">◫</span>
            </div>

            <div className="dashboard-table-wrap">
              <table className="dashboard-table">
                <thead>
                  <tr>
                    <th>Status</th>
                    <th>Count</th>
                    <th>Distribution</th>
                  </tr>
                </thead>

                <tbody>
                  {(stats?.status_counts || []).map((item) => {
                    const total = (stats?.status_counts || []).reduce(
                      (sum, current) => sum + Number(current.count || 0),
                      0
                    )

                    const percentage = total
                      ? (Number(item.count || 0) / total) * 100
                      : 0

                    return (
                      <tr key={item.status}>
                        <td>
                          <span className={statusClass(item.status)}>
                            {item.status}
                          </span>
                        </td>
                        <td className="table-count">{item.count}</td>
                        <td>
                          <div className="status-progress">
                            <div
                              className={`status-progress-fill ${item.status?.toLowerCase().replace(/\s+/g, '-')}`}
                              style={{ width: `${percentage}%` }}
                            />
                          </div>
                        </td>
                      </tr>
                    )
                  })}

                  {!stats?.status_counts?.length && (
                    <tr>
                      <td colSpan="3" className="dashboard-empty">
                        No application status records found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="dashboard-panel audit-panel">
            <div className="panel-heading">
              <div>
                <h3>Audit Log</h3>
                <p>Recent changes and activities recorded in the system.</p>
              </div>
              <span className="audit-count">{audit.length} Records</span>
            </div>

            <div className="dashboard-table-wrap">
              <table className="dashboard-table audit-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Table</th>
                    <th>Operation</th>
                    <th>Record</th>
                    <th>By</th>
                    <th>Date</th>
                    <th>Old Values</th>
                    <th>New Values</th>
                  </tr>
                </thead>

                <tbody>
                  {audit.map((row) => (
                    <tr key={row.audit_id}>
                      <td className="audit-id">{row.audit_id}</td>
                      <td className="audit-table-name">{row.table_name}</td>
                      <td>
                        <span className={operationClass(row.operation)}>
                          {row.operation}
                        </span>
                      </td>
                      <td>{row.record_id}</td>
                      <td>{row.changed_by}</td>
                      <td className="audit-date">
                        {formatDate(row.changed_at)}
                      </td>
                      <td className="audit-value">{row.old_values || '—'}</td>
                      <td className="audit-value">{row.new_values || '—'}</td>
                    </tr>
                  ))}

                  {!audit.length && (
                    <tr>
                      <td colSpan="8" className="dashboard-empty">
                        No audit records available.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : (
        <div className="dashboard-personal-card">
          <div className="personal-card-icon">
            {isStudent ? '▤' : '✓'}
          </div>

          <div>
            <span className="personal-card-label">
              {isStudent ? 'YOUR APPLICATIONS' : 'YOUR ASSIGNED APPROVALS'}
            </span>

            <div className="personal-card-number">{count}</div>

            <p>
              {isStudent
                ? 'Applications submitted from your account.'
                : 'Approval assignments associated with your account.'}
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
