import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import HomePage from './pages/HomePage'
import Login from './Login'
import Freelancer from './Freelancer'
import CustomerPage from './customer/CustomerPage'
import { AdminErrorBoundary } from './components/admin/AdminErrorBoundary'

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
      <Route path="/freelancer" element={<Freelancer />} />
      <Route path="/pelanggan" element={<CustomerPage />} />
      <Route
        path="/admin"
        element={
          <AdminErrorBoundary>
            <Suspense fallback={<PageFallback label="Memuat Admin..." />}>
              <AdminPage />
            </Suspense>
          </AdminErrorBoundary>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
