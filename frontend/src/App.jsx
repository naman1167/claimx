import { Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import ProtectedRoute from './components/common/ProtectedRoute'
import AppLayout from './components/layout/AppLayout'

// Public pages
import Landing from './pages/Landing'
import Login from './pages/auth/Login'
import Register from './pages/auth/Register'

// Shared
import ClaimDetail from './pages/ClaimDetail'

// Customer pages
import CustomerDashboard from './pages/customer/CustomerDashboard'
import ClaimsList from './pages/customer/ClaimsList'
import SubmitClaim from './pages/customer/SubmitClaim'

// Officer pages
import OfficerDashboard from './pages/officer/OfficerDashboard'

// Admin pages
import AdminDashboard from './pages/admin/AdminDashboard'
import ManageUsers from './pages/admin/ManageUsers'
import ManageOfficers from './pages/admin/ManageOfficers'

// Settings
import Settings from './pages/Settings'

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        {/* Public */}
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        {/* Customer routes */}
        <Route element={<ProtectedRoute roles={['CUSTOMER']}><AppLayout /></ProtectedRoute>}>
          <Route path="/dashboard" element={<CustomerDashboard />} />
          <Route path="/claims" element={<ClaimsList />} />
          <Route path="/claims/new" element={<SubmitClaim />} />
          <Route path="/claims/:id" element={<ClaimDetail />} />
          <Route path="/settings" element={<Settings />} />
        </Route>

        {/* Officer routes */}
        <Route element={<ProtectedRoute roles={['CLAIMS_OFFICER']}><AppLayout /></ProtectedRoute>}>
          <Route path="/officer" element={<OfficerDashboard isOverview />} />
          <Route path="/officer/claims" element={<OfficerDashboard />} />
          <Route path="/officer/claims/:id" element={<ClaimDetail />} />
          <Route path="/settings" element={<Settings />} />
        </Route>

        {/* Admin routes */}
        <Route element={<ProtectedRoute roles={['ADMIN']}><AppLayout /></ProtectedRoute>}>
          <Route path="/admin" element={<AdminDashboard />} />
          <Route path="/admin/claims" element={<OfficerDashboard />} />
          <Route path="/admin/claims/:id" element={<ClaimDetail />} />
          <Route path="/admin/users" element={<ManageUsers />} />
          <Route path="/admin/officers" element={<ManageOfficers />} />
          <Route path="/settings" element={<Settings />} />
        </Route>

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  )
}
