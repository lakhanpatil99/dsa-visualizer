import React, { useRef, useState } from 'react';
import Link from 'next/link';
import OfferLetterPreviewModal from './OfferLetterPreviewModal';
import LegalAgeConsentCheckbox from '../legal/LegalAgeConsentCheckbox';
import { APP_UNAVAILABLE_NOTICE } from '../../../lib/platform/appShell';

let razorpaySdkPromise = null;

function ensureRazorpayLoaded() {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  if (razorpaySdkPromise) return razorpaySdkPromise;

  razorpaySdkPromise = new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });

  return razorpaySdkPromise;
}

export default function OfferLetterSection({
  application,
  hidePurchasesInApp = false,
  getAuthToken,
  onOfferUpdated,
}) {
  const offerState = application?.offerLetterState || {
    state: 'LOCKED',
    reason: 'Locked until internship registration and approval are complete.',
    reasonAppSafe: 'Locked until internship registration and approval are complete.',
    feeInr: 59,
    offerLetter: null,
  };

  const [localOfferState, setLocalOfferState] = useState(null);
  const current = localOfferState || offerState;

  const [consentChecked, setConsentChecked] = useState(false);
  const [consentError, setConsentError] = useState('');
  const consentRef = useRef(null);

  const [paying, setPaying] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [feedbackTone, setFeedbackTone] = useState('info'); // 'info' | 'error' | 'success'
  const [previewMode, setPreviewMode] = useState(null); // null | 'sample' | 'unlocked'

  const setNotice = (message, tone = 'info') => {
    setFeedback(message);
    setFeedbackTone(tone);
  };

  const applyNewOfferState = (nextState) => {
    if (!nextState) return;
    setLocalOfferState(nextState);
    if (typeof onOfferUpdated === 'function') {
      onOfferUpdated(application.applicationId, nextState);
    }
  };

  const handleCheckPaymentStatus = async ({ silent = false } = {}) => {
    if (checkingStatus) return;
    setCheckingStatus(true);
    if (!silent) setNotice('Checking payment status with AlgoMania and Razorpay…', 'info');

    try {
      const token = await getAuthToken(true);
      const res = await fetch(
        `/api/internships/offer/status?applicationId=${encodeURIComponent(application.applicationId)}&reconcile=1`,
        {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          cache: 'no-store',
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Could not check payment status.');
      }

      if (data.offerState) {
        applyNewOfferState(data.offerState);
        if (data.offerState.state === 'UNLOCKED') {
          setNotice('Payment verified. Your Internship Offer Letter is unlocked!', 'success');
        } else if (data.offerState.state === 'REFUNDED_OR_REVOKED') {
          setNotice(data.offerState.reason || 'This offer letter was refunded or revoked.', 'error');
        } else if (data.offerState.state === 'PAYMENT_PENDING') {
          setNotice('Order is still awaiting captured payment confirmation.', 'info');
        } else {
          setNotice('No captured offer letter payment found yet.', 'info');
        }
      }
    } catch (err) {
      setNotice(err.message || 'Failed to check payment status.', 'error');
    } finally {
      setCheckingStatus(false);
    }
  };

  const handleUnlockCheckout = async () => {
    if (hidePurchasesInApp || paying) return;

    if (!consentChecked) {
      setConsentError('Please tick the box to continue');
      consentRef.current?.focus();
      return;
    }

    setPaying(true);
    setNotice('Preparing secure checkout…', 'info');

    try {
      const [token, sdkReady] = await Promise.all([
        getAuthToken(true),
        ensureRazorpayLoaded(),
      ]);

      const orderRes = await fetch('/api/internships/offer/create-order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          applicationId: application.applicationId,
          consentAccepted: true,
        }),
      });
      const orderData = await orderRes.json();

      if (!orderRes.ok || !orderData.success) {
        if (orderData.offerState) applyNewOfferState(orderData.offerState);
        throw new Error(orderData.message || 'Could not initialize offer letter checkout.');
      }

      if (orderData.alreadyIssued && orderData.offerState) {
        applyNewOfferState(orderData.offerState);
        setNotice('Your Internship Offer Letter is already unlocked!', 'success');
        setPaying(false);
        return;
      }

      if (orderData.offerState) {
        applyNewOfferState(orderData.offerState);
      }

      if (!sdkReady || typeof window.Razorpay !== 'function') {
        setPaying(false);
        setNotice('Could not load Razorpay checkout. Please check your connection and try again.', 'error');
        return;
      }

      const rzp = new window.Razorpay({
        key: orderData.keyId,
        amount: orderData.amountPaise,
        currency: orderData.currency || 'INR',
        name: 'AlgoMania',
        description: 'Optional Internship Offer Letter',
        order_id: orderData.razorpayOrderId,
        prefill: {
          name: application.fullName || '',
          email: application.userEmail || '',
          contact: application.contactNumber || '',
        },
        theme: { color: '#EF592A' },
        handler: async (response) => {
          setNotice('Verifying payment and issuing your offer letter…', 'info');
          try {
            const freshToken = await getAuthToken(true);
            const verifyRes = await fetch('/api/internships/offer/verify', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                ...(freshToken ? { Authorization: `Bearer ${freshToken}` } : {}),
              },
              body: JSON.stringify({
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              }),
            });
            const verifyData = await verifyRes.json();
            if (verifyData.offerState) {
              applyNewOfferState(verifyData.offerState);
            }
            if (!verifyRes.ok || !verifyData.success) {
              throw new Error(
                verifyData.message ||
                  'Verification pending. Click Check payment status to confirm.'
              );
            }
            setNotice('Internship Offer Letter unlocked and ready for download!', 'success');
          } catch (verifyErr) {
            setNotice(verifyErr.message || 'Verification failed. Use Check payment status.', 'error');
          } finally {
            setPaying(false);
          }
        },
        modal: {
          ondismiss: () => {
            setPaying(false);
            setNotice('Checkout closed. If amount was deducted, click Check payment status.', 'info');
          },
        },
      });

      rzp.on('payment.failed', (failEvent) => {
        setPaying(false);
        const reason = failEvent?.error?.description || 'Payment failed or was cancelled.';
        setNotice(`${reason} You can retry or click Check payment status.`, 'error');
      });

      rzp.open();
    } catch (err) {
      setPaying(false);
      setNotice(err.message || 'Unable to start checkout.', 'error');
    }
  };

  const handleDownloadDirect = async () => {
    try {
      const token = await getAuthToken(true);
      if (!token) throw new Error('Please sign in again.');
      const res = await fetch(
        `/api/internships/offer/download/${encodeURIComponent(application.applicationId)}?download=1`,
        {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store',
        }
      );
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || 'Download failed.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `AlgoMania-Offer-Letter-${current.offerLetter?.offerId || application.applicationId}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setNotice(err.message || 'Unable to download PDF.', 'error');
    }
  };

  const badgeByState = {
    LOCKED: { label: 'LOCKED', cls: 'bg-[#FAF8F3] dark:bg-[#1C1B18] text-[#69665F] border-[#DED9CE]' },
    READY_TO_PAY: { label: 'AVAILABLE', cls: 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800' },
    PAYMENT_PENDING: { label: 'PAYMENT PENDING', cls: 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800' },
    UNLOCKED: { label: 'UNLOCKED', cls: 'bg-[#E4E9DD] dark:bg-[#28382F] text-[#28533D] dark:text-[#88C49F] border-[#28533D]/30' },
    REFUNDED_OR_REVOKED: { label: 'REVOKED / REFUNDED', cls: 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800' },
  }[current.state] || { label: current.state, cls: 'bg-[#FAF8F3] text-[#69665F] border-[#DED9CE]' };

  return (
    <div
      className="mt-3 p-4 rounded-xl bg-[#FAF8F3] dark:bg-[#1C1B18] border border-[#DED9CE] dark:border-[#383630] space-y-3"
      data-testid={`offer-letter-section-${application.applicationId}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h4 className="text-xs sm:text-sm font-bold text-[#24231F] dark:text-[#FFFDF8]">
              Internship Offer Letter (Optional)
            </h4>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border ${badgeByState.cls}`}>
              {badgeByState.label}
            </span>
          </div>
          {!hidePurchasesInApp && current.state !== 'UNLOCKED' && current.state !== 'REFUNDED_OR_REVOKED' && (
            <p className="text-[11px] font-mono text-[#69665F] dark:text-[#A09D95] mt-0.5">
              Optional credential · ₹59 one-time fee after application approval
            </p>
          )}
        </div>

        {current.state !== 'UNLOCKED' && (
          <button
            type="button"
            onClick={() => setPreviewMode('sample')}
            className="px-3 py-1.5 rounded-lg border border-[#DED9CE] dark:border-[#383630] text-[11px] font-semibold text-[#28533D] dark:text-[#88C49F] hover:border-[#28533D] cursor-pointer"
          >
            Preview Sample Offer ↗
          </button>
        )}
      </div>

      {current.state === 'LOCKED' && (
        <p className="text-xs text-[#69665F] dark:text-[#A09D95]">
          {hidePurchasesInApp ? current.reasonAppSafe || current.reason : current.reason}
        </p>
      )}

      {current.state === 'READY_TO_PAY' && (
        hidePurchasesInApp ? (
          <p className="text-xs text-[#69665F] dark:text-[#A09D95]">{APP_UNAVAILABLE_NOTICE}</p>
        ) : (
          <div className="space-y-3 pt-1">
            <LegalAgeConsentCheckbox
              ref={consentRef}
              id={`offer-consent-${application.applicationId}`}
              testId={`offer-consent-${application.applicationId}`}
              darkSurface
              checked={consentChecked}
              onChange={(checked) => {
                setConsentChecked(checked);
                if (checked) setConsentError('');
              }}
              error={consentError}
            />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={paying}
                onClick={handleUnlockCheckout}
                className="px-4 py-2 rounded-xl bg-[#EF592A] hover:bg-[#d64b20] text-white text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50"
              >
                {paying ? 'Processing…' : 'Unlock Offer Letter (₹59)'}
              </button>
              <button
                type="button"
                disabled={checkingStatus}
                onClick={() => handleCheckPaymentStatus()}
                className="px-3.5 py-2 rounded-xl border border-[#DED9CE] dark:border-[#383630] text-xs font-semibold text-[#69665F] dark:text-[#A09D95] hover:text-[#24231F] cursor-pointer disabled:opacity-50"
              >
                {checkingStatus ? 'Checking…' : 'Check payment status'}
              </button>
            </div>
          </div>
        )
      )}

      {current.state === 'PAYMENT_PENDING' && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <p className="text-xs text-amber-800 dark:text-amber-300">
            {current.reason || 'Offer letter payment is pending confirmation.'}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={checkingStatus}
              onClick={() => handleCheckPaymentStatus()}
              className="px-3.5 py-2 rounded-xl bg-[#28533D] hover:bg-[#1f4230] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              {checkingStatus ? 'Checking…' : 'Check payment status'}
            </button>
            {!hidePurchasesInApp && (
              <button
                type="button"
                disabled={paying}
                onClick={handleUnlockCheckout}
                className="px-3.5 py-2 rounded-xl border border-[#EF592A] text-[#EF592A] text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {paying ? 'Opening…' : 'Complete Payment (₹59)'}
              </button>
            )}
          </div>
        </div>
      )}

      {current.state === 'UNLOCKED' && current.offerLetter && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <div className="text-xs text-[#28533D] dark:text-[#88C49F] space-y-0.5">
            <p className="font-bold">
              ✓ Offer ID: <span className="font-mono">{current.offerLetter.offerId}</span>
            </p>
            <p className="text-[11px] text-[#69665F] dark:text-[#A09D95]">
              Issued for {current.offerLetter.snapshot?.roleTitle || application.domainTitle} ·{' '}
              {current.offerLetter.snapshot?.durationLabel || ''}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPreviewMode('unlocked')}
              className="px-3.5 py-2 rounded-xl bg-[#28533D] hover:bg-[#1f4230] text-white text-xs font-semibold cursor-pointer"
            >
              View Offer Letter
            </button>
            <button
              type="button"
              onClick={handleDownloadDirect}
              className="px-3.5 py-2 rounded-xl bg-[#EF592A] hover:bg-[#d64b20] text-white text-xs font-semibold cursor-pointer"
            >
              Download PDF ↓
            </button>
            <Link
              href={`/certificates/verify/${encodeURIComponent(current.offerLetter.offerId)}`}
              className="px-3 py-2 rounded-xl border border-[#DED9CE] dark:border-[#383630] text-xs font-semibold text-[#28533D] dark:text-[#88C49F]"
            >
              Verify ↗
            </Link>
          </div>
        </div>
      )}

      {current.state === 'REFUNDED_OR_REVOKED' && (
        <p className="text-xs text-red-700 dark:text-red-300">
          {current.reason || 'This Internship Offer Letter was refunded or revoked and cannot be downloaded.'}
        </p>
      )}

      {feedback && (
        <div
          role="status"
          aria-live="polite"
          className={`p-2.5 rounded-lg text-[11px] font-mono ${
            feedbackTone === 'error'
              ? 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-200 border border-red-200 dark:border-red-900'
              : feedbackTone === 'success'
                ? 'bg-[#E4E9DD] dark:bg-[#28382F] text-[#28533D] dark:text-[#88C49F] border border-[#28533D]/30'
                : 'bg-white dark:bg-[#161E1A] text-[#69665F] dark:text-[#A09D95] border border-[#DED9CE] dark:border-[#383630]'
          }`}
        >
          {feedback}
        </div>
      )}

      <OfferLetterPreviewModal
        isOpen={Boolean(previewMode)}
        onClose={() => setPreviewMode(null)}
        mode={previewMode || 'sample'}
        applicationId={application.applicationId}
        offerId={current.offerLetter?.offerId || null}
        getAuthToken={getAuthToken}
      />
    </div>
  );
}
