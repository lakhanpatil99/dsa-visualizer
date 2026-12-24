import React, { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useAuth, AuthStates } from '../../contexts/AuthContext';
import { APP_UNAVAILABLE_NOTICE, useHidePurchasesInApp } from '../../../lib/platform/appShell';
import UnlockSuccessCelebration from './UnlockSuccessCelebration';
import LegalAgeConsentCheckbox from '../legal/LegalAgeConsentCheckbox';

const CHECKOUT_SCRIPT_URL = 'https://checkout.razorpay.com/v1/checkout.js';
const BROADCAST_CHANNEL_NAME = 'algomania_pay_unlock_channel';
const ACTIVE_CHECKOUT_LOCK_KEY = 'algomania_active_checkout_lock';
const TAB_ID =
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `tab_${Math.random().toString(36).slice(2, 10)}`;

let rzpPromise = null;
function loadRazorpayCheckout() {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  if (rzpPromise) return rzpPromise;

  rzpPromise = new Promise((resolve) => {
    const existing = document.querySelector(`script[src="${CHECKOUT_SCRIPT_URL}"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve(true));
      existing.addEventListener('error', () => {
        rzpPromise = null;
        resolve(false);
      });
      return;
    }
    const script = document.createElement('script');
    script.src = CHECKOUT_SCRIPT_URL;
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => {
      rzpPromise = null;
      resolve(false);
    };
    document.body.appendChild(script);
  });

  return rzpPromise;
}

function getPendingStorageKey(productId) {
  return `algomania_unlock_pending_${productId}`;
}

function savePendingOrder(productId, payload) {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(
      getPendingStorageKey(productId),
      JSON.stringify({ ...payload, productId, updatedAt: Date.now() })
    );
  } catch {}
}

function readPendingOrder(productId) {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(getPendingStorageKey(productId));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.orderId) return null;
    if (Date.now() - (parsed.updatedAt || 0) > 20 * 60 * 1000) {
      window.sessionStorage.removeItem(getPendingStorageKey(productId));
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function clearPendingOrder(productId) {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(getPendingStorageKey(productId));
  } catch {}
}

function acquireTabCheckoutLock(productId) {
  if (typeof window === 'undefined') return true;
  try {
    const existingRaw = window.localStorage.getItem(ACTIVE_CHECKOUT_LOCK_KEY);
    if (existingRaw) {
      const parsed = JSON.parse(existingRaw);
      const isFresh = Date.now() - (parsed.ts || 0) < 90 * 1000;
      if (isFresh && parsed.tabId !== TAB_ID) {
        return false;
      }
    }
    window.localStorage.setItem(
      ACTIVE_CHECKOUT_LOCK_KEY,
      JSON.stringify({ tabId: TAB_ID, productId, ts: Date.now() })
    );
    return true;
  } catch {
    return true;
  }
}

function releaseTabCheckoutLock() {
  if (typeof window === 'undefined') return;
  try {
    const existingRaw = window.localStorage.getItem(ACTIVE_CHECKOUT_LOCK_KEY);
    if (existingRaw) {
      const parsed = JSON.parse(existingRaw);
      if (parsed.tabId === TAB_ID) {
        window.localStorage.removeItem(ACTIVE_CHECKOUT_LOCK_KEY);
      }
    }
  } catch {}
}

export default function UnlockButton({
  productId,
  product = null,
  initialUnlocked = false,
  initialPurchase = null,
  onUnlocked = null,
  className = '',
}) {
  const router = useRouter();
  const hidePurchasesInApp = useHidePurchasesInApp();
  const { user, isAuthenticated, authState, getIdToken } = useAuth();

  const [unlocked, setUnlocked] = useState(Boolean(initialUnlocked));
  const [purchase, setPurchase] = useState(initialPurchase);
  const [orderInfo, setOrderInfo] = useState(null);
  const [phase, setPhase] = useState('idle'); // idle | preparing | checkout | confirming | network_wait | failed
  const [statusMessage, setStatusMessage] = useState('');
  const [showCelebration, setShowCelebration] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [legalAccepted, setLegalAccepted] = useState(false);
  const [legalError, setLegalError] = useState('');

  const pollTimerRef = useRef(null);
  const pollingActiveRef = useRef(false);
  const checkoutOpenRef = useRef(false);
  const channelRef = useRef(null);
  const legalCheckboxRef = useRef(null);

  useEffect(() => {
    setUnlocked(Boolean(initialUnlocked));
  }, [initialUnlocked]);

  useEffect(() => {
    if (initialPurchase) setPurchase(initialPurchase);
  }, [initialPurchase]);

  const getToken = useCallback(async () => {
    if (typeof user?.getIdToken === 'function') return user.getIdToken();
    if (typeof getIdToken === 'function') return getIdToken();
    return null;
  }, [user, getIdToken]);

  const stopPolling = useCallback(() => {
    pollingActiveRef.current = false;
    if (pollTimerRef.current) {
      clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const broadcastUnlock = useCallback(
    (unlockedPurchase, unlockedOrder) => {
      if (typeof window === 'undefined') return;
      const payload = {
        type: 'UNLOCKED',
        productId,
        purchase: unlockedPurchase,
        order: unlockedOrder,
        tabId: TAB_ID,
        ts: Date.now(),
      };
      try {
        channelRef.current?.postMessage(payload);
      } catch {}
      try {
        window.localStorage.setItem(
          `algomania_unlock_sync_${productId}`,
          JSON.stringify(payload)
        );
      } catch {}
    },
    [productId]
  );

  const handleSuccessUnlock = useCallback(
    (unlockedPurchase, unlockedOrder, openModal = true) => {
      stopPolling();
      checkoutOpenRef.current = false;
      releaseTabCheckoutLock();
      clearPendingOrder(productId);
      setUnlocked(true);
      if (unlockedPurchase) setPurchase(unlockedPurchase);
      if (unlockedOrder) setOrderInfo(unlockedOrder);
      setPhase('idle');
      setStatusMessage('');
      if (openModal) setShowCelebration(true);
      broadcastUnlock(unlockedPurchase, unlockedOrder);
      if (typeof onUnlocked === 'function') {
        onUnlocked({ productId, purchase: unlockedPurchase, order: unlockedOrder });
      }
    },
    [productId, stopPolling, broadcastUnlock, onUnlocked]
  );

  // Sync unlock state across browser tabs
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    if (typeof BroadcastChannel !== 'undefined') {
      try {
        const ch = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
        channelRef.current = ch;
        ch.onmessage = (event) => {
          const data = event?.data;
          if (data?.type === 'UNLOCKED' && data.productId === productId && data.tabId !== TAB_ID) {
            setUnlocked(true);
            if (data.purchase) setPurchase(data.purchase);
            if (data.order) setOrderInfo(data.order);
            setPhase('idle');
            setStatusMessage('Unlocked cleanly from your other tab.');
            clearPendingOrder(productId);
          }
        };
      } catch {}
    }

    const handleStorage = (e) => {
      if (e.key === `algomania_unlock_sync_${productId}` && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          if (parsed?.type === 'UNLOCKED' && parsed.tabId !== TAB_ID) {
            setUnlocked(true);
            if (parsed.purchase) setPurchase(parsed.purchase);
            setPhase('idle');
            setStatusMessage('Unlocked cleanly from your other tab.');
            clearPendingOrder(productId);
          }
        } catch {}
      }
    };

    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('storage', handleStorage);
      try {
        channelRef.current?.close();
      } catch {}
      channelRef.current = null;
    };
  }, [productId]);

  const pollStatus = useCallback(
    async (orderId, message = 'Confirming your payment...') => {
      if (!orderId || !user || pollingActiveRef.current) return;
      pollingActiveRef.current = true;
      setPhase('confirming');
      setStatusMessage(message);

      let attempts = 0;
      const maxAttempts = 30; // every 2s up to ~60s

      const tick = async () => {
        if (!pollingActiveRef.current) return;
        attempts += 1;

        try {
          const token = await getToken();
          if (!token) {
            stopPolling();
            setPhase('idle');
            return;
          }
          const res = await fetch(
            `/api/pay/status?orderId=${encodeURIComponent(orderId)}`,
            {
              headers: { Authorization: `Bearer ${token}` },
              cache: 'no-store',
            }
          );
          const data = await res.json();

          if (res.ok && (data.unlocked || data.status === 'paid')) {
            handleSuccessUnlock(data.purchase, data.order, true);
            return;
          }

          if (res.ok && data.status === 'failed') {
            stopPolling();
            clearPendingOrder(productId);
            setPhase('failed');
            setStatusMessage(
              data.order?.errorMessage ||
                'Your payment could not be completed. You can safely try again.'
            );
            return;
          }

          if (res.ok && data.status === 'expired') {
            stopPolling();
            clearPendingOrder(productId);
            setPhase('idle');
            setStatusMessage('Previous checkout expired. Click Unlock to start a fresh one.');
            return;
          }

          if (res.ok && data.status === 'refunded') {
            stopPolling();
            clearPendingOrder(productId);
            setPhase('idle');
            setStatusMessage('This order was refunded.');
            return;
          }
        } catch {
          setPhase('network_wait');
          setStatusMessage('We got your payment, finalising... Waiting for network.');
        }

        if (attempts >= maxAttempts) {
          stopPolling();
          setPhase('idle');
          setStatusMessage(
            'Still awaiting bank confirmation. Refresh or check My Downloads in a moment — do not pay twice.'
          );
          return;
        }

        pollTimerRef.current = setTimeout(tick, 2000);
      };

      tick();
    },
    [user, getToken, stopPolling, handleSuccessUnlock, productId]
  );

  // Resume pending order on reload, tab focus, or UPI app return
  useEffect(() => {
    if (!isAuthenticated || unlocked) return undefined;

    const checkPendingResume = () => {
      if (checkoutOpenRef.current || pollingActiveRef.current) return;
      const pending = readPendingOrder(productId);
      if (pending?.orderId) {
        pollStatus(pending.orderId, 'Confirming your payment...');
      }
    };

    checkPendingResume();

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') checkPendingResume();
    };

    window.addEventListener('focus', checkPendingResume);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('focus', checkPendingResume);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [isAuthenticated, unlocked, productId, pollStatus]);

  // Warn on back button / navigation while checkout is actively open
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const handlePopState = () => {
      if (checkoutOpenRef.current) {
        const leave = window.confirm('Payment in progress, leave this page?');
        if (!leave) {
          window.history.pushState({ algomaniaCheckout: true }, '');
        } else {
          checkoutOpenRef.current = false;
          releaseTabCheckoutLock();
          const pending = readPendingOrder(productId);
          if (pending?.orderId) {
            pollStatus(pending.orderId, 'Confirming your payment...');
          }
        }
      }
    };

    const handleBeforeUnload = (e) => {
      if (checkoutOpenRef.current) {
        e.preventDefault();
        e.returnValue = 'Payment in progress, leave this page?';
      }
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [productId, pollStatus]);

  useEffect(() => {
    return () => {
      stopPolling();
      releaseTabCheckoutLock();
    };
  }, [stopPolling]);

  const handleDownload = async () => {
    if (!isAuthenticated) {
      router.push(`/login?redirect=${encodeURIComponent(router.asPath || '/cold-email-playbook')}`);
      return;
    }
    setDownloading(true);
    setStatusMessage('');
    try {
      const token = await getToken();
      const res = await fetch(`/api/download/${encodeURIComponent(productId)}`, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const data = await res.json();
      if (!res.ok || !data.downloadUrl) {
        throw new Error(data.message || 'Unable to start download right now.');
      }
      const link = document.createElement('a');
      link.href = data.downloadUrl;
      link.download = data.filename || '';
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      setStatusMessage(err.message || 'Unable to download right now. Please try again.');
    } finally {
      setDownloading(false);
    }
  };

  const handleStartCheckout = async () => {
    if (phase === 'preparing' || phase === 'confirming' || phase === 'network_wait') {
      return; // double-click protection
    }

    if (!isAuthenticated) {
      router.push(`/login?redirect=${encodeURIComponent(router.asPath || '/cold-email-playbook')}`);
      return;
    }

    if (authState === AuthStates.UNVERIFIED) {
      router.push('/verify-email');
      return;
    }

    if (!legalAccepted) {
      setLegalError('Please tick the box to continue');
      legalCheckboxRef.current?.focus();
      legalCheckboxRef.current?.scrollIntoView?.({ block: 'nearest' });
      return;
    }

    setLegalError('');

    if (!acquireTabCheckoutLock(productId)) {
      setStatusMessage(
        'Checkout is already open in another tab. Finish there or wait a moment before retrying.'
      );
      return;
    }

    setPhase('preparing');
    setStatusMessage('Preparing secure checkout...');

    try {
      const [token, sdkLoaded] = await Promise.all([getToken(), loadRazorpayCheckout()]);
      if (!token) {
        throw new Error('Your session expired. Please sign in again.');
      }
      if (!sdkLoaded || typeof window.Razorpay !== 'function') {
        throw new Error('Unable to reach Razorpay Checkout. Check your connection and try again.');
      }

      const orderRes = await fetch('/api/pay/create-order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ productId }),
      });
      const orderData = await orderRes.json();

      if (orderRes.status === 409 && orderData.unlocked) {
        handleSuccessUnlock(orderData.purchase, null, false);
        return;
      }

      if (!orderRes.ok || !orderData.success) {
        throw new Error(orderData.message || 'Could not start secure checkout.');
      }

      setOrderInfo(orderData);
      savePendingOrder(productId, {
        orderId: orderData.orderId,
        razorpayOrderId: orderData.razorpayOrderId,
      });

      const rzp = new window.Razorpay({
        key: orderData.razorpayKeyId,
        amount: orderData.amount,
        currency: orderData.currency || 'INR',
        name: 'AlgoMania',
        description: orderData.productName || 'AlgoMania Digital Resource',
        image: '/apple-touch-icon.png',
        order_id: orderData.razorpayOrderId,
        prefill: {
          name: orderData.userName || user?.displayName || '',
          email: orderData.userEmail || user?.email || '',
        },
        notes: {
          productId,
          orderId: orderData.orderId,
        },
        theme: { color: '#F15A29' },
        modal: {
          confirm_close: true,
          ondismiss: async () => {
            checkoutOpenRef.current = false;
            releaseTabCheckoutLock();
            // Quietly check order status once on dismiss in case a UPI payment completed right as it closed
            try {
              const checkToken = await getToken();
              if (checkToken) {
                const statusRes = await fetch(
                  `/api/pay/status?orderId=${encodeURIComponent(orderData.orderId)}`,
                  { headers: { Authorization: `Bearer ${checkToken}` }, cache: 'no-store' }
                );
                const statusData = await statusRes.json();
                if (statusRes.ok && (statusData.unlocked || statusData.status === 'paid')) {
                  handleSuccessUnlock(statusData.purchase, statusData.order, true);
                  return;
                }
              }
            } catch {}
            setPhase('idle');
            setStatusMessage('Checkout closed — click Unlock whenever you are ready.');
          },
        },
        handler: async (response) => {
          checkoutOpenRef.current = false;
          releaseTabCheckoutLock();
          setPhase('confirming');
          setStatusMessage('Confirming your payment...');

          try {
            const verifyToken = await getToken();
            const verifyRes = await fetch('/api/pay/verify', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${verifyToken || token}`,
              },
              body: JSON.stringify({
                productId,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              }),
            });
            const verifyData = await verifyRes.json();

            if (verifyRes.ok && (verifyData.unlocked || verifyData.status === 'paid')) {
              handleSuccessUnlock(verifyData.purchase, verifyData.paymentOrder || orderData, true);
              return;
            }

            if (verifyRes.status === 409 && verifyData.autoRefunded) {
              handleSuccessUnlock(verifyData.purchase, verifyData.paymentOrder, false);
              setStatusMessage(
                'Already unlocked! Your duplicate payment was automatically refunded.'
              );
              return;
            }

            // Network or pending authorization -> poll /api/pay/status
            pollStatus(orderData.orderId, 'We got your payment, finalising...');
          } catch {
            pollStatus(orderData.orderId, 'We got your payment, finalising...');
          }
        },
      });

      rzp.on('payment.failed', (failure) => {
        checkoutOpenRef.current = false;
        releaseTabCheckoutLock();
        const reason =
          failure?.error?.description ||
          failure?.error?.reason ||
          'Payment did not go through. You were not charged.';
        setPhase('failed');
        setStatusMessage(reason);
      });

      checkoutOpenRef.current = true;
      try {
        window.history.pushState({ algomaniaCheckout: true }, '');
      } catch {}
      setPhase('checkout');
      rzp.open();
    } catch (err) {
      checkoutOpenRef.current = false;
      releaseTabCheckoutLock();
      setPhase('failed');
      setStatusMessage(err.message || 'Unable to prepare checkout right now. Please try again.');
    }
  };

  const isBusy = phase === 'preparing' || phase === 'confirming' || phase === 'network_wait';

  return (
    <div className={`space-y-3 ${className}`}>
      {unlocked ? (
        <button
          type="button"
          onClick={handleDownload}
          disabled={downloading}
          className="w-full py-3.5 px-5 rounded-xl bg-[#0B3018] hover:bg-[#134625] text-white font-bold text-sm shadow-md transition-all hover:scale-[1.01] active:scale-[0.99] disabled:opacity-60 flex items-center justify-center gap-2"
        >
          <span>{downloading ? 'Preparing download...' : 'Download'}</span>
        </button>
      ) : hidePurchasesInApp ? (
        <div
          data-testid="app-purchase-unavailable"
          className="w-full py-3.5 px-4 rounded-xl bg-[#F7F3EB] dark:bg-[#1B1A17] border border-[#DED9CE] dark:border-[#383630] text-center text-xs font-mono text-[#57544D] dark:text-[#B8B3A8]"
        >
          {APP_UNAVAILABLE_NOTICE}
        </div>
      ) : (
        <div className="space-y-3">
          <LegalAgeConsentCheckbox
            ref={legalCheckboxRef}
            id={`unlock-legal-consent-${productId || 'item'}`}
            testId="unlock-checkout-legal-consent"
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
            onClick={handleStartCheckout}
            disabled={isBusy}
            className="w-full py-3.5 px-5 rounded-xl bg-[#F15A29] hover:bg-[#dc4c1e] text-white font-bold text-sm shadow-lg shadow-[#F15A29]/25 hover:shadow-[#F15A29]/40 transition-all hover:scale-[1.01] active:scale-[0.99] disabled:opacity-65 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
          >
            {isBusy && (
              <span
                className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin motion-reduce:animate-none"
                aria-hidden="true"
              />
            )}
            <span>
              {phase === 'preparing'
                ? 'Preparing secure checkout...'
                : phase === 'confirming'
                ? 'Confirming your payment...'
                : phase === 'network_wait'
                ? 'We got your payment, finalising...'
                : phase === 'failed'
                ? 'Try again — Rs. 30'
                : `Unlock for Rs. ${product?.amountInr || 30}`}
            </span>
          </button>
        </div>
      )}

      {/* Live status updates for screen readers & calm feedback */}
      {!hidePurchasesInApp && (
        <div aria-live="polite" className="min-h-[1.25rem]">
          {statusMessage && (
            <p
              className={`text-xs leading-relaxed ${
                phase === 'failed'
                  ? 'text-amber-700 dark:text-amber-300 font-medium'
                  : 'text-[#57544D] dark:text-[#B8B3A8]'
              }`}
            >
              {statusMessage}
            </p>
          )}
        </div>
      )}

      <p className="text-[11px] text-[#69665F] dark:text-[#A09D95]">
        {hidePurchasesInApp ? '' : 'Digital product. Instant access after payment. '}
        <span className="inline-flex flex-wrap gap-x-2 gap-y-1 ml-1 underline decoration-[#DED9CE]">
          <Link href="/terms">Terms</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/refund-policy">Refunds</Link>
          <Link href="/contact">Contact</Link>
        </span>
      </p>

      <UnlockSuccessCelebration
        isOpen={showCelebration}
        onClose={() => setShowCelebration(false)}
        onDownloadNow={handleDownload}
        onGoToDownloads={() => {
          setShowCelebration(false);
          router.push('/my-downloads');
        }}
        downloading={downloading}
        product={product}
        purchase={purchase}
        paymentOrder={orderInfo}
      />
    </div>
  );
}
