
import { useContext, useState, useEffect } from 'react'
import {
  BrowserRouter,
  Link,
  NavLink,
  Navigate,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom'

import { AuthProvider, AuthContext } from './AuthContext'

import Dashboard from './pages/Dashboard'
import Applications from './pages/Applications'
import Internships from './pages/Internships'
import Approvals from './pages/Approvals'
import Remarks from './pages/Remarks'
import Users from './pages/Users'
import Login from './pages/Login'
import Register from './pages/Register'
import ChangePassword from './pages/ChangePassword'

import './App.css'

const redirectPath = (user) => {
  if (!user) return '/login'
  if (user.role === 'Admin') return '/dashboard'
  if (user.role === 'Faculty') return '/approvals'
  return '/applications'
}

const navigation = [
  {
    label: 'Dashboard',
    path: '/dashboard',
    icon: '▦',
    roles: ['Admin', 'Faculty', 'Student'],
  },
  {
    label: 'Applications',
    path: '/applications',
    icon: '▤',
    roles: ['Admin', 'Faculty', 'Student'],
  },
  {
    label: 'Internships',
    path: '/internships',
    icon: '▣',
    roles: ['Admin', 'Faculty', 'Student'],
  },
  {
    label: 'Approvals',
    path: '/approvals',
    icon: '✓',
    roles: ['Admin', 'Faculty'],
  },
  {
    label: 'Remarks & Audit Logs',
    path: '/remarks',
    icon: '☷',
    roles: ['Admin', 'Faculty', 'Student'],
  },
  {
    label: 'User Management',
    path: '/users',
    icon: '♙',
    roles: ['Admin'],
  },
]

const PrivateRoute = ({ children }) => {
  const { user } = useContext(AuthContext)

  return user ? children : <Navigate to="/login" replace />
}

function AppRoutes() {
  const {
    user,
    logout,
    notification,
    clearNotification,
    setNotification,
  } = useContext(AuthContext)

  const location = useLocation()

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [currentDate, setCurrentDate] = useState(new Date())

  // Update the displayed date every minute.
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentDate(new Date())
    }, 60000)

    return () => clearInterval(timer)
  }, [])

  // Close the profile menu when navigating to another page.
  useEffect(() => {
    setProfileOpen(false)
  }, [location.pathname])

  const currentPage =
    navigation.find((item) => item.path === location.pathname)?.label ||
    (location.pathname === '/change-password'
      ? 'Change Password'
      : 'Workspace')

  const initials = user
    ? `${user.first_name?.[0] || ''}${user.last_name?.[0] || ''}`.toUpperCase()
    : 'U'

  const visibleNavigation = navigation.filter((item) =>
    item.roles.includes(user?.role)
  )

  const handleLogout = () => {
    logout()
    setMobileMenuOpen(false)
    setProfileOpen(false)

    setNotification({
      message: 'Logged out successfully',
      type: 'info',
    })
  }

  const SidebarContent = () => (
    <div className="sidebar-inner">

      <div className="brand">
        <Link
          to={redirectPath(user)}
          className="brand-logo"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Go to home"
          title="Go to home"
        >
          S
        </Link>

        <div className="brand-copy">
          <h2>SIMS</h2>
          <p>Internship Management</p>
        </div>

        <button
          className="mobile-close"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation"
        >
          ×
        </button>
      </div>

      <div className="workspace-label">
        {user?.role || 'User'} WORKSPACE
      </div>

      <nav className="sidebar-nav">
        {visibleNavigation.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            onClick={() => setMobileMenuOpen(false)}
            className={({ isActive }) =>
              `nav-item ${isActive ? 'active' : ''}`
            }
          >
            <span className="nav-icon">{item.icon}</span>
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-bottom">

        <div className="sidebar-profile">
          <div className="profile-avatar">{initials}</div>

          <div className="profile-details">
            <strong>
              {user?.first_name} {user?.last_name}
            </strong>
            <span>{user?.role}</span>
          </div>
        </div>

        <Link
          to="/change-password"
          className="sidebar-secondary-link"
          onClick={() => setMobileMenuOpen(false)}
        >
          <span>⚙</span>
          Change Password
        </Link>

        <button className="signout-button" onClick={handleLogout}>
          <span>↪</span>
          Sign Out
        </button>

      </div>
    </div>
  )

  return (
    <div className={`app-frame ${user ? 'authenticated' : 'auth-layout'}`}>

      {notification?.message && (
        <button
          className={`toast ${notification.type || 'info'}`}
          onClick={clearNotification}
        >
          {notification.message}
          <span>×</span>
        </button>
      )}

      {user && (
        <>
          <aside className="desktop-sidebar">
            <SidebarContent />
          </aside>

          {mobileMenuOpen && (
            <div
              className="mobile-overlay"
              onClick={() => setMobileMenuOpen(false)}
            >
              <aside
                className="mobile-sidebar"
                onClick={(event) => event.stopPropagation()}
              >
                <SidebarContent />
              </aside>
            </div>
          )}
        </>
      )}

      <div className="main-wrapper">

        {user && (
          <header className="topbar">

            <div className="topbar-left">

              <button
                className="mobile-menu-button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation"
              >
                ☰
              </button>

              <div className="page-heading">
                <div className="breadcrumbs">
                  <span>SIMS</span>
                  <span>›</span>
                  <span>{user.role}</span>
                  <span>›</span>
                  <strong>{currentPage}</strong>
                  </div>
              </div>
            </div>

            <div className="topbar-right">

              <div className="topbar-date">
                {currentDate.toLocaleDateString('en-US', {
                  weekday: 'short',
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })}
              </div>

              {/* Interactive profile avatar */}

              <div className="profile-menu-wrapper">

                <button
                  className={`topbar-avatar ${profileOpen ? 'profile-active' : ''}`}
                  title="Account menu"
                  onClick={() => setProfileOpen((prev) => !prev)}
                  aria-expanded={profileOpen}
                  aria-label="Open profile menu"
                >
                  {initials}
                </button>

                {profileOpen && (
                  <>
                    <div
                      className="profile-menu-backdrop"
                      onClick={() => setProfileOpen(false)}
                    />

                    <div className="profile-dropdown">

                      <div className="profile-dropdown-header">

                        <div className="profile-avatar">
                          {initials}
                        </div>

                        <div>
                          <strong>
                            {user.first_name} {user.last_name}
                          </strong>

                          <span>{user.role}</span>

                          <small>{user.email}</small>
                        </div>

                      </div>

                      <div className="profile-dropdown-divider" />

                      <Link
                        to="/change-password"
                        className="profile-dropdown-item"
                        onClick={() => setProfileOpen(false)}
                      >
                        <span>⚙</span>
                        Change Password
                      </Link>

                      <button
                        className="profile-dropdown-item profile-logout"
                        onClick={handleLogout}
                      >
                        <span>↪</span>
                        Sign Out
                      </button>

                    </div>
                  </>
                )}

              </div>

            </div>
          </header>
        )}

        <main className={user ? 'content-area' : 'auth-content'}>

          <Routes>

            <Route
              path="/login"
              element={
                user
                  ? <Navigate to={redirectPath(user)} replace />
                  : <Login />
              }
            />

            <Route
              path="/register"
              element={
                user
                  ? <Navigate to={redirectPath(user)} replace />
                  : <Register />
              }
            />

            <Route
              path="/change-password"
              element={
                <PrivateRoute>
                  <ChangePassword />
                </PrivateRoute>
              }
            />

            <Route
              path="/dashboard"
              element={
                <PrivateRoute>
                  <Dashboard />
                </PrivateRoute>
              }
            />

            <Route
              path="/applications"
              element={
                <PrivateRoute>
                  <Applications />
                </PrivateRoute>
              }
            />

            <Route
              path="/internships"
              element={
                <PrivateRoute>
                  <Internships />
                </PrivateRoute>
              }
            />

            <Route
              path="/approvals"
              element={
                <PrivateRoute>
                  <Approvals />
                </PrivateRoute>
              }
            />

            <Route
              path="/remarks"
              element={
                <PrivateRoute>
                  <Remarks />
                </PrivateRoute>
              }
            />

            <Route
              path="/users"
              element={
                <PrivateRoute>
                  <Users />
                </PrivateRoute>
              }
            />

            <Route
              path="*"
              element={
                <Navigate
                  to={redirectPath(user)}
                  replace
                />
              }
            />

          </Routes>

        </main>
      </div>
    </div>
  )
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
