import { motion } from 'framer-motion'

const STEPS = [
  { key: 'SUBMITTED',             label: 'Submitted'    },
  { key: 'UNDER_REVIEW',          label: 'Review'       },
  { key: 'DOCUMENT_VERIFICATION', label: 'Verification' },
  { key: 'FRAUD_ANALYSIS',        label: 'Analysis'     },
  { key: 'APPROVED',              label: 'Decision',     altKey: 'REJECTED' },
  { key: 'SETTLED',               label: 'Settled'      },
]

function getStepIndex(status) {
  if (status === 'REJECTED') return 4
  if (status === 'CANCELLED') return -1
  return STEPS.findIndex(s => s.key === status)
}

function getProgressPercent(currentIndex, total) {
  if (currentIndex <= 0) return 0
  return Math.round((currentIndex / (total - 1)) * 100)
}

export default function ClaimProgressTracker({ status }) {
  const currentIndex = getStepIndex(status)
  const isRejected = status === 'REJECTED'
  const progressPercent = getProgressPercent(currentIndex, STEPS.length)

  if (status === 'CANCELLED') return null

  return (
    <div className="w-full select-none">
      <div className="flex items-start">
        {STEPS.map((step, i) => {
          const isCompleted    = i < currentIndex
          const isCurrent      = i === currentIndex
          const isRejectedStep = isRejected && i === 4
          const isFuture       = i > currentIndex

          const nodeColor = isCompleted
            ? 'bg-accent-500 border-accent-500'
            : isRejectedStep
            ? 'bg-red-500 border-red-500'
            : isCurrent
            ? 'bg-primary-600 border-primary-600'
            : 'bg-white border-surface-300'

          const labelColor = isCompleted
            ? 'text-surface-700'
            : isRejectedStep
            ? 'text-red-600 font-semibold'
            : isCurrent
            ? 'text-primary-700 font-semibold'
            : 'text-surface-400'

          return (
            <div key={step.key} className="flex items-start flex-1 last:flex-none">
              <div className="flex flex-col items-center gap-2">
                {/* Node */}
                <motion.div
                  initial={{ scale: 0.4, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{
                    delay: i * 0.07,
                    type: 'spring',
                    stiffness: 380,
                    damping: 22,
                  }}
                  whileHover={{ scale: isCompleted || isCurrent ? 1.15 : 1 }}
                  className={`relative w-6 h-6 rounded-full border-2 flex items-center justify-center transition-colors duration-300 ${nodeColor}`}
                  style={isCurrent && !isRejectedStep ? {
                    boxShadow: '0 0 0 4px rgba(37,99,235,0.15)',
                  } : {}}
                >
                  {/* Active node pulse ring */}
                  {isCurrent && !isRejectedStep && (
                    <motion.div
                      className="absolute inset-0 rounded-full border-2 border-primary-400"
                      animate={{ scale: [1, 1.6], opacity: [0.6, 0] }}
                      transition={{ duration: 1.8, repeat: Infinity, ease: 'easeOut' }}
                    />
                  )}

                  {isCompleted && (
                    <motion.svg
                      width="10" height="10" viewBox="0 0 10 10" fill="none"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: i * 0.07 + 0.1 }}
                    >
                      <motion.path
                        d="M1.5 5L4 7.5L8.5 2.5"
                        stroke="white"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        initial={{ pathLength: 0 }}
                        animate={{ pathLength: 1 }}
                        transition={{ delay: i * 0.07 + 0.15, duration: 0.3 }}
                      />
                    </motion.svg>
                  )}
                  {isRejectedStep && (
                    <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                      <path d="M2 2L8 8M8 2L2 8" stroke="white" strokeWidth="1.8" strokeLinecap="round"/>
                    </svg>
                  )}
                  {isCurrent && !isRejectedStep && (
                    <div className="w-2 h-2 rounded-full bg-white" />
                  )}
                </motion.div>

                {/* Label */}
                <motion.span
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.07 + 0.12, duration: 0.2 }}
                  className={`text-[10px] leading-tight text-center whitespace-nowrap ${labelColor}`}
                >
                  {isRejectedStep ? 'Rejected' : step.label}
                </motion.span>
              </div>

              {/* Connector line */}
              {i < STEPS.length - 1 && (
                <div className="flex-1 mt-3 mx-1.5">
                  <div className="relative h-[2px] bg-surface-200 rounded-full overflow-hidden">
                    {isCompleted && (
                      <motion.div
                        className="absolute inset-y-0 left-0 bg-accent-400 rounded-full"
                        initial={{ width: '0%' }}
                        animate={{ width: '100%' }}
                        transition={{ delay: i * 0.07 + 0.05, duration: 0.35, ease: [0.25, 0.46, 0.45, 0.94] }}
                      />
                    )}
                    {isCurrent && i < currentIndex && (
                      <motion.div
                        className="absolute inset-y-0 left-0 w-full"
                        style={{
                          background: 'linear-gradient(90deg, #22C55E, #3B82F6)',
                        }}
                        initial={{ width: '0%' }}
                        animate={{ width: '50%' }}
                        transition={{ delay: i * 0.07 + 0.1, duration: 0.4 }}
                      />
                    )}
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>

      {/* Progress percentage */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.6 }}
        className="mt-3 flex items-center gap-2"
      >
        <div className="flex-1 h-1 bg-surface-100 rounded-full overflow-hidden">
          <motion.div
            className="h-full rounded-full"
            style={{ background: isRejected ? '#EF4444' : 'linear-gradient(90deg, #3B82F6, #22C55E)' }}
            initial={{ width: 0 }}
            animate={{ width: `${progressPercent}%` }}
            transition={{ delay: 0.7, duration: 0.6, ease: [0, 0, 0.2, 1] }}
          />
        </div>
        <span className="text-[10px] font-semibold text-surface-400 tabular-nums">{progressPercent}%</span>
      </motion.div>
    </div>
  )
}
