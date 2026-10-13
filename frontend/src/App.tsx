import { BrowserRouter, Routes, Route, Navigate, useSearchParams } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { ProtectedRoute } from './components/auth/ProtectedRoute'
import { Home } from './pages/Home'
import { Dashboard } from './pages/Dashboard'
import Login from './pages/Login'
import Register from './pages/Register'
import OAuthCallback from './pages/OAuthCallback'

function OAuthCodeGate({ children }: { children: React.ReactNode }) {
  const [searchParams] = useSearchParams()
  const code = searchParams.get('code')
  if (code) {
    return <Navigate to={`/auth/callback${window.location.search}`} replace />
  }
  return <>{children}</>
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<OAuthCodeGate><Home /></OAuthCodeGate>} />
          <Route path="/login" element={<OAuthCodeGate><Login /></OAuthCodeGate>} />
          <Route path="/register" element={<OAuthCodeGate><Register /></OAuthCodeGate>} />
          <Route path="/auth/callback" element={<OAuthCallback />} />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
