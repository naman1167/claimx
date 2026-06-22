import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { usersApi } from '../../services/api'
import PageHeader from '../../components/common/PageHeader'
import EmptyState from '../../components/common/EmptyState'
import { TableSkeleton } from '../../components/common/SkeletonLoader'
import { toast } from 'react-toastify'
import { formatDate, getErrorMessage } from '../../utils/helpers'
import { PlusCircle, X } from 'lucide-react'

function hashColor(str) {
  let hash = 0
  for (let i = 0; i < str.length; i++) hash = str.charCodeAt(i) + ((hash << 5) - hash)
  const colors = [
    ['bg-blue-100', 'text-blue-700'],
    ['bg-violet-100', 'text-violet-700'],
    ['bg-primary-100', 'text-primary-700'],
    ['bg-sky-100', 'text-sky-700'],
  ]
  return colors[Math.abs(hash) % colors.length]
}

const formFields = [
  { key: 'first_name', label: 'First Name', type: 'text', required: true, col: 1 },
  { key: 'last_name',  label: 'Last Name',  type: 'text', required: true, col: 1 },
  { key: 'email',      label: 'Email',      type: 'email', required: true, col: 1 },
  { key: 'phone',      label: 'Phone (optional)', type: 'text', required: false, col: 1 },
  { key: 'password',   label: 'Temporary Password', type: 'password', required: true, col: 2 },
]

export default function ManageOfficers() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ email: '', password: '', first_name: '', last_name: '', phone: '' })
  const [creating, setCreating] = useState(false)

  const load = () => {
    setLoading(true)
    usersApi.officers().then(r => setData(r.data)).finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  const handleCreate = async (e) => {
    e.preventDefault()
    setCreating(true)
    try {
      await usersApi.createOfficer(form)
      toast.success('Officer account created')
      setShowForm(false)
      setForm({ email: '', password: '', first_name: '', last_name: '', phone: '' })
      load()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setCreating(false)
    }
  }

  const set = (f) => (e) => setForm(p => ({ ...p, [f]: e.target.value }))

  return (
    <div>
      <PageHeader
        title="Claims Officers"
        subtitle={`${data?.items?.length || 0} members on your processing team`}
        action={
          <motion.button
            whileTap={{ scale: 0.97 }}
            className="btn-primary text-sm py-2"
            onClick={() => setShowForm(v => !v)}
          >
            <PlusCircle size={13} /> {showForm ? 'Cancel' : 'Add Officer'}
          </motion.button>
        }
      />

      {/* Create form */}
      <AnimatePresence>
        {showForm && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3, ease: [0.25, 0.46, 0.45, 0.94] }}
            className="overflow-hidden mb-5"
          >
            <div className="card" style={{ borderColor: 'rgba(37,99,235,0.18)', boxShadow: '0 0 0 1px rgba(37,99,235,0.08), 0 4px 16px rgba(37,99,235,0.06)' }}>
              <div className="flex justify-between items-center mb-5 pb-3 border-b border-surface-100">
                <div>
                  <h2 className="text-sm font-semibold text-surface-900">New Claims Officer</h2>
                  <p className="text-xs text-surface-500 mt-0.5">Add a new officer to your processing team.</p>
                </div>
                <button
                  onClick={() => setShowForm(false)}
                  className="w-7 h-7 rounded-[7px] flex items-center justify-center text-surface-400 hover:bg-surface-100 hover:text-surface-700 transition-colors"
                >
                  <X size={14} />
                </button>
              </div>

              <form onSubmit={handleCreate} className="grid grid-cols-2 gap-4">
                {formFields.map((field, i) => (
                  <motion.div
                    key={field.key}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.05, duration: 0.2 }}
                    className={`form-group ${field.col === 2 ? 'col-span-2' : ''}`}
                  >
                    <label className="label">{field.label}</label>
                    <input
                      type={field.type}
                      className="input"
                      value={form[field.key]}
                      onChange={set(field.key)}
                      required={field.required}
                    />
                  </motion.div>
                ))}
                <div className="col-span-2 flex gap-2">
                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    type="submit"
                    className="btn-primary text-sm py-2"
                    disabled={creating}
                  >
                    {creating ? (
                      <span className="flex items-center gap-2">
                        <motion.span
                          animate={{ rotate: 360 }}
                          transition={{ duration: 0.7, repeat: Infinity, ease: 'linear' }}
                          className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full"
                        />
                        Creating…
                      </span>
                    ) : (
                      'Create Officer'
                    )}
                  </motion.button>
                  <button type="button" className="btn-secondary text-sm py-2" onClick={() => setShowForm(false)}>
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Table */}
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.05 }}
        className="card"
      >
        {loading ? (
          <TableSkeleton rows={5} cols={4} />
        ) : (data?.items || []).length === 0 ? (
          <EmptyState
            type="users"
            title="No officers yet"
            description="Add your first claims officer to start processing claims."
            action={
              <button className="btn-primary text-sm py-2" onClick={() => setShowForm(true)}>
                <PlusCircle size={13} /> Add First Officer
              </button>
            }
          />
        ) : (
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Officer</th>
                  <th>Email</th>
                  <th>Status</th>
                  <th>Joined</th>
                </tr>
              </thead>
              <tbody>
                {(data?.items || []).map((u, i) => {
                  const [bg, textColor] = hashColor(u.full_name || '')
                  return (
                    <motion.tr
                      key={u.id}
                      initial={{ opacity: 0, x: -6 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.04, duration: 0.2 }}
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
                        <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border ${
                          u.is_active
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
                            : 'bg-red-50 text-red-700 border-red-100'
                        }`}>
                          <motion.span
                            className={`w-1.5 h-1.5 rounded-full ${u.is_active ? 'bg-emerald-500' : 'bg-red-500'}`}
                            animate={u.is_active ? {
                              boxShadow: ['0 0 0 0 rgba(34,197,94,0.4)', '0 0 0 4px rgba(34,197,94,0)', '0 0 0 0 rgba(34,197,94,0)'],
                            } : {}}
                            transition={{ duration: 2, repeat: Infinity }}
                          />
                          {u.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td><span className="text-xs text-surface-400">{formatDate(u.created_at)}</span></td>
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
