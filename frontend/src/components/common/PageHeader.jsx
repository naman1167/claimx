import { motion } from 'framer-motion'

export default function PageHeader({ title, subtitle, action }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-6">
      <div className="relative">
        <motion.h1
          initial={{ opacity: 0, x: -14 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ type: 'spring', stiffness: 320, damping: 26 }}
          className="text-xl font-bold text-surface-950 leading-tight"
          style={{ letterSpacing: '-0.025em' }}
        >
          {title}
        </motion.h1>

        {subtitle && (
          <motion.p
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1, duration: 0.25 }}
            className="text-sm text-surface-500 mt-1 leading-relaxed"
          >
            {subtitle}
          </motion.p>
        )}

        {/* Animated accent line */}
        <motion.div
          initial={{ scaleX: 0, originX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ delay: 0.2, duration: 0.45, ease: [0.25, 0.46, 0.45, 0.94] }}
          className="absolute -bottom-2 left-0 h-[2px] w-10 rounded-full"
          style={{ background: 'linear-gradient(90deg, rgba(59,130,246,0.6), transparent)' }}
        />
      </div>

      {action && (
        <motion.div
          initial={{ opacity: 0, x: 12, scale: 0.95 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 320, damping: 26, delay: 0.08 }}
          className="flex-shrink-0"
        >
          {action}
        </motion.div>
      )}
    </div>
  )
}
