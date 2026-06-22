import { useLocation, NavLink } from 'react-router-dom'
import { ChevronRight, LogOut, Settings as SettingsIcon } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useState, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

const routeNames = {
  '/dashboard':        'Dashboard',
  '/claims':           'My Claims',
  '/claims/new':       'Submit Claim',
  '/officer':          'Claims Queue',
  '/officer/claims':   'All Claims',
  '/admin':            'Dashboard',
  '/admin/claims':     'All Claims',
  '/admin/users':      'Users',
  '/admin/officers':   'Officers',
  '/settings':         'Settings',
}

const menuItemVariants = {
  initial: { opacity: 0, y: -4 },
  animate: (i) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.04, duration: 0.15 },
  }),
  exit: { opacity: 0, y: -4, transition: { duration: 0.1 } },
}

export default function Topbar({ onMenuClick }) {
  const { user, logout } = useAuth()
  const location = useLocation()
  const [showMenu, setShowMenu] = useState(false)
  const menuRef = useRef(null)

  const pathParts = location.pathname.split('/').filter(Boolean)
  const breadcrumbs = []
  let accumulated = ''
  for (const part of pathParts) {
    accumulated += '/' + part
    const isUUID = /^[0-9a-f]{8}-/.test(part)
    breadcrumbs.push({
      label: isUUID
        ? 'Details'
        : (routeNames[accumulated] || part.charAt(0).toUpperCase() + part.slice(1)),
      path: accumulated,
    })
  }

  useEffect(() => {
    const handler = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setShowMenu(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const initials = `${user?.first_name?.[0] || ''}${user?.last_name?.[0] || ''}`

  return (
    <header className="sticky top-0 z-30 h-14 flex items-center justify-between px-5 bg-white/85 backdrop-blur-2xl border-b border-surface-200"
      style={{ boxShadow: '0 1px 0 rgba(0,0,0,0.04)' }}
    >
      {/* Left */}
      <div className="flex items-center gap-3">
        <button
          onClick={onMenuClick}
          className="lg:hidden w-8 h-8 rounded-[8px] flex items-center justify-center text-surface-500 hover:bg-surface-100 transition-colors"
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path d="M2 4h12M2 8h12M2 12h12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
          </svg>
        </button>

        <nav className="flex items-center gap-1 text-sm" aria-label="Breadcrumb">
          <AnimatePresence mode="popLayout">
            {breadcrumbs.map((crumb, i) => (
              <motion.span
                key={crumb.path}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 8 }}
                transition={{ delay: i * 0.05, duration: 0.2 }}
                className="flex items-center gap-1"
              >
                {i > 0 && (
                  <motion.span
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ delay: i * 0.05 + 0.05 }}
                  >
                    <ChevronRight size={12} className="text-surface-300 flex-shrink-0" />
                  </motion.span>
                )}
                <span
                  className={
                    i === breadcrumbs.length - 1
                      ? 'font-semibold text-surface-900 text-sm'
                      : 'text-surface-400 text-sm font-medium'
                  }
                >
                  {crumb.label}
                </span>
              </motion.span>
            ))}
          </AnimatePresence>
        </nav>
      </div>

      {/* Right */}
      <div className="flex items-center gap-2">
        <div className="relative" ref={menuRef}>
          <motion.button
            whileHover={{ scale: 1.02 }}
            onClick={() => setShowMenu(v => !v)}
            className="flex items-center gap-2 pl-1 pr-3 py-1 rounded-[10px] hover:bg-surface-100 transition-colors group"
          >
            <motion.div
              whileHover={{ boxShadow: '0 0 0 3px rgba(59,130,246,0.2)' }}
              transition={{ duration: 0.2 }}
              className="w-7 h-7 rounded-[7px] bg-surface-900 flex items-center justify-center text-white text-[11px] font-bold select-none"
            >
              {initials}
            </motion.div>
            <span className="hidden sm:block text-sm font-medium text-surface-700 group-hover:text-surface-900 transition-colors">
              {user?.first_name}
            </span>
          </motion.button>

          <AnimatePresence>
            {showMenu && (
              <motion.div
                initial={{ opacity: 0, y: 6, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 4, scale: 0.97 }}
                transition={{ duration: 0.16, ease: [0.25, 0.46, 0.45, 0.94] }}
                className="absolute right-0 top-full mt-2 w-52 bg-white rounded-xl border border-surface-200 py-1.5 z-50"
                style={{ boxShadow: '0 8px 32px rgba(0,0,0,0.10), 0 0 0 1px rgba(0,0,0,0.04)' }}
              >
                <motion.div
                  custom={0}
                  variants={menuItemVariants}
                  initial="initial"
                  animate="animate"
                  className="px-3.5 py-2.5 border-b border-surface-100 mb-1"
                >
                  <p className="text-sm font-semibold text-surface-900 leading-tight">{user?.full_name}</p>
                  <p className="text-xs text-surface-400 mt-0.5 leading-tight">{user?.email}</p>
                </motion.div>

                <motion.div custom={1} variants={menuItemVariants} initial="initial" animate="animate">
                  <NavLink
                    to="/settings"
                    onClick={() => setShowMenu(false)}
                    className="flex items-center gap-2.5 px-3.5 py-2 text-sm text-surface-600 hover:bg-surface-50 hover:text-surface-900 transition-colors"
                  >
                    <SettingsIcon size={13} strokeWidth={1.8} />
                    Settings
                  </NavLink>
                </motion.div>

                <motion.div custom={2} variants={menuItemVariants} initial="initial" animate="animate">
                  <button
                    onClick={() => { logout(); setShowMenu(false) }}
                    className="flex items-center gap-2.5 px-3.5 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors w-full text-left"
                  >
                    <LogOut size={13} strokeWidth={1.8} />
                    Sign Out
                  </button>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </header>
  )
}
