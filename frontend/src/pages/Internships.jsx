
import { useContext, useEffect, useState } from 'react'
import api from '../api'
import { AuthContext } from '../AuthContext'

export default function Internships() {
  const { user } = useContext(AuthContext)

  const [companies, setCompanies] = useState([])
  const [internships, setInternships] = useState([])
  const [tab, setTab] = useState('internships')

  const [companyForm, setCompanyForm] = useState({
    company_name: '',
    city: '',
    state: '',
  })

  const [internshipForm, setInternshipForm] = useState({
    title: '',
    duration: '',
    stipend: '',
    company_id: '',
  })

  const [eligibility, setEligibility] = useState([])
  const [selectedId, setSelectedId] = useState(null)
  const [message, setMessage] = useState({ text: '', type: '' })
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  const isAdmin = user?.role === 'Admin'

  const notify = (text, type = 'success') => {
    setMessage({ text, type })
  }

  const fetchCompanies = async () => {
    try {
      const response = await api.get('/companies')
      setCompanies(response.data.data || [])
    } catch {
      notify('Unable to load companies.', 'error')
    }
  }

  const fetchInternships = async () => {
    try {
      const response = await api.get('/internships')
      setInternships(response.data.data || [])
    } catch {
      notify('Unable to load internships.', 'error')
    }
  }

  const loadData = async () => {
    setLoading(true)
    await Promise.all([fetchCompanies(), fetchInternships()])
    setLoading(false)
  }

  useEffect(() => {
    loadData()
  }, [])

  const createCompany = async (event) => {
    event.preventDefault()
    setSubmitting(true)

    try {
      await api.post('/companies', companyForm)

      notify('Company added successfully.')

      setCompanyForm({
        company_name: '',
        city: '',
        state: '',
      })

      await fetchCompanies()
    } catch (error) {
      notify(
        error.response?.data?.detail || 'Unable to create company.',
        'error'
      )
    } finally {
      setSubmitting(false)
    }
  }

  const deactivateCompany = async (id) => {
    if (!window.confirm('Are you sure you want to deactivate this company?')) {
      return
    }

    try {
      await api.put(`/companies/${id}/deactivate`)
      notify('Company deactivated successfully.')
      await fetchCompanies()
    } catch (error) {
      notify(
        error.response?.data?.detail || 'Unable to deactivate company.',
        'error'
      )
    }
  }

  const createInternship = async (event) => {
    event.preventDefault()

    if (!internshipForm.company_id) {
      notify('Please select a company.', 'error')
      return
    }

    setSubmitting(true)

    try {
      await api.post('/internships', {
        ...internshipForm,
        stipend: Number(internshipForm.stipend),
        company_id: Number(internshipForm.company_id),
      })

      notify('Internship added successfully.')

      setInternshipForm({
        title: '',
        duration: '',
        stipend: '',
        company_id: '',
      })

      await fetchInternships()
    } catch (error) {
      notify(
        error.response?.data?.detail || 'Unable to create internship.',
        'error'
      )
    } finally {
      setSubmitting(false)
    }
  }

  const toggleInternship = async (id) => {
    try {
      await api.put(`/internships/${id}/toggle`)
      notify('Internship availability updated.')
      await fetchInternships()
    } catch (error) {
      notify(
        error.response?.data?.detail || 'Unable to update internship.',
        'error'
      )
    }
  }

  const viewEligibility = async (id) => {
    try {
      const response = await api.get(`/internships/${id}/eligibility`)
      setEligibility(response.data.data || [])
      setSelectedId(id)
    } catch {
      notify('Unable to load eligibility requirements.', 'error')
    }
  }

  const closeEligibility = () => {
    setSelectedId(null)
    setEligibility([])
  }

  const activeCompanies = companies.filter(
    (company) => company.is_active === 1 || company.is_active === true || company.is_active === 'Y'
  )

  const activeInternships = internships.filter(
    (internship) => internship.is_active === 1 || internship.is_active === true || internship.is_active === 'Y'
  )

  const isActive = (value) =>
    value === 1 || value === true || value === 'Y'

  return (
    <div className="page-shell internships-page">

      <div className="internships-intro">
        <div>
          <h2>Internships & Companies</h2>
          <p>
            Explore internship opportunities and company information.
          </p>
        </div>

        <div className="internships-summary">
          <div>
            <span>Companies</span>
            <strong>{companies.length}</strong>
          </div>
          <div>
            <span>Internships</span>
            <strong>{internships.length}</strong>
          </div>
        </div>
      </div>

      {message.text && (
        <div className={`internships-alert ${message.type}`}>
          <span>{message.type === 'success' ? '✓' : '!'}</span>
          {message.text}
          <button onClick={() => setMessage({ text: '', type: '' })}>
            ×
          </button>
        </div>
      )}

      <div className="internships-tabs">
        <button
          className={tab === 'internships' ? 'internship-tab active' : 'internship-tab'}
          onClick={() => {
            setTab('internships')
            closeEligibility()
          }}
        >
          <span>▣</span>
          Internship Opportunities
          <span className="internship-tab-count">{internships.length}</span>
        </button>

        <button
          className={tab === 'companies' ? 'internship-tab active' : 'internship-tab'}
          onClick={() => {
            setTab('companies')
            closeEligibility()
          }}
        >
          <span>▤</span>
          Companies
          <span className="internship-tab-count">{companies.length}</span>
        </button>
      </div>

      {loading ? (
        <div className="internships-loading">
          <div className="loading-spinner" />
          <p>Loading information...</p>
        </div>
      ) : (
        <>
          {tab === 'companies' && (
            <>
              {isAdmin && (
                <section className="internships-panel">
                  <div className="internships-panel-heading">
                    <div>
                      <h3>Add a Company</h3>
                      <p>Register a new organization in the internship portal.</p>
                    </div>
                    <span className="internship-heading-icon">＋</span>
                  </div>

                  <form className="company-form" onSubmit={createCompany}>
                    <div className="internship-field">
                      <label htmlFor="company-name">Company Name</label>
                      <input
                        id="company-name"
                        value={companyForm.company_name}
                        onChange={(event) =>
                          setCompanyForm({
                            ...companyForm,
                            company_name: event.target.value,
                          })
                        }
                        placeholder="Enter company name"
                        required
                      />
                    </div>

                    <div className="internship-field">
                      <label htmlFor="company-city">City</label>
                      <input
                        id="company-city"
                        value={companyForm.city}
                        onChange={(event) =>
                          setCompanyForm({
                            ...companyForm,
                            city: event.target.value,
                          })
                        }
                        placeholder="Enter city"
                      />
                    </div>

                    <div className="internship-field">
                      <label htmlFor="company-state">State</label>
                      <input
                        id="company-state"
                        value={companyForm.state}
                        onChange={(event) =>
                          setCompanyForm({
                            ...companyForm,
                            state: event.target.value,
                          })
                        }
                        placeholder="Enter state"
                      />
                    </div>

                    <button
                      className="internships-primary-button"
                      type="submit"
                      disabled={submitting}
                    >
                      {submitting ? 'Adding...' : '+ Add Company'}
                    </button>
                  </form>
                </section>
              )}

              <section className="internships-panel">
                <div className="internships-panel-heading">
                  <div>
                    <h3>Company Directory</h3>
                    <p>Organizations registered in the internship system.</p>
                  </div>
                  <span className="internships-record-count">
                    {companies.length} Records
                  </span>
                </div>

                <div className="internships-table-wrap">
                  <table className="internships-table">
                    <thead>
                      <tr>
                        <th>Company ID</th>
                        <th>Company Name</th>
                        <th>City</th>
                        <th>State</th>
                        <th>Status</th>
                        {isAdmin && <th>Action</th>}
                      </tr>
                    </thead>

                    <tbody>
                      {companies.map((company) => (
                        <tr key={company.company_id}>
                          <td className="internship-id">
                            #{company.company_id}
                          </td>
                          <td className="internship-company-name">
                            {company.company_name}
                          </td>
                          <td>{company.city || '—'}</td>
                          <td>{company.state || '—'}</td>
                          <td>
                            <span className={`internship-status ${isActive(company.is_active) ? 'active' : 'inactive'}`}>
                              {isActive(company.is_active) ? 'Active' : 'Inactive'}
                            </span>
                          </td>

                          {isAdmin && (
                            <td>
                              {isActive(company.is_active) ? (
                                <button
                                  className="internship-deactivate-button"
                                  onClick={() => deactivateCompany(company.company_id)}
                                >
                                  Deactivate
                                </button>
                              ) : (
                                <span className="internship-muted">Unavailable</span>
                              )}
                            </td>
                          )}
                        </tr>
                      ))}

                      {!companies.length && (
                        <tr>
                          <td colSpan={isAdmin ? 6 : 5} className="internships-empty">
                            No companies found.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}

          {tab === 'internships' && (
            <>
              {isAdmin && (
                <section className="internships-panel">
                  <div className="internships-panel-heading">
                    <div>
                      <h3>Create an Internship</h3>
                      <p>Add a new internship opportunity to the portal.</p>
                    </div>
                    <span className="internship-heading-icon">＋</span>
                  </div>

                  <form className="internship-create-form" onSubmit={createInternship}>
                    <div className="internship-field">
                      <label htmlFor="internship-title">Internship Title</label>
                      <input
                        id="internship-title"
                        value={internshipForm.title}
                        onChange={(event) =>
                          setInternshipForm({
                            ...internshipForm,
                            title: event.target.value,
                          })
                        }
                        placeholder="e.g. Software Developer Intern"
                        required
                      />
                    </div>

                    <div className="internship-field">
                      <label htmlFor="internship-duration">Duration</label>
                      <input
                        id="internship-duration"
                        value={internshipForm.duration}
                        onChange={(event) =>
                          setInternshipForm({
                            ...internshipForm,
                            duration: event.target.value,
                          })
                        }
                        placeholder="e.g. 3 months"
                        required
                      />
                    </div>

                    <div className="internship-field">
                      <label htmlFor="internship-stipend">Stipend (₹)</label>
                      <input
                        id="internship-stipend"
                        type="number"
                        min="0"
                        value={internshipForm.stipend}
                        onChange={(event) =>
                          setInternshipForm({
                            ...internshipForm,
                            stipend: event.target.value,
                          })
                        }
                        placeholder="Enter stipend"
                        required
                      />
                    </div>

                    <div className="internship-field">
                      <label htmlFor="internship-company">Company</label>
                      <select
                        id="internship-company"
                        value={internshipForm.company_id}
                        onChange={(event) =>
                          setInternshipForm({
                            ...internshipForm,
                            company_id: event.target.value,
                          })
                        }
                        required
                      >
                        <option value="">Select company</option>
                        {activeCompanies.map((company) => (
                          <option
                            key={company.company_id}
                            value={company.company_id}
                          >
                            {company.company_name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <button
                      className="internships-primary-button"
                      type="submit"
                      disabled={submitting}
                    >
                      {submitting ? 'Creating...' : '+ Create Internship'}
                    </button>
                  </form>
                </section>
              )}

              <section className="internships-panel">
                <div className="internships-panel-heading">
                  <div>
                    <h3>Internship Opportunities</h3>
                    <p>Browse available internships and their details.</p>
                  </div>
                  <span className="internships-record-count">
                    {internships.length} Records
                  </span>
                </div>

                <div className="internships-table-wrap">
                  <table className="internships-table">
                    <thead>
                      <tr>
                        <th>ID</th>
                        <th>Internship</th>
                        <th>Duration</th>
                        <th>Stipend</th>
                        <th>Company</th>
                        <th>Status</th>
                        <th>Eligibility</th>
                        {isAdmin && <th>Manage</th>}
                      </tr>
                    </thead>

                    <tbody>
                      {internships.map((internship) => (
                        <tr key={internship.internship_id}>
                          <td className="internship-id">
                            #{internship.internship_id}
                          </td>
                          <td className="internship-company-name">
                            {internship.title}
                          </td>
                          <td>{internship.duration}</td>
                          <td className="internship-stipend">
                            ₹{Number(internship.stipend || 0).toLocaleString('en-IN')}
                          </td>
                          <td>{internship.company_name || '—'}</td>
                          <td>
                            <span className={`internship-status ${isActive(internship.is_active) ? 'active' : 'inactive'}`}>
                              {isActive(internship.is_active) ? 'Active' : 'Inactive'}
                            </span>
                          </td>
                          <td>
                            <button
                              className="internship-view-button"
                              onClick={() => viewEligibility(internship.internship_id)}
                            >
                              View criteria
                            </button>
                          </td>

                          {isAdmin && (
                            <td>
                              <button
                                className="internship-toggle-button"
                                onClick={() => toggleInternship(internship.internship_id)}
                              >
                                Toggle status
                              </button>
                            </td>
                          )}
                        </tr>
                      ))}

                      {!internships.length && (
                        <tr>
                          <td colSpan={isAdmin ? 8 : 7} className="internships-empty">
                            No internships found.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>

              {selectedId !== null && (
                <section className="internships-panel eligibility-panel">
                  <div className="internships-panel-heading">
                    <div>
                      <h3>Eligibility Requirements</h3>
                      <p>
                        Criteria for internship #{selectedId}.
                      </p>
                    </div>

                    <button
                      className="eligibility-close-button"
                      onClick={closeEligibility}
                    >
                      ×
                    </button>
                  </div>

                  {eligibility.length ? (
                    <div className="eligibility-list">
                      {eligibility.map((item, index) => (
                        <div
                          className="eligibility-item"
                          key={`${item.type}-${index}`}
                        >
                          <span>{item.type}</span>
                          <strong>{item.value}</strong>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="internships-empty">
                      No eligibility requirements found for this internship.
                    </div>
                  )}
                </section>
              )}
            </>
          )}
        </>
      )}
    </div>
  )
}

