import { useEffect } from 'react';
import { useRouter } from 'next/router';
import { useAuth, AuthStates } from '../contexts/AuthContext';
import { buildVerifyEmailRedirectUrl, sanitizeReturnUrl } from '../../lib/auth/routeAccess';

export default function PublicOnlyRoute({ children }) {
  const { authState, loading, isAuthenticated } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;

    if (authState === AuthStates.EMAIL_VERIFICATION_REQUIRED) {
      router.replace(buildVerifyEmailRedirectUrl(router.query.returnUrl));
    } else if (isAuthenticated) {
      const safeReturnUrl = sanitizeReturnUrl(router.query.returnUrl, '/');
      router.replace(safeReturnUrl);
    }
  }, [loading, isAuthenticated, authState, router]);

  if (loading || isAuthenticated) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="text-center p-8">
          <div className="animate-spin rounded-full h-16 w-16 border-4 border-blue-600 border-t-transparent mx-auto"></div>
          <p className="mt-4 text-base font-medium text-gray-700 dark:text-gray-300">
            Loading...
          </p>
        </div>
      </div>
    );
  }

  return children;
}
