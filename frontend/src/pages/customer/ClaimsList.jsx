import { useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useMyClaims } from '../../hooks/useClaims'
import PageHeader from '../../components/common/PageHeader'
import ClaimStatusBadge from '../../components/common/ClaimStatusBadge'
import EmptyState from '../../components/common/EmptyState'
import { TableSkeleton } from '../../components/common/SkeletonLoader'
import { PlusCircle, ChevronLeft, ChevronRight, Search, X, ArrowRight } from 'lucide-react'
import { formatCurrency, formatDate } from '../../utils/helpers'

const STATUS_FILTERS = ['', 'SUBMITTED', 'UNDER_REVIEW', 'DOCUMENT_VERIFICATION', 'APPROVED', 'REJECTED', 'SETTLED']
const STATUS_LABELS  = { '': 'All', SUBMITTED: 'Submitted', UNDER_REVIEW: 'Under Review', DOCUMENT_VERIFICATION: 'Verification', APPROVED: 'Approved', REJECTED: 'Rejected', SETTLED: 'Settled' }

export default function ClaimsList() {
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const { data, loading } = useMyClaims(page)

  const allItems = data?.items || []
  const items = allItems.filter(c => {
    const matchSearch = !search || c.claim_number?.toLowerCase().includes(search.toLowerCase()) || c.claim_type?.toLowerCase().includes(search.toLowerCase())
    const matchStatus = !statusFilter || c.status === statusFilter
    return matchSearch && matchStatus
  })

  return (
    <div>
      <PageHeader
        title="My Claims"
        subtitle={`${data?.total || 0} total submissions`}
        action={
          <Link to="/claims/new" className="btn-primary text-sm py-2">
            <PlusCircle size={13} /> New Claim
          </Link>
        }
      />

      {/* Search + Filters */}
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="flex flex-col sm:flex-row gap-3 mb-5"
      >
        {/* Search */}
        <div className="relative max-w-xs w-full">
          <motion.div
            animate={{ color: search ? 'rgb(37,99,235)' : 'rgb(161,161,170)' }}
            transition={{ duration: 0.2 }}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
          >
            <Search size={14} />
          </motion.div>
          <input
            className="input pl-9 pr-8 py-2"
            placeholder="Search claims…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <AnimatePresence>
            {search && (
              <motion.button
                initial={{ opacity: 0, scale: 0.7, rotate: 90 }}
                animate={{ opacity: 1, scale: 1, rotate: 0 }}
                exit={{ opacity: 0, scale: 0.7, rotate: 90 }}
                transition={{ duration: 0.15 }}
                onClick={() => setSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-surface-400 hover:text-surface-700 transition-colors"
              >
                <X size={12} />
              </motion.button>
            )}
          </AnimatePresence>
        </div>

        {/* Status filter pills */}
        <div className="flex gap-1.5 flex-wrap relative">
          {STATUS_FILTERS.map(s => (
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
                  layoutId="filter-pill-bg"
                  className="absolute inset-0 rounded-[8px] bg-primary-600"
                  transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                  style={{ boxShadow: '0 1px 4px rgba(37,99,235,0.3)' }}
                />
              )}
              <span className="relative z-10">{STATUS_LABELS[s]}</span>
            </motion.button>
          ))}
        </div>
      </motion.div>

      {/* Table */}
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, delay: 0.05 }}
        className="card"
      >
        {loading ? (
          <TableSkeleton rows={6} cols={6} />
        ) : items.length === 0 ? (
          <AnimatePresence mode="wait">
            <motion.div
              key={`empty-${statusFilter}-${search}`}
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              transition={{ duration: 0.2 }}
            >
              <EmptyState
                type="claims"
                title={search || statusFilter ? 'No matching claims' : 'No claims yet'}
                description={search || statusFilter ? 'Try adjusting your filters.' : 'Submit your first claim to get started.'}
              />
            </motion.div>
          </AnimatePresence>
        ) : (
          <>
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
                  {items.map((claim, i) => (
                    <motion.tr
                      key={claim.id}
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.035, duration: 0.2 }}
                      whileTap={{ scale: 0.998 }}
                      onClick={() => window.location.href = `/claims/${claim.id}`}
                      className="group"
                      style={{ borderLeft: '3px solid transparent' }}
                    >
                      <td><span className="font-mono text-xs text-surface-500">{claim.claim_number}</span></td>
                      <td><span className="text-sm font-medium text-surface-800">{claim.claim_type}</span></td>
                      <td><span className="text-sm font-semibold text-surface-900">{formatCurrency(claim.claim_amount)}</span></td>
                      <td><ClaimStatusBadge status={claim.status} /></td>
                      <td><span className="text-xs text-surface-400">{formatDate(claim.created_at)}</span></td>
                      <td>
                        <Link
                          to={`/claims/${claim.id}`}
                          onClick={e => e.stopPropagation()}
                          className="text-xs font-semibold text-primary-600 hover:text-primary-700 transition-colors flex items-center gap-0.5 opacity-0 group-hover:opacity-100"
                        >
                          View <ArrowRight size={11} />
                        </Link>
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {data?.pages > 1 && (
              <div className="flex items-center justify-between pt-4 mt-4 border-t border-surface-100">
                <p className="text-xs text-surface-400">
                  Page {data.page} of {data.pages} · <span className="font-semibold text-surface-700">{data.total}</span> claims
                </p>
                <div className="flex gap-1.5">
                  <motion.button
                    whileTap={{ scale: 0.93 }}
                    className="btn-secondary py-1.5 px-2.5 text-xs"
                    disabled={page === 1}
                    onClick={() => setPage(p => p - 1)}
                  >
                    <ChevronLeft size={13} />
                  </motion.button>
                  <motion.button
                    whileTap={{ scale: 0.93 }}
                    className="btn-secondary py-1.5 px-2.5 text-xs"
                    disabled={page === data.pages}
                    onClick={() => setPage(p => p + 1)}
                  >
                    <ChevronRight size={13} />
                  </motion.button>
                </div>
              </div>
            )}
          </>
        )}
      </motion.div>
    </div>
  )
}
