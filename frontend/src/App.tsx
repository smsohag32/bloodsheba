import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { AppShell } from '@/components/layout/AppShell';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { Skeleton } from '@/components/ui/skeleton';
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage';
import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterPage } from '@/pages/auth/RegisterPage';
import { VerifyOtpPage } from '@/pages/auth/VerifyOtpPage';
import { LandingPage } from '@/pages/LandingPage';
import { ProtectedRoute } from '@/routes/ProtectedRoute';
import { useRefreshSessionMutation } from '@/store/api';
import { markInitialized, setSession } from '@/store/authSlice';
import { useAppDispatch } from '@/store/hooks';

// Route-level code splitting keeps initial public landing payload lean.
const DonorSearchPage = lazy(() =>
  import('@/pages/DonorSearchPage').then((m) => ({ default: m.DonorSearchPage })),
);
const EmergencyFeedPage = lazy(() =>
  import('@/pages/EmergencyFeedPage').then((m) => ({ default: m.EmergencyFeedPage })),
);
const SosWizardPage = lazy(() =>
  import('@/pages/SosWizardPage').then((m) => ({ default: m.SosWizardPage })),
);
const DonorProfilePage = lazy(() =>
  import('@/pages/DonorProfilePage').then((m) => ({ default: m.DonorProfilePage })),
);
const DonationHistoryPage = lazy(() =>
  import('@/pages/DonationHistoryPage').then((m) => ({ default: m.DonationHistoryPage })),
);
const DonorCardPage = lazy(() =>
  import('@/pages/DonorCardPage').then((m) => ({ default: m.DonorCardPage })),
);
const DonorDashboardPage = lazy(() =>
  import('@/pages/dashboards/DonorDashboardPage').then((m) => ({ default: m.DonorDashboardPage })),
);
const RequesterDashboardPage = lazy(() =>
  import('@/pages/dashboards/RequesterDashboardPage').then((m) => ({
    default: m.RequesterDashboardPage,
  })),
);
const HospitalDashboardPage = lazy(() =>
  import('@/pages/dashboards/HospitalDashboardPage').then((m) => ({
    default: m.HospitalDashboardPage,
  })),
);
const OrganizationDashboardPage = lazy(() =>
  import('@/pages/dashboards/OrganizationDashboardPage').then((m) => ({
    default: m.OrganizationDashboardPage,
  })),
);
const ModeratorDashboardPage = lazy(() =>
  import('@/pages/dashboards/ModeratorDashboardPage').then((m) => ({
    default: m.ModeratorDashboardPage,
  })),
);
const AdminDashboardPage = lazy(() =>
  import('@/pages/dashboards/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage })),
);

function RouteFallback() {
  return (
    <div className="space-y-4 py-4">
      <Skeleton className="h-7 w-56" />
      <Skeleton className="h-44 w-full" />
    </div>
  );
}

/** Restores an active HttpOnly cookie session once on initial app mount. */
function SessionBootstrapper() {
  const dispatch = useAppDispatch();
  const [refreshSession] = useRefreshSessionMutation();

  useEffect(() => {
    let active = true;
    void refreshSession()
      .unwrap()
      .then((res) => {
        if (active) dispatch(setSession(res.data));
      })
      .catch(() => {
        if (active) dispatch(markInitialized());
      });
    return () => {
      active = false;
    };
  }, [dispatch, refreshSession]);

  return null;
}

export function App() {
  return (
    <BrowserRouter>
      <SessionBootstrapper />
      <Toaster position="top-right" richColors closeButton />
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route element={<AppShell />}>
            <Route index element={<LandingPage />} />
            <Route path="/donors" element={<DonorSearchPage />} />
            <Route path="/requests" element={<EmergencyFeedPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />

            <Route element={<ProtectedRoute />}>
              <Route path="/sos" element={<SosWizardPage />} />
              <Route path="/verify-otp" element={<VerifyOtpPage />} />

              <Route element={<DashboardShell />}>
                <Route path="/donor/profile" element={<DonorProfilePage />} />
                <Route path="/donor/history" element={<DonationHistoryPage />} />
                <Route path="/donor/card" element={<DonorCardPage />} />
                <Route path="/dashboard/donor" element={<DonorDashboardPage />} />
                <Route path="/dashboard/requester" element={<RequesterDashboardPage />} />
                <Route path="/dashboard/hospital" element={<HospitalDashboardPage />} />
                <Route path="/dashboard/organization" element={<OrganizationDashboardPage />} />

                <Route element={<ProtectedRoute roles={['moderator', 'super_admin']} />}>
                  <Route path="/dashboard/moderator" element={<ModeratorDashboardPage />} />
                </Route>
                <Route element={<ProtectedRoute roles={['super_admin']} />}>
                  <Route path="/dashboard/admin" element={<AdminDashboardPage />} />
                </Route>
              </Route>
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
