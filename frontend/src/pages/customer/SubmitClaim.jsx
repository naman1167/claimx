import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { claimsApi } from '../../services/api'
import { toast } from 'react-toastify'
import { getErrorMessage } from '../../utils/helpers'
import { ArrowRight, ArrowLeft, Check, FileText, AlignLeft, Eye, DollarSign, Calendar } from 'lucide-react'

const CLAIM_TYPES = [
  'Auto Accident', 'Property Damage', 'Medical Expenses',
  'Life Insurance', 'Travel Insurance', 'Home Insurance',
  'Business Interruption', 'Liability Claim', 'Other',
]

const STEPS = [
  { key: 'type',    label: 'Claim Type',  icon: FileText },
  { key: 'details', label: 'Details',     icon: AlignLeft },
  { key: 'review',  label: 'Review',      icon: Eye },
]

function StepCircle({ index, currentStep, total }) {
  const done    = index < currentStep
  const current = index === currentStep

  return (
    <div className="flex items-center">
      <motion.div
        className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold border-2 transition-colors relative"
        animate={{
          background: done ? '#22C55E' : current ? '#2563EB' : 'transparent',
          borderColor: done ? '#22C55E' : current ? '#2563EB' : '#E4E4E7',
          color: done || current ? '#FFFFFF' : '#A1A1AA',
        }}
        transition={{ duration: 0.22 }}
      >
        {/* Pulse ring for current step */}
        {current && (
          <motion.div
            className="absolute inset-0 rounded-full border-2 border-primary-400"
            animate={{ scale: [1, 1.5], opacity: [0.5, 0] }}
            transition={{ duration: 1.6, repeat: Infinity }}
          />
        )}

        {done ? (
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
            <motion.path
              d="M2 6L5 9L10 3"
              stroke="white"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.3 }}
            />
          </svg>
        ) : (
          <span>{index + 1}</span>
        )}
      </motion.div>

      {index < total - 1 && (
        <motion.div
          className="w-16 sm:w-24 h-[2px] mx-1"
          animate={{ background: done ? '#22C55E' : '#E4E4E7' }}
          transition={{ duration: 0.3 }}
        />
      )}
    </div>
  )
}

export default function SubmitClaim() {
  const navigate = useNavigate()
  const [loading, setLoading] = useState(false)
  const [step, setStep] = useState(0)
  const [form, setForm] = useState({
    claim_type: '',
    description: '',
    incident_date: '',
    claim_amount: '',
  })

  const set = (field) => (e) => setForm(f => ({ ...f, [field]: e.target.value }))

  const canNext = () => {
    if (step === 0) return form.claim_type && form.incident_date
    if (step === 1) return form.claim_amount && form.description.length >= 20
    return true
  }

  const handleSubmit = async () => {
    setLoading(true)
    try {
      const { data } = await claimsApi.create({ ...form, claim_amount: parseFloat(form.claim_amount) })
      toast.success(`Claim ${data.claim_number} submitted!`)
      navigate(`/claims/${data.id}`)
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  const descLen = form.description.length
  const descOk  = descLen >= 20

  return (
    <div>
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8"
      >
        <h1 className="text-xl font-bold text-surface-950 mb-1" style={{ letterSpacing: '-0.025em' }}>
          Submit a New Claim
        </h1>
        <p className="text-sm text-surface-500">Complete each step to file your insurance claim.</p>
      </motion.div>

      <div className="max-w-xl">
        {/* Step indicator */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex items-center mb-8"
        >
          {STEPS.map((s, i) => (
            <div key={s.key} className="flex items-center">
              <StepCircle index={i} currentStep={step} total={STEPS.length} />
            </div>
          ))}
          <div className="ml-4 flex-1 hidden sm:block">
            <AnimatePresence mode="wait">
              <motion.p
                key={step}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18 }}
                className="text-xs font-semibold text-surface-900"
              >
                {STEPS[step].label}
              </motion.p>
            </AnimatePresence>
            <p className="text-xs text-surface-400">Step {step + 1} of {STEPS.length}</p>
          </div>
        </motion.div>

        {/* Progress bar with gradient leading edge */}
        <div className="w-full h-1.5 bg-surface-100 rounded-full mb-6 overflow-hidden relative">
          <motion.div
            className="h-full rounded-full relative"
            style={{ background: 'linear-gradient(90deg, #2563EB, #22C55E)' }}
            animate={{ width: `${((step + 1) / STEPS.length) * 100}%` }}
            transition={{ duration: 0.4, ease: [0, 0, 0.2, 1] }}
          >
            {/* Glowing leading edge */}
            <motion.div
              className="absolute right-0 top-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-white"
              style={{ boxShadow: '0 0 6px rgba(37,99,235,0.8)' }}
            />
          </motion.div>
        </div>

        {/* Card */}
        <div className="card">
          <AnimatePresence mode="wait">

            {/* Step 0: Claim Type */}
            {step === 0 && (
              <motion.div
                key="step0"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.22, ease: [0.25, 0.46, 0.45, 0.94] }}
                className="space-y-5"
              >
                <div>
                  <h2 className="text-base font-semibold text-surface-900 mb-0.5">What type of claim?</h2>
                  <p className="text-sm text-surface-500">Select the category that best describes your claim.</p>
                </div>

                {/* Claim type grid */}
                <div>
                  <label className="label mb-2">Claim Type</label>
                  <div className="grid grid-cols-2 gap-2">
                    {CLAIM_TYPES.map(t => (
                      <motion.button
                        key={t}
                        type="button"
                        whileTap={{ scale: 0.97 }}
                        onClick={() => setForm(f => ({ ...f, claim_type: t }))}
                        className={`relative text-left px-3 py-2.5 rounded-[10px] border text-sm font-medium transition-all ${
                          form.claim_type === t
                            ? 'border-primary-400 bg-primary-50 text-primary-800'
                            : 'border-surface-200 bg-white text-surface-700 hover:border-surface-300 hover:bg-surface-50'
                        }`}
                      >
                        {form.claim_type === t && (
                          <motion.div
                            layoutId="claim-type-selected"
                            className="absolute inset-0 rounded-[10px] border-2 border-primary-500"
                            transition={{ type: 'spring', stiffness: 400, damping: 28 }}
                          />
                        )}
                        <span className="relative z-10">{t}</span>
                        {form.claim_type === t && (
                          <motion.div
                            initial={{ scale: 0 }}
                            animate={{ scale: 1 }}
                            className="absolute top-2 right-2 w-4 h-4 rounded-full bg-primary-600 flex items-center justify-center"
                          >
                            <Check size={9} className="text-white" />
                          </motion.div>
                        )}
                      </motion.button>
                    ))}
                  </div>
                </div>

                <div className="form-group">
                  <label className="label">Date of Incident</label>
                  <div className="relative">
                    <Calendar size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-surface-400 pointer-events-none" />
                    <input
                      type="date"
                      className="input pl-9"
                      value={form.incident_date}
                      onChange={set('incident_date')}
                      max={new Date().toISOString().split('T')[0]}
                      required
                    />
                  </div>
                </div>
              </motion.div>
            )}

            {/* Step 1: Details */}
            {step === 1 && (
              <motion.div
                key="step1"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.22, ease: [0.25, 0.46, 0.45, 0.94] }}
                className="space-y-5"
              >
                <div>
                  <h2 className="text-base font-semibold text-surface-900 mb-0.5">Claim details</h2>
                  <p className="text-sm text-surface-500">Provide the financial and descriptive details.</p>
                </div>

                <div className="form-group">
                  <label className="label">Claim Amount (USD)</label>
                  <div className="relative">
                    <DollarSign size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-surface-400 pointer-events-none" />
                    <input
                      type="number"
                      className="input pl-9"
                      placeholder="0.00"
                      min="0.01"
                      step="0.01"
                      value={form.claim_amount}
                      onChange={set('claim_amount')}
                      required
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="label">Incident Description</label>
                  <textarea
                    className="input min-h-[110px] resize-none"
                    placeholder="Describe what happened in detail…"
                    value={form.description}
                    onChange={set('description')}
                    required
                  />
                  <div className="flex items-center justify-between mt-1.5">
                    <div className="flex items-center gap-1.5">
                      <motion.div
                        className="w-3.5 h-3.5 rounded-full flex items-center justify-center"
                        animate={{ background: descOk ? '#22C55E' : '#E4E4E7' }}
                      >
                        {descOk && (
                          <svg width="7" height="7" viewBox="0 0 7 7" fill="none">
                            <motion.path
                              d="M1 3.5L2.8 5.2L6 1.8"
                              stroke="white"
                              strokeWidth="1.4"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              initial={{ pathLength: 0 }}
                              animate={{ pathLength: 1 }}
                              transition={{ duration: 0.25 }}
                            />
                          </svg>
                        )}
                      </motion.div>
                      <span className={`text-xs transition-colors ${descOk ? 'text-accent-600' : 'text-surface-400'}`}>
                        {descOk ? 'Minimum length met' : `${20 - descLen} more characters needed`}
                      </span>
                    </div>
                    <span className="text-xs text-surface-400">{descLen}</span>
                  </div>
                </div>
              </motion.div>
            )}

            {/* Step 2: Review */}
            {step === 2 && (
              <motion.div
                key="step2"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.22, ease: [0.25, 0.46, 0.45, 0.94] }}
                className="space-y-5"
              >
                <div>
                  <h2 className="text-base font-semibold text-surface-900 mb-0.5">Review your claim</h2>
                  <p className="text-sm text-surface-500">Confirm the details before submitting.</p>
                </div>

                <dl className="divide-y divide-surface-100">
                  {[
                    { label: 'Claim Type',     value: form.claim_type },
                    { label: 'Incident Date',  value: form.incident_date },
                    { label: 'Claim Amount',   value: `$${parseFloat(form.claim_amount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}`, accent: true },
                  ].map(({ label, value, accent }, i) => (
                    <motion.div
                      key={label}
                      initial={{ opacity: 0, x: 8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.06, duration: 0.2 }}
                      className="flex justify-between items-center py-3"
                    >
                      <dt className="text-sm text-surface-500">{label}</dt>
                      <dd className={`text-sm font-semibold ${accent ? 'text-surface-900 text-base' : 'text-surface-800'}`}>{value}</dd>
                    </motion.div>
                  ))}
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.2 }}
                    className="py-3"
                  >
                    <dt className="text-sm text-surface-500 mb-2">Description</dt>
                    <dd className="text-sm text-surface-700 leading-relaxed bg-surface-50 rounded-[8px] p-3 border border-surface-100">
                      {form.description}
                    </dd>
                  </motion.div>
                </dl>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Navigation */}
          <div className="flex justify-between items-center mt-7 pt-5 border-t border-surface-100">
            {step > 0 ? (
              <motion.button whileTap={{ scale: 0.97 }} className="btn-secondary text-sm py-2 flex items-center gap-1.5" onClick={() => setStep(s => s - 1)}>
                <ArrowLeft size={13} /> Back
              </motion.button>
            ) : (
              <button className="btn-secondary text-sm py-2" onClick={() => navigate(-1)}>Cancel</button>
            )}

            {step < 2 ? (
              <motion.button
                whileTap={{ scale: 0.97 }}
                className="btn-primary text-sm py-2"
                onClick={() => setStep(s => s + 1)}
                disabled={!canNext()}
              >
                Continue <ArrowRight size={13} />
              </motion.button>
            ) : (
              <motion.button
                whileTap={{ scale: 0.97 }}
                className="btn-primary text-sm py-2 px-6 relative overflow-hidden"
                onClick={handleSubmit}
                disabled={loading}
              >
                {loading ? (
                  <span className="flex items-center gap-2">
                    <motion.span
                      animate={{ rotate: 360 }}
                      transition={{ duration: 0.7, repeat: Infinity, ease: 'linear' }}
                      className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full"
                    />
                    Submitting…
                  </span>
                ) : (
                  <>Submit Claim <Check size={13} /></>
                )}
              </motion.button>
            )}
          </div>
        </div>

        {/* Note */}
        <motion.div
          initial={{ opacity: 0, x: -8 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.3 }}
          className="mt-4 p-4 bg-blue-50 rounded-xl border border-blue-100 border-l-4 border-l-primary-500"
        >
          <p className="text-xs text-blue-700">
            <span className="font-semibold">Next step:</span> After submission, upload supporting documents from the claim detail page to speed up verification.
          </p>
        </motion.div>
      </div>
    </div>
  )
}
