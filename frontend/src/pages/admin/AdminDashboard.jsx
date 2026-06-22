import { useState, useEffect, useRef } from 'react'
import { motion, useInView } from 'framer-motion'
import { adminApi } from '../../services/api'
import PageHeader from '../../components/common/PageHeader'
import StatCard from '../../components/common/StatCard'
import { DashboardSkeleton } from '../../components/common/SkeletonLoader'
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts'
import { Users, FileText, CheckCircle, XCircle, DollarSign, Activity, Shield, TrendingUp } from 'lucide-react'
import { formatCurrency, formatDateTime } from '../../utils/helpers'
import { staggerContainer, staggerItem } from '../../utils/animations'

const COLORS = {
  pending:  '#3B82F6',
  approved: '#22C55E',
  rejected: '#EF4444',
}

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="bg-white rounded-[10px] border border-surface-200 px-3 py-2.5 text-xs shadow-elevated"
    >
      <p className="font-semibold text-surface-900 mb-1">{label || payload[0]?.name}</p>
      <p className="text-surface-500">{payload[0]?.value} claims</p>
    </motion.div>
  )
}

function ActivityRow({ item, i }) {
  return (
    <motion.div
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: i * 0.05, type: 'spring', stiffness: 300, damping: 28 }}
      className="flex items-center justify-between py-3 border-b border-surface-50 last:border-0 gap-4 group"
    >
      <div className="flex items-center gap-3 min-w-0">
        <motion.div
          whileHover={{ scale: 1.1, backgroundColor: 'rgb(239,246,255)' }}
          className="w-7 h-7 rounded-[7px] bg-primary-50 flex items-center justify-center flex-shrink-0"
        >
          <Activity size={12} className="text-primary-600" strokeWidth={2} />
        </motion.div>
        <div className="text-sm text-surface-600 min-w-0 truncate">
          <span className="font-mono text-xs text-surface-400 mr-2">{item.claim_id?.slice(0, 8)}…</span>
          {item.from_status ? `${item.from_status.replace(/_/g,' ')} → ` : 'Created → '}
          <span className="font-semibold text-surface-900">{item.to_status?.replace(/_/g,' ')}</span>
        </div>
      </div>
      <motion.span
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: i * 0.05 + 0.1 }}
        className="text-xs text-surface-400 flex-shrink-0"
      >
        {formatDateTime(item.created_at)}
      </motion.span>
    </motion.div>
  )
}

function ChartCard({ title, children, delay = 0 }) {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, margin: '-40px' })

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, scale: 0.96 }}
      animate={inView ? { opacity: 1, scale: 1 } : {}}
      transition={{ delay, duration: 0.35, ease: [0.25, 0.46, 0.45, 0.94] }}
      className="card"
    >
      {children}
    </motion.div>
  )
}

export default function AdminDashboard() {
  const [stats, setStats] = useState(null)
  const [activity, setActivity] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([adminApi.stats(), adminApi.activity(10)])
      .then(([sr, ar]) => { setStats(sr.data); setActivity(ar.data) })
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <DashboardSkeleton />

  const pieData = [
    { name: 'Pending',  value: stats.pending_claims,  color: COLORS.pending  },
    { name: 'Approved', value: stats.approved_claims, color: COLORS.approved },
    { name: 'Rejected', value: stats.rejected_claims, color: COLORS.rejected },
  ]

  const areaData = pieData.map(d => ({ name: d.name, value: d.value }))

  return (
    <motion.div variants={staggerContainer} initial="initial" animate="animate" className="space-y-5">
      <PageHeader title="Admin Dashboard" subtitle="Platform-wide overview and system health" />

      {/* Stats row 1 */}
      <motion.div variants={staggerItem} className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Users"    value={stats.total_users}   icon={Users}        color="blue"  />
        <StatCard label="Officers"       value={stats.total_officers} icon={Shield}       color="slate" />
        <StatCard label="Total Claims"   value={stats.total_claims}  icon={FileText}     color="amber" />
        <StatCard label="Approval Rate"  value={`${stats.approval_rate}%`} icon={TrendingUp} color="green" />
      </motion.div>

      {/* Stats row 2 */}
      <motion.div variants={staggerItem} className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Pending"        value={stats.pending_claims}  icon={Activity}     color="amber" />
        <StatCard label="Approved"       value={stats.approved_claims} icon={CheckCircle}  color="green" />
        <StatCard label="Rejected"       value={stats.rejected_claims} icon={XCircle}      color="rose"  />
        <StatCard
          label="Total Claimed"
          value={formatCurrency(stats.total_claimed_amount)}
          icon={DollarSign}
          color="blue"
          sub={`Approved: ${formatCurrency(stats.total_approved_amount)}`}
        />
      </motion.div>

      {/* Charts */}
      <motion.div variants={staggerItem} className="grid lg:grid-cols-2 gap-5">

        {/* Donut chart */}
        <ChartCard title="Claims Distribution" delay={0.05}>
          <h2 className="text-sm font-semibold text-surface-900 mb-5 pb-3 border-b border-surface-100">Claims Distribution</h2>
          <ResponsiveContainer width="100%" height={200}>
            <PieChart>
              <Pie
                data={pieData}
                cx="50%"
                cy="50%"
                outerRadius={80}
                innerRadius={52}
                dataKey="value"
                strokeWidth={3}
                stroke="#FAFAFA"
                isAnimationActive={true}
                animationBegin={200}
                animationDuration={800}
              >
                {pieData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
            </PieChart>
          </ResponsiveContainer>

          <div className="flex justify-center gap-5 mt-3">
            {pieData.map((d, i) => (
              <motion.div
                key={d.name}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 + i * 0.08 }}
                className="flex items-center gap-1.5 text-xs text-surface-600"
              >
                <div className="w-2.5 h-2.5 rounded-full" style={{ background: d.color }} />
                {d.name} <span className="font-semibold text-surface-900">{d.value}</span>
              </motion.div>
            ))}
          </div>
        </ChartCard>

        {/* Area chart */}
        <ChartCard title="Claims by Status" delay={0.1}>
          <h2 className="text-sm font-semibold text-surface-900 mb-5 pb-3 border-b border-surface-100">Claims by Status</h2>
          <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={areaData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="#3B82F6" stopOpacity={0.15} />
                  <stop offset="95%" stopColor="#3B82F6" stopOpacity={0}    />
                </linearGradient>
              </defs>
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#A1A1AA' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: '#A1A1AA' }} axisLine={false} tickLine={false} />
              <Tooltip content={<CustomTooltip />} />
              <Area
                type="monotone"
                dataKey="value"
                stroke="#3B82F6"
                strokeWidth={2}
                fill="url(#colorValue)"
                isAnimationActive={true}
                animationBegin={300}
                animationDuration={900}
              />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>
      </motion.div>

      {/* Recent activity */}
      <motion.div variants={staggerItem} className="card">
        <h2 className="text-sm font-semibold text-surface-900 mb-5 pb-3 border-b border-surface-100 flex items-center gap-2">
          <Activity size={13} className="text-surface-400" strokeWidth={1.8} />
          Recent Activity
          {/* Live indicator */}
          <div className="flex items-center gap-1.5 ml-auto">
            <motion.div
              className="w-1.5 h-1.5 rounded-full bg-accent-500"
              animate={{ opacity: [1, 0.3, 1] }}
              transition={{ duration: 2, repeat: Infinity }}
            />
            <span className="text-[10px] font-medium text-accent-600">Live</span>
          </div>
        </h2>
        {activity.length === 0 ? (
          <p className="text-sm text-surface-400 text-center py-8">No activity yet.</p>
        ) : (
          <div>
            {activity.map((item, i) => (
              <ActivityRow key={item.id} item={item} i={i} />
            ))}
          </div>
        )}
      </motion.div>
    </motion.div>
  )
}
