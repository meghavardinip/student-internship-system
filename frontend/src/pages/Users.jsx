
import { useEffect, useMemo, useState } from 'react'
import api from '../api'

const defaultStudent = {
  first_name: '',
  last_name: '',
  email: '',
  gender: 'Male',
  dept: '',
  cgpa: '',
  year_of_study: '',
}

const defaultFaculty = {
  first_name: '',
  last_name: '',
  email: '',
  gender: 'Male',
  dept: '',
  designation: '',
}

const defaultAdmin = {
  first_name: '',
  last_name: '',
  email: '',
  gender: 'Male',
}

const tabs = [
  { id: 'all', label: 'All Users' },
  { id: 'students', label: 'Students' },
  { id: 'faculty', label: 'Faculty' },
  { id: 'admin', label: 'Administrators' },
]

const isActive = (value) =>
  value === true || value === 1 || value === '1' || value === 'Y' || value === 'YES'

export default function Users() {
  const [users, setUsers] = useState([])
  const [students, setStudents] = useState([])
  const [faculty, setFaculty] = useState([])
  const [admins, setAdmins] = useState([])

  const [tab, setTab] = useState('all')
  const [message, setMessage] = useState({ text: '', type: '' })
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [search, setSearch] = useState('')

  const [studentForm, setStudentForm] = useState(defaultStudent)
  const [facultyForm, setFacultyForm] = useState(defaultFaculty)
  const [adminForm, setAdminForm] = useState(defaultAdmin)

  const notify = (text, type = 'success') => {
    setMessage({ text, type })
  }

  const refresh = async () => {
    setLoading(true)

    try {
      const results = await Promise.all([
        api.get('/users'),
        api.get('/students'),
        api.get('/faculty'),
        api.get('/admin'),
      ])

      setUsers(results[0].data.data || [])
      setStudents(results[1].data.data || [])
      setFaculty(results[2].data.data || [])
      setAdmins(results[3].data.data || [])
    } catch (error) {
      notify(
        error.response?.data?.detail || 'Unable to load user records.',
        'error'
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    refresh()
  }, [])

  const toggleUser = async (userId) => {
    if (!window.confirm('Are you sure you want to change this account status?')) {
      return
    }

    try {
      await api.put(`/users/${userId}/toggle`)
      notify('Account status updated.')
      await refresh()
    } catch (error) {
      notify(
        error.response?.data?.detail || 'Unable to update account status.',
        'error'
      )
    }
  }

  const createStudent = async (event) => {
    event.preventDefault()

    setSubmitting(true)

    try {
      await api.post('/students', {
        ...studentForm,
        cgpa: Number(studentForm.cgpa),
        year_of_study: Number(studentForm.year_of_study),
      })

      notify('Student account created successfully.')
      setStudentForm(defaultStudent)
      await refresh()
    } catch (error) {
      notify(
        error.response?.data?.detail || 'Unable to create student account.',
        'error'
      )
    } finally {
      setSubmitting(false)
    }
  }

  const createFaculty = async (event) => {
    event.preventDefault()

    setSubmitting(true)

    try {
      await api.post('/faculty', facultyForm)
      notify('Faculty account created successfully.')
      setFacultyForm(defaultFaculty)
      await refresh()
    } catch (error) {
      notify(
        error.response?.data?.detail || 'Unable to create faculty account.',
        'error'
      )
    } finally {
      setSubmitting(false)
    }
  }

  const createAdmin = async (event) => {
    event.preventDefault()

    setSubmitting(true)

    try {
      await api.post('/admin', adminForm)
      notify('Administrator account created successfully.')
      setAdminForm(defaultAdmin)
      await refresh()
    } catch (error) {
      notify(
        error.response?.data?.detail || 'Unable to create administrator account.',
        'error'
      )
    } finally {
      setSubmitting(false)
    }
  }

  const filteredUsers = useMemo(() => {
    const term = search.trim().toLowerCase()

    if (!term) return users

    return users.filter((user) =>
      [
        user.user_id,
        user.first_name,
        user.last_name,
        user.email,
        user.role,
      ]
        .join(' ')
        .toLowerCase()
        .includes(term)
    )
  }, [users, search])

  const activeCount = users.filter((user) => isActive(user.is_active)).length
  const inactiveCount = users.length - activeCount

  const renderStatus = (value) => (
    <span className={`user-status ${isActive(value) ? 'active' : 'inactive'}`}>
      <span />
      {isActive(value) ? 'Active' : 'Inactive'}
    </span>
  )

  const renderField = (label, value, onChange, options = {}) => (
    <div className="users-field">
      <label>{label}</label>

      {options.select ? (
        <select value={value} onChange={(event) => onChange(event.target.value)} required>
          {options.select.map((option) => (
            <option key={option} value={option}>{option}</option>
          ))}
        </select>
      ) : (
        <input
          type={options.type || 'text'}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={options.placeholder || `Enter ${label.toLowerCase()}`}
          step={options.step}
          min={options.min}
          required={options.required !== false}
        />
      )}
    </div>
  )

  const renderStudentSection = () => (
    <>
      <section className="users-panel">
        <div className="users-panel-heading">
          <div>
            <h3>Add Student</h3>
            <p>Register a new student in the internship management system.</p>
          </div>
          <span className="users-heading-icon">＋</span>
        </div>

        <form className="users-form-grid" onSubmit={createStudent}>
          {renderField('First Name', studentForm.first_name, (value) =>
            setStudentForm({ ...studentForm, first_name: value })
          )}

          {renderField('Last Name', studentForm.last_name, (value) =>
            setStudentForm({ ...studentForm, last_name: value })
          )}

          {renderField('Email Address', studentForm.email, (value) =>
            setStudentForm({ ...studentForm, email: value }), {
              type: 'email',
            }
          )}

          {renderField('Gender', studentForm.gender, (value) =>
            setStudentForm({ ...studentForm, gender: value }), {
              select: ['Male', 'Female', 'Other'],
            }
          )}

          {renderField('Department', studentForm.dept, (value) =>
            setStudentForm({ ...studentForm, dept: value })
          )}

          {renderField('CGPA', studentForm.cgpa, (value) =>
            setStudentForm({ ...studentForm, cgpa: value }), {
              type: 'number',
              step: '0.01',
              min: '0',
            }
          )}

          {renderField('Year of Study', studentForm.year_of_study, (value) =>
            setStudentForm({ ...studentForm, year_of_study: value }), {
              type: 'number',
              min: '1',
            }
          )}

          <button className="users-primary-button" type="submit" disabled={submitting}>
            {submitting ? 'Creating...' : '+ Create Student'}
          </button>
        </form>
      </section>

      <section className="users-panel">
        <div className="users-panel-heading">
          <div>
            <h3>Student Directory</h3>
            <p>Registered student accounts and academic details.</p>
          </div>
          <span className="users-record-count">{students.length} Students</span>
        </div>

        <div className="users-table-wrap">
          <table className="users-table">
            <thead>
              <tr>
                <th>Student ID</th>
                <th>Student Name</th>
                <th>Email</th>
                <th>Department</th>
                <th>CGPA</th>
                <th>Year</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {students.map((student) => (
                <tr key={student.student_id}>
                  <td className="users-id">#{student.student_id}</td>
                  <td className="users-name">{student.full_name}</td>
                  <td>{student.email}</td>
                  <td>{student.dept}</td>
                  <td>{student.cgpa ?? '—'}</td>
                  <td>{student.year_of_study ?? '—'}</td>
                  <td>{renderStatus(student.is_active)}</td>
                </tr>
              ))}

              {!students.length && (
                <tr><td colSpan="7" className="users-empty">No student records found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  )

  const renderFacultySection = () => (
    <>
      <section className="users-panel">
        <div className="users-panel-heading">
          <div>
            <h3>Add Faculty Member</h3>
            <p>Create a faculty account for application evaluation.</p>
          </div>
          <span className="users-heading-icon">＋</span>
        </div>

        <form className="users-form-grid" onSubmit={createFaculty}>
          {renderField('First Name', facultyForm.first_name, (value) =>
            setFacultyForm({ ...facultyForm, first_name: value })
          )}

          {renderField('Last Name', facultyForm.last_name, (value) =>
            setFacultyForm({ ...facultyForm, last_name: value })
          )}

          {renderField('Email Address', facultyForm.email, (value) =>
            setFacultyForm({ ...facultyForm, email: value }), {
              type: 'email',
            }
          )}

          {renderField('Gender', facultyForm.gender, (value) =>
            setFacultyForm({ ...facultyForm, gender: value }), {
              select: ['Male', 'Female', 'Other'],
            }
          )}

          {renderField('Department', facultyForm.dept, (value) =>
            setFacultyForm({ ...facultyForm, dept: value })
          )}

          {renderField('Designation', facultyForm.designation, (value) =>
            setFacultyForm({ ...facultyForm, designation: value })
          )}

          <button className="users-primary-button" type="submit" disabled={submitting}>
            {submitting ? 'Creating...' : '+ Create Faculty'}
          </button>
        </form>
      </section>

      <section className="users-panel">
        <div className="users-panel-heading">
          <div>
            <h3>Faculty Directory</h3>
            <p>Faculty members available for application review.</p>
          </div>
          <span className="users-record-count">{faculty.length} Faculty</span>
        </div>

        <div className="users-table-wrap">
          <table className="users-table">
            <thead>
              <tr>
                <th>Faculty ID</th>
                <th>Faculty Name</th>
                <th>Email</th>
                <th>Department</th>
                <th>Designation</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {faculty.map((member) => (
                <tr key={member.faculty_id}>
                  <td className="users-id">#{member.faculty_id}</td>
                  <td className="users-name">{member.full_name}</td>
                  <td>{member.email}</td>
                  <td>{member.dept}</td>
                  <td>{member.designation || '—'}</td>
                  <td>{renderStatus(member.is_active)}</td>
                </tr>
              ))}

              {!faculty.length && (
                <tr><td colSpan="6" className="users-empty">No faculty records found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  )

  const renderAdminSection = () => (
    <>
      <section className="users-panel">
        <div className="users-panel-heading">
          <div>
            <h3>Add Administrator</h3>
            <p>Create an administrator account for system management.</p>
          </div>
          <span className="users-heading-icon">＋</span>
        </div>

        <form className="users-form-grid" onSubmit={createAdmin}>
          {renderField('First Name', adminForm.first_name, (value) =>
            setAdminForm({ ...adminForm, first_name: value })
          )}

          {renderField('Last Name', adminForm.last_name, (value) =>
            setAdminForm({ ...adminForm, last_name: value })
          )}

          {renderField('Email Address', adminForm.email, (value) =>
            setAdminForm({ ...adminForm, email: value }), {
              type: 'email',
            }
          )}

          {renderField('Gender', adminForm.gender, (value) =>
            setAdminForm({ ...adminForm, gender: value }), {
              select: ['Male', 'Female', 'Other'],
            }
          )}

          <button className="users-primary-button" type="submit" disabled={submitting}>
            {submitting ? 'Creating...' : '+ Create Administrator'}
          </button>
        </form>
      </section>

      <section className="users-panel">
        <div className="users-panel-heading">
          <div>
            <h3>Administrator Directory</h3>
            <p>Accounts with administrative access to the system.</p>
          </div>
          <span className="users-record-count">{admins.length} Admins</span>
        </div>

        <div className="users-table-wrap">
          <table className="users-table">
            <thead>
              <tr>
                <th>Admin ID</th>
                <th>Name</th>
                <th>Email</th>
                <th>Gender</th>
                <th>Role</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {admins.map((admin) => (
                <tr key={admin.admin_id}>
                  <td className="users-id">#{admin.admin_id}</td>
                  <td className="users-name">{admin.full_name}</td>
                  <td>{admin.email}</td>
                  <td>{admin.gender}</td>
                  <td>{admin.role}</td>
                  <td>{renderStatus(admin.is_active)}</td>
                </tr>
              ))}

              {!admins.length && (
                <tr><td colSpan="6" className="users-empty">No administrator records found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  )

  const renderAllUsers = () => (
    <section className="users-panel">
      <div className="users-panel-heading">
        <div>
          <h3>All System Users</h3>
          <p>Manage registered accounts and their access status.</p>
        </div>
        <span className="users-record-count">{filteredUsers.length} Records</span>
      </div>

      <div className="users-search">
        <span>⌕</span>
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search by name, email, role, or user ID..."
        />
      </div>

      <div className="users-table-wrap">
        <table className="users-table">
          <thead>
            <tr>
              <th>User ID</th>
              <th>Name</th>
              <th>Email</th>
              <th>Gender</th>
              <th>Role</th>
              <th>Status</th>
              <th>Account Action</th>
            </tr>
          </thead>
          <tbody>
            {filteredUsers.map((user) => (
              <tr key={user.user_id}>
                <td className="users-id">#{user.user_id}</td>
                <td className="users-name">
                  {user.first_name} {user.last_name}
                </td>
                <td>{user.email}</td>
                <td>{user.gender}</td>
                <td>
                  <span className={`users-role ${user.role?.toLowerCase()}`}>
                    {user.role}
                  </span>
                </td>
                <td>{renderStatus(user.is_active)}</td>
                <td>
                  <button
                    className={`users-toggle-button ${isActive(user.is_active) ? 'deactivate' : 'activate'}`}
                    onClick={() => toggleUser(user.user_id)}
                  >
                    {isActive(user.is_active) ? 'Deactivate' : 'Activate'}
                  </button>
                </td>
              </tr>
            ))}

            {!filteredUsers.length && (
              <tr>
                <td colSpan="7" className="users-empty">
                  No users match your search.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  )

  return (
    <div className="page-shell users-page">

      <div className="users-intro">
        <div>
          <h2>User Management</h2>
          <p>Manage student, faculty, and administrator accounts across SIMS.</p>
        </div>

        <div className="users-total">
          <span>Total Accounts</span>
          <strong>{users.length}</strong>
        </div>
      </div>

      {message.text && (
        <div className={`users-alert ${message.type}`}>
          <span>{message.type === 'success' ? '✓' : '!'}</span>
          {message.text}
          <button onClick={() => setMessage({ text: '', type: '' })}>×</button>
        </div>
      )}

      <div className="users-stats">
        <div className="users-stat-card">
          <span className="users-stat-icon purple">♙</span>
          <div><span>Total Users</span><strong>{users.length}</strong></div>
        </div>

        <div className="users-stat-card">
          <span className="users-stat-icon blue">▤</span>
          <div><span>Students</span><strong>{students.length}</strong></div>
        </div>

        <div className="users-stat-card">
          <span className="users-stat-icon green">♧</span>
          <div><span>Faculty</span><strong>{faculty.length}</strong></div>
        </div>

        <div className="users-stat-card">
          <span className="users-stat-icon orange">♙</span>
          <div><span>Active Accounts</span><strong>{activeCount}</strong></div>
        </div>
      </div>

      <div className="users-tabs">
        {tabs.map((item) => (
          <button
            key={item.id}
            className={`users-tab ${tab === item.id ? 'active' : ''}`}
            onClick={() => {
              setTab(item.id)
              setSearch('')
            }}
          >
            {item.label}
            <span>
              {item.id === 'all'
                ? users.length
                : item.id === 'students'
                  ? students.length
                  : item.id === 'faculty'
                    ? faculty.length
                    : admins.length}
            </span>
          </button>
        ))}
      </div>

      {loading ? (
        <div className="users-panel users-loading">
          <div className="loading-spinner" />
          <p>Loading user records...</p>
        </div>
      ) : (
        <>
          {tab === 'all' && renderAllUsers()}
          {tab === 'students' && renderStudentSection()}
          {tab === 'faculty' && renderFacultySection()}
          {tab === 'admin' && renderAdminSection()}
        </>
      )}
    </div>
  )
}
