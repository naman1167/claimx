import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { toast } from 'react-toastify'
import { motion, AnimatePresence } from 'framer-motion'
import { Eye, EyeOff, ArrowRight, CheckCircle } from 'lucide-react'
import { getErrorMessage } from '../../utils/helpers'

const STAGES = [
  { label: 'Claim Filed',          color: '#3B82F6', bg: 'rgba(59,130,246,0.1)' },
  { label: 'Documents Uploaded',   color: '#F59E0B', bg: 'rgba(245,158,11,0.1)' },
  { label: 'Verification Started', color: '#8B5CF6', bg: 'rgba(139,92,246,0.1)' },
  { label: 'Under Review',         color: '#06B6D4', bg: 'rgba(6,182,212,0.1)'  },
  { label: 'Claim Approved',       color: '#22C55E', bg: 'rgba(34,197,94,0.1)'  },
]

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ email: '', password: '' })
  const [showPwd, setShowPwd] = useState(false)
  const [loading, setLoading] = useState(false)
  const [focused, setFocused] = useState(null)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      const user = await login(form.email, form.password)
      const redirectMap = { ADMIN: '/admin', CLAIMS_OFFICER: '/officer', CUSTOMER: '/dashboard' }
      navigate(redirectMap[user.role?.name] || '/dashboard', { replace: true })
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex bg-white">

      {/* Left panel — animated claim journey */}
      <div
        className="hidden lg:flex flex-col w-[480px] flex-shrink-0 relative overflow-hidden"
        style={{ background: '#09090B' }}
      >
        {/* Subtle grid */}
        <div
          className="absolute inset-0 pointer-events-none opacity-[0.05]"
          style={{
            backgroundImage: `linear-gradient(rgba(255,255,255,0.8) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.8) 1px, transparent 1px)`,
            backgroundSize: '40px 40px',
          }}
        />

        <div className="relative z-10 flex flex-col h-full p-10">
          {/* Logo */}
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-[8px] bg-white/10 border border-white/10 flex items-center justify-center">
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                <path d="M1.5 6L4.5 9L10.5 3" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
            <span className="text-white text-[15px] font-bold" style={{ letterSpacing: '-0.02em' }}>ClaimX</span>
          </div>

          {/* Main content */}
          <div className="flex-1 flex flex-col justify-center">
            <motion.h2
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15, duration: 0.5 }}
              className="text-[38px] font-extrabold text-white leading-tight mb-3"
              style={{ letterSpacing: '-0.04em' }}
            >
              Every claim,
              <br />
              <span className="text-white/50">every step,</span>
              <br />
              tracked.
            </motion.h2>

            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.3 }}
              className="text-white/40 text-sm mb-12 leading-relaxed"
            >
              Full visibility from submission to settlement.
            </motion.p>

            {/* Animated workflow */}
            <div className="space-y-2.5">
              {STAGES.map(({ label, color, bg }, i) => (
                <motion.div
                  key={label}
                  initial={{ opacity: 0, x: -16 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.4 + i * 0.1, duration: 0.35 }}
                  className="flex items-center gap-3"
                >
                  {/* Connector line */}
                  {i > 0 && (
                    <div className="absolute" />
                  )}
                  <div
                    className="w-8 h-8 rounded-[9px] flex items-center justify-center flex-shrink-0"
                    style={{ background: bg, border: `1px solid ${color}22` }}
                  >
                    {i === STAGES.length - 1 ? (
                      <CheckCircle size={14} style={{ color }} />
                    ) : (
                      <div className="w-2 h-2 rounded-full" style={{ background: color }} />
                    )}
                  </div>

                  <div className="flex-1 flex items-center gap-3">
                    <span className="text-sm text-white/70 font-medium">{label}</span>
                    {i < STAGES.length - 1 && (
                      <motion.div
                        className="h-px flex-1"
                        style={{ background: `linear-gradient(90deg, ${color}40, transparent)` }}
                        initial={{ scaleX: 0, originX: 0 }}
                        animate={{ scaleX: 1 }}
                        transition={{ delay: 0.5 + i * 0.1, duration: 0.4 }}
                      />
                    )}
                  </div>

                  {i === STAGES.length - 1 && (
                    <motion.span
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: 1.0 }}
                      className="text-xs font-semibold px-2.5 py-1 rounded-full"
                      style={{ background: bg, color, border: `1px solid ${color}33` }}
                    >
                      Settled
                    </motion.span>
                  )}
                </motion.div>
              ))}
            </div>
          </div>

          {/* Bottom status */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1.2 }}
            className="flex items-center gap-2 px-3 py-2.5 rounded-[10px]"
            style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)' }}
          >
            <span className="w-2 h-2 rounded-full bg-accent-400 animate-pulse-dot flex-shrink-0" />
            <span className="text-white/40 text-xs">All systems operational</span>
            <span className="ml-auto text-white/25 text-xs">99.9% uptime</span>
          </motion.div>
        </div>
      </div>

      {/* Right panel — form */}
      <div className="flex-1 flex items-center justify-center px-8 py-12 bg-surface-50">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.25, 0.46, 0.45, 0.94] }}
          className="w-full max-w-[360px]"
        >
          {/* Mobile logo */}
          <div className="lg:hidden flex items-center gap-2.5 mb-10">
            <div className="w-7 h-7 rounded-[8px] bg-surface-950 flex items-center justify-center">
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                <path d="M1.5 6L4.5 9L10.5 3" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
            <span className="text-[15px] font-bold text-surface-950">ClaimX</span>
          </div>

          <div className="mb-8">
            <h1 className="text-2xl font-bold text-surface-950 mb-1.5" style={{ letterSpacing: '-0.03em' }}>
              Welcome back
            </h1>
            <p className="text-sm text-surface-500">
              Don't have an account?{' '}
              <Link to="/register" className="font-semibold text-primary-600 hover:text-primary-700 transition-colors">
                Sign up free
              </Link>
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="form-group">
              <label className="label">Email</label>
              <input
                type="email"
                className="input"
                placeholder="you@company.com"
                value={form.email}
                onFocus={() => setFocused('email')}
                onBlur={() => setFocused(null)}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label className="label">Password</label>
              <div className="relative">
                <input
                  type={showPwd ? 'text' : 'password'}
                  className="input pr-10"
                  placeholder="••••••••"
                  value={form.password}
                  onFocus={() => setFocused('password')}
                  onBlur={() => setFocused(null)}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPwd(v => !v)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-surface-400 hover:text-surface-600 transition-colors p-0.5"
                >
                  {showPwd ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            <motion.button
              type="submit"
              className="btn-primary w-full py-2.5 text-sm mt-1"
              disabled={loading}
              whileTap={{ scale: 0.98 }}
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <motion.span
                    animate={{ rotate: 360 }}
                    transition={{ duration: 0.8, repeat: Infinity, ease: 'linear' }}
                    className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full"
                  />
                  Signing in…
                </span>
              ) : (
                <>Sign In <ArrowRight size={14} /></>
              )}
            </motion.button>
          </form>

          {/* Demo credentials */}
          <div className="mt-6 p-4 rounded-xl border border-surface-200 bg-white">
            <p className="text-xs font-semibold text-surface-700 mb-2">Demo Access</p>
            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-surface-500">Admin</span>
                <span className="font-mono text-surface-600">admin@claimx.com</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-surface-500">Password</span>
                <span className="font-mono text-surface-600">Admin@ClaimX2024!</span>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  )
}
