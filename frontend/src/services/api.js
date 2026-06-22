import axios from 'axios'

const API_BASE = import.meta.env.VITE_API_URL || '/api/v1'

const api = axios.create({
  baseURL: API_BASE,
  headers: { 'Content-Type': 'application/json' },
})

// Attach access token to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// Auto-refresh on 401
api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config
    if (error.response?.status === 401 && !original._retry) {
      original._retry = true
      const refreshToken = localStorage.getItem('refresh_token')
      if (refreshToken) {
        try {
          const { data } = await axios.post(`${API_BASE}/auth/refresh`, {
            refresh_token: refreshToken,
          })
          localStorage.setItem('access_token', data.access_token)
          original.headers.Authorization = `Bearer ${data.access_token}`
          return api(original)
        } catch {
          localStorage.clear()
          window.location.href = '/login'
        }
      } else {
        localStorage.clear()
        window.location.href = '/login'
      }
    }
    return Promise.reject(error)
  }
)

export default api

// ── Auth ──────────────────────────────────────────────────────────────────────
export const authApi = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  logout: (refreshToken) => api.post('/auth/logout', { refresh_token: refreshToken }),
  me: () => api.get('/auth/me'),
}

// ── Claims ────────────────────────────────────────────────────────────────────
export const claimsApi = {
  myClaims: (page = 1, pageSize = 20) =>
    api.get('/claims/my', { params: { page, page_size: pageSize } }),
  allClaims: (params = {}) => api.get('/claims', { params }),
  getById: (id) => api.get(`/claims/${id}`),
  create: (data) => api.post('/claims', data),
  updateStatus: (id, status, reason) =>
    api.put(`/claims/${id}/status`, { status, reason }),
  assign: (id, officerId) => api.put(`/claims/${id}/assign`, { officer_id: officerId }),
  approve: (id, approvedAmount, reason) =>
    api.put(`/claims/${id}/approve`, { approved_amount: approvedAmount, reason }),
  reject: (id, reason) => api.put(`/claims/${id}/reject`, { reason }),
  history: (id) => api.get(`/claims/${id}/history`),
}

// ── Documents ─────────────────────────────────────────────────────────────────
export const documentsApi = {
  upload: (claimId, file, documentType = 'SUPPORTING') => {
    const fd = new FormData()
    fd.append('file', file)
    fd.append('document_type', documentType)
    return api.post(`/claims/${claimId}/documents`, fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },
  list: (claimId) => api.get(`/claims/${claimId}/documents`),
  downloadUrl: (docId) => `${API_BASE}/documents/${docId}/download`,
}

// ── Notes ─────────────────────────────────────────────────────────────────────
export const notesApi = {
  add: (claimId, data) => api.post(`/claims/${claimId}/notes`, data),
  list: (claimId) => api.get(`/claims/${claimId}/notes`),
}

// ── Users ─────────────────────────────────────────────────────────────────────
export const usersApi = {
  list: (page = 1, pageSize = 20) =>
    api.get('/users', { params: { page, page_size: pageSize } }),
  officers: (page = 1) =>
    api.get('/users/officers', { params: { page, page_size: 50 } }),
  getById: (id) => api.get(`/users/${id}`),
  update: (id, data) => api.put(`/users/${id}`, data),
  createOfficer: (data) => api.post('/users/officers', data),
  deactivate: (id) => api.delete(`/users/${id}`),
}

// ── Admin ─────────────────────────────────────────────────────────────────────
export const adminApi = {
  stats: () => api.get('/admin/stats'),
  activity: (limit = 20) => api.get('/admin/activity', { params: { limit } }),
}
