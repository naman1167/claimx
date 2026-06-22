import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { usersApi } from '../../services/api'
import PageHeader from '../../components/common/PageHeader'
import EmptyState from '../../components/common/EmptyState'
import { TableSkeleton } from '../../components/common/SkeletonLoader'
import { toast } from 'react-toastify'
import { formatDate, getErrorMessage } from '../../utils/helpers'
import { UserX, Search, X } from 'lucide-react'

function hashColor(str) {
  let hash = 0
  for (let i = 0; i < str.length; i++) hash = str.charCodeAt(i) + ((hash << 5) - hash)
  const colors = [
    ['bg-blue-100', 'text-blue-700'],
    ['bg-violet-100', 'text-violet-700'],
    ['bg-emerald-100', 'text-emerald-700'],
    ['bg-amber-100', 'text-amber-700'],
    ['bg-rose-100', 'text-rose-700'],
    ['bg-sky-100', 'text-sky-700'],
  ]
  return colors[Math.abs(hash) % colors.length]
}

export default function ManageUsers() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')

  const load = () => {
    setLoading(true)
    usersApi.list(page).then(r => setData(r.data)).finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [page])

  const deactivate = async (id) => {
    if (!confirm('Deactivate this user?')) return
    try {
      await usersApi.deactivate(id)
      toast.success('User deactivated')
      load()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const items = (data?.items || []).filter(u =>
    !search || u.full_name?.toLowerCase().includes(search.toLowerCase()) || u.email?.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div>
      <PageHeader
        title="Manage Users"
        subtitle={`${data?.total || 0} registered customer accounts`}
      />

      {/* Search */}
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-5"
      >
        <div className="relative max-w-xs">
          <motion.div
            animate={{ color: search ? 'rgb(37,99,235)' : 'rgb(161,161,170)' }}
            transition={{ duration: 0.2 }}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
          >
            <Search size={14} />
          </motion.div>
          <input
            className="input pl-9 pr-8 py-2"
            placeholder="Search users…"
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
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.05 }}
        className="card"
      >
        {loading ? (
          <TableSkeleton rows={6} cols={6} />
        ) : items.length === 0 ? (
          <EmptyState type="users" title={search ? 'No users found' : 'No users yet'} />
        ) : (
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Joined</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {items.map((u, i) => {
                  const [bg, textColor] = hashColor(u.full_name || '')
                  return (
                    <motion.tr
                      key={u.id}
                      initial={{ opacity: 0, x: -6 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.035, duration: 0.2 }}
                      className="group"
                    >
                      <td>
                        <div className="flex items-center gap-2.5">
                          <motion.div
                            whileHover={{ scale: 1.1 }}
                            transition={{ type: 'spring', stiffness: 400, damping: 20 }}
                            className={`w-7 h-7 rounded-[7px] ${bg} flex items-center justify-center text-[10px] font-bold flex-shrink-0 ${textColor}`}
                          >
                            {u.full_name?.[0] || '?'}
                          </motion.div>
                          <span className="text-sm font-medium text-surface-900">{u.full_name}</span>
                        </div>
                      </td>
                      <td><span className="text-sm text-surface-500">{u.email}</span></td>
                      <td>
                        <span className="text-[11px] font-semibold text-surface-600 bg-surface-100 px-2 py-0.5 rounded-[6px]">
                          {u.role?.name}
                        </span>
                      </td>
                      <td>
                        <motion.span
                          initial={{ scale: 0.7, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          transition={{ delay: i * 0.035 + 0.05, type: 'spring', stiffness: 380, damping: 20 }}
                          className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border ${
                            u.is_active
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
                              : 'bg-red-50 text-red-700 border-red-100'
                          }`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${u.is_active ? 'bg-emerald-500' : 'bg-red-500'}`} />
                          {u.is_active ? 'Active' : 'Inactive'}
                        </motion.span>
                      </td>
                      <td><span className="text-xs text-surface-400">{formatDate(u.created_at)}</span></td>
                      <td>
                        {u.is_active && (
                          <motion.button
                            whileTap={{ scale: 0.92 }}
                            className="group/btn flex items-center gap-1 text-surface-400 hover:text-red-600 hover:bg-red-50 transition-all px-2 py-1 rounded-[7px] text-xs font-medium"
                            onClick={() => deactivate(u.id)}
                            title="Deactivate user"
                          >
                            <UserX size={13} strokeWidth={1.8} />
                            <span className="max-w-0 overflow-hidden whitespace-nowrap group-hover/btn:max-w-[80px] transition-all duration-200 ease-out">
                              Deactivate
                            </span>
                          </motion.button>
                        )}
                      </td>
                    </motion.tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </motion.div>
    </div>
  )
}
