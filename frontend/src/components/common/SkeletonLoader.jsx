import { motion } from 'framer-motion'

function Shimmer({ className = '', delay = 0 }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay, duration: 0.25 }}
      className={`skeleton rounded-xl ${className}`}
    />
  )
}

export function TableSkeleton({ rows = 5, cols = 5 }) {
  return (
    <div>
      <div className="flex gap-5 pb-3 border-b border-surface-100 mb-1">
        {Array.from({ length: cols }).map((_, i) => (
          <Shimmer key={i} className="h-3 flex-1" delay={i * 0.03} />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex gap-5 py-3.5 border-b border-surface-50 last:border-0">
          {Array.from({ length: cols }).map((_, j) => (
            <Shimmer key={j} className="h-4 flex-1" delay={i * 0.04 + j * 0.01} />
          ))}
        </div>
      ))}
    </div>
  )
}

export function CardSkeleton() {
  return (
    <div className="card space-y-4">
      <Shimmer className="h-3.5 w-1/3" delay={0} />
      <Shimmer className="h-9 w-2/5" delay={0.05} />
      <Shimmer className="h-3 w-3/5" delay={0.1} />
    </div>
  )
}

export function StatSkeleton({ delay = 0 }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.25 }}
      className="card"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-3 flex-1">
          <Shimmer className="h-3 w-20" />
          <Shimmer className="h-8 w-14" delay={0.04} />
          <Shimmer className="h-2.5 w-24" delay={0.08} />
        </div>
        <Shimmer className="w-9 h-9 rounded-[10px]" delay={0.02} />
      </div>
    </motion.div>
  )
}

export function DashboardSkeleton() {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2 }}
      className="space-y-5"
    >
      {/* Hero skeleton */}
      <Shimmer className="h-28 w-full" />

      {/* Stats row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <StatSkeleton key={i} delay={i * 0.06} />
        ))}
      </div>

      {/* Content card */}
      <div className="card space-y-4">
        <div className="flex justify-between">
          <Shimmer className="h-4 w-32" />
          <Shimmer className="h-4 w-16" delay={0.05} />
        </div>
        <TableSkeleton rows={4} cols={5} />
      </div>
    </motion.div>
  )
}
