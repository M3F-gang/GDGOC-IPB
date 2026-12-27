import { lazy, Suspense, type ReactNode } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import HomePage from './pages/HomePage'
import Login from './Login'
import Freelancer from './Freelancer'
import CustomerPage from './customer/CustomerPage'
import { AdminErrorBoundary } from './components/admin/AdminErrorBoundary'
import { useProfile, type Role } from './accounts'

const AdminPage = lazy(() => import('./pages/AdminPage'))
const OnboardingPage = lazy(() => import('./pages/OnboardingPage'))
const AssetCreditsPage = lazy(() => import('./pages/AssetCreditsPage'))

function PageFallback({ label }: { label: string }) {
  return (
    <div className="grid min-h-svh place-items-center bg-[#F0F7FA] text-sm font-semibold text-[#0B2545]">
      {label}
    </div>
  )
}

function RequireRole({ allowed, children }: { allowed: Role[]; children: ReactNode }) {
  const { data: profile, isPending, isError } = useProfile()
  if (isPending) return <PageFallback label="Memeriksa sesi..." />
  if (isError || !profile) return <Navigate to={allowed.includes('Admin') ? '/admin/login' : '/login'} replace />
  if (!allowed.includes(profile.role)) {
    return <Navigate to={profile.role === 'Admin' ? '/admin' : profile.role === 'Freelancer' ? '/freelancer' : '/pelanggan'} replace />
  }
  return <>{children}</>
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route
        path="/onboarding"
        element={
          <Suspense fallback={<PageFallback label="Memuat onboarding..." />}>
            <OnboardingPage />
          </Suspense>
        }
      />
      <Route
        path="/kredit-aset"
        element={
          <Suspense fallback={<PageFallback label="Memuat..." />}>
            <AssetCreditsPage />
          </Suspense>
        }
      />
      <Route path="/login" element={<Login />} />
      <Route path="/admin/login" element={<Login adminOnly />} />
      <Route path="/freelancer" element={<RequireRole allowed={['Freelancer']}><Freelancer /></RequireRole>} />
      <Route path="/pelanggan" element={<RequireRole allowed={['Pelanggan biasa']}><CustomerPage /></RequireRole>} />
      <Route
        path="/admin"
        element={
          <AdminErrorBoundary>
            <RequireRole allowed={['Admin']}>
              <Suspense fallback={<PageFallback label="Memuat Admin..." />}><AdminPage /></Suspense>
            </RequireRole>
          </AdminErrorBoundary>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
