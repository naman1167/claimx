import { useState, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useAuth } from '../context/AuthContext'
import PageHeader from '../components/common/PageHeader'
import { User, Shield, SlidersHorizontal, Mail, Phone, Calendar } from 'lucide-react'
import { formatDate } from '../utils/helpers'

const TABS = [
  { key: 'profile',     label: 'Profile',      icon: User             },
  { key: 'security',    label: 'Security',     icon: Shield           },
  { key: 'preferences', label: 'Preferences',  icon: SlidersHorizontal},
]

function Toggle({ enabled = false }) {
  return (
    <div
      className={`relative w-10 h-6 rounded-full transition-colors duration-200 ${enabled ? 'bg-primary-600' : 'bg-surface-200'}`}
      style={enabled ? { boxShadow: '0 0 8px rgba(37,99,235,0.25)' } : {}}
    >
      <motion.div
        layout
        transition={{ type: 'spring', stiffness: 500, damping: 30 }}
        className={`absolute top-1 w-4 h-4 rounded-full bg-white shadow-sm ${enabled ? 'left-[22px]' : 'left-1'}`}
      />
    </div>
  )
}

function InfoRow({ label, value, icon: Icon }) {
  return (
    <motion.div
      whileHover={{ backgroundColor: 'rgba(249,250,251,1)' }}
      transition={{ duration: 0.15 }}
      className="flex items-center justify-between py-3.5 border-b border-surface-100 last:border-0 group rounded-lg px-1 -mx-1"
    >
      <div className="flex items-center gap-3">
        {Icon && (
          <div className="w-7 h-7 rounded-[7px] bg-surface-100 flex items-center justify-center flex-shrink-0 group-hover:bg-primary-50 transition-colors">
            <Icon size={13} className="text-surface-500 group-hover:text-primary-500 transition-colors" strokeWidth={1.8} />
          </div>
        )}
        <span className="text-sm text-surface-600">{label}</span>
      </div>
      <span className="text-sm font-medium text-surface-900 group-hover:text-surface-950 transition-colors">{value || '—'}</span>
    </motion.div>
  )
}

function PrefRow({ label, description, enabled }) {
  return (
    <div className="flex items-center justify-between py-4 border-b border-surface-100 last:border-0">
      <div className="flex-1 min-w-0 pr-4">
        <p className="text-sm font-medium text-surface-900">{label}</p>
        <p className="text-xs text-surface-400 mt-0.5">{description}</p>
      </div>
      <Toggle enabled={enabled} />
    </div>
  )
}

export default function Settings() {
  const { user } = useAuth()
  const [activeTab, setActiveTab] = useState('profile')
  const [prevTab, setPrevTab] = useState('profile')
  const tabOrder = TABS.map(t => t.key)
  const roleName = (user?.role?.name || '').replace(/_/g, ' ').toLowerCase()
  const initials = `${user?.first_name?.[0] || ''}${user?.last_name?.[0] || ''}`

  const handleTabChange = (key) => {
    setPrevTab(activeTab)
    setActiveTab(key)
  }

  const direction = tabOrder.indexOf(activeTab) > tabOrder.indexOf(prevTab) ? 1 : -1

  return (
    <div>
      <PageHeader title="Settings" subtitle="Manage your account and preferences" />

      <div className="max-w-2xl">
        {/* Tab nav */}
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex gap-0.5 mb-6 p-1 bg-surface-100 rounded-xl w-fit"
        >
          {TABS.map(tab => {
            const Icon = tab.icon
            const isActive = activeTab === tab.key
            return (
              <button
                key={tab.key}
                onClick={() => handleTabChange(tab.key)}
                className={`relative flex items-center gap-2 px-4 py-2 rounded-[10px] text-sm font-medium transition-colors ${
                  isActive ? 'text-surface-900' : 'text-surface-500 hover:text-surface-700'
                }`}
              >
                {isActive && (
                  <motion.div
                    layoutId="settings-tab"
                    className="absolute inset-0 bg-white rounded-[10px]"
                    style={{ boxShadow: '0 1px 4px rgba(0,0,0,0.07)' }}
                    transition={{ type: 'spring', stiffness: 400, damping: 34 }}
                  />
                )}
                <Icon size={14} className="relative z-10" strokeWidth={1.8} />
                <span className="relative z-10">{tab.label}</span>
              </button>
            )
          })}
        </motion.div>

        {/* Tab content with direction-aware slide */}
        <AnimatePresence mode="wait" custom={direction}>
          {activeTab === 'profile' && (
            <motion.div
              key="profile"
              custom={direction}
              initial={{ opacity: 0, x: direction * 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: direction * -20 }}
              transition={{ duration: 0.22, ease: [0.25, 0.46, 0.45, 0.94] }}
              className="space-y-4"
            >
              {/* Profile header with gradient border avatar */}
              <div className="card">
                <div className="flex items-center gap-4">
                  <div className="relative">
                    {/* Rotating gradient border */}
                    <div className="w-14 h-14 rounded-xl relative">
                      <motion.div
                        className="absolute inset-0 rounded-xl"
                        style={{
                          background: 'conic-gradient(from 0deg, #3B82F6, #22C55E, #8B5CF6, #3B82F6)',
                          padding: 2,
                        }}
                        animate={{ rotate: 360 }}
                        transition={{ duration: 4, repeat: Infinity, ease: 'linear' }}
                      />
                      <div className="relative z-10 w-full h-full rounded-xl bg-surface-950 flex items-center justify-center text-white text-lg font-bold select-none"
                        style={{ margin: 2, width: 'calc(100% - 4px)', height: 'calc(100% - 4px)', position: 'absolute', inset: 2 }}
                      >
                        {initials}
                      </div>
                    </div>
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-surface-950" style={{ letterSpacing: '-0.02em' }}>
                      {user?.full_name}
                    </h2>
                    <p className="text-sm text-surface-500 capitalize mt-0.5">{roleName}</p>
                    <p className="text-xs text-surface-400 mt-0.5">
                      Member since {formatDate(user?.created_at)}
                    </p>
                  </div>
                </div>
              </div>

              {/* Personal info */}
              <motion.div
                className="card"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.08 }}
              >
                <h3 className="text-xs font-semibold text-surface-500 uppercase tracking-widest mb-4" style={{ letterSpacing: '0.08em' }}>
                  Personal Information
                  <motion.div
                    initial={{ scaleX: 0, originX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ delay: 0.2, duration: 0.4 }}
                    className="h-px bg-gradient-to-r from-primary-300 to-transparent mt-2"
                  />
                </h3>
                <InfoRow label="Full Name"     value={user?.full_name}          icon={User}     />
                <InfoRow label="Email"         value={user?.email}              icon={Mail}     />
                <InfoRow label="Phone"         value={user?.phone}              icon={Phone}    />
                <InfoRow label="Date of Birth" value={formatDate(user?.date_of_birth)} icon={Calendar} />
              </motion.div>
            </motion.div>
          )}

          {activeTab === 'security' && (
            <motion.div
              key="security"
              custom={direction}
              initial={{ opacity: 0, x: direction * 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: direction * -20 }}
              transition={{ duration: 0.22, ease: [0.25, 0.46, 0.45, 0.94] }}
              className="space-y-4"
            >
              <div className="card">
                <h3 className="text-xs font-semibold text-surface-500 uppercase tracking-widest mb-4" style={{ letterSpacing: '0.08em' }}>
                  Account Security
                  <motion.div
                    initial={{ scaleX: 0, originX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ delay: 0.15, duration: 0.4 }}
                    className="h-px bg-gradient-to-r from-primary-300 to-transparent mt-2"
                  />
                </h3>
                <InfoRow label="Password"       value="••••••••••"                                icon={Shield}  />
                <InfoRow label="Account Status" value={user?.is_active ? 'Active' : 'Inactive'}              />
                <InfoRow label="Email Verified" value={user?.is_verified ? 'Verified' : 'Pending'}           />
                <InfoRow label="Role"           value={roleName.toUpperCase()}                                />
              </div>

              <div className="card">
                <h3 className="text-xs font-semibold text-surface-500 uppercase tracking-widest mb-4" style={{ letterSpacing: '0.08em' }}>
                  Session
                  <motion.div
                    initial={{ scaleX: 0, originX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ delay: 0.2, duration: 0.4 }}
                    className="h-px bg-gradient-to-r from-primary-300 to-transparent mt-2"
                  />
                </h3>
                <div className="flex items-center justify-between py-3 border-b border-surface-100">
                  <div className="flex items-center gap-2.5">
                    <motion.div
                      className="w-2 h-2 rounded-full bg-accent-500"
                      animate={{
                        boxShadow: ['0 0 0 0 rgba(34,197,94,0.4)', '0 0 0 5px rgba(34,197,94,0)', '0 0 0 0 rgba(34,197,94,0)'],
                      }}
                      transition={{ duration: 2, repeat: Infinity }}
                    />
                    <span className="text-sm text-surface-600">Current session</span>
                  </div>
                  <span className="text-xs font-semibold text-accent-600 bg-accent-50 px-2.5 py-1 rounded-full border border-accent-100">Active</span>
                </div>
                <div className="flex items-center justify-between py-3">
                  <span className="text-sm text-surface-600">Last login</span>
                  <span className="text-sm font-medium text-surface-900">Current session</span>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'preferences' && (
            <motion.div
              key="preferences"
              custom={direction}
              initial={{ opacity: 0, x: direction * 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: direction * -20 }}
              transition={{ duration: 0.22, ease: [0.25, 0.46, 0.45, 0.94] }}
              className="space-y-4"
            >
              <div className="card">
                <h3 className="text-xs font-semibold text-surface-500 uppercase tracking-widest mb-4" style={{ letterSpacing: '0.08em' }}>
                  Display
                  <motion.div
                    initial={{ scaleX: 0, originX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ delay: 0.15, duration: 0.4 }}
                    className="h-px bg-gradient-to-r from-primary-300 to-transparent mt-2"
                  />
                </h3>
                <PrefRow label="Compact Tables"     description="Use smaller row heights in data tables"    enabled={false} />
                <PrefRow label="Show Claim Amounts" description="Display monetary values in claim lists"     enabled={true}  />
                <PrefRow label="Animations"         description="Enable motion animations throughout the UI" enabled={true}  />
              </div>

              <div className="card">
                <h3 className="text-xs font-semibold text-surface-500 uppercase tracking-widest mb-4" style={{ letterSpacing: '0.08em' }}>
                  Notifications
                  <motion.div
                    initial={{ scaleX: 0, originX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ delay: 0.2, duration: 0.4 }}
                    className="h-px bg-gradient-to-r from-primary-300 to-transparent mt-2"
                  />
                </h3>
                <PrefRow label="Claim Status Updates" description="Get notified when your claim status changes" enabled={true}  />
                <PrefRow label="Document Requests"    description="Receive alerts when documents are required"  enabled={true}  />
                <PrefRow label="Marketing Emails"     description="Receive product updates and announcements"   enabled={false} />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
