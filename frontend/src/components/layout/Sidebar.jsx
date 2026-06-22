import { NavLink, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { motion, AnimatePresence } from 'framer-motion'
import { sidebarVariants, overlayVariants } from '../../utils/animations'
import {
  LayoutDashboard, FileText, PlusCircle, Users,
  LogOut, Shield, ClipboardList, Settings, X
} from 'lucide-react'

const customerNav = [
  { to: '/dashboard',  icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/claims/new', icon: PlusCircle,       label: 'Submit Claim' },
  { to: '/claims',     icon: FileText,         label: 'My Claims' },
]

const officerNav = [
  { to: '/officer',        icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/officer/claims', icon: ClipboardList,   label: 'All Claims' },
]

const adminNav = [
  { to: '/admin',          icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/admin/claims',   icon: ClipboardList,   label: 'All Claims' },
  { to: '/admin/users',    icon: Users,           label: 'Users' },
  { to: '/admin/officers', icon: Shield,          label: 'Officers' },
]

function NavItem({ to, icon: Icon, label, onClick, index = 0 }) {
  return (
    <motion.div
      initial={{ opacity: 0, x: -14 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ type: 'spring', stiffness: 340, damping: 28, delay: index * 0.04 }}
    >
      <NavLink
        to={to}
        onClick={onClick}
        end
        className={({ isActive }) =>
          `nav-item ${isActive ? 'nav-item-active' : 'nav-item-inactive'}`
        }
      >
        {({ isActive }) => (
          <>
            {/* Active indicator pill */}
            {isActive && (
              <motion.div
                layoutId="sidebar-active-pill"
                className="absolute left-0 inset-y-1 w-[3px] rounded-full bg-primary-600"
                style={{ boxShadow: '0 0 8px rgba(37,99,235,0.4)' }}
                transition={{ type: 'spring', stiffness: 400, damping: 32 }}
              />
            )}

            <motion.div
              whileHover={{ rotateY: isActive ? 0 : 8, scale: isActive ? 1 : 1.05 }}
              transition={{ duration: 0.2 }}
              className={`w-7 h-7 rounded-[8px] flex items-center justify-center flex-shrink-0 transition-colors duration-100 ${
                isActive ? 'bg-primary-50' : 'bg-transparent'
              }`}
            >
              <Icon
                size={15}
                className={isActive ? 'text-primary-600' : 'text-surface-500'}
                strokeWidth={isActive ? 2.2 : 1.8}
              />
            </motion.div>

            <span className={`text-sm leading-none ${isActive ? 'font-semibold text-surface-900' : 'font-medium'}`}>
              {label}
            </span>
          </>
        )}
      </NavLink>
    </motion.div>
  )
}

function SidebarContent({ onClose }) {
  const { user, logout, isAdmin, isOfficer } = useAuth()
  const navigate = useNavigate()
  const nav = isAdmin() ? adminNav : isOfficer() ? officerNav : customerNav

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  const handleNavClick = () => {
    if (window.innerWidth < 1024) onClose?.()
  }

  const initials = `${user?.first_name?.[0] || ''}${user?.last_name?.[0] || ''}`
  const roleName = (user?.role?.name || '').replace(/_/g, ' ')

  return (
    <div className="w-[232px] flex flex-col h-full bg-white border-r border-surface-200">

      {/* Logo */}
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="px-4 pt-5 pb-4 flex items-center justify-between flex-shrink-0"
      >
        <div className="flex items-center gap-2.5">
          <motion.div
            animate={{ boxShadow: ['0 0 0 0 rgba(37,99,235,0)', '0 0 0 4px rgba(37,99,235,0.12)', '0 0 0 0 rgba(37,99,235,0)'] }}
            transition={{ duration: 3, repeat: Infinity, delay: 1 }}
            className="w-8 h-8 rounded-[9px] bg-surface-900 flex items-center justify-center flex-shrink-0"
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path d="M2 7L5.5 10.5L12 3.5" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </motion.div>
          <div>
            <p className="text-[15px] font-bold text-surface-950 tracking-tight" style={{ letterSpacing: '-0.02em' }}>ClaimX</p>
            <p className="text-[10px] text-surface-400 font-medium uppercase tracking-widest" style={{ letterSpacing: '0.08em' }}>Platform</p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="lg:hidden w-7 h-7 rounded-lg flex items-center justify-center text-surface-400 hover:bg-surface-100 hover:text-surface-700 transition-colors"
        >
          <X size={15} />
        </button>
      </motion.div>

      {/* Divider */}
      <div className="h-px bg-surface-100 mx-4 mb-4 flex-shrink-0" />

      {/* Navigation */}
      <nav className="flex-1 px-3 overflow-y-auto space-y-0.5 min-h-0">
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.15 }}
          className="text-[10px] font-semibold text-surface-400 uppercase tracking-widest px-3 mb-2 mt-1"
          style={{ letterSpacing: '0.1em' }}
        >
          Menu
        </motion.p>

        {nav.map((item, i) => (
          <NavItem key={item.to} {...item} index={i} onClick={handleNavClick} />
        ))}

        <div className="mt-4 pt-4 border-t border-surface-100">
          <NavItem to="/settings" icon={Settings} label="Settings" index={nav.length + 1} onClick={handleNavClick} />
        </div>
      </nav>

      {/* User */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2, duration: 0.3 }}
        className="flex-shrink-0 border-t border-surface-100 mx-3 mb-3 pt-3"
      >
        <div className="flex items-center gap-2.5 px-2 py-2 rounded-[10px] mb-1">
          <motion.div
            whileHover={{ scale: 1.08 }}
            transition={{ type: 'spring', stiffness: 400, damping: 20 }}
            className="w-8 h-8 rounded-[8px] bg-surface-900 flex items-center justify-center text-white text-xs font-bold flex-shrink-0 select-none"
          >
            {initials}
          </motion.div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-surface-900 truncate leading-tight">{user?.full_name}</p>
            <p className="text-[11px] text-surface-400 capitalize leading-tight mt-0.5">{roleName.toLowerCase()}</p>
          </div>
        </div>

        <motion.button
          whileHover={{ backgroundColor: 'rgba(254,242,242,1)' }}
          onClick={handleLogout}
          className="nav-item nav-item-inactive w-full text-red-600 hover:bg-red-50 hover:text-red-700 group"
        >
          <div className="w-7 h-7 rounded-[8px] flex items-center justify-center flex-shrink-0 group-hover:bg-red-100 transition-colors">
            <LogOut size={14} strokeWidth={1.8} />
          </div>
          <span className="text-sm font-medium">Sign Out</span>
        </motion.button>
      </motion.div>
    </div>
  )
}

export default function Sidebar({ isOpen, onClose }) {
  return (
    <>
      {/* Desktop */}
      <div className="hidden lg:block h-screen sticky top-0 flex-shrink-0">
        <SidebarContent />
      </div>

      {/* Mobile overlay + drawer */}
      <AnimatePresence>
        {isOpen && (
          <>
            <motion.div
              {...overlayVariants}
              className="fixed inset-0 bg-black/20 backdrop-blur-[2px] z-40 lg:hidden"
              onClick={onClose}
            />
            <motion.div
              variants={sidebarVariants}
              initial="closed"
              animate="open"
              exit="closed"
              className="fixed left-0 top-0 h-screen z-50 lg:hidden shadow-modal"
            >
              <SidebarContent onClose={onClose} />
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  )
}
