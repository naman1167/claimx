import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { authApi } from '../../services/api'
import { toast } from 'react-toastify'
import { motion, AnimatePresence } from 'framer-motion'
import { ArrowRight, ArrowLeft, Check, Shield, User, ClipboardList, FileText } from 'lucide-react'
import { getErrorMessage } from '../../utils/helpers'

const ROLES = [
  {
    key: 'CUSTOMER',
    label: 'Customer',
    subtitle: 'Submit and track insurance claims',
    icon: User,
    color: 'blue',
    features: ['Submit claims online', 'Track claim status', 'Upload documents', 'View settlement details'],
  },
  {
    key: 'CLAIMS_OFFICER',
    label: 'Claims Officer',
    subtitle: 'Review and process claims',
    icon: ClipboardList,
    color: 'violet',
    features: ['Review submitted claims', 'Approve or reject claims', 'Fraud risk analysis', 'Manage claim workflow'],
  },
]

const STEPS = [
  { key: 'role',     label: 'Choose Role',  subtitle: 'How will you use ClaimX?' },
  { key: 'name',     label: 'Your Name',    subtitle: "Let's start with the basics." },
  { key: 'contact',  label: 'Contact',      subtitle: 'How should we reach you?' },
  { key: 'password', label: 'Password',     subtitle: 'Secure your account.' },
]

export default function Register() {
  const navigate = useNavigate()
  const [step, setStep] = useState(0)
  const [form, setForm] = useState({ email: '', password: '', first_name: '', last_name: '', phone: '', role: '' })
  const [loading, setLoading] = useState(false)

  const set = (field) => (e) => setForm(f => ({ ...f, [field]: e.target.value }))

  const canProceed = () => {
    if (step === 0) return form.role !== ''
    if (step === 1) return form.first_name.trim() && form.last_name.trim()
    if (step === 2) return form.email.trim() && form.email.includes('@')
    if (step === 3) return form.password.length >= 8
    return true
  }

  const handleNext = () => {
    if (step < STEPS.length - 1) setStep(s => s + 1)
    else handleSubmit()
  }

  const handleSubmit = async () => {
    setLoading(true)
    try {
      await authApi.register(form)
      toast.success('Account created! Please sign in.')
      navigate('/login')
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  const isLastStep = step === STEPS.length - 1
  const selectedRole = ROLES.find(r => r.key === form.role)

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12 bg-surface-50">
      <div className="w-full max-w-sm">

        {/* Logo */}
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center justify-center gap-2.5 mb-10"
        >
          <div className="w-8 h-8 rounded-[9px] bg-surface-950 flex items-center justify-center">
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path d="M2 7L5.5 10.5L12 3.5" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
          <span className="text-[16px] font-bold text-surface-950" style={{ letterSpacing: '-0.02em' }}>ClaimX</span>
        </motion.div>

        {/* Step indicator */}
        <div className="flex items-center gap-2 justify-center mb-8">
          {STEPS.map((s, i) => (
            <div key={s.key} className="flex items-center gap-2">
              <motion.div
                animate={{
                  background: i < step ? '#22C55E' : i === step ? '#2563EB' : '#E4E4E7',
                  scale: i === step ? 1 : 0.85,
                }}
                transition={{ duration: 0.2 }}
                className="w-7 h-7 rounded-full flex items-center justify-center"
              >
                {i < step ? (
                  <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                    <path d="M1.5 5L4 7.5L8.5 2.5" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                ) : (
                  <span className={`text-xs font-bold ${i === step ? 'text-white' : 'text-surface-400'}`}>{i + 1}</span>
                )}
              </motion.div>
              {i < STEPS.length - 1 && (
                <motion.div
                  className="w-6 h-px"
                  animate={{ background: i < step ? '#22C55E' : '#E4E4E7' }}
                  transition={{ duration: 0.3 }}
                />
              )}
            </div>
          ))}
        </div>

        {/* Card */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="bg-white rounded-2xl border border-surface-200 overflow-hidden"
          style={{ boxShadow: '0 4px 24px rgba(0,0,0,0.06)' }}
        >
          {/* Progress bar */}
          <div className="h-0.5 bg-surface-100">
            <motion.div
              className="h-full bg-primary-600"
              animate={{ width: `${((step + 1) / STEPS.length) * 100}%` }}
              transition={{ duration: 0.35, ease: [0, 0, 0.2, 1] }}
            />
          </div>

          <div className="p-7">
            {/* Step header */}
            <AnimatePresence mode="wait">
              <motion.div
                key={`header-${step}`}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
                className="mb-6"
              >
                <h1 className="text-xl font-bold text-surface-950 mb-1" style={{ letterSpacing: '-0.025em' }}>
                  {STEPS[step].label}
                </h1>
                <p className="text-sm text-surface-500">{STEPS[step].subtitle}</p>
              </motion.div>
            </AnimatePresence>

            {/* Step content */}
            <AnimatePresence mode="wait">
              {/* Step 0: Role Selection */}
              {step === 0 && (
                <motion.div
                  key="step-role"
                  initial={{ opacity: 0, x: 12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -12 }}
                  transition={{ duration: 0.22 }}
                  className="space-y-3"
                >
                  {ROLES.map((role, i) => {
                    const Icon = role.icon
                    const isSelected = form.role === role.key
                    const colorMap = {
                      blue: { bg: 'bg-blue-50', text: 'text-blue-600', border: 'border-blue-200', ring: 'ring-blue-500/20', iconBg: 'bg-blue-100' },
                      violet: { bg: 'bg-violet-50', text: 'text-violet-600', border: 'border-violet-200', ring: 'ring-violet-500/20', iconBg: 'bg-violet-100' },
                    }
                    const c = colorMap[role.color]

                    return (
                      <motion.button
                        key={role.key}
                        type="button"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.08, duration: 0.25 }}
                        onClick={() => setForm(f => ({ ...f, role: role.key }))}
                        className={`w-full text-left rounded-xl p-4 transition-all duration-200 border-2 ${
                          isSelected
                            ? `${c.border} ${c.bg} ring-2 ${c.ring}`
                            : 'border-surface-200 hover:border-surface-300 hover:bg-surface-50'
                        }`}
                        whileHover={{ scale: 1.01 }}
                        whileTap={{ scale: 0.99 }}
                      >
                        <div className="flex items-start gap-3.5">
                          {/* Icon */}
                          <motion.div
                            animate={{
                              scale: isSelected ? 1 : 0.92,
                              rotate: isSelected ? [0, -5, 5, 0] : 0,
                            }}
                            transition={{ duration: 0.3 }}
                            className={`w-10 h-10 rounded-[10px] flex items-center justify-center flex-shrink-0 transition-colors duration-200 ${
                              isSelected ? c.iconBg : 'bg-surface-100'
                            }`}
                          >
                            <Icon
                              size={18}
                              className={`transition-colors duration-200 ${isSelected ? c.text : 'text-surface-500'}`}
                              strokeWidth={1.8}
                            />
                          </motion.div>

                          {/* Content */}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between mb-0.5">
                              <h3 className={`text-sm font-semibold transition-colors duration-200 ${isSelected ? 'text-surface-900' : 'text-surface-700'}`}>
                                {role.label}
                              </h3>

                              {/* Radio indicator */}
                              <motion.div
                                className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors duration-200 ${
                                  isSelected ? `${c.border} ${c.bg}` : 'border-surface-300'
                                }`}
                              >
                                <AnimatePresence>
                                  {isSelected && (
                                    <motion.div
                                      initial={{ scale: 0 }}
                                      animate={{ scale: 1 }}
                                      exit={{ scale: 0 }}
                                      transition={{ type: 'spring', stiffness: 500, damping: 25 }}
                                      className={`w-2.5 h-2.5 rounded-full ${role.color === 'blue' ? 'bg-blue-500' : 'bg-violet-500'}`}
                                    />
                                  )}
                                </AnimatePresence>
                              </motion.div>
                            </div>

                            <p className="text-xs text-surface-500 mb-2.5">{role.subtitle}</p>

                            {/* Features */}
                            <AnimatePresence>
                              {isSelected && (
                                <motion.div
                                  initial={{ height: 0, opacity: 0 }}
                                  animate={{ height: 'auto', opacity: 1 }}
                                  exit={{ height: 0, opacity: 0 }}
                                  transition={{ duration: 0.25, ease: [0.25, 0.46, 0.45, 0.94] }}
                                  className="overflow-hidden"
                                >
                                  <div className="flex flex-wrap gap-1.5 pt-1">
                                    {role.features.map((feat, fi) => (
                                      <motion.span
                                        key={feat}
                                        initial={{ opacity: 0, scale: 0.9 }}
                                        animate={{ opacity: 1, scale: 1 }}
                                        transition={{ delay: fi * 0.05 }}
                                        className={`inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full ${c.bg} ${c.text}`}
                                      >
                                        <Check size={8} strokeWidth={3} />
                                        {feat}
                                      </motion.span>
                                    ))}
                                  </div>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        </div>
                      </motion.button>
                    )
                  })}
                </motion.div>
              )}

              {/* Step 1: Name */}
              {step === 1 && (
                <motion.div
                  key="step-name"
                  initial={{ opacity: 0, x: 12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -12 }}
                  transition={{ duration: 0.22 }}
                  className="space-y-4"
                >
                  {/* Selected role badge */}
                  {selectedRole && (
                    <motion.div
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full ${
                        selectedRole.color === 'blue' ? 'bg-blue-50 text-blue-600' : 'bg-violet-50 text-violet-600'
                      }`}
                    >
                      <selectedRole.icon size={11} strokeWidth={2.2} />
                      Registering as {selectedRole.label}
                    </motion.div>
                  )}
                  <div className="form-group">
                    <label className="label">First Name</label>
                    <input
                      className="input"
                      placeholder="John"
                      value={form.first_name}
                      onChange={set('first_name')}
                      autoFocus
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="label">Last Name</label>
                    <input
                      className="input"
                      placeholder="Doe"
                      value={form.last_name}
                      onChange={set('last_name')}
                      required
                    />
                  </div>
                </motion.div>
              )}

              {/* Step 2: Contact */}
              {step === 2 && (
                <motion.div
                  key="step-contact"
                  initial={{ opacity: 0, x: 12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -12 }}
                  transition={{ duration: 0.22 }}
                  className="space-y-4"
                >
                  <div className="form-group">
                    <label className="label">Email Address</label>
                    <input
                      type="email"
                      className="input"
                      placeholder="john@example.com"
                      value={form.email}
                      onChange={set('email')}
                      autoFocus
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="label">
                      Phone <span className="text-surface-400 font-normal">(optional)</span>
                    </label>
                    <input
                      type="tel"
                      className="input"
                      placeholder="+1 (555) 000-0000"
                      value={form.phone}
                      onChange={set('phone')}
                    />
                  </div>
                </motion.div>
              )}

              {/* Step 3: Password */}
              {step === 3 && (
                <motion.div
                  key="step-password"
                  initial={{ opacity: 0, x: 12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -12 }}
                  transition={{ duration: 0.22 }}
                  className="space-y-4"
                >
                  <div className="form-group">
                    <label className="label">Password</label>
                    <input
                      type="password"
                      className="input"
                      placeholder="Min 8 characters"
                      value={form.password}
                      onChange={set('password')}
                      autoFocus
                      required
                    />
                    {/* Password strength */}
                    {form.password.length > 0 && (
                      <div className="mt-2 space-y-1.5">
                        {[
                          { label: 'At least 8 characters',    pass: form.password.length >= 8           },
                          { label: 'One uppercase letter',      pass: /[A-Z]/.test(form.password)         },
                          { label: 'One digit',                 pass: /[0-9]/.test(form.password)         },
                        ].map(({ label, pass }) => (
                          <div key={label} className="flex items-center gap-2">
                            <div className={`w-3.5 h-3.5 rounded-full flex items-center justify-center flex-shrink-0 transition-colors ${pass ? 'bg-accent-500' : 'bg-surface-200'}`}>
                              {pass && (
                                <svg width="7" height="7" viewBox="0 0 7 7" fill="none">
                                  <path d="M1 3.5L2.8 5.2L6 1.8" stroke="white" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
                                </svg>
                              )}
                            </div>
                            <span className={`text-xs transition-colors ${pass ? 'text-accent-600' : 'text-surface-400'}`}>{label}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Navigation */}
            <div className={`flex gap-3 mt-7 ${step > 0 ? 'justify-between' : 'justify-end'}`}>
              {step > 0 && (
                <button
                  type="button"
                  onClick={() => setStep(s => s - 1)}
                  className="btn-secondary flex items-center gap-1.5 py-2 text-sm"
                >
                  <ArrowLeft size={13} /> Back
                </button>
              )}
              <motion.button
                type="button"
                onClick={handleNext}
                disabled={!canProceed() || loading}
                className="btn-primary flex-1 py-2.5 text-sm"
                whileTap={{ scale: 0.98 }}
              >
                {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <motion.span
                      animate={{ rotate: 360 }}
                      transition={{ duration: 0.8, repeat: Infinity, ease: 'linear' }}
                      className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full"
                    />
                    Creating account…
                  </span>
                ) : isLastStep ? (
                  <>Create Account <Check size={14} /></>
                ) : (
                  <>Continue <ArrowRight size={14} /></>
                )}
              </motion.button>
            </div>
          </div>
        </motion.div>

        <p className="text-center text-xs text-surface-400 mt-5">
          Already have an account?{' '}
          <Link to="/login" className="text-primary-600 font-semibold hover:text-primary-700 transition-colors">
            Sign in
          </Link>
        </p>

        <p className="text-center text-xs text-surface-300 mt-3">
          By creating an account you agree to our Terms & Privacy Policy.
        </p>
      </div>
    </div>
  )
}
