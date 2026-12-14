import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { AppShell } from '@/components/layout/AppShell';
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage';
import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterPage } from '@/pages/auth/RegisterPage';
import { VerifyOtpPage } from '@/pages/auth/VerifyOtpPage';
import { DonationHistoryPage } from '@/pages/DonationHistoryPage';
import { DonorCardPage } from '@/pages/DonorCardPage';
import { DonorProfilePage } from '@/pages/DonorProfilePage';
import { DonorSearchPage } from '@/pages/DonorSearchPage';
import { EmergencyFeedPage } from '@/pages/EmergencyFeedPage';
import { LandingPage } from '@/pages/LandingPage';
import { SosWizardPage } from '@/pages/SosWizardPage';
import { ProtectedRoute } from '@/routes/ProtectedRoute';
import { useRefreshSessionMutation } from '@/store/api';
import { markInitialized, setSession } from '@/store/authSlice';
import { useAppDispatch } from '@/store/hooks';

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
            <Route path="/donor/profile" element={<DonorProfilePage />} />
            <Route path="/donor/history" element={<DonationHistoryPage />} />
            <Route path="/donor/card" element={<DonorCardPage />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
