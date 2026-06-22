import { Navigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import LoadingSpinner from './LoadingSpinner'

export default function ProtectedRoute({ children, roles }) {
  const { user, loading } = useAuth()

  if (loading) return <LoadingSpinner />
  if (!user) return <Navigate to="/login" replace />

  if (roles && !roles.includes(user.role?.name)) {
    const redirectMap = {
      ADMIN: '/admin',
      CLAIMS_OFFICER: '/officer',
      CUSTOMER: '/dashboard',
    }
    return <Navigate to={redirectMap[user.role?.name] || '/login'} replace />
  }

  return children
}
