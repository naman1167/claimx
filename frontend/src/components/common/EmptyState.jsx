import { motion } from 'framer-motion'
import { FileText, FolderOpen, Activity, Users, Inbox } from 'lucide-react'

const presets = {
  claims:    { icon: FileText,    title: 'No claims yet',      desc: 'Your submitted claims will appear here once you file one.' },
  documents: { icon: FolderOpen,  title: 'No documents',       desc: 'Upload supporting documents to speed up claim processing.' },
  activity:  { icon: Activity,    title: 'No activity yet',    desc: 'Recent platform activity will appear here.' },
  users:     { icon: Users,       title: 'No users found',     desc: 'Registered users will be listed here.' },
  default:   { icon: Inbox,       title: 'Nothing here',       desc: 'No data to display at the moment.' },
}

export default function EmptyState({ type = 'default', title, description, action }) {
  const preset = presets[type] || presets.default
  const Icon = preset.icon

  return (
    <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
      {/* Icon with floating animation */}
      <motion.div
        className="relative mb-5"
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ type: 'spring', stiffness: 300, damping: 22 }}
      >
        {/* Radial glow behind icon */}
        <div
          className="absolute inset-0 rounded-2xl"
          style={{
            background: 'radial-gradient(circle at center, rgba(59,130,246,0.08) 0%, transparent 70%)',
            transform: 'scale(2)',
          }}
        />

        {/* Main icon — floating */}
        <motion.div
          animate={{ y: [0, -6, 0] }}
          transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
          className="w-16 h-16 rounded-2xl bg-surface-100 border border-surface-200 flex items-center justify-center relative"
        >
          <Icon size={26} className="text-surface-400" strokeWidth={1.5} />
        </motion.div>

        {/* Decorative dots — independent float */}
        <motion.div
          animate={{ y: [0, -4, 0, 4, 0], x: [0, 3, 0, -3, 0] }}
          transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-primary-100 border-2 border-white"
        />
        <motion.div
          animate={{ y: [0, 4, 0, -4, 0], x: [0, -2, 0, 2, 0] }}
          transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut', delay: 0.8 }}
          className="absolute -bottom-1 -left-1 w-2 h-2 rounded-full bg-accent-100 border-2 border-white"
        />
      </motion.div>

      <motion.h3
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1, duration: 0.25 }}
        className="text-sm font-semibold text-surface-900 mb-1.5"
      >
        {title || preset.title}
      </motion.h3>

      <motion.p
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.18, duration: 0.25 }}
        className="text-sm text-surface-400 max-w-[220px] leading-relaxed"
      >
        {description || preset.desc}
      </motion.p>

      {action && (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.26, duration: 0.25 }}
          className="mt-5"
        >
          {action}
        </motion.div>
      )}
    </div>
  )
}
