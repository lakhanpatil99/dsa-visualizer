import React, { useEffect } from 'react';
import { useRouter } from 'next/router';
import { useAuth } from '../contexts/AuthContext';
import { resolveAuthGuardAction } from '../../lib/auth/routeAccess';

/**
 * Centralized site-wide authentication guard mounted once in pages/_app.js.
 * Reads only existing AuthContext state and enforces email-verified authentication
 * on all routes outside PUBLIC_PAGE_PATHNAMES.
 */
export default function SiteAuthGuard({ children }) {
  const { authState, loading, isAuthenticated, isEmailVerified } = useAuth();
  const router = useRouter();

  const pathname = router?.pathname || '/';
  const currentAsPath =
    router?.isReady && router?.asPath
      ? router.asPath
      : typeof window !== 'undefined'
      ? `${window.location.pathname}${window.location.search}${window.location.hash}`
      : router?.asPath || pathname;

  const decision = resolveAuthGuardAction({
    pathname,
    asPath: currentAsPath,
    loading,
    authState,
    isAuthenticated,
    isEmailVerified,
  });

  useEffect(() => {
    if (!decision.redirectTo || !router) return;
    const targetPathOnly = decision.redirectTo.split('?')[0];
    if (router.pathname === targetPathOnly && router.asPath === decision.redirectTo) {
      return;
    }
    router.replace(decision.redirectTo);
  }, [decision.redirectTo, router]);

  if (!decision.allow) {
    return (
      <div
        data-testid="site-auth-guard-loader"
        className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center"
      >
        <div className="text-center p-8">
          <div className="animate-spin rounded-full h-16 w-16 border-4 border-blue-600 border-t-transparent mx-auto"></div>
          <p className="mt-4 text-base font-medium text-gray-700 dark:text-gray-300">
            Verifying your session...
          </p>
        </div>
      </div>
    );
  }

  return children;
}
