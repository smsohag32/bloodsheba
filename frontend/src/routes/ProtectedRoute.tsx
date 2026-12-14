import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Skeleton } from '@/components/ui/skeleton';
import type { AuthUser } from '@/store/authSlice';
import { useAppSelector } from '@/store/hooks';

interface ProtectedRouteProps {
  roles?: Array<AuthUser['role']>;
}

/** Guards authenticated routes while waiting for initial cookie-backed session restoration. */
export function ProtectedRoute({ roles }: ProtectedRouteProps) {
  const { user, initialized } = useAppSelector((s) => s.auth);
  const location = useLocation();

  if (!initialized) {
    return (
      <div className="space-y-3 py-8">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (roles && !roles.includes(user.role)) {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
}
