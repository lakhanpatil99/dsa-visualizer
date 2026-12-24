import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useAuth } from '../../contexts/AuthContext';
import { APP_UNAVAILABLE_NOTICE, useHidePurchasesInApp } from '../../../lib/platform/appShell';
import LegalAgeConsentCheckbox from '../legal/LegalAgeConsentCheckbox';

const SESSION_KEY_PREFIX = 'algomania_webinar_checkout_';

function loadRazorpayScript() {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);

  return new Promise((resolve) => {
    const existing = document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(window.Razorpay)));
      existing.addEventListener('error', () => resolve(false));
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function WebinarCheckoutButton({ webinar, purchase, onUnlocked }) {
  const router = useRouter();
  const hidePurchasesInApp = useHidePurchasesInApp();
  const { user, isAuthenticated, getIdToken } = useAuth();
  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [justUnlocked, setJustUnlocked] = useState(false);
  const [legalAccepted, setLegalAccepted] = useState(false);
  const [legalError, setLegalError] = useState('');
  const legalCheckboxRef = useRef(null);

  const isPaid = purchase?.paymentStatus === 'paid' && purchase?.accessStatus === 'active';
  const sessionKey = webinar?.slug ? `${SESSION_KEY_PREFIX}${webinar.slug}` : null;

  const getToken = useCallback(async () => {
    if (!user) return null;
    if (typeof user.getIdToken === 'function') return user.getIdToken();
    return getIdToken?.() || null;
  }, [user, getIdToken]);

  const pollOrderStatus = useCallback(
    async (orderId) => {
      if (!orderId || !isAuthenticated) return;
      const token = await getToken();
      if (!token) return;
      try {
        const res = await fetch(`/api/webinars/status?orderId=${encodeURIComponent(orderId)}`, {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store',
        });
        const data = await res.json();
        if (res.ok && data.success && data.purchase?.paymentStatus === 'paid') {
          if (sessionKey && typeof window !== 'undefined') {
            window.sessionStorage.removeItem(sessionKey);
          }
          setJustUnlocked(true);
          setStatusMessage('Congratulations! Your webinar access is unlocked.');
          onUnlocked?.(data.purchase);
        }
      } catch {
        // Silent recovery check
      }
    },
    [getToken, isAuthenticated, onUnlocked, sessionKey]
  );

  // Resume status check after mobile UPI switch or browser back navigation
  useEffect(() => {
    if (!sessionKey || typeof window === 'undefined' || !isAuthenticated || isPaid) return;
    const savedOrderId = window.sessionStorage.getItem(sessionKey);
    if (savedOrderId) {
      pollOrderStatus(savedOrderId);
    }
    const onVisible = () => {
      if (!document.hidden && savedOrderId) {
        pollOrderStatus(savedOrderId);
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    if (hidePurchasesInApp) {
    return (
      <div
        data-testid="app-webinar-purchase-unavailable"
        className="rounded-xl bg-[#F7F3EB] dark:bg-[#191815] border border-[#DED9CE] dark:border-[#32302B] px-4 py-3 text-center text-xs font-mono text-[#57544D] dark:text-[#B8B3A8]"
      >
        {APP_UNAVAILABLE_NOTICE}
      </div>
    );
  }

  return () => document.removeEventListener('visibilitychange', onVisible);
  }, [sessionKey, isAuthenticated, isPaid, pollOrderStatus]);

  const handleCheckout = async () => {
    if (busy || !webinar) return;

    if (!isAuthenticated) {
      setStatusMessage('Please sign in to enroll in this webinar and access your purchased sessions.');
      router.push(`/login?returnUrl=${encodeURIComponent(`/webinars/${webinar.slug}`)}`);
      return;
    }

    if (!legalAccepted) {
      setLegalError('Please tick the box to continue');
      legalCheckboxRef.current?.focus();
      legalCheckboxRef.current?.scrollIntoView?.({ block: 'nearest' });
      return;
    }

    setBusy(true);
    setErrorMessage('');
    setLegalError('');
    setStatusMessage('Preparing secure Razorpay checkout...');

    try {
      const [token, scriptReady] = await Promise.all([getToken(), loadRazorpayScript()]);
      if (!token) {
        throw new Error('Please sign in again to continue.');
      }
      if (!scriptReady || !window.Razorpay) {
        throw new Error('Unable to load Razorpay Checkout. Check your connection and try again.');
      }

      const createRes = await fetch('/api/webinars/create-order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ webinarSlug: webinar.slug }),
      });

      const orderData = await createRes.json();

      if (createRes.status === 409 && orderData.code === 'ALREADY_UNLOCKED') {
        setJustUnlocked(true);
        setStatusMessage('Congratulations! Your webinar access is unlocked.');
        onUnlocked?.(orderData.purchase);
        setBusy(false);
        return;
      }

      if (!createRes.ok || !orderData.success) {
        throw new Error(orderData.message || 'Unable to start checkout right now.');
      }

      if (sessionKey && typeof window !== 'undefined') {
        window.sessionStorage.setItem(sessionKey, orderData.orderId);
      }

      const rzp = new window.Razorpay({
        key: orderData.keyId,
        amount: orderData.amountPaise,
        currency: orderData.currency || 'INR',
        name: 'AlgoMania Automation Academy',
        description: webinar.title,
        order_id: orderData.razorpayOrderId,
        prefill: {
          name: user?.displayName || '',
          email: user?.email || '',
        },
        theme: { color: '#F15A29' },
        modal: {
          ondismiss: () => {
            setBusy(false);
            setStatusMessage('Checkout closed. You can resume your enrollment anytime.');
            pollOrderStatus(orderData.orderId);
          },
        },
        handler: async (response) => {
          setStatusMessage('Confirming your payment...');
          try {
            const verifyToken = await getToken();
            const verifyRes = await fetch('/api/webinars/verify-payment', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${verifyToken}`,
              },
              body: JSON.stringify({
                orderId: orderData.orderId,
                razorpayOrderId: response.razorpay_order_id,
                razorpayPaymentId: response.razorpay_payment_id,
                razorpaySignature: response.razorpay_signature,
              }),
            });

            const verifyData = await verifyRes.json();
            if (verifyRes.ok && verifyData.success) {
              if (sessionKey && typeof window !== 'undefined') {
                window.sessionStorage.removeItem(sessionKey);
              }
              setJustUnlocked(true);
              setStatusMessage('Congratulations! Your webinar access is unlocked.');
              onUnlocked?.(verifyData.purchase);
              setBusy(false);
              return;
            }

            if (verifyRes.status === 202 || verifyData.pending) {
              setStatusMessage('Payment received — finalizing confirmation...');
              await pollOrderStatus(orderData.orderId);
              setBusy(false);
              return;
            }

            setErrorMessage(verifyData.message || 'Payment verification did not complete.');
          } catch {
            setStatusMessage('We received your callback — confirming status...');
            await pollOrderStatus(orderData.orderId);
          } finally {
            setBusy(false);
          }
        },
      });

      rzp.on('payment.failed', (resp) => {
        setBusy(false);
        setStatusMessage('');
        setErrorMessage(
          resp?.error?.description || 'Payment failed or was cancelled. Please try again.'
        );
      });

      rzp.open();
    } catch (err) {
      setBusy(false);
      setStatusMessage('');
      setErrorMessage(err?.message || 'Unable to start payment. Please retry.');
    }
  };

  if (isPaid) {
    return (
      <div className="rounded-2xl bg-[#EAF1E9] dark:bg-[#19281E] border border-[#A9C3AE] dark:border-[#2E543A] p-4 space-y-3">
        <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-[#0B3018] dark:text-[#88C49F]">
          <span>✓</span>
          <span>
            {justUnlocked
              ? 'Congratulations! Your webinar access is unlocked.'
              : 'Live Webinar Access Unlocked'}
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/my-webinars"
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#0B3018] hover:bg-[#144D28] text-white text-xs font-bold transition-colors"
          >
            Go to My Webinars →
          </Link>
        </div>
      </div>
    );
  }

  if (hidePurchasesInApp) {
    return (
      <div
        data-testid="app-webinar-purchase-unavailable"
        className="rounded-xl bg-[#F7F3EB] dark:bg-[#191815] border border-[#DED9CE] dark:border-[#32302B] px-4 py-3 text-center text-xs font-mono text-[#57544D] dark:text-[#B8B3A8]"
      >
        {APP_UNAVAILABLE_NOTICE}
      </div>
    );
  }

  return (
    <div className="space-y-3" aria-live="polite">
      <LegalAgeConsentCheckbox
        ref={legalCheckboxRef}
        id={`webinar-legal-consent-${webinar?.slug || 'item'}`}
        testId="webinar-checkout-legal-consent"
        darkSurface
        checked={legalAccepted}
        onChange={(checked) => {
          setLegalAccepted(checked);
          if (checked) setLegalError('');
        }}
        error={legalError}
      />

      <button
        type="button"
        onClick={handleCheckout}
        disabled={busy || webinar.status !== 'published'}
        className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#F15A29] hover:bg-[#d94d20] disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-bold shadow-md transition-colors cursor-pointer"
      >
        {busy ? (
          <span>Preparing secure checkout...</span>
        ) : (
          <span>Unlock Webinar — ₹{webinar.price}</span>
        )}
      </button>

      {statusMessage && (
        <p className="text-xs font-mono text-[#0B3018] dark:text-[#88C49F] bg-[#EAF1E9] dark:bg-[#19281E] px-3 py-2 rounded-lg">
          {statusMessage}
        </p>
      )}

      {errorMessage && (
        <div className="text-xs text-red-800 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-3 py-2 rounded-lg space-y-1">
          <p>{errorMessage}</p>
          <button
            type="button"
            onClick={handleCheckout}
            className="underline font-bold cursor-pointer"
          >
            Try again
          </button>
        </div>
      )}

      {!isAuthenticated && (
        <p className="text-[11px] font-mono text-[#57544D] dark:text-[#B8B3A8] bg-[#F7F3EB] dark:bg-[#191815] border border-[#DED9CE] dark:border-[#32302B] px-3 py-2 rounded-lg text-center">
          Please sign in to enroll in this webinar and access your purchased sessions.
        </p>
      )}

      <p className="text-[11px] font-mono text-[#777268] text-center">
        Live webinar access • Lifetime purchase entitlement • Secure Razorpay checkout
      </p>
    </div>
  );
}
