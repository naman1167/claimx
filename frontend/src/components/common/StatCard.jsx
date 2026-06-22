import { useRef } from 'react'
import { motion, useInView } from 'framer-motion'
import AnimatedCounter from './AnimatedCounter'
import { TrendingUp, TrendingDown } from 'lucide-react'

const colorMap = {
  blue:   { icon: 'text-primary-600',  iconBg: 'bg-primary-50',  dot: 'bg-primary-500',  grad: 'from-primary-400 via-primary-500 to-primary-600'  },
  green:  { icon: 'text-accent-600',   iconBg: 'bg-accent-50',   dot: 'bg-accent-500',   grad: 'from-accent-400 via-accent-500 to-accent-600'   },
  amber:  { icon: 'text-amber-600',    iconBg: 'bg-amber-50',    dot: 'bg-amber-500',    grad: 'from-amber-400 via-amber-500 to-amber-600'    },
  rose:   { icon: 'text-red-600',      iconBg: 'bg-red-50',      dot: 'bg-red-500',      grad: 'from-red-400 via-red-500 to-red-600'      },
  cyan:   { icon: 'text-sky-600',      iconBg: 'bg-sky-50',      dot: 'bg-sky-500',      grad: 'from-sky-400 via-sky-500 to-sky-600'      },
  red:    { icon: 'text-red-600',      iconBg: 'bg-red-50',      dot: 'bg-red-500',      grad: 'from-red-400 via-red-500 to-red-600'      },
  purple: { icon: 'text-violet-600',   iconBg: 'bg-violet-50',   dot: 'bg-violet-500',   grad: 'from-violet-400 via-violet-500 to-violet-600'   },
  slate:  { icon: 'text-surface-600',  iconBg: 'bg-surface-100', dot: 'bg-surface-500',  grad: 'from-surface-300 via-surface-400 to-surface-500'  },
}

export default function StatCard({ label, value, icon: Icon, color = 'blue', sub, change }) {
  const c = colorMap[color] || colorMap.blue
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, margin: '-40px' })

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 12, scale: 0.97 }}
      animate={inView ? { opacity: 1, y: 0, scale: 1 } : {}}
      transition={{ type: 'spring', stiffness: 300, damping: 24 }}
      whileHover={{ y: -2, transition: { duration: 0.18 } }}
      className="card group relative overflow-hidden"
      style={{ transition: 'box-shadow 0.2s ease' }}
    >
      {/* Top gradient accent line */}
      <div className={`absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r ${c.grad} opacity-0 group-hover:opacity-100 transition-opacity duration-300`} />

      {/* Hover background tint */}
      <div className="absolute inset-0 bg-gradient-to-br from-transparent to-transparent group-hover:from-white group-hover:to-surface-50/50 transition-all duration-300 pointer-events-none rounded-xl" />

      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold text-surface-500 uppercase tracking-widest mb-3 leading-none" style={{ letterSpacing: '0.08em' }}>
            {label}
          </p>
          <p className="text-[28px] font-bold text-surface-950 leading-none tracking-tight mb-1" style={{ letterSpacing: '-0.03em' }}>
            {typeof value === 'number'
              ? <AnimatedCounter value={value} />
              : value
            }
          </p>
          {sub && (
            <p className="text-xs text-surface-400 mt-2 leading-tight">{sub}</p>
          )}
          {change !== undefined && (
            <div className={`inline-flex items-center gap-1 mt-2 text-xs font-semibold ${change >= 0 ? 'text-accent-600' : 'text-red-500'}`}>
              {change >= 0 ? <TrendingUp size={11} /> : <TrendingDown size={11} />}
              {Math.abs(change)}%
              <span className="text-surface-400 font-normal">vs last mo</span>
            </div>
          )}
        </div>

        {Icon && (
          <motion.div
            whileHover={{ scale: 1.12, rotate: -4 }}
            transition={{ type: 'spring', stiffness: 400, damping: 18 }}
            className={`w-9 h-9 rounded-[10px] ${c.iconBg} flex items-center justify-center flex-shrink-0`}
          >
            <Icon size={17} className={c.icon} strokeWidth={1.8} />
          </motion.div>
        )}
      </div>
    </motion.div>
  )
}
