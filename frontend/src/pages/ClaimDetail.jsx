import { useState, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence, useInView } from 'framer-motion'
import { useClaim } from '../hooks/useClaims'
import { useAuth } from '../context/AuthContext'
import { claimsApi, documentsApi, notesApi } from '../services/api'
import { toast } from 'react-toastify'
import ClaimStatusBadge from '../components/common/ClaimStatusBadge'
import ClaimProgressTracker from '../components/common/ClaimProgressTracker'
import { DashboardSkeleton } from '../components/common/SkeletonLoader'
import { formatCurrency, formatDate, formatDateTime, riskBadgeClass, getErrorMessage } from '../utils/helpers'
import {
  Upload, FileText, Clock, AlertTriangle, Download, Plus,
  User, Mail, Phone, Calendar, DollarSign, Hash,
  CheckCircle, XCircle, Play, Search, Shield, ArrowRight,
  MessageSquare, Eye
} from 'lucide-react'
import { staggerContainer, staggerItem, timelineItem } from '../utils/animations'

/* ─── Timeline Item ────────────────────────────────────────────── */
function TimelineItem({ item, isLast, index = 0 }) {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, margin: '-20px' })

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, x: -10 }}
      animate={inView ? { opacity: 1, x: 0 } : {}}
      transition={{ delay: index * 0.06, duration: 0.28, ease: [0.25, 0.46, 0.45, 0.94] }}
      className="flex gap-4"
    >
      <div className="flex flex-col items-center flex-shrink-0">
        <motion.div
          initial={{ scale: 0 }}
          animate={inView ? { scale: 1 } : {}}
          transition={{ delay: index * 0.06 + 0.05, type: 'spring', stiffness: 380, damping: 22 }}
          className="w-7 h-7 rounded-full bg-primary-50 border-2 border-primary-200 flex items-center justify-center mt-0.5"
        >
          <div className="w-2 h-2 rounded-full bg-primary-500" />
        </motion.div>
        {!isLast && (
          <motion.div
            initial={{ height: 0 }}
            animate={inView ? { height: '100%' } : {}}
            transition={{ delay: index * 0.06 + 0.15, duration: 0.4 }}
            className="w-px bg-surface-100 mt-1.5 mb-0.5 flex-1"
          />
        )}
      </div>
      <div className="pb-5 flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2 mb-1">
          <ClaimStatusBadge status={item.to_status} />
          <motion.span
            initial={{ opacity: 0 }}
            animate={inView ? { opacity: 1 } : {}}
            transition={{ delay: index * 0.06 + 0.1 }}
            className="text-[10px] text-surface-400 flex-shrink-0 mt-0.5"
          >
            {formatDateTime(item.created_at)}
          </motion.span>
        </div>
        {item.from_status && (
          <p className="text-xs text-surface-400 mt-1">
            from <span className="font-medium">{item.from_status.replace(/_/g, ' ')}</span>
          </p>
        )}
        {item.reason && (
          <p className="text-xs text-surface-500 mt-1.5 leading-relaxed">{item.reason}</p>
        )}
      </div>
    </motion.div>
  )
}

/* ─── Info Row ─────────────────────────────────────────────────── */
function InfoRow({ icon: Icon, label, value, color = 'surface', delay = 0 }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.25 }}
      className="flex items-center gap-3 py-2.5 border-b border-surface-50 last:border-0"
    >
      <div className={`w-8 h-8 rounded-[8px] flex items-center justify-center flex-shrink-0 ${
        color === 'blue' ? 'bg-blue-50' :
        color === 'green' ? 'bg-green-50' :
        color === 'amber' ? 'bg-amber-50' :
        color === 'violet' ? 'bg-violet-50' :
        'bg-surface-50'
      }`}>
        <Icon size={14} className={`${
          color === 'blue' ? 'text-blue-500' :
          color === 'green' ? 'text-green-500' :
          color === 'amber' ? 'text-amber-500' :
          color === 'violet' ? 'text-violet-500' :
          'text-surface-400'
        }`} strokeWidth={1.8} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-[10px] font-semibold text-surface-400 uppercase tracking-widest" style={{ letterSpacing: '0.08em' }}>{label}</p>
        <p className="text-sm font-medium text-surface-800 truncate">{value || '—'}</p>
      </div>
    </motion.div>
  )
}

/* ─── Review Step Card ─────────────────────────────────────────── */
function ReviewStepCard({ step, icon: Icon, title, description, isActive, isDone, onClick, disabled }) {
  return (
    <motion.button
      type="button"
      disabled={disabled || isDone}
      onClick={onClick}
      whileHover={!disabled && !isDone ? { scale: 1.01 } : {}}
      whileTap={!disabled && !isDone ? { scale: 0.99 } : {}}
      className={`w-full text-left rounded-xl p-4 transition-all duration-200 border-2 relative overflow-hidden ${
        isDone
          ? 'border-green-200 bg-green-50/50'
          : isActive
          ? 'border-primary-300 bg-primary-50/50 ring-2 ring-primary-500/10'
          : disabled
          ? 'border-surface-100 bg-surface-50/50 opacity-50'
          : 'border-surface-200 hover:border-surface-300'
      }`}
    >
      <div className="flex items-center gap-3">
        <motion.div
          animate={isDone ? { scale: [1, 1.15, 1] } : {}}
          transition={{ duration: 0.3 }}
          className={`w-10 h-10 rounded-[10px] flex items-center justify-center flex-shrink-0 ${
            isDone ? 'bg-green-100' : isActive ? 'bg-primary-100' : 'bg-surface-100'
          }`}
        >
          {isDone ? (
            <CheckCircle size={18} className="text-green-600" strokeWidth={2} />
          ) : (
            <Icon size={18} className={isActive ? 'text-primary-600' : 'text-surface-400'} strokeWidth={1.8} />
          )}
        </motion.div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className={`text-[10px] font-bold uppercase tracking-widest ${
              isDone ? 'text-green-600' : isActive ? 'text-primary-600' : 'text-surface-400'
            }`} style={{ letterSpacing: '0.08em' }}>Step {step}</span>
            {isDone && (
              <motion.span
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                className="text-[9px] font-bold text-green-600 bg-green-100 px-1.5 py-0.5 rounded-full"
              >
                DONE
              </motion.span>
            )}
          </div>
          <h3 className={`text-sm font-semibold mt-0.5 ${isDone ? 'text-green-800' : isActive ? 'text-surface-900' : 'text-surface-600'}`}>
            {title}
          </h3>
          <p className="text-[11px] text-surface-500 mt-0.5">{description}</p>
        </div>
        {isActive && !isDone && (
          <motion.div
            animate={{ x: [0, 4, 0] }}
            transition={{ duration: 1.5, repeat: Infinity }}
          >
            <ArrowRight size={16} className="text-primary-500" />
          </motion.div>
        )}
      </div>
      {/* Active glow */}
      {isActive && !isDone && (
        <motion.div
          className="absolute inset-0 rounded-xl"
          animate={{ boxShadow: ['0 0 0 0 rgba(37,99,235,0.1)', '0 0 0 6px rgba(37,99,235,0)', '0 0 0 0 rgba(37,99,235,0)'] }}
          transition={{ duration: 2, repeat: Infinity }}
        />
      )}
    </motion.button>
  )
}


/* ═══════════════════════════════════════════════════════════════════ */
/*  MAIN COMPONENT                                                    */
/* ═══════════════════════════════════════════════════════════════════ */
export default function ClaimDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { claim, loading, refresh } = useClaim(id)
  const { isOfficer, isAdmin, isCustomer } = useAuth()
  const fileInput = useRef()
  const [uploading, setUploading] = useState(false)
  const [noteText, setNoteText] = useState('')
  const [addingNote, setAddingNote] = useState(false)
  const [actionLoading, setActionLoading] = useState(null)
  const [rejectReason, setRejectReason] = useState('')
  const [approveAmount, setApproveAmount] = useState('')
  const [approveReason, setApproveReason] = useState('')
  const [showRejectModal, setShowRejectModal] = useState(false)
  const [showApproveModal, setShowApproveModal] = useState(false)
  const [expandedStep, setExpandedStep] = useState(null)

  const handleUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    try {
      await documentsApi.upload(id, file)
      toast.success('Document uploaded')
      refresh()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setUploading(false)
      e.target.value = ''
    }
  }

  const handleAddNote = async (e) => {
    e.preventDefault()
    if (!noteText.trim()) return
    setAddingNote(true)
    try {
      await notesApi.add(id, { content: noteText, note_type: 'INTERNAL', is_visible_to_customer: false })
      toast.success('Note added')
      setNoteText('')
      refresh()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setAddingNote(false)
    }
  }

  const advanceStatus = async (newStatus) => {
    setActionLoading(newStatus)
    try {
      await claimsApi.updateStatus(id, newStatus, null)
      toast.success(`Status updated → ${newStatus.replace(/_/g, ' ')}`)
      refresh()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setActionLoading(null)
    }
  }

  const handleApprove = async () => {
    if (!approveAmount) return toast.error('Enter approved amount')
    setActionLoading('APPROVED')
    try {
      await claimsApi.approve(id, parseFloat(approveAmount), approveReason || 'Claim approved after review')
      toast.success('🎉 Claim Approved!')
      setShowApproveModal(false)
      refresh()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setActionLoading(null)
    }
  }

  const handleReject = async () => {
    if (!rejectReason.trim()) return toast.error('Rejection reason is required')
    setActionLoading('REJECTED')
    try {
      await claimsApi.reject(id, rejectReason)
      toast.success('Claim Rejected')
      setShowRejectModal(false)
      refresh()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setActionLoading(null)
    }
  }

  if (loading) return <DashboardSkeleton />
  if (!claim) return (
    <div className="flex items-center justify-center py-24 text-surface-400 text-sm">
      Claim not found.
    </div>
  )

  const canUpload = isCustomer() || isOfficer() || isAdmin()
  const canNote   = isOfficer() || isAdmin()
  const canReview = isOfficer() || isAdmin()

  // Determine workflow state for review steps
  const statusOrder = ['SUBMITTED', 'UNDER_REVIEW', 'DOCUMENT_VERIFICATION', 'FRAUD_ANALYSIS', 'APPROVED', 'REJECTED']
  const currentIdx = statusOrder.indexOf(claim.status)
  const isTerminal = claim.status === 'APPROVED' || claim.status === 'REJECTED' || claim.status === 'SETTLED'

  return (
    <motion.div variants={staggerContainer} initial="initial" animate="animate" className="space-y-5">

      {/* Header */}
      <motion.div variants={staggerItem} className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div>
          <motion.div
            initial={{ opacity: 0, x: -12 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 24 }}
            className="flex items-center gap-2.5 mb-1"
          >
            <h1 className="text-lg font-bold text-surface-950" style={{ letterSpacing: '-0.025em' }}>
              {claim.claim_number}
            </h1>
            <ClaimStatusBadge status={claim.status} />
          </motion.div>
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.1 }}
            className="text-sm text-surface-500"
          >
            {claim.claim_type} · Submitted {formatDate(claim.created_at)}
          </motion.p>
        </div>
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: 'spring', stiffness: 380, damping: 20, delay: 0.1 }}
          className="flex items-center gap-2"
        >
          <span className="text-xs text-surface-400 font-medium">Priority:</span>
          <span className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${
            claim.priority === 'HIGH'
              ? 'bg-red-50 text-red-700 border-red-100'
              : claim.priority === 'MEDIUM'
              ? 'bg-amber-50 text-amber-700 border-amber-100'
              : 'bg-surface-100 text-surface-600 border-surface-200'
          }`}>
            {claim.priority}
          </span>
        </motion.div>
      </motion.div>

      {/* Progress tracker */}
      <motion.div
        variants={staggerItem}
        className="card"
        style={{ borderColor: 'rgba(37,99,235,0.1)' }}
      >
        <h2 className="text-xs font-semibold text-surface-500 uppercase tracking-widest mb-5" style={{ letterSpacing: '0.08em' }}>
          Claim Journey
        </h2>
        <ClaimProgressTracker status={claim.status} />
      </motion.div>

      {/* Main grid */}
      <div className="grid lg:grid-cols-3 gap-5">

        {/* Left column */}
        <div className="lg:col-span-2 space-y-5">

          {/* ── Customer / Claimant Info (visible to officer/admin) ── */}
          {canReview && claim.customer && (
            <motion.div variants={staggerItem} className="card">
              <h2 className="text-sm font-semibold text-surface-900 mb-4 pb-3 border-b border-surface-100 flex items-center gap-2">
                <User size={13} className="text-surface-400" strokeWidth={1.8} />
                Claimant Information
              </h2>
              <div>
                <InfoRow icon={User}     label="Full Name"    value={claim.customer.full_name || `${claim.customer.first_name} ${claim.customer.last_name}`} color="blue"   delay={0.05} />
                <InfoRow icon={Mail}     label="Email"        value={claim.customer.email}            color="violet" delay={0.08} />
                <InfoRow icon={Phone}    label="Phone"        value={claim.customer.phone || 'Not provided'} color="green"  delay={0.11} />
                <InfoRow icon={Calendar} label="Registered"   value={claim.customer.created_at ? formatDate(claim.customer.created_at) : '—'} color="amber"  delay={0.14} />
              </div>
            </motion.div>
          )}

          {/* ── Claim Details ── */}
          <motion.div variants={staggerItem} className="card">
            <h2 className="text-sm font-semibold text-surface-900 mb-4 pb-3 border-b border-surface-100 flex items-center gap-2">
              <FileText size={13} className="text-surface-400" strokeWidth={1.8} />
              Claim Details
            </h2>
            <div>
              <InfoRow icon={Hash}       label="Claim Number"   value={claim.claim_number}              color="surface" delay={0.05} />
              <InfoRow icon={FileText}   label="Claim Type"     value={claim.claim_type}                color="blue"    delay={0.08} />
              <InfoRow icon={DollarSign} label="Claimed Amount" value={formatCurrency(claim.claim_amount)} color="green"   delay={0.11} />
              {claim.approved_amount && (
                <InfoRow icon={CheckCircle} label="Approved Amount" value={formatCurrency(claim.approved_amount)} color="green" delay={0.14} />
              )}
              <InfoRow icon={Calendar}   label="Incident Date"  value={formatDate(claim.incident_date)} color="amber"   delay={0.14} />
              {claim.fraud_risk_score && claim.fraud_risk_score !== 'UNKNOWN' && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.17, duration: 0.25 }}
                  className="flex items-center gap-3 py-2.5 border-b border-surface-50 last:border-0"
                >
                  <div className="w-8 h-8 rounded-[8px] flex items-center justify-center flex-shrink-0 bg-orange-50">
                    <AlertTriangle size={14} className="text-orange-500" strokeWidth={1.8} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[10px] font-semibold text-surface-400 uppercase tracking-widest" style={{ letterSpacing: '0.08em' }}>Fraud Risk</p>
                    <span className={riskBadgeClass(claim.fraud_risk_score)}>{claim.fraud_risk_score}</span>
                  </div>
                </motion.div>
              )}
            </div>

            {/* Incident Description — prominent section */}
            <div className="mt-5 pt-4 border-t border-surface-100">
              <h3 className="text-xs font-semibold text-surface-500 uppercase tracking-widest mb-3 flex items-center gap-1.5" style={{ letterSpacing: '0.08em' }}>
                <Eye size={11} className="text-surface-400" />
                Incident Description
              </h3>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.2 }}
                className="bg-surface-50 rounded-[10px] p-4 border border-surface-100 relative"
              >
                <p className="text-sm text-surface-700 leading-relaxed whitespace-pre-wrap">
                  {claim.description || 'No description provided.'}
                </p>
                {/* Quote decoration */}
                <div className="absolute top-2.5 left-3 text-surface-200 text-2xl font-serif leading-none">"</div>
              </motion.div>
            </div>
          </motion.div>

          {/* ── Officer/Admin: Review Workflow ── */}
          {canReview && !isTerminal && (
            <motion.div variants={staggerItem} className="card border-l-4 border-primary-400">
              <h2 className="text-sm font-semibold text-surface-900 mb-2 flex items-center gap-2">
                <Shield size={14} className="text-primary-600" strokeWidth={2} />
                Review Workflow
              </h2>
              <p className="text-xs text-surface-500 mb-5">Process this claim through each verification step. Click each step to expand details.</p>

              <div className="space-y-3">
                {/* ── Step 1: Start Review ── */}
                <ReviewStepCard
                  step={1}
                  icon={Play}
                  title="Start Review"
                  description="Begin reviewing this claim — assign it to yourself"
                  isActive={claim.status === 'SUBMITTED'}
                  isDone={currentIdx > 0}
                  disabled={claim.status !== 'SUBMITTED'}
                  onClick={() => setExpandedStep(expandedStep === 1 ? null : 1)}
                />
                <AnimatePresence>
                  {expandedStep === 1 && claim.status === 'SUBMITTED' && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.3 }}
                      className="overflow-hidden"
                    >
                      <div className="ml-2 pl-4 border-l-2 border-primary-200 py-3 space-y-3">
                        <h4 className="text-xs font-bold text-surface-700 uppercase tracking-widest" style={{ letterSpacing: '0.08em' }}>Claim Summary</h4>
                        <div className="bg-surface-50 rounded-xl p-4 space-y-2 border border-surface-100">
                          <div className="flex justify-between items-center">
                            <span className="text-xs text-surface-500">Claim Type</span>
                            <span className="text-sm font-semibold text-surface-800">{claim.claim_type}</span>
                          </div>
                          <div className="flex justify-between items-center">
                            <span className="text-xs text-surface-500">Amount</span>
                            <span className="text-sm font-bold text-green-700">{formatCurrency(claim.claim_amount)}</span>
                          </div>
                          <div className="flex justify-between items-center">
                            <span className="text-xs text-surface-500">Incident Date</span>
                            <span className="text-sm font-medium text-surface-700">{formatDate(claim.incident_date)}</span>
                          </div>
                          {claim.customer && (
                            <div className="flex justify-between items-center">
                              <span className="text-xs text-surface-500">Customer</span>
                              <span className="text-sm font-medium text-surface-700">{claim.customer.full_name || `${claim.customer.first_name} ${claim.customer.last_name}`}</span>
                            </div>
                          )}
                        </div>
                        {claim.description && (
                          <div className="bg-blue-50/50 rounded-xl p-4 border border-blue-100">
                            <h5 className="text-[10px] font-bold text-blue-600 uppercase tracking-widest mb-2">Description</h5>
                            <p className="text-xs text-surface-700 leading-relaxed">{claim.description}</p>
                          </div>
                        )}
                        <motion.button
                          whileHover={{ scale: 1.02 }}
                          whileTap={{ scale: 0.98 }}
                          onClick={() => { advanceStatus('UNDER_REVIEW'); setExpandedStep(null) }}
                          disabled={actionLoading === 'UNDER_REVIEW'}
                          className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-semibold text-white bg-primary-600 hover:bg-primary-700 transition-colors shadow-sm"
                        >
                          {actionLoading === 'UNDER_REVIEW' ? (
                            <motion.span animate={{ rotate: 360 }} transition={{ duration: 0.7, repeat: Infinity, ease: 'linear' }} className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full" />
                          ) : (
                            <Play size={15} />
                          )}
                          {actionLoading === 'UNDER_REVIEW' ? 'Starting...' : 'Confirm — Begin Review'}
                        </motion.button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* ── Step 2: Verify Documents ── */}
                <ReviewStepCard
                  step={2}
                  icon={Search}
                  title="Verify Documents"
                  description="Check uploaded documents for completeness and authenticity"
                  isActive={claim.status === 'UNDER_REVIEW'}
                  isDone={currentIdx > 1}
                  disabled={claim.status !== 'UNDER_REVIEW'}
                  onClick={() => setExpandedStep(expandedStep === 2 ? null : 2)}
                />
                <AnimatePresence>
                  {expandedStep === 2 && claim.status === 'UNDER_REVIEW' && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.3 }}
                      className="overflow-hidden"
                    >
                      <div className="ml-2 pl-4 border-l-2 border-primary-200 py-3 space-y-3">
                        <h4 className="text-xs font-bold text-surface-700 uppercase tracking-widest" style={{ letterSpacing: '0.08em' }}>
                          Uploaded Documents ({claim.documents?.length || 0})
                        </h4>
                        {(!claim.documents || claim.documents.length === 0) ? (
                          <div className="bg-amber-50 rounded-xl p-4 border border-amber-200 text-center">
                            <AlertTriangle size={20} className="text-amber-500 mx-auto mb-2" />
                            <p className="text-sm font-semibold text-amber-800">No Documents Uploaded</p>
                            <p className="text-xs text-amber-600 mt-1">Customer has not uploaded any supporting documents yet.</p>
                          </div>
                        ) : (
                          <div className="space-y-2">
                            {claim.documents.map((doc, i) => (
                              <motion.div
                                key={doc.id}
                                initial={{ opacity: 0, x: -10 }}
                                animate={{ opacity: 1, x: 0 }}
                                transition={{ delay: i * 0.08 }}
                                className="flex items-center justify-between p-3 bg-surface-50 rounded-xl border border-surface-100 hover:border-primary-200 transition-colors"
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  <div className="w-9 h-9 rounded-lg bg-white border border-surface-200 flex items-center justify-center flex-shrink-0">
                                    <FileText size={14} className="text-primary-500" strokeWidth={1.8} />
                                  </div>
                                  <div className="min-w-0">
                                    <p className="text-sm text-surface-800 font-medium truncate">{doc.original_name}</p>
                                    <p className="text-[11px] text-surface-400">{(doc.file_size / 1024).toFixed(0)} KB · {doc.document_type || 'Supporting'}</p>
                                  </div>
                                </div>
                                <div className="flex items-center gap-2 flex-shrink-0 ml-3">
                                  <a
                                    href={documentsApi.downloadUrl(doc.id)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-xs font-semibold text-primary-600 hover:text-primary-700 flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-primary-50 transition-colors"
                                  >
                                    <Eye size={12} /> View
                                  </a>
                                  <a
                                    href={documentsApi.downloadUrl(doc.id)}
                                    className="text-xs font-semibold text-surface-500 hover:text-surface-700 flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-surface-100 transition-colors"
                                    download
                                  >
                                    <Download size={12} /> Download
                                  </a>
                                </div>
                              </motion.div>
                            ))}
                          </div>
                        )}
                        <motion.button
                          whileHover={{ scale: 1.02 }}
                          whileTap={{ scale: 0.98 }}
                          onClick={() => { advanceStatus('DOCUMENT_VERIFICATION'); setExpandedStep(null) }}
                          disabled={actionLoading === 'DOCUMENT_VERIFICATION'}
                          className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-semibold text-white bg-primary-600 hover:bg-primary-700 transition-colors shadow-sm"
                        >
                          {actionLoading === 'DOCUMENT_VERIFICATION' ? (
                            <motion.span animate={{ rotate: 360 }} transition={{ duration: 0.7, repeat: Infinity, ease: 'linear' }} className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full" />
                          ) : (
                            <CheckCircle size={15} />
                          )}
                          {actionLoading === 'DOCUMENT_VERIFICATION' ? 'Verifying...' : 'Confirm — Documents Verified'}
                        </motion.button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* ── Step 3: Fraud Analysis ── */}
                <ReviewStepCard
                  step={3}
                  icon={Shield}
                  title="Fraud Analysis"
                  description="Run fraud detection checks and evaluate risk score"
                  isActive={claim.status === 'DOCUMENT_VERIFICATION'}
                  isDone={currentIdx > 2}
                  disabled={claim.status !== 'DOCUMENT_VERIFICATION'}
                  onClick={() => setExpandedStep(expandedStep === 3 ? null : 3)}
                />
                <AnimatePresence>
                  {expandedStep === 3 && claim.status === 'DOCUMENT_VERIFICATION' && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.3 }}
                      className="overflow-hidden"
                    >
                      <div className="ml-2 pl-4 border-l-2 border-primary-200 py-3 space-y-3">
                        <h4 className="text-xs font-bold text-surface-700 uppercase tracking-widest" style={{ letterSpacing: '0.08em' }}>AI Fraud Detection</h4>
                        <div className="bg-orange-50/50 rounded-xl p-4 border border-orange-200">
                          <div className="flex items-start gap-3">
                            <div className="w-9 h-9 rounded-lg bg-orange-100 flex items-center justify-center flex-shrink-0">
                              <Shield size={16} className="text-orange-600" />
                            </div>
                            <div>
                              <p className="text-sm font-semibold text-surface-800">Automated Analysis</p>
                              <p className="text-xs text-surface-500 mt-0.5">Our AI-powered engine will analyze this claim for potential fraud indicators including:</p>
                              <ul className="mt-2 space-y-1">
                                <li className="text-xs text-surface-600 flex items-center gap-1.5">
                                  <div className="w-1 h-1 rounded-full bg-orange-400 flex-shrink-0" />
                                  High claim amount detection
                                </li>
                                <li className="text-xs text-surface-600 flex items-center gap-1.5">
                                  <div className="w-1 h-1 rounded-full bg-orange-400 flex-shrink-0" />
                                  New account pattern analysis
                                </li>
                                <li className="text-xs text-surface-600 flex items-center gap-1.5">
                                  <div className="w-1 h-1 rounded-full bg-orange-400 flex-shrink-0" />
                                  Multiple claims frequency check
                                </li>
                                <li className="text-xs text-surface-600 flex items-center gap-1.5">
                                  <div className="w-1 h-1 rounded-full bg-orange-400 flex-shrink-0" />
                                  Description anomaly scoring
                                </li>
                              </ul>
                            </div>
                          </div>
                        </div>
                        <motion.button
                          whileHover={{ scale: 1.02 }}
                          whileTap={{ scale: 0.98 }}
                          onClick={() => { advanceStatus('FRAUD_ANALYSIS'); setExpandedStep(null) }}
                          disabled={actionLoading === 'FRAUD_ANALYSIS'}
                          className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-semibold text-white bg-orange-600 hover:bg-orange-700 transition-colors shadow-sm"
                        >
                          {actionLoading === 'FRAUD_ANALYSIS' ? (
                            <motion.span animate={{ rotate: 360 }} transition={{ duration: 0.7, repeat: Infinity, ease: 'linear' }} className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full" />
                          ) : (
                            <Shield size={15} />
                          )}
                          {actionLoading === 'FRAUD_ANALYSIS' ? 'Analyzing...' : 'Run AI Fraud Analysis'}
                        </motion.button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* ── Fraud Results (shown after analysis completes) ── */}
              {claim.status === 'FRAUD_ANALYSIS' && claim.fraud_risk_details && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.15 }}
                  className="mt-5 pt-5 border-t border-surface-100"
                >
                  <h3 className="text-sm font-semibold text-surface-900 mb-3 flex items-center gap-2">
                    <AlertTriangle size={14} className="text-orange-500" />
                    Fraud Analysis Results
                  </h3>
                  <div className="bg-surface-50 rounded-xl p-4 border border-surface-100 mb-4">
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-xs text-surface-500 font-medium">Risk Score</span>
                      <span className={`text-lg font-black ${
                        claim.fraud_risk_details.score > 70 ? 'text-red-600' :
                        claim.fraud_risk_details.score > 40 ? 'text-amber-600' :
                        'text-green-600'
                      }`}>
                        {claim.fraud_risk_details.score}<span className="text-xs font-normal text-surface-400">/100</span>
                      </span>
                    </div>
                    <div className="w-full h-3 bg-surface-200 rounded-full overflow-hidden">
                      <motion.div
                        className={`h-full rounded-full ${
                          claim.fraud_risk_details.score > 70 ? 'bg-gradient-to-r from-red-400 to-red-600' :
                          claim.fraud_risk_details.score > 40 ? 'bg-gradient-to-r from-amber-400 to-amber-600' :
                          'bg-gradient-to-r from-green-400 to-green-600'
                        }`}
                        initial={{ width: 0 }}
                        animate={{ width: `${claim.fraud_risk_details.score}%` }}
                        transition={{ delay: 0.3, duration: 0.8, ease: [0, 0, 0.2, 1] }}
                      />
                    </div>
                    <div className="flex items-center justify-between mt-2">
                      <span className="text-[10px] text-surface-400">Low Risk</span>
                      <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                        claim.fraud_risk_score === 'HIGH' ? 'bg-red-100 text-red-700' :
                        claim.fraud_risk_score === 'MEDIUM' ? 'bg-amber-100 text-amber-700' :
                        'bg-green-100 text-green-700'
                      }`}>{claim.fraud_risk_score}</span>
                      <span className="text-[10px] text-surface-400">High Risk</span>
                    </div>
                  </div>

                  {claim.fraud_risk_details.triggered_rules?.length > 0 && (
                    <div className="space-y-1.5 mb-4">
                      <h4 className="text-[10px] font-bold text-orange-600 uppercase tracking-widest" style={{ letterSpacing: '0.08em' }}>Triggered Rules</h4>
                      {claim.fraud_risk_details.triggered_rules.map((r, i) => (
                        <motion.div
                          key={i}
                          initial={{ opacity: 0, x: 8 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: 0.4 + i * 0.07 }}
                          className="text-xs text-orange-700 bg-orange-50 px-3 py-2 rounded-lg border border-orange-100 flex items-start gap-2"
                        >
                          <AlertTriangle size={11} className="flex-shrink-0 mt-0.5" />
                          {r}
                        </motion.div>
                      ))}
                    </div>
                  )}

                  {claim.fraud_risk_details.triggered_rules?.length === 0 && (
                    <div className="bg-green-50 rounded-xl p-4 border border-green-200 mb-4 flex items-center gap-3">
                      <CheckCircle size={20} className="text-green-600 flex-shrink-0" />
                      <div>
                        <p className="text-sm font-semibold text-green-800">No Fraud Indicators Detected</p>
                        <p className="text-xs text-green-600 mt-0.5">This claim passed all fraud detection checks.</p>
                      </div>
                    </div>
                  )}
                </motion.div>
              )}

              {/* Final Decision — only shows at FRAUD_ANALYSIS */}
              {claim.status === 'FRAUD_ANALYSIS' && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.4 }}
                  className="mt-5 pt-5 border-t-2 border-dashed border-surface-200"
                >
                  <h3 className="text-sm font-semibold text-surface-900 mb-1 flex items-center gap-2">
                    <CheckCircle size={14} className="text-primary-600" />
                    Final Decision
                  </h3>
                  <p className="text-xs text-surface-500 mb-4">All steps complete. Make your final decision on this claim.</p>
                  <div className="flex gap-3">
                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => { setApproveAmount(String(claim.claim_amount)); setShowApproveModal(true) }}
                      className="flex-1 flex items-center justify-center gap-2 px-4 py-3.5 rounded-xl text-sm font-semibold text-white bg-green-600 hover:bg-green-700 transition-colors shadow-sm"
                    >
                      <CheckCircle size={16} />
                      Approve Claim
                    </motion.button>
                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => setShowRejectModal(true)}
                      className="flex-1 flex items-center justify-center gap-2 px-4 py-3.5 rounded-xl text-sm font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 transition-colors"
                    >
                      <XCircle size={16} />
                      Reject Claim
                    </motion.button>
                  </div>
                </motion.div>
              )}
            </motion.div>
          )}

          {/* Terminal state banner */}
          {isTerminal && canReview && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className={`card border-l-4 ${claim.status === 'APPROVED' ? 'border-green-400 bg-green-50/30' : claim.status === 'SETTLED' ? 'border-teal-400 bg-teal-50/30' : 'border-red-400 bg-red-50/30'}`}
            >
              <div className="flex items-center gap-3">
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${claim.status === 'APPROVED' ? 'bg-green-100' : claim.status === 'SETTLED' ? 'bg-teal-100' : 'bg-red-100'}`}>
                  {claim.status === 'APPROVED' || claim.status === 'SETTLED' ? (
                    <CheckCircle size={24} className={claim.status === 'SETTLED' ? 'text-teal-600' : 'text-green-600'} />
                  ) : (
                    <XCircle size={24} className="text-red-600" />
                  )}
                </div>
                <div>
                  <h3 className={`text-base font-bold ${claim.status === 'APPROVED' ? 'text-green-800' : claim.status === 'SETTLED' ? 'text-teal-800' : 'text-red-800'}`}>
                    Claim {claim.status === 'APPROVED' ? 'Approved — Awaiting Settlement' : claim.status === 'SETTLED' ? 'Settled ✓' : 'Rejected'}
                  </h3>
                  <p className="text-xs text-surface-500 mt-0.5">
                    {claim.status === 'SETTLED'
                      ? `Claim has been settled. Amount: ${formatCurrency(claim.approved_amount)}`
                      : claim.status === 'APPROVED'
                      ? `Settlement amount: ${formatCurrency(claim.approved_amount)}`
                      : 'This claim has been rejected after review.'}
                  </p>
                </div>
              </div>
            </motion.div>
          )}

          {/* Admin: Settle Claim — only for approved claims */}
          {claim.status === 'APPROVED' && isAdmin() && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="card border-l-4 border-teal-400"
            >
              <h2 className="text-sm font-semibold text-surface-900 mb-2 flex items-center gap-2">
                <DollarSign size={14} className="text-teal-600" strokeWidth={2} />
                Settle Claim
              </h2>
              <p className="text-xs text-surface-500 mb-5">Review the complete claim summary before settling.</p>

              {/* Full Claim Summary */}
              <div className="bg-surface-50 rounded-xl p-5 border border-surface-100 space-y-3 mb-5">
                <h4 className="text-[10px] font-bold text-surface-500 uppercase tracking-widest" style={{ letterSpacing: '0.08em' }}>Claim Summary</h4>
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-white rounded-lg p-3 border border-surface-100">
                    <p className="text-[10px] text-surface-400 font-medium uppercase">Claim Number</p>
                    <p className="text-sm font-bold text-surface-900 mt-0.5">{claim.claim_number}</p>
                  </div>
                  <div className="bg-white rounded-lg p-3 border border-surface-100">
                    <p className="text-[10px] text-surface-400 font-medium uppercase">Type</p>
                    <p className="text-sm font-bold text-surface-900 mt-0.5">{claim.claim_type}</p>
                  </div>
                  <div className="bg-white rounded-lg p-3 border border-surface-100">
                    <p className="text-[10px] text-surface-400 font-medium uppercase">Claimed Amount</p>
                    <p className="text-sm font-bold text-surface-900 mt-0.5">{formatCurrency(claim.claim_amount)}</p>
                  </div>
                  <div className="bg-white rounded-lg p-3 border border-surface-100">
                    <p className="text-[10px] text-surface-400 font-medium uppercase">Approved Amount</p>
                    <p className="text-sm font-bold text-green-700 mt-0.5">{formatCurrency(claim.approved_amount)}</p>
                  </div>
                  <div className="bg-white rounded-lg p-3 border border-surface-100">
                    <p className="text-[10px] text-surface-400 font-medium uppercase">Incident Date</p>
                    <p className="text-sm font-bold text-surface-900 mt-0.5">{formatDate(claim.incident_date)}</p>
                  </div>
                  <div className="bg-white rounded-lg p-3 border border-surface-100">
                    <p className="text-[10px] text-surface-400 font-medium uppercase">Documents</p>
                    <p className="text-sm font-bold text-surface-900 mt-0.5">{claim.documents?.length || 0} uploaded</p>
                  </div>
                </div>

                {/* Customer Info */}
                {claim.customer && (
                  <div className="bg-blue-50/50 rounded-lg p-3 border border-blue-100">
                    <p className="text-[10px] text-blue-600 font-bold uppercase mb-1">Customer</p>
                    <p className="text-sm font-semibold text-surface-900">{claim.customer.full_name || `${claim.customer.first_name} ${claim.customer.last_name}`}</p>
                    <p className="text-xs text-surface-500">{claim.customer.email}</p>
                  </div>
                )}

                {/* Fraud Score */}
                {claim.fraud_risk_details && (
                  <div className={`rounded-lg p-3 border ${
                    claim.fraud_risk_details.score > 70 ? 'bg-red-50 border-red-100' :
                    claim.fraud_risk_details.score > 40 ? 'bg-amber-50 border-amber-100' :
                    'bg-green-50 border-green-100'
                  }`}>
                    <div className="flex items-center justify-between">
                      <p className="text-[10px] font-bold uppercase text-surface-500">Fraud Risk Score</p>
                      <span className={`text-lg font-black ${
                        claim.fraud_risk_details.score > 70 ? 'text-red-600' :
                        claim.fraud_risk_details.score > 40 ? 'text-amber-600' :
                        'text-green-600'
                      }`}>{claim.fraud_risk_details.score}<span className="text-xs font-normal text-surface-400">/100</span></span>
                    </div>
                  </div>
                )}

                {/* Description */}
                {claim.description && (
                  <div className="bg-white rounded-lg p-3 border border-surface-100">
                    <p className="text-[10px] text-surface-400 font-bold uppercase mb-1">Description</p>
                    <p className="text-xs text-surface-700 leading-relaxed">{claim.description}</p>
                  </div>
                )}
              </div>

              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => advanceStatus('SETTLED')}
                disabled={actionLoading === 'SETTLED'}
                className="w-full flex items-center justify-center gap-2 px-4 py-3.5 rounded-xl text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 transition-colors shadow-sm"
              >
                {actionLoading === 'SETTLED' ? (
                  <motion.span animate={{ rotate: 360 }} transition={{ duration: 0.7, repeat: Infinity, ease: 'linear' }} className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full" />
                ) : (
                  <CheckCircle size={16} />
                )}
                {actionLoading === 'SETTLED' ? 'Settling...' : 'Confirm — Settle This Claim'}
              </motion.button>
            </motion.div>
          )}

          {/* Documents */}
          <motion.div variants={staggerItem} className="card">
            <div className="flex items-center justify-between mb-5 pb-3 border-b border-surface-100">
              <h2 className="text-sm font-semibold text-surface-900">
                Documents
                <span className="ml-2 text-xs font-medium text-surface-400 bg-surface-100 px-2 py-0.5 rounded-full">
                  {claim.documents?.length || 0}
                </span>
              </h2>
              {canUpload && (
                <>
                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1.5"
                    onClick={() => fileInput.current?.click()}
                    disabled={uploading}
                  >
                    <Upload size={12} strokeWidth={2} />
                    {uploading ? 'Uploading…' : 'Upload'}
                  </motion.button>
                  <input ref={fileInput} type="file" accept=".pdf,.png,.jpg,.jpeg" className="hidden" onChange={handleUpload} />
                </>
              )}
            </div>

            {!claim.documents?.length ? (
              <div className="py-8 text-center">
                <motion.div
                  animate={{ boxShadow: ['0 0 0 0 rgba(37,99,235,0.1)', '0 0 0 8px rgba(37,99,235,0)', '0 0 0 0 rgba(37,99,235,0)'] }}
                  transition={{ duration: 2.5, repeat: Infinity }}
                  className="w-10 h-10 rounded-xl bg-surface-100 flex items-center justify-center mx-auto mb-3"
                >
                  <FileText size={18} className="text-surface-400" strokeWidth={1.5} />
                </motion.div>
                <p className="text-sm text-surface-400">No documents uploaded yet.</p>
              </div>
            ) : (
              <div className="space-y-2">
                <AnimatePresence>
                  {claim.documents.map((doc, i) => (
                    <motion.div
                      key={doc.id}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ delay: i * 0.05 }}
                      whileHover={{ borderColor: 'rgba(37,99,235,0.2)' }}
                      className="flex items-center justify-between p-3 bg-surface-50 rounded-[10px] border border-surface-100 group transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <motion.div
                          whileHover={{ scale: 1.1, rotate: -4 }}
                          className="w-8 h-8 rounded-[8px] bg-white border border-surface-200 flex items-center justify-center flex-shrink-0"
                        >
                          <FileText size={13} className="text-surface-500" strokeWidth={1.8} />
                        </motion.div>
                        <div className="min-w-0">
                          <p className="text-sm text-surface-800 font-medium truncate">{doc.original_name}</p>
                          <p className="text-[11px] text-surface-400">{(doc.file_size / 1024).toFixed(0)} KB</p>
                        </div>
                      </div>
                      <a
                        href={documentsApi.downloadUrl(doc.id)}
                        className="text-xs font-semibold text-primary-600 hover:text-primary-700 flex items-center gap-1 transition-colors flex-shrink-0 ml-3"
                        download
                      >
                        <Download size={12} /> Download
                      </a>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            )}
          </motion.div>

          {/* Notes (officer/admin only) */}
          {canNote && (
            <motion.div variants={staggerItem} className="card">
              <h2 className="text-sm font-semibold text-surface-900 mb-4 pb-3 border-b border-surface-100 flex items-center gap-2">
                <MessageSquare size={13} className="text-surface-400" strokeWidth={1.8} />
                Internal Notes
              </h2>

              {/* Existing notes */}
              {claim.notes?.length > 0 && (
                <div className="space-y-2 mb-4">
                  {claim.notes.map((note, i) => (
                    <motion.div
                      key={note.id}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.05 }}
                      className="bg-amber-50/50 rounded-lg p-3 border border-amber-100"
                    >
                      <p className="text-sm text-surface-700">{note.content}</p>
                      <p className="text-[10px] text-surface-400 mt-1.5">
                        {note.author?.full_name || 'Officer'} · {formatDateTime(note.created_at)}
                      </p>
                    </motion.div>
                  ))}
                </div>
              )}

              <form onSubmit={handleAddNote} className="flex gap-2">
                <input
                  className="input flex-1 text-sm"
                  placeholder="Add an internal note…"
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                />
                <motion.button
                  whileTap={{ scale: 0.97 }}
                  className="btn-primary text-sm py-2 px-4"
                  type="submit"
                  disabled={addingNote || !noteText.trim()}
                >
                  {addingNote ? '…' : <><Plus size={13} /> Add</>}
                </motion.button>
              </form>
            </motion.div>
          )}
        </div>

        {/* Right column */}
        <div className="space-y-5">

          {/* Status timeline */}
          <motion.div variants={staggerItem} className="card">
            <h2 className="text-sm font-semibold text-surface-900 mb-5 pb-3 border-b border-surface-100 flex items-center gap-2">
              <Clock size={13} className="text-surface-400" strokeWidth={1.8} />
              Status Timeline
            </h2>

            {!claim.status_history?.length ? (
              <p className="text-sm text-surface-400 py-4 text-center">No history yet.</p>
            ) : (
              <div>
                {[...claim.status_history].reverse().map((item, i) => (
                  <TimelineItem
                    key={item.id}
                    item={item}
                    index={i}
                    isLast={i === claim.status_history.length - 1}
                  />
                ))}
              </div>
            )}
          </motion.div>

          {/* Fraud analysis */}
          {claim.fraud_risk_details && (
            <motion.div
              variants={staggerItem}
              className="card border-l-4 border-orange-400"
              style={{ paddingLeft: '1rem' }}
            >
              <h3 className="text-sm font-semibold text-surface-900 mb-3 flex items-center gap-2">
                <motion.div
                  animate={{ rotate: [0, -3, 3, -3, 0] }}
                  transition={{ duration: 0.5, repeat: Infinity, repeatDelay: 3 }}
                >
                  <AlertTriangle size={14} className="text-orange-500" strokeWidth={2} />
                </motion.div>
                Fraud Analysis
              </h3>

              <div className="flex items-center justify-between mb-3">
                <span className="text-xs text-surface-500">Risk Score</span>
                <span className="text-base font-bold text-surface-900">
                  {claim.fraud_risk_details.score}
                  <span className="text-xs font-normal text-surface-400">/100</span>
                </span>
              </div>

              <div className="w-full h-2 bg-surface-100 rounded-full mb-4 overflow-hidden relative">
                <motion.div
                  className={`h-full rounded-full relative ${
                    claim.fraud_risk_details.score > 70 ? 'bg-red-500' :
                    claim.fraud_risk_details.score > 40 ? 'bg-amber-500' :
                    'bg-accent-500'
                  }`}
                  initial={{ width: 0 }}
                  animate={{ width: `${claim.fraud_risk_details.score}%` }}
                  transition={{ delay: 0.3, duration: 0.7, ease: [0, 0, 0.2, 1] }}
                >
                  <div className="absolute right-0 top-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-white/60 blur-[2px]" />
                </motion.div>
              </div>

              {claim.fraud_risk_details.triggered_rules?.length > 0 && (
                <div className="space-y-1.5">
                  {claim.fraud_risk_details.triggered_rules.map((r, i) => (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, x: 8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.4 + i * 0.07 }}
                      className="text-xs text-orange-700 bg-orange-50 px-3 py-2 rounded-lg border border-orange-100 flex items-start gap-2"
                    >
                      <AlertTriangle size={11} className="flex-shrink-0 mt-0.5" />
                      {r}
                    </motion.div>
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </div>
      </div>

      {/* ═══ APPROVE MODAL ═══ */}
      <AnimatePresence>
        {showApproveModal && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/30 backdrop-blur-[3px] z-40"
              onClick={() => setShowApproveModal(false)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 20 }}
              transition={{ type: 'spring', stiffness: 400, damping: 28 }}
              className="fixed inset-0 z-50 flex items-center justify-center p-4"
            >
              <div className="bg-white rounded-2xl border border-surface-200 shadow-modal w-full max-w-md p-6" onClick={e => e.stopPropagation()}>
                <div className="flex items-center gap-3 mb-5">
                  <div className="w-10 h-10 rounded-xl bg-green-100 flex items-center justify-center">
                    <CheckCircle size={20} className="text-green-600" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-surface-900">Approve Claim</h3>
                    <p className="text-xs text-surface-500">{claim.claim_number}</p>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="form-group">
                    <label className="label">Settlement Amount (USD)</label>
                    <div className="relative">
                      <DollarSign size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-surface-400" />
                      <input
                        type="number"
                        className="input pl-8"
                        value={approveAmount}
                        onChange={e => setApproveAmount(e.target.value)}
                        placeholder={String(claim.claim_amount)}
                      />
                    </div>
                    <p className="text-[11px] text-surface-400 mt-1">Claimed: {formatCurrency(claim.claim_amount)}</p>
                  </div>
                  <div className="form-group">
                    <label className="label">Approval Notes <span className="text-surface-400 font-normal">(optional)</span></label>
                    <textarea
                      className="input min-h-[80px] resize-none"
                      value={approveReason}
                      onChange={e => setApproveReason(e.target.value)}
                      placeholder="Add any notes about this approval..."
                    />
                  </div>
                </div>

                <div className="flex gap-3 mt-6">
                  <button onClick={() => setShowApproveModal(false)} className="btn-secondary flex-1 py-2.5 text-sm">Cancel</button>
                  <motion.button
                    whileTap={{ scale: 0.98 }}
                    onClick={handleApprove}
                    disabled={actionLoading === 'APPROVED' || !approveAmount}
                    className="btn-primary flex-1 py-2.5 text-sm !bg-green-600 hover:!bg-green-700"
                  >
                    {actionLoading === 'APPROVED' ? (
                      <span className="flex items-center justify-center gap-2">
                        <motion.span animate={{ rotate: 360 }} transition={{ duration: 0.7, repeat: Infinity, ease: 'linear' }} className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full" />
                        Approving…
                      </span>
                    ) : (
                      <>✓ Confirm Approval</>
                    )}
                  </motion.button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* ═══ REJECT MODAL ═══ */}
      <AnimatePresence>
        {showRejectModal && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/30 backdrop-blur-[3px] z-40"
              onClick={() => setShowRejectModal(false)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 20 }}
              transition={{ type: 'spring', stiffness: 400, damping: 28 }}
              className="fixed inset-0 z-50 flex items-center justify-center p-4"
            >
              <div className="bg-white rounded-2xl border border-surface-200 shadow-modal w-full max-w-md p-6" onClick={e => e.stopPropagation()}>
                <div className="flex items-center gap-3 mb-5">
                  <div className="w-10 h-10 rounded-xl bg-red-100 flex items-center justify-center">
                    <XCircle size={20} className="text-red-600" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-surface-900">Reject Claim</h3>
                    <p className="text-xs text-surface-500">{claim.claim_number} · {formatCurrency(claim.claim_amount)}</p>
                  </div>
                </div>

                <div className="form-group">
                  <label className="label">Rejection Reason <span className="text-red-500">*</span></label>
                  <textarea
                    className="input min-h-[100px] resize-none"
                    value={rejectReason}
                    onChange={e => setRejectReason(e.target.value)}
                    placeholder="Explain why this claim is being rejected..."
                    autoFocus
                  />
                  <p className="text-[11px] text-surface-400 mt-1">This will be visible to the claimant.</p>
                </div>

                <div className="flex gap-3 mt-6">
                  <button onClick={() => setShowRejectModal(false)} className="btn-secondary flex-1 py-2.5 text-sm">Cancel</button>
                  <motion.button
                    whileTap={{ scale: 0.98 }}
                    onClick={handleReject}
                    disabled={actionLoading === 'REJECTED' || !rejectReason.trim()}
                    className="btn-primary flex-1 py-2.5 text-sm !bg-red-600 hover:!bg-red-700"
                  >
                    {actionLoading === 'REJECTED' ? (
                      <span className="flex items-center justify-center gap-2">
                        <motion.span animate={{ rotate: 360 }} transition={{ duration: 0.7, repeat: Infinity, ease: 'linear' }} className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full" />
                        Rejecting…
                      </span>
                    ) : (
                      <>✕ Confirm Rejection</>
                    )}
                  </motion.button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

    </motion.div>
  )
}
