import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

const STAGES = [
  { id: 'submit',   label: 'Claim Submitted',      x: 60  },
  { id: 'docs',     label: 'Documents Received',   x: 185 },
  { id: 'verify',   label: 'Verification Started', x: 310 },
  { id: 'review',   label: 'Review In Progress',   x: 435 },
  { id: 'approved', label: 'Approval Completed',   x: 560 },
]

const NODE_Y = 72
const R = 11

// Pre-calculated segment paths
const segments = [
  { d: `M${60 + R},${NODE_Y} L${185 - R},${NODE_Y}`,     delay: 0.08, dur: 0.32 },
  { d: `M${185 + R},${NODE_Y} L${310 - R},${NODE_Y}`,    delay: 0.45, dur: 0.32 },
  { d: `M${310 + R},${NODE_Y} L${435 - R},${NODE_Y}`,    delay: 0.82, dur: 0.32 },
  { d: `M${435 + R},${NODE_Y} L${560 - R},${NODE_Y}`,    delay: 1.19, dur: 0.32 },
]

const nodeDelays = [0.0, 0.42, 0.79, 1.16, 1.53]
const labelDelays = nodeDelays.map(d => d + 0.12)
const LOGO_DELAY  = 1.82
const EXIT_DELAY  = 2.48

export default function Preloader({ onComplete }) {
  const [visible, setVisible] = useState(true)

  useEffect(() => {
    const t = setTimeout(() => setVisible(false), EXIT_DELAY * 1000)
    const t2 = setTimeout(onComplete, (EXIT_DELAY + 0.45) * 1000)
    return () => { clearTimeout(t); clearTimeout(t2) }
  }, [onComplete])

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="preloader"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.45, ease: [0.25, 0.46, 0.45, 0.94] }}
          className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-white"
        >
          {/* Claim workflow SVG */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
          >
            <svg
              viewBox="0 0 620 148"
              width="620"
              height="148"
              style={{ maxWidth: '90vw' }}
              aria-label="ClaimX workflow"
            >
              {/* Track lines (background) */}
              {segments.map((seg, i) => (
                <path
                  key={`track-${i}`}
                  d={seg.d}
                  stroke="#E4E4E7"
                  strokeWidth="2"
                  fill="none"
                  strokeLinecap="round"
                />
              ))}

              {/* Animated progress lines */}
              {segments.map((seg, i) => (
                <motion.path
                  key={`seg-${i}`}
                  d={seg.d}
                  stroke="#3B82F6"
                  strokeWidth="2"
                  fill="none"
                  strokeLinecap="round"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{
                    delay: seg.delay,
                    duration: seg.dur,
                    ease: [0.45, 0, 0.55, 1],
                  }}
                />
              ))}

              {/* Node circles - inactive (track) */}
              {STAGES.map((s) => (
                <circle
                  key={`track-node-${s.id}`}
                  cx={s.x} cy={NODE_Y} r={R}
                  fill="#F4F4F5"
                  stroke="#E4E4E7"
                  strokeWidth="2"
                />
              ))}

              {/* Node circles - animated active */}
              {STAGES.map((s, i) => (
                <motion.circle
                  key={`node-${s.id}`}
                  cx={s.x} cy={NODE_Y} r={R}
                  fill={i === STAGES.length - 1 ? '#22C55E' : '#3B82F6'}
                  initial={{ scale: 0, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  style={{ originX: `${s.x}px`, originY: `${NODE_Y}px` }}
                  transition={{
                    delay: nodeDelays[i],
                    duration: 0.22,
                    type: 'spring',
                    stiffness: 400,
                    damping: 22,
                  }}
                />
              ))}

              {/* Checkmarks inside nodes */}
              {STAGES.map((s, i) => {
                const cx = s.x
                const cy = NODE_Y
                const isLast = i === STAGES.length - 1
                if (isLast) {
                  return (
                    <motion.path
                      key={`check-${s.id}`}
                      d={`M${cx - 5},${cy} L${cx - 1.5},${cy + 4} L${cx + 5},${cy - 4}`}
                      stroke="white"
                      strokeWidth="2"
                      fill="none"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      initial={{ pathLength: 0, opacity: 0 }}
                      animate={{ pathLength: 1, opacity: 1 }}
                      transition={{ delay: nodeDelays[i] + 0.12, duration: 0.25, ease: 'easeOut' }}
                    />
                  )
                }
                return (
                  <motion.circle
                    key={`dot-${s.id}`}
                    cx={cx} cy={cy} r={3}
                    fill="white"
                    initial={{ scale: 0, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    style={{ originX: `${cx}px`, originY: `${cy}px` }}
                    transition={{ delay: nodeDelays[i] + 0.08, duration: 0.15 }}
                  />
                )
              })}

              {/* Node labels */}
              {STAGES.map((s, i) => (
                <motion.text
                  key={`label-${s.id}`}
                  x={s.x}
                  y={NODE_Y + 30}
                  textAnchor="middle"
                  fill="#71717A"
                  fontSize="11"
                  fontFamily="Inter, system-ui, sans-serif"
                  fontWeight="500"
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: labelDelays[i], duration: 0.22 }}
                >
                  {s.label}
                </motion.text>
              ))}

              {/* Step numbers above nodes */}
              {STAGES.map((s, i) => (
                <motion.text
                  key={`num-${s.id}`}
                  x={s.x}
                  y={NODE_Y - 22}
                  textAnchor="middle"
                  fill="#A1A1AA"
                  fontSize="10"
                  fontFamily="Inter, system-ui, sans-serif"
                  fontWeight="600"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: labelDelays[i] + 0.05, duration: 0.2 }}
                >
                  0{i + 1}
                </motion.text>
              ))}
            </svg>
          </motion.div>

          {/* Logo reveal */}
          <motion.div
            className="mt-12 flex flex-col items-center gap-3"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: LOGO_DELAY, duration: 0.38, ease: [0.25, 0.46, 0.45, 0.94] }}
          >
            <div className="flex items-center gap-3">
              {/* Logo mark */}
              <motion.div
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{
                  delay: LOGO_DELAY + 0.05,
                  type: 'spring',
                  stiffness: 300,
                  damping: 22,
                }}
                className="w-9 h-9 rounded-[10px] bg-surface-900 flex items-center justify-center"
              >
                <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                  <path d="M3 9L7.5 13.5L15 5" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </motion.div>

              {/* Logo text */}
              <motion.span
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: LOGO_DELAY + 0.14, duration: 0.3 }}
                className="text-2xl font-bold tracking-tight text-surface-950"
                style={{ letterSpacing: '-0.03em' }}
              >
                ClaimX
              </motion.span>
            </div>

            {/* Tagline */}
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: LOGO_DELAY + 0.28, duration: 0.25 }}
              className="text-xs text-surface-400 font-medium tracking-widest uppercase"
              style={{ letterSpacing: '0.12em' }}
            >
              Insurance Platform
            </motion.p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
