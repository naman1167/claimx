export const formatCurrency = (amount) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount ?? 0)

export const formatDate = (dateStr) => {
  if (!dateStr) return '—'
  return new Date(dateStr).toLocaleDateString('en-US', {
    year: 'numeric', month: 'short', day: 'numeric'
  })
}

export const formatDateTime = (dateStr) => {
  if (!dateStr) return '—'
  return new Date(dateStr).toLocaleString('en-US', {
    year: 'numeric', month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit'
  })
}

export const statusLabel = (status) =>
  (status || '').replace(/_/g, ' ')

export const statusBadgeClass = (status) => {
  const map = {
    SUBMITTED: 'badge-submitted',
    UNDER_REVIEW: 'badge-under_review',
    DOCUMENT_VERIFICATION: 'badge-document_verification',
    FRAUD_ANALYSIS: 'badge-fraud_analysis',
    APPROVED: 'badge-approved',
    REJECTED: 'badge-rejected',
    SETTLED: 'badge-settled',
    CANCELLED: 'badge-cancelled',
  }
  return `inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${map[status] || 'bg-gray-100 text-gray-600'}`
}

export const riskBadgeClass = (risk) => {
  const map = {
    LOW_RISK: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
    MEDIUM_RISK: 'bg-amber-50 text-amber-700 border border-amber-200',
    HIGH_RISK: 'bg-red-50 text-red-700 border border-red-200',
    UNKNOWN: 'bg-surface-100 text-surface-500 border border-surface-200',
  }
  return `inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${map[risk] || 'bg-surface-100 text-surface-500'}`
}

export const getErrorMessage = (error) =>
  error?.response?.data?.detail || error?.message || 'Something went wrong'
