import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useAuth } from '../../context/AuthContext'
import { useMyClaims } from '../../hooks/useClaims'
import StatCard from '../../components/common/StatCard'
import ClaimStatusBadge from '../../components/common/ClaimStatusBadge'
import ClaimProgressTracker from '../../components/common/ClaimProgressTracker'
import EmptyState from '../../components/common/EmptyState'
import { DashboardSkeleton } from '../../components/common/SkeletonLoader'
import { FileText, PlusCircle, Clock, CheckCircle, XCircle, ArrowRight, ArrowUpRight } from 'lucide-react'
import { formatCurrency, formatDate } from '../../utils/helpers'
import { staggerContainer, staggerItem } from '../../utils/animations'

export default function CustomerDashboard() {
  const { user } = useAuth()
  const { data, loading } = useMyClaims()

  if (loading) return <DashboardSkeleton />

  const claims = data?.items || []
  const stats = {
    total:    data?.total || 0,
    pending:  claims.filter(c => ['SUBMITTED','UNDER_REVIEW','DOCUMENT_VERIFICATION','FRAUD_ANALYSIS'].includes(c.status)).length,
    approved: claims.filter(c => ['APPROVED','SETTLED'].includes(c.status)).length,
    rejected: claims.filter(c => c.status === 'REJECTED').length,
  }
  const activeClaim = claims.find(c => !['APPROVED','REJECTED','SETTLED','CANCELLED'].includes(c.status))

  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'

  return (
    <motion.div variants={staggerContainer} initial="initial" animate="animate" className="space-y-5">

      {/* Hero banner */}
      <motion.div
        variants={staggerItem}
        className="rounded-xl overflow-hidden relative"
        style={{
          background: 'linear-gradient(135deg, #09090B 0%, #1E3A8A 100%)',
          boxShadow: '0 4px 24px rgba(0,0,0,0.14)',
        }}
      >
        {/* Subtle grid overlay */}
        <div
          className="absolute inset-0 pointer-events-none opacity-[0.04]"
          style={{
            backgroundImage: `linear-gradient(rgba(255,255,255,0.8) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.8) 1px, transparent 1px)`,
            backgroundSize: '40px 40px',
          }}
        />

        {/* Floating particle dots */}
        <motion.div
          animate={{ y: [0, -8, 0], x: [0, 4, 0] }}
          transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute top-4 right-20 w-2 h-2 rounded-full bg-white/10"
        />
        <motion.div
          animate={{ y: [0, 6, 0], x: [0, -5, 0] }}
          transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut', delay: 1 }}
          className="absolute top-8 right-32 w-1.5 h-1.5 rounded-full bg-blue-400/20"
        />
        <motion.div
          animate={{ y: [0, -5, 0] }}
          transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut', delay: 2 }}
          className="absolute bottom-4 right-16 w-1 h-1 rounded-full bg-white/15"
        />

        <div className="p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 relative z-10">
          <div>
            <motion.p
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="text-white/40 text-xs font-medium mb-1 uppercase tracking-widest"
              style={{ letterSpacing: '0.1em' }}
            >
              {greeting}
            </motion.p>
            <motion.h1
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15, type: 'spring', stiffness: 300, damping: 24 }}
              className="text-xl sm:text-2xl font-bold text-white mb-1.5"
              style={{ letterSpacing: '-0.025em' }}
            >
              {user?.first_name} {user?.last_name}
            </motion.h1>
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.25 }}
              className="text-white/50 text-sm"
            >
              Track and manage your insurance claims below.
            </motion.p>
          </div>

          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.2, type: 'spring', stiffness: 320, damping: 22 }}
          >
            <Link
              to="/claims/new"
              className="relative z-10 flex-shrink-0 inline-flex items-center gap-2 bg-white text-surface-950 px-4 py-2 rounded-[10px] text-sm font-semibold hover:bg-surface-100 transition-all hover:-translate-y-0.5 group"
              style={{ boxShadow: '0 2px 8px rgba(0,0,0,0.2)' }}
            >
              <PlusCircle size={15} />
              Submit Claim
              <motion.span
                className="inline-block"
                animate={{ x: [0, 2, 0] }}
                transition={{ duration: 2, repeat: Infinity, delay: 2 }}
              >
                →
              </motion.span>
            </Link>
          </motion.div>
        </div>
      </motion.div>

      {/* Stats */}
      <motion.div variants={staggerItem} className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Claims"  value={stats.total}    icon={FileText}     color="blue"  />
        <StatCard label="In Progress"   value={stats.pending}  icon={Clock}        color="amber" />
        <StatCard label="Approved"      value={stats.approved} icon={CheckCircle}  color="green" />
        <StatCard label="Rejected"      value={stats.rejected} icon={XCircle}      color="rose"  />
      </motion.div>

      {/* Active claim progress */}
      {activeClaim && (
        <motion.div variants={staggerItem} className="card" style={{ borderColor: 'rgba(37,99,235,0.12)' }}>
          <div className="flex items-start justify-between gap-4 mb-5">
            <div>
              <h2 className="text-sm font-semibold text-surface-900 mb-0.5">Active Claim</h2>
              <p className="text-xs text-surface-400">{activeClaim.claim_number} · {activeClaim.claim_type}</p>
            </div>
            <Link
              to={`/claims/${activeClaim.id}`}
              className="flex items-center gap-1 text-xs font-semibold text-primary-600 hover:text-primary-700 transition-colors flex-shrink-0 group"
            >
              View
              <motion.span
                className="inline-block"
                whileHover={{ x: 2 }}
                transition={{ type: 'spring', stiffness: 400, damping: 20 }}
              >
                <ArrowUpRight size={11} />
              </motion.span>
            </Link>
          </div>
          <ClaimProgressTracker status={activeClaim.status} />
        </motion.div>
      )}

      {/* Recent claims */}
      <motion.div variants={staggerItem} className="card">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-sm font-semibold text-surface-900 leading-tight">Recent Claims</h2>
            <p className="text-xs text-surface-400 mt-0.5">Your latest submissions</p>
          </div>
          <Link
            to="/claims"
            className="flex items-center gap-1 text-xs font-semibold text-primary-600 hover:text-primary-700 transition-colors group"
          >
            View all
            <motion.span whileHover={{ x: 2 }} transition={{ type: 'spring', stiffness: 400, damping: 20 }}>
              <ArrowRight size={12} />
            </motion.span>
          </Link>
        </div>

        {claims.length === 0 ? (
          <EmptyState
            type="claims"
            action={
              <Link to="/claims/new" className="btn-primary text-sm py-2">
                <PlusCircle size={13} /> Submit Your First Claim
              </Link>
            }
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
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {claims.slice(0, 6).map((claim, i) => (
                  <motion.tr
                    key={claim.id}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.045, duration: 0.22 }}
                    whileTap={{ scale: 0.995 }}
                    onClick={() => window.location.href = `/claims/${claim.id}`}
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
                      <Link
                        to={`/claims/${claim.id}`}
                        onClick={e => e.stopPropagation()}
                        className="text-xs font-semibold text-primary-600 hover:text-primary-700 flex items-center gap-0.5 transition-colors opacity-0 group-hover:opacity-100"
                      >
                        View <ArrowRight size={11} />
                      </Link>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </motion.div>
    </motion.div>
  )
}
