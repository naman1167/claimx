import { motion } from 'framer-motion'

const statusConfig = {
  SUBMITTED:             { label: 'Submitted',        dot: 'bg-blue-500',    text: 'text-blue-700',   bg: 'bg-blue-50',    border: 'border-blue-100'   },
  UNDER_REVIEW:          { label: 'Under Review',     dot: 'bg-amber-500',   text: 'text-amber-700',  bg: 'bg-amber-50',   border: 'border-amber-100', pulse: true },
  DOCUMENT_VERIFICATION: { label: 'Doc Verification', dot: 'bg-sky-500',     text: 'text-sky-700',    bg: 'bg-sky-50',     border: 'border-sky-100',   pulse: true },
  FRAUD_ANALYSIS:        { label: 'Fraud Analysis',   dot: 'bg-orange-500',  text: 'text-orange-700', bg: 'bg-orange-50',  border: 'border-orange-100',pulse: true },
  APPROVED:              { label: 'Approved',          dot: 'bg-emerald-500', text: 'text-emerald-700',bg: 'bg-emerald-50', border: 'border-emerald-100' },
  REJECTED:              { label: 'Rejected',          dot: 'bg-red-500',     text: 'text-red-700',    bg: 'bg-red-50',     border: 'border-red-100'    },
  SETTLED:               { label: 'Settled',           dot: 'bg-teal-500',    text: 'text-teal-700',   bg: 'bg-teal-50',    border: 'border-teal-100'   },
  CANCELLED:             { label: 'Cancelled',         dot: 'bg-surface-400', text: 'text-surface-500',bg: 'bg-surface-100',border: 'border-surface-200'},
}

export default function ClaimStatusBadge({ status }) {
  const cfg = statusConfig[status] || { label: status, dot: 'bg-surface-400', text: 'text-surface-500', bg: 'bg-surface-100', border: 'border-surface-200' }

  return (
    <motion.span
      initial={{ scale: 0.7, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 380, damping: 20 }}
      whileHover={{ scale: 1.05, transition: { duration: 0.15 } }}
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border leading-none cursor-default ${cfg.bg} ${cfg.text} ${cfg.border}`}
      style={{ boxShadow: 'none' }}
    >
      <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${cfg.dot} ${cfg.pulse ? 'animate-pulse-dot' : ''}`} />
      {cfg.label}
    </motion.span>
  )
}
