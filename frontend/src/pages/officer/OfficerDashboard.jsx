import { useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useAuth } from '../../context/AuthContext'
import { useAllClaims } from '../../hooks/useClaims'
import { claimsApi } from '../../services/api'
import PageHeader from '../../components/common/PageHeader'
import ClaimStatusBadge from '../../components/common/ClaimStatusBadge'
import EmptyState from '../../components/common/EmptyState'
import { TableSkeleton } from '../../components/common/SkeletonLoader'
import { toast } from 'react-toastify'
import { formatCurrency, formatDate, getErrorMessage } from '../../utils/helpers'
import { ArrowRight, Clock, CheckCircle, XCircle, AlertTriangle, FileSearch, ShieldCheck, BarChart3 } from 'lucide-react'
import { staggerItem } from '../../utils/animations'

const getClaimPath = (claimId, isAdminUser) =>
  isAdminUser ? `/admin/claims/${claimId}` : `/officer/claims/${claimId}`

const WORKFLOW_STEPS = ['SUBMITTED','UNDER_REVIEW','DOCUMENT_VERIFICATION','FRAUD_ANALYSIS','APPROVED','SETTLED','REJECTED']
const NEXT_STATUS    = {
  SUBMITTED:             'UNDER_REVIEW',
  UNDER_REVIEW:          'DOCUMENT_VERIFICATION',
  DOCUMENT_VERIFICATION: 'FRAUD_ANALYSIS',
  FRAUD_ANALYSIS:        null,
  APPROVED:              'SETTLED',
}
const NEXT_LABELS = {
  UNDER_REVIEW:          'Start Review',
  DOCUMENT_VERIFICATION: 'Verify Docs',
  FRAUD_ANALYSIS:        'Analyze',
  SETTLED:               'Settle Claim',
}

const TAB_LABELS = { '': 'All', SUBMITTED: 'Submitted', UNDER_REVIEW: 'In Review', DOCUMENT_VERIFICATION: 'Verification', FRAUD_ANALYSIS: 'Analysis', APPROVED: 'Approved', SETTLED: 'Settled', REJECTED: 'Rejected' }

export default function OfficerDashboard({ isOverview = false }) {
  const { user, isAdmin } = useAuth()
  const [statusFilter, setStatusFilter] = useState('')
  const { data, loading, refresh } = useAllClaims({ status: statusFilter || undefined, page: 1, page_size: 50 })
  const { data: allData } = useAllClaims({ page: 1, page_size: 50 })
  const [advancing, setAdvancing] = useState(null)

  const advance = async (claim) => {
    const next = NEXT_STATUS[claim.status]
    if (!next) return
    setAdvancing(claim.id)
    try {
      await claimsApi.updateStatus(claim.id, next, null)
      toast.success(`→ ${next.replace(/_/g, ' ')}`)
      refresh()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setAdvancing(null)
    }
  }

  const items = data?.items || []
  const allItems = allData?.items || []
  const queueCount = items.filter(c => ['SUBMITTED','UNDER_REVIEW','DOCUMENT_VERIFICATION','FRAUD_ANALYSIS'].includes(c.status)).length

  const statCards = [
    { label: 'Submitted', count: allItems.filter(c => c.status === 'SUBMITTED').length, icon: Clock, color: 'bg-amber-50 text-amber-600', iconBg: 'bg-amber-100' },
    { label: 'In Review', count: allItems.filter(c => c.status === 'UNDER_REVIEW').length, icon: FileSearch, color: 'bg-blue-50 text-blue-600', iconBg: 'bg-blue-100' },
    { label: 'Verification', count: allItems.filter(c => c.status === 'DOCUMENT_VERIFICATION').length, icon: ShieldCheck, color: 'bg-violet-50 text-violet-600', iconBg: 'bg-violet-100' },
    { label: 'Fraud Analysis', count: allItems.filter(c => c.status === 'FRAUD_ANALYSIS').length, icon: AlertTriangle, color: 'bg-orange-50 text-orange-600', iconBg: 'bg-orange-100' },
    { label: 'Approved', count: allItems.filter(c => c.status === 'APPROVED').length, icon: CheckCircle, color: 'bg-green-50 text-green-600', iconBg: 'bg-green-100' },
    { label: 'Rejected', count: allItems.filter(c => c.status === 'REJECTED').length, icon: XCircle, color: 'bg-red-50 text-red-600', iconBg: 'bg-red-100' },
  ]

  const totalClaims = allItems.length
  const totalAmount = allItems.reduce((sum, c) => sum + (c.claim_amount || 0), 0)

  return (
    <div>
      {isOverview && (
        <>
          <PageHeader
            title={`Welcome back, ${user?.first_name || 'Officer'}`}
            subtitle="Here's your claims overview for today"
          />

          {/* Summary Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="card p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary-100 flex items-center justify-center">
                  <BarChart3 size={18} className="text-primary-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-surface-900">{totalClaims}</p>
                  <p className="text-xs text-surface-500">Total Claims</p>
                </div>
              </div>
            </motion.div>
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="card p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center">
                  <Clock size={18} className="text-amber-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-surface-900">{queueCount}</p>
                  <p className="text-xs text-surface-500">Awaiting Action</p>
                </div>
              </div>
            </motion.div>
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="card p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-green-100 flex items-center justify-center">
                  <CheckCircle size={18} className="text-green-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-surface-900">{statCards[4].count}</p>
                  <p className="text-xs text-surface-500">Approved</p>
                </div>
              </div>
            </motion.div>
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="card p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-surface-100 flex items-center justify-center">
                  <BarChart3 size={18} className="text-surface-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-surface-900">{formatCurrency(totalAmount)}</p>
                  <p className="text-xs text-surface-500">Total Value</p>
                </div>
              </div>
            </motion.div>
          </div>

          {/* Status Breakdown */}
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 mb-8">
            {statCards.map((card, i) => {
              const Icon = card.icon
              return (
                <motion.div
                  key={card.label}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.25 + i * 0.05 }}
                  className="card p-3 flex items-center gap-3 cursor-pointer hover:shadow-md transition-shadow"
                  onClick={() => { /* could navigate */ }}
                >
                  <div className={`w-8 h-8 rounded-lg ${card.iconBg} flex items-center justify-center`}>
                    <Icon size={14} className={card.color.split(' ')[1]} />
                  </div>
                  <div>
                    <p className="text-lg font-bold text-surface-900">{card.count}</p>
                    <p className="text-[10px] text-surface-500 font-medium">{card.label}</p>
                  </div>
                </motion.div>
              )
            })}
          </motion.div>

          <h2 className="text-base font-bold text-surface-900 mb-4">Recent Claims</h2>
        </>
      )}

      {!isOverview && (
        <PageHeader
          title="Claims Queue"
          subtitle={`${queueCount} claims awaiting action`}
        />
      )}

      {/* Status tabs with layoutId background */}
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex gap-1.5 flex-wrap mb-5"
      >
        {['', ...WORKFLOW_STEPS].map((s) => (
          <motion.button
            key={s}
            whileTap={{ scale: 0.94 }}
            onClick={() => setStatusFilter(s)}
            className={`relative px-3 py-1.5 rounded-[8px] text-xs font-semibold transition-colors ${
              statusFilter === s
                ? 'text-white'
                : 'bg-white border border-surface-200 text-surface-600 hover:border-surface-300 hover:text-surface-900'
            }`}
          >
            {statusFilter === s && (
              <motion.div
                layoutId="officer-tab-bg"
                className="absolute inset-0 rounded-[8px] bg-surface-900"
                transition={{ type: 'spring', stiffness: 400, damping: 30 }}
              />
            )}
            <span className="relative z-10">{TAB_LABELS[s] || s.replace(/_/g, ' ')}</span>
          </motion.button>
        ))}
      </motion.div>

      {/* Table */}
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.05 }}
        className="card"
      >
        {loading ? (
          <TableSkeleton rows={8} cols={6} />
        ) : items.length === 0 ? (
          <EmptyState
            type="claims"
            title="No claims in queue"
            description="Claims matching your filter will appear here."
          />
        ) : (
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Claim #</th>
                  <th>Type</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Submitted</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                <AnimatePresence>
                  {items.map((claim, i) => (
                    <motion.tr
                      key={claim.id}
                      variants={staggerItem}
                      initial="initial"
                      animate="animate"
                      exit={{ opacity: 0 }}
                      transition={{ delay: i * 0.03 }}
                      className="group"
                    >
                      <td>
                        <span className="font-mono text-xs text-surface-500">{claim.claim_number}</span>
                      </td>
                      <td>
                        <span className="text-sm font-medium text-surface-800">{claim.claim_type}</span>
                      </td>
                      <td>
                        <span className="text-sm font-semibold text-surface-900">{formatCurrency(claim.claim_amount)}</span>
                      </td>
                      <td>
                        <ClaimStatusBadge status={claim.status} />
                      </td>
                      <td>
                        <span className="text-xs text-surface-400">{formatDate(claim.created_at)}</span>
                      </td>
                      <td>
                        <div className="flex items-center gap-1.5">
                          <Link
                            to={getClaimPath(claim.id, isAdmin())}
                            className="text-xs font-semibold text-primary-600 hover:text-primary-700 transition-colors px-2 py-1 rounded-[6px] hover:bg-primary-50"
                          >
                            View
                          </Link>
                          {NEXT_STATUS[claim.status] && (claim.status !== 'APPROVED' || isAdmin()) && (
                            <motion.button
                              whileTap={{ scale: 0.95 }}
                              whileHover={{ scale: 1.02 }}
                              className="text-xs font-semibold text-surface-700 bg-surface-100 hover:bg-surface-900 hover:text-white transition-all px-2.5 py-1 rounded-[6px] flex items-center gap-1"
                              onClick={() => advance(claim)}
                              disabled={advancing === claim.id}
                            >
                              {advancing === claim.id ? (
                                <motion.span
                                  animate={{ rotate: 360 }}
                                  transition={{ duration: 0.7, repeat: Infinity, ease: 'linear' }}
                                  className="w-3 h-3 border-2 border-current/30 border-t-current rounded-full"
                                />
                              ) : (
                                <>
                                  {NEXT_LABELS[NEXT_STATUS[claim.status]] || `→ ${NEXT_STATUS[claim.status]?.replace(/_/g,' ')}`}
                                  <ArrowRight size={10} />
                                </>
                              )}
                            </motion.button>
                          )}
                        </div>
                      </td>
                    </motion.tr>
                  ))}
                </AnimatePresence>
              </tbody>
            </table>
          </div>
        )}
      </motion.div>
    </div>
  )
}
