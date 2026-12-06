import React, { useState, useEffect, useCallback, useRef } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import Navbar from '../src/components/Navbar';
import Footer from '../src/components/Footer';
import { useAuth, AuthStates } from '../src/contexts/AuthContext';
import { useBubbleSound } from '../src/audio/useBubbleSound';
import NotesPurchaseSuccessModal from '../src/components/notes/NotesPurchaseSuccessModal';

const PRODUCT_ID = 'system-design-notes';
const STORAGE_PENDING_ORDER_KEY = 'algomania_sdn_pending_order';

const BUTTON_STATES = {
  READY: 'READY',
  CREATING_ORDER: 'CREATING_ORDER',
  OPENING_CHECKOUT: 'OPENING_CHECKOUT',
  IN_PROGRESS: 'IN_PROGRESS',
  VERIFYING: 'VERIFYING',
  PENDING: 'PENDING',
  SUCCESS: 'SUCCESS',
  FAILED: 'FAILED',
  CANCELLED: 'CANCELLED',
  ALREADY_PURCHASED: 'ALREADY_PURCHASED',
  REVOKED: 'REVOKED',
};

const CHAPTERS = [
  {
    num: '01',
    title: 'The Kohli Problem, Explained From Zero',
    summary: '1 million likes in 60 seconds: why "add more servers" fails under database row lock contention, and how batching rescues the system.',
    tags: ['50k peak RPS', 'Lock queues', '5-step evolution'],
  },
  {
    num: '02',
    title: 'Following One Tap: DNS, CDN, Load Balancers & Kafka',
    summary: 'Trace a single user tap across DNS geo-routing, CDN edge, global/regional LBs, API gateway, Redis, and Kafka.',
    tags: ['Critical path', 'Edge routing', 'API gateway'],
  },
  {
    num: '03',
    title: 'Redis & Sharded Counters: Why Memory Saves You',
    summary: 'Solve hot-key saturation with 32-shard counters, sets, and HyperLogLog unique view counting in just 12 KB.',
    tags: ['100ns RAM', 'Sharded keys', 'HyperLogLog'],
  },
  {
    num: '04',
    title: 'Kafka: The Durable Notebook That Never Slows Down',
    summary: 'Zero-copy sequential disk logs, partition ordering, consumer lag alerts, and absorbing 10x database slowdowns.',
    tags: ['Zero-copy', 'Partitions', 'Consumer lag'],
  },
  {
    num: '05',
    title: 'DynamoDB: Why It Scales & How One Hot Key Breaks It',
    summary: 'Partition keys, adaptive capacity limits, write sharding, and choosing DynamoDB vs. relational stores.',
    tags: ['Partitioning', 'Hot partitions', 'NoSQL trade-offs'],
  },
  {
    num: '06',
    title: 'Vector Databases: Searching by Meaning',
    summary: 'Embeddings, HNSW approximate nearest neighbors, and deciding between pgvector and dedicated vector clusters.',
    tags: ['HNSW', 'Embeddings', 'pgvector'],
  },
  {
    num: '07',
    title: 'Serving 170,000 Readers Per Second',
    summary: 'Eliminate cache stampedes with request coalescing, stale-while-revalidate, and multi-tier CDN caching.',
    tags: ['170k QPS', 'Stampede control', 'CDN TTL'],
  },
  {
    num: '08',
    title: 'When Things Get Slow: Overload, Retries & Degradation',
    summary: 'Prevent retry storms with exponential backoff + jitter, circuit breakers, load shedding, and graceful degradation.',
    tags: ['Circuit breakers', 'Jitter', 'Load shedding'],
  },
  {
    num: '09',
    title: 'Two More Spikes: Flash Sales & Tatkal Booking',
    summary: 'Strict inventory invariants, idempotency keys for double-submits, and atomic reservation locks.',
    tags: ['Idempotency', 'Zero oversell', 'Contention'],
  },
  {
    num: '10',
    title: 'Full 45-Minute Mock Interview (Word for Word)',
    summary: 'Walk through a complete senior-level system design interview transcript with trade-offs and 35+ practice Q&As.',
    tags: ['Mock transcript', '35+ Q&As', 'Model answers'],
  },
];

const SAMPLE_PIPELINE = [
  { step: '01', name: 'Client App', metric: '+0 ms', detail: 'Optimistic UI update paints heart immediately' },
  { step: '02', name: 'DNS + CDN Edge', metric: '+12 ms', detail: 'Geo-routed nearest edge & static reads' },
  { step: '03', name: 'API Gateway + LB', metric: '+20 ms', detail: 'Token check & per-user rate protection' },
  { step: '04', name: 'Redis Cluster', metric: '+22 ms', detail: 'Sharded INCR + SADD in ~1ms RAM' },
  { step: '05', name: 'Kafka Durable Log', metric: '+24 ms', detail: '3-replica append; decoupled batch DB writes' },
];

let razorpaySdkPromise = null;
function preloadRazorpaySdk() {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  if (razorpaySdkPromise) return razorpaySdkPromise;

  razorpaySdkPromise = new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const existing = document.querySelector(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(true));
      existing.addEventListener('error', () => {
        razorpaySdkPromise = null;
        resolve(false);
      });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => {
      razorpaySdkPromise = null;
      resolve(false);
    };
    document.body.appendChild(script);
  });

  return razorpaySdkPromise;
}

export default function SystemDesignNotesPage() {
  const { user, authState, isAuthenticated, loading: authLoading, getIdToken } = useAuth();
  const router = useRouter();
  const { bubbleDrop } = useBubbleSound();

  const [statusLoading, setStatusLoading] = useState(false);
  const [flowState, setFlowState] = useState(BUTTON_STATES.READY);
  const [purchase, setPurchase] = useState(null);
  const [paymentOrder, setPaymentOrder] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [networkNotice, setNetworkNotice] = useState('');
  const [showSuccessModal, setShowSuccessModal] = useState(false);

  const [activePreviewTab, setActivePreviewTab] = useState('story');
  const [downloading, setDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(null);
  const [downloadFeedback, setDownloadFeedback] = useState('');

  const pendingPollRef = useRef(null);
  const pollAttemptsRef = useRef(0);

  const isUnlocked =
    purchase?.entitlementStatus === 'UNLOCKED' &&
    purchase?.paymentStatus === 'PAID_VERIFIED';

  const isEmailUnverified = authState === AuthStates.EMAIL_VERIFICATION_REQUIRED;

  useEffect(() => {
    preloadRazorpaySdk();
  }, []);

  const getFreshToken = useCallback(
    async (forceRefresh = false) => {
      if (typeof getIdToken !== 'function') {
        throw new Error('Authentication is initializing. Please refresh and try again.');
      }
      const token = await getIdToken(forceRefresh);
      if (!token) {
        throw new Error('Your session has expired. Please sign in again.');
      }
      return token;
    },
    [getIdToken]
  );

  const savePendingOrderRef = useCallback((orderRef) => {
    try {
      if (typeof window !== 'undefined' && orderRef) {
        window.sessionStorage.setItem(STORAGE_PENDING_ORDER_KEY, JSON.stringify(orderRef));
      }
    } catch {
      // Ignore storage failures in private browsing
    }
  }, []);

  const clearPendingOrderRef = useCallback(() => {
    try {
      if (typeof window !== 'undefined') {
        window.sessionStorage.removeItem(STORAGE_PENDING_ORDER_KEY);
      }
    } catch {
      // Ignore
    }
  }, []);

  const syncEntitlementStatus = useCallback(
    async ({ showLoading = false, openCelebrationOnUnlock = false } = {}) => {
      if (!isAuthenticated) return null;
      if (showLoading) setStatusLoading(true);

      try {
        const token = await getFreshToken(false);
        const res = await fetch(
          `/api/payments/status?productId=${encodeURIComponent(PRODUCT_ID)}`,
          {
            headers: { Authorization: `Bearer ${token}` },
          }
        );
        const data = await res.json();

        if (!res.ok || !data.success) {
          throw new Error(data.message || 'Unable to verify purchase status.');
        }

        if (data.order) setPaymentOrder(data.order);
        if (data.purchase) setPurchase(data.purchase);

        if (data.unlocked) {
          clearPendingOrderRef();
          setErrorMessage('');
          setNetworkNotice('');
          setStatusMessage('');
          setFlowState(
            openCelebrationOnUnlock ? BUTTON_STATES.SUCCESS : BUTTON_STATES.ALREADY_PURCHASED
          );
          if (openCelebrationOnUnlock) {
            setShowSuccessModal(true);
          }
          return data;
        }

        if (data.entitlementStatus === 'REVOKED' || data.paymentStatus === 'REFUNDED') {
          clearPendingOrderRef();
          setFlowState(BUTTON_STATES.REVOKED);
          setStatusMessage(
            'Your previous payment was refunded or reversed, so PDF download access has been revoked.'
          );
          return data;
        }

        if (data.paymentStatus === 'FAILED') {
          setFlowState(BUTTON_STATES.FAILED);
          setErrorMessage('Your last payment attempt did not complete. You can safely try again.');
          return data;
        }

        if (
          data.paymentStatus === 'PENDING' ||
          data.paymentStatus === 'AUTHORIZED' ||
          data.paymentStatus === 'PAYMENT_PENDING'
        ) {
          setFlowState(BUTTON_STATES.PENDING);
          setStatusMessage(
            'Your payment is awaiting confirmation from Razorpay. Click Check Payment Status in a few seconds.'
          );
          return data;
        }

        return data;
      } catch (err) {
        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
          setNetworkNotice(
            'You appear to be offline. Your order reference is preserved—reconnect and click Check Payment Status.'
          );
        }
        console.warn('[system-design-notes] Status check error:', err.message);
        return null;
      } finally {
        if (showLoading) setStatusLoading(false);
      }
    },
    [isAuthenticated, getFreshToken, clearPendingOrderRef]
  );

  // Fetch authoritative entitlement from backend on auth ready
  useEffect(() => {
    if (isAuthenticated) {
      syncEntitlementStatus({ showLoading: true });
    } else if (!authLoading) {
      setPurchase(null);
      setPaymentOrder(null);
      setFlowState(BUTTON_STATES.READY);
    }
  }, [isAuthenticated, authLoading, syncEntitlementStatus]);

  // Recover pending payment automatically when browser returns online
  useEffect(() => {
    const handleOnline = () => {
      if (isAuthenticated) {
        setNetworkNotice('Connection restored. Reconciling your payment status...');
        syncEntitlementStatus({ openCelebrationOnUnlock: true });
      }
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [isAuthenticated, syncEntitlementStatus]);

  // Bounded auto-polling when payment is PENDING (max 5 polls, 3s interval)
  useEffect(() => {
    if (flowState === BUTTON_STATES.PENDING && pollAttemptsRef.current < 5 && isAuthenticated) {
      pendingPollRef.current = setTimeout(async () => {
        pollAttemptsRef.current += 1;
        await syncEntitlementStatus({ openCelebrationOnUnlock: true });
      }, 3000);
    }
    return () => {
      if (pendingPollRef.current) clearTimeout(pendingPollRef.current);
    };
  }, [flowState, isAuthenticated, syncEntitlementStatus]);

  const handleVerifyPayment = async (razorpayResponse) => {
    setFlowState(BUTTON_STATES.VERIFYING);
    setErrorMessage('');
    setStatusMessage('');
    setNetworkNotice('');

    try {
      const token = await getFreshToken(false);
      const res = await fetch('/api/payments/verify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          razorpay_order_id: razorpayResponse.razorpay_order_id,
          razorpay_payment_id: razorpayResponse.razorpay_payment_id,
          razorpay_signature: razorpayResponse.razorpay_signature,
          productId: PRODUCT_ID,
        }),
      });

      const data = await res.json();

      if (res.status === 202 || data.code === 'PAYMENT_PENDING' || data.code === 'VERIFICATION_PENDING') {
        setFlowState(BUTTON_STATES.PENDING);
        setStatusMessage(data.message || 'Payment verification is pending. Checking confirmation...');
        return;
      }

      if (!res.ok || !data.success || !data.unlocked) {
        throw new Error(data.message || 'Server payment verification failed.');
      }

      // Refresh authoritative entitlement state from backend
      if (data.paymentOrder) setPaymentOrder(data.paymentOrder);
      if (data.purchase) setPurchase(data.purchase);
      clearPendingOrderRef();
      await syncEntitlementStatus({ openCelebrationOnUnlock: false });

      setFlowState(BUTTON_STATES.SUCCESS);
      setShowSuccessModal(true);
    } catch (err) {
      const isNetworkIssue =
        err.name === 'TypeError' ||
        (typeof navigator !== 'undefined' && navigator.onLine === false);

      if (isNetworkIssue) {
        setFlowState(BUTTON_STATES.PENDING);
        setNetworkNotice(
          'Network connection was interrupted during verification. Your payment reference is saved—click Check Payment Status to recover without paying again.'
        );
      } else {
        setFlowState(BUTTON_STATES.FAILED);
        setErrorMessage(
          err.message || 'Could not verify payment. Please check payment status or try again.'
        );
      }
    }
  };

  const handleUnlockClick = async () => {
    if (
      flowState === BUTTON_STATES.CREATING_ORDER ||
      flowState === BUTTON_STATES.OPENING_CHECKOUT ||
      flowState === BUTTON_STATES.IN_PROGRESS ||
      flowState === BUTTON_STATES.VERIFYING
    ) {
      return;
    }

    bubbleDrop();

    if (!isAuthenticated) {
      router.push('/login?redirect=/system-design-notes');
      return;
    }

    if (isUnlocked) {
      setFlowState(BUTTON_STATES.ALREADY_PURCHASED);
      return;
    }

    setErrorMessage('');
    setStatusMessage('');
    setNetworkNotice('');
    pollAttemptsRef.current = 0;
    setFlowState(BUTTON_STATES.CREATING_ORDER);

    const correlationId = `sdn_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    try {
      const sdkPromise = preloadRazorpaySdk();
      const token = await getFreshToken(false);

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 9000);

      let orderRes;
      let orderData;
      try {
        orderRes = await fetch('/api/payments/create-order', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
            'x-correlation-id': correlationId,
          },
          body: JSON.stringify({ productId: PRODUCT_ID }),
          signal: controller.signal,
        });
        clearTimeout(timeoutId);
        orderData = await orderRes.json();
      } catch (fetchErr) {
        clearTimeout(timeoutId);
        if (fetchErr.name === 'AbortError') {
          throw new Error('Order creation timed out. Please check your connection and try again.');
        }
        throw fetchErr;
      }

      if (orderRes.status === 409 && orderData.code === 'ALREADY_PURCHASED') {
        if (orderData.purchase) setPurchase(orderData.purchase);
        setFlowState(BUTTON_STATES.ALREADY_PURCHASED);
        setStatusMessage('You already own this playbook. Download anytime below.');
        return;
      }

      if (!orderRes.ok || !orderData.success) {
        throw new Error(orderData.message || 'Unable to initiate checkout order.');
      }

      setPaymentOrder(orderData);
      savePendingOrderRef({
        orderId: orderData.orderId,
        razorpayOrderId: orderData.razorpayOrderId,
        productId: PRODUCT_ID,
        timestamp: Date.now(),
      });

      setFlowState(BUTTON_STATES.OPENING_CHECKOUT);
      const sdkLoaded = await sdkPromise;
      if (!sdkLoaded || !window.Razorpay) {
        throw new Error(
          'Unable to load Razorpay Checkout. Please check your internet connection and retry.'
        );
      }

      const options = {
        key: orderData.razorpayKeyId,
        amount: orderData.amount, // Strictly 1500 paise (₹15) from server
        currency: orderData.currency || 'INR',
        name: 'AlgoMania',
        description: 'AlgoMania Premium System Design Playbook (PDF)',
        image: '/apple-touch-icon.png',
        order_id: orderData.razorpayOrderId,
        prefill: {
          name: orderData.userName || user?.displayName || '',
          email: orderData.userEmail || user?.email || '',
        },
        notes: {
          productId: PRODUCT_ID,
          orderId: orderData.orderId,
          correlationId,
        },
        theme: {
          color: '#28533D',
        },
        modal: {
          backdropclose: false,
          escape: true,
          handleback: true,
          ondismiss: async () => {
            setFlowState(BUTTON_STATES.CANCELLED);
            setStatusMessage(
              'Checkout was closed before completion. Checking payment status just in case...'
            );
            const refreshed = await syncEntitlementStatus({ openCelebrationOnUnlock: true });
            if (!refreshed?.unlocked && refreshed?.paymentStatus !== 'PENDING') {
              setStatusMessage(
                'Payment was cancelled. No amount was unlocked—click Try Again whenever you are ready.'
              );
            }
          },
        },
        handler: async (response) => {
          await handleVerifyPayment(response);
        },
      };

      const rzp = new window.Razorpay(options);

      rzp.on('payment.failed', (failedResponse) => {
        console.warn('[system-design-notes] Razorpay payment failed:', failedResponse?.error);
        setFlowState(BUTTON_STATES.FAILED);
        setErrorMessage(
          failedResponse?.error?.description ||
            'Payment was declined or failed. Your card/UPI was not unlocked—please retry.'
        );
      });

      setFlowState(BUTTON_STATES.IN_PROGRESS);
      rzp.open();
    } catch (err) {
      const isNetworkIssue =
        err.name === 'TypeError' ||
        (typeof navigator !== 'undefined' && navigator.onLine === false);
      setFlowState(BUTTON_STATES.FAILED);
      if (isNetworkIssue) {
        setNetworkNotice(
          'Network interruption detected. Please verify your connection and click Try Again or Check Payment Status.'
        );
      } else {
        setErrorMessage(err.message || 'Unable to start Razorpay checkout. Please try again.');
      }
    }
  };

  const handleDownloadPdf = async () => {
    if (downloading || !isAuthenticated) return;
    setDownloading(true);
    setDownloadProgress(null);
    setDownloadFeedback('');
    setErrorMessage('');

    try {
      const token = await getFreshToken(false);

      // Request short-lived signed download URL (verifies DB entitlement first)
      const linkRes = await fetch('/api/system-design-notes/download', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });

      const linkData = await linkRes.json();
      if (!linkRes.ok || !linkData.success || !linkData.downloadUrl) {
        if (linkData.code === 'ENTITLEMENT_REVOKED') {
          await syncEntitlementStatus();
        }
        throw new Error(linkData.message || 'Download authorization failed.');
      }

      const filename = linkData.filename || 'AlgoMania_System_Design_Playbook.pdf';
      const isIOS =
        typeof navigator !== 'undefined' &&
        /iPad|iPhone|iPod/.test(navigator.userAgent) &&
        !window.MSStream;

      // On iOS Safari, direct navigation to attachment endpoint works most reliably
      if (isIOS) {
        window.location.assign(linkData.downloadUrl);
        setDownloadFeedback('Download started. Check your browser downloads folder.');
        return;
      }

      // Stream response for real download progress feedback on desktop & Android
      const fileRes = await fetch(linkData.downloadUrl);
      if (!fileRes.ok) {
        let msg = 'Failed to download PDF.';
        try {
          const errJson = await fileRes.json();
          if (errJson.message) msg = errJson.message;
        } catch {
          // Ignore non-JSON error
        }
        throw new Error(msg);
      }

      const contentLength = parseInt(fileRes.headers.get('content-length') || '0', 10);
      let blob;

      if (fileRes.body && contentLength > 0) {
        const reader = fileRes.body.getReader();
        const chunks = [];
        let received = 0;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          chunks.push(value);
          received += value.length;
          setDownloadProgress(Math.min(100, Math.round((received / contentLength) * 100)));
        }
        blob = new Blob(chunks, { type: 'application/pdf' });
      } else {
        blob = await fileRes.blob();
      }

      const blobUrl = window.URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = blobUrl;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      setTimeout(() => window.URL.revokeObjectURL(blobUrl), 5000);

      setDownloadFeedback('Download complete! Saved as AlgoMania_System_Design_Playbook.pdf.');
      await syncEntitlementStatus();
    } catch (err) {
      setErrorMessage(err.message || 'Unable to download PDF right now. Please try again.');
    } finally {
      setDownloading(false);
      setDownloadProgress(null);
    }
  };

  const isBusy =
    flowState === BUTTON_STATES.CREATING_ORDER ||
    flowState === BUTTON_STATES.OPENING_CHECKOUT ||
    flowState === BUTTON_STATES.IN_PROGRESS ||
    flowState === BUTTON_STATES.VERIFYING;

  const getPrimaryCtaLabel = () => {
    if (!isAuthenticated) return 'Sign In to Unlock – ₹15';
    if (isEmailUnverified) return 'Verify Email to Unlock – ₹15';
    switch (flowState) {
      case BUTTON_STATES.CREATING_ORDER:
        return 'Creating Payment Order...';
      case BUTTON_STATES.OPENING_CHECKOUT:
        return 'Opening Razorpay Checkout...';
      case BUTTON_STATES.IN_PROGRESS:
        return 'Complete Payment in Razorpay...';
      case BUTTON_STATES.VERIFYING:
        return 'Verifying Payment...';
      case BUTTON_STATES.PENDING:
        return 'Payment Pending Confirmation';
      case BUTTON_STATES.FAILED:
      case BUTTON_STATES.CANCELLED:
        return 'Try Again – ₹15';
      default:
        return 'Unlock Premium Notes – ₹15';
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F5ED] dark:bg-[#1C1B18] text-[#24231F] dark:text-[#EAE7DF] transition-colors duration-200 overflow-x-hidden">
      <Head>
        <title>Master System Design Playbook (₹15) — AlgoMania</title>
        <meta
          name="description"
          content="Learn how real-world scalable systems are designed, architected, and engineered. Unlock the 40-page AlgoMania High-Load System Design Playbook PDF for ₹15."
        />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>

      <Navbar />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 lg:py-16 space-y-12 sm:space-y-16">
        {/* ── HERO + PURCHASE CARD ─────────────────────────────────────── */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Left Editorial Summary */}
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex flex-wrap items-center gap-2 px-3 py-1 rounded-full bg-[#E4E9DD] dark:bg-[#28382F] text-[#28533D] dark:text-[#88C49F] text-[11px] font-mono font-bold uppercase tracking-wider">
              <span className="w-2 h-2 rounded-full bg-[#EF592A]" />
              <span>AlgoMania Engineering Library • Volume 2</span>
            </div>

            <div className="space-y-4">
              <h1 className="text-3xl sm:text-5xl font-serif font-bold text-[#24231F] dark:text-[#FFFDF8] tracking-tight leading-[1.1]">
                Master System Design Playbook
              </h1>
              <p className="text-base sm:text-xl text-[#69665F] dark:text-[#A09D95] leading-relaxed max-w-2xl">
                Learn how real-world scalable systems are designed, architected, and engineered.
              </p>
            </div>

            <p className="text-sm sm:text-base text-[#4B4943] dark:text-[#C5C2B8] leading-relaxed max-w-2xl">
              Built around a single high-pressure running scenario —{' '}
              <span className="font-semibold text-[#24231F] dark:text-[#FFFDF8]">
                1 million likes in 60 seconds
              </span>{' '}
              — each chapter takes you from plain-English intuition and pencil-and-paper math to
              second-by-second live state simulations, real production failure stories, and
              senior-level interview answers.
            </p>

            {/* Quick Spec Pills */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
              {[
                { label: '10 Chapters', sub: 'End-to-end scale' },
                { label: '40 Pages', sub: 'High-clarity PDF' },
                { label: '35+ Q&As', sub: 'Model answers' },
                { label: 'One-Time ₹15', sub: 'Re-download anytime' },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="p-3.5 rounded-xl bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630]"
                >
                  <div className="text-sm font-bold font-mono text-[#24231F] dark:text-[#FFFDF8]">
                    {stat.label}
                  </div>
                  <div className="text-[11px] text-[#69665F] dark:text-[#8E8B83] mt-0.5">
                    {stat.sub}
                  </div>
                </div>
              ))}
            </div>

            {/* What Students Will Learn */}
            <div className="p-5 sm:p-6 rounded-2xl bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] space-y-4">
              <div className="text-xs font-mono font-bold uppercase tracking-wider text-[#EF592A]">
                What You Will Learn
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm text-[#24231F] dark:text-[#EAE7DF]">
                {[
                  'Why adding more web servers fails under database row lock contention',
                  'Exact placement of DNS, CDN, Global/Regional LBs, Redis & Kafka',
                  'Sharded Redis counters & HyperLogLog for 1M ops/sec workloads',
                  'Preventing cache stampedes, retry storms & cascading overload',
                  'DynamoDB partition hot-key mitigation & vector DB selection',
                  'Flash-sale & Tatkal-grade idempotency with zero overselling',
                ].map((point) => (
                  <div key={point} className="flex items-start space-x-2.5">
                    <span className="mt-0.5 text-[#28533D] dark:text-[#88C49F] font-bold">✓</span>
                    <span className="leading-snug">{point}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Sticky Purchase & Entitlement Card */}
          <div className="lg:col-span-5 lg:sticky lg:top-24">
            <div className="rounded-2xl bg-[#FFFDF8] dark:bg-[#24231F] border-2 border-[#DED9CE] dark:border-[#383630] shadow-lg overflow-hidden">
              {/* Card Top Status Header */}
              <div
                className={`px-6 py-4 border-b border-[#DED9CE] dark:border-[#383630] flex items-center justify-between gap-2 ${
                  isUnlocked
                    ? 'bg-[#E4E9DD]/70 dark:bg-[#28382F]/70'
                    : 'bg-[#FAF8F3] dark:bg-[#1E1D1A]'
                }`}
              >
                <div className="flex items-center space-x-2">
                  <span
                    className={`inline-flex items-center px-2.5 py-1 rounded-md text-[11px] font-mono font-bold uppercase tracking-wider ${
                      isUnlocked
                        ? 'bg-[#28533D] text-[#FFFDF8]'
                        : flowState === BUTTON_STATES.REVOKED
                        ? 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300'
                        : 'bg-[#24231F] text-[#FFFDF8] dark:bg-[#383630]'
                    }`}
                  >
                    {statusLoading
                      ? 'Checking Access...'
                      : isUnlocked
                      ? 'Unlocked • Verified'
                      : flowState === BUTTON_STATES.REVOKED
                      ? 'Access Revoked'
                      : 'Locked • Preview Only'}
                  </span>
                </div>
                <span className="text-xs font-mono text-[#69665F] dark:text-[#A09D95]">
                  Vol. 2 PDF
                </span>
              </div>

              <div className="p-6 sm:p-7 space-y-5">
                {/* Title & Pricing */}
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 className="text-xl font-serif font-bold text-[#24231F] dark:text-[#FFFDF8]">
                      AlgoMania System Design Playbook
                    </h2>
                    <p className="text-xs text-[#69665F] dark:text-[#A09D95] mt-1">
                      One-time purchase • Secure digital PDF download
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-2xl sm:text-3xl font-extrabold text-[#24231F] dark:text-[#FFFDF8]">
                      ₹15
                    </div>
                    <div className="text-[11px] font-mono text-[#28533D] dark:text-[#88C49F] font-semibold">
                      ₹15 only
                    </div>
                  </div>
                </div>

                {/* Product Metadata Specs */}
                <div className="p-4 rounded-xl bg-[#FAF8F3] dark:bg-[#1C1B18] border border-[#DED9CE] dark:border-[#383630] space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[#69665F] dark:text-[#8E8B83]">Product</span>
                    <span className="font-semibold text-[#24231F] dark:text-[#EAE7DF] text-right">
                      AlgoMania System Design Playbook
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[#69665F] dark:text-[#8E8B83]">Price</span>
                    <span className="font-mono font-bold text-[#24231F] dark:text-[#FFFDF8]">
                      ₹15 only (One-time)
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[#69665F] dark:text-[#8E8B83]">Format</span>
                    <span className="font-semibold text-[#24231F] dark:text-[#EAE7DF]">
                      PDF (40 Pages)
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[#69665F] dark:text-[#8E8B83]">Access</span>
                    <span className="font-semibold text-[#24231F] dark:text-[#EAE7DF]">
                      Secure digital download
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[#69665F] dark:text-[#8E8B83]">Payment</span>
                    <span className="font-semibold text-[#28533D] dark:text-[#88C49F]">
                      Secure Razorpay checkout
                    </span>
                  </div>
                </div>

                {/* Status / Error / Network Recovery Alerts */}
                {isEmailUnverified && (
                  <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 space-y-2">
                    <p className="font-semibold">
                      Please verify your email address before unlocking or downloading notes.
                    </p>
                    <Link
                      href="/verify-email"
                      className="inline-block font-mono font-bold underline text-[#EF592A]"
                    >
                      Go to Email Verification →
                    </Link>
                  </div>
                )}

                {networkNotice && (
                  <div
                    role="status"
                    className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 space-y-2"
                  >
                    <p>{networkNotice}</p>
                    <button
                      type="button"
                      onClick={() => syncEntitlementStatus({ showLoading: true, openCelebrationOnUnlock: true })}
                      className="font-mono font-bold underline text-[#28533D] dark:text-[#88C49F]"
                    >
                      Check Payment Status ↻
                    </button>
                  </div>
                )}

                {statusMessage && !errorMessage && (
                  <div
                    role="status"
                    className={`p-3.5 rounded-xl border text-xs space-y-2 ${
                      flowState === BUTTON_STATES.REVOKED
                        ? 'bg-red-50 dark:bg-red-950/30 border-red-300 dark:border-red-800 text-red-900 dark:text-red-200'
                        : 'bg-[#FAF8F3] dark:bg-[#1C1B18] border-[#DED9CE] dark:border-[#383630] text-[#4B4943] dark:text-[#C5C2B8]'
                    }`}
                  >
                    <p>{statusMessage}</p>
                    {flowState === BUTTON_STATES.PENDING && (
                      <button
                        type="button"
                        onClick={() => syncEntitlementStatus({ showLoading: true, openCelebrationOnUnlock: true })}
                        className="font-mono font-bold underline text-[#28533D] dark:text-[#88C49F]"
                      >
                        Check Payment Status Now ↻
                      </button>
                    )}
                  </div>
                )}

                {errorMessage && (
                  <div
                    role="alert"
                    className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-300 dark:border-red-800 text-xs text-red-800 dark:text-red-200 space-y-2"
                  >
                    <p className="font-medium">{errorMessage}</p>
                    {isAuthenticated && !isUnlocked && (
                      <button
                        type="button"
                        onClick={() => syncEntitlementStatus({ showLoading: true, openCelebrationOnUnlock: true })}
                        className="font-mono font-bold underline text-red-700 dark:text-red-300"
                      >
                        Check Payment Status ↻
                      </button>
                    )}
                  </div>
                )}

                {downloadFeedback && (
                  <div
                    role="status"
                    className="p-3 rounded-xl bg-[#E4E9DD] dark:bg-[#28382F] text-xs font-medium text-[#28533D] dark:text-[#88C49F]"
                  >
                    {downloadFeedback}
                  </div>
                )}

                {/* LOCKED vs UNLOCKED Primary Actions */}
                {isUnlocked ? (
                  <div className="space-y-3">
                    <div className="p-3.5 rounded-xl bg-[#E4E9DD]/60 dark:bg-[#28382F]/60 border border-[#28533D]/25 dark:border-[#88C49F]/25 text-xs space-y-1">
                      <div className="font-bold text-[#28533D] dark:text-[#88C49F] flex items-center justify-between">
                        <span>✓ Purchase Verified &amp; Unlocked</span>
                        <span className="font-mono">₹15 Paid</span>
                      </div>
                      {(purchase?.razorpayPaymentId || paymentOrder?.razorpayPaymentId) && (
                        <div className="font-mono text-[11px] text-[#4B4943] dark:text-[#A09D95] break-all">
                          Ref: {purchase?.razorpayPaymentId || paymentOrder?.razorpayPaymentId}
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={handleDownloadPdf}
                      disabled={downloading}
                      className="w-full min-h-[48px] px-6 py-3.5 rounded-xl bg-[#28533D] hover:bg-[#1f4230] disabled:opacity-60 text-[#FFFDF8] text-sm font-bold shadow-md transition-all hover:scale-[1.01] active:scale-[0.99] motion-reduce:transform-none flex items-center justify-center space-x-2"
                    >
                      {downloading ? (
                        <>
                          <span className="w-4 h-4 border-2 border-[#FFFDF8]/40 border-t-[#FFFDF8] rounded-full animate-spin" />
                          <span>
                            {downloadProgress !== null
                              ? `Downloading PDF (${downloadProgress}%)...`
                              : 'Preparing Secure Download...'}
                          </span>
                        </>
                      ) : (
                        <>
                          <span>Download PDF</span>
                          <span>↓</span>
                        </>
                      )}
                    </button>

                    {downloading && downloadProgress !== null && (
                      <div className="w-full h-1.5 rounded-full bg-[#DED9CE] dark:bg-[#383630] overflow-hidden">
                        <div
                          className="h-full bg-[#28533D] dark:bg-[#88C49F] transition-all duration-150"
                          style={{ width: `${downloadProgress}%` }}
                        />
                      </div>
                    )}

                    <p className="text-[11px] text-center text-[#69665F] dark:text-[#8E8B83]">
                      Verified owners can re-download anytime without paying again.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <button
                      type="button"
                      onClick={handleUnlockClick}
                      disabled={isBusy || statusLoading || isEmailUnverified}
                      className="w-full min-h-[48px] px-6 py-3.5 rounded-xl bg-[#EF592A] hover:bg-[#d64b20] disabled:opacity-60 disabled:cursor-not-allowed text-[#FFFDF8] text-sm font-bold shadow-md transition-all hover:scale-[1.01] active:scale-[0.99] motion-reduce:transform-none flex items-center justify-center space-x-2"
                    >
                      {isBusy && (
                        <span className="w-4 h-4 border-2 border-[#FFFDF8]/40 border-t-[#FFFDF8] rounded-full animate-spin" />
                      )}
                      <span>{getPrimaryCtaLabel()}</span>
                    </button>

                    <div className="flex items-center justify-between px-3 py-2.5 rounded-xl border border-dashed border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3]/60 dark:bg-[#1C1B18]/60 text-xs text-[#69665F] dark:text-[#8E8B83]">
                      <span className="flex items-center space-x-1.5">
                        <span>🔒</span>
                        <span>Full 40-page PDF locked until verified</span>
                      </span>
                      <span className="font-mono text-[11px]">SSL + HMAC</span>
                    </div>

                    <p className="text-[11px] text-center text-[#69665F] dark:text-[#8E8B83] leading-relaxed">
                      One-time ₹15 payment via UPI, Cards, NetBanking, or Wallets. Unlocked
                      immediately after server-side Razorpay verification.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* ── PROTECTED SAMPLE PREVIEW SECTION ─────────────────────────── */}
        <section className="rounded-2xl bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] p-5 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#DED9CE] dark:border-[#383630] pb-5">
            <div>
              <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#EF592A]">
                Protected Sample Excerpt
              </div>
              <h2 className="text-2xl sm:text-3xl font-serif font-bold text-[#24231F] dark:text-[#FFFDF8] mt-1">
                Look Inside Volume 2
              </h2>
            </div>

            <div className="flex flex-wrap gap-2">
              {[
                { id: 'story', label: 'Ch 01: The Kohli Problem' },
                { id: 'pipeline', label: 'Live Tap Pipeline' },
                { id: 'interview', label: 'Sample Interview Q&A' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActivePreviewTab(tab.id)}
                  className={`min-h-[38px] px-3.5 py-2 rounded-xl text-xs font-mono font-bold transition-colors ${
                    activePreviewTab === tab.id
                      ? 'bg-[#28533D] text-[#FFFDF8]'
                      : 'bg-[#FAF8F3] dark:bg-[#1C1B18] border border-[#DED9CE] dark:border-[#383630] text-[#69665F] dark:text-[#A09D95] hover:text-[#24231F] dark:hover:text-[#FFFDF8]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {activePreviewTab === 'story' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 space-y-4 text-sm text-[#4B4943] dark:text-[#C5C2B8] leading-relaxed">
                <div className="font-mono text-xs font-bold text-[#28533D] dark:text-[#88C49F]">
                  EXCERPT — CHAPTER 01 • THE 10:00 AM SPIKE
                </div>
                <p>
                  It is 10:00 AM. A celebrity posts a photo. During the next 60 seconds,{' '}
                  <strong className="text-[#24231F] dark:text-[#FFFDF8]">
                    one million people tap the heart
                  </strong>{' '}
                  — an average of 17,000 taps per second, peaking at 50,000 taps/sec.
                </p>
                <p>
                  In a naive architecture, every web server tries to update the same row in the
                  database. Only one thread holds the row lock at a time. The other 49,999 threads
                  wait in line, stop answering load-balancer health checks, and get marked dead —
                  taking the entire app down even when CPU and RAM are still healthy.
                </p>
              </div>
              <div className="lg:col-span-5 p-4 sm:p-5 rounded-xl bg-[#1C1B18] text-[#EAE7DF] font-mono text-xs space-y-2.5 border border-[#383630]">
                <div className="text-[#EF592A] font-bold">CS_LAB.STATE — NAIVE VS PLAYBOOK</div>
                <div className="border-t border-[#383630] pt-2 space-y-1.5">
                  <div className="text-red-400">naive: row_lock_queue = 49,999 waiting</div>
                  <div className="text-red-400">naive: healthy_servers = 0/50 (app down)</div>
                  <div className="text-emerald-400 pt-1">
                    final: redis_incr = 1 ms (32 sharded keys)
                  </div>
                  <div className="text-emerald-400">
                    final: kafka_batch_flush = 1 bulk write/sec
                  </div>
                </div>
              </div>
            </div>
          )}

          {activePreviewTab === 'pipeline' && (
            <div className="space-y-4">
              <div className="font-mono text-xs font-bold text-[#28533D] dark:text-[#88C49F]">
                EXCERPT — CHAPTER 02 • REQUEST PATH TIMELINE
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                {SAMPLE_PIPELINE.map((node) => (
                  <div
                    key={node.step}
                    className="p-4 rounded-xl bg-[#FAF8F3] dark:bg-[#1C1B18] border border-[#DED9CE] dark:border-[#383630] space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-[11px] font-mono">
                      <span className="text-[#EF592A] font-bold">{node.step}</span>
                      <span className="text-[#28533D] dark:text-[#88C49F] font-semibold">
                        {node.metric}
                      </span>
                    </div>
                    <div className="text-sm font-bold text-[#24231F] dark:text-[#FFFDF8]">
                      {node.name}
                    </div>
                    <p className="text-xs text-[#69665F] dark:text-[#A09D95] leading-snug">
                      {node.detail}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activePreviewTab === 'interview' && (
            <div className="space-y-3 text-sm">
              <div className="font-mono text-xs font-bold text-[#28533D] dark:text-[#88C49F]">
                EXCERPT — INTERVIEW PRACTICE
              </div>
              <div className="p-4 rounded-xl bg-[#FAF8F3] dark:bg-[#1C1B18] border border-[#DED9CE] dark:border-[#383630] space-y-2">
                <p className="font-bold text-[#24231F] dark:text-[#FFFDF8]">
                  Q: Why can you not put Kafka or Redis Cluster behind a normal HTTP load balancer?
                </p>
                <p className="text-xs sm:text-sm text-[#4B4943] dark:text-[#C5C2B8] leading-relaxed">
                  Both are partition-aware systems: clients must talk directly to the broker or
                  shard owning a specific key/partition. A blind round-robin load balancer breaks
                  routing affinity and adds unnecessary proxy hops — the full playbook breaks down
                  metadata discovery, smart clients, and follow-up failure modes.
                </p>
              </div>
            </div>
          )}
        </section>

        {/* ── KEY TOPICS & CHAPTERS COVERED ────────────────────────────── */}
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#EF592A]">
                Complete Curriculum Breakdown
              </div>
              <h2 className="text-2xl sm:text-3xl font-serif font-bold text-[#24231F] dark:text-[#FFFDF8] mt-1">
                Key Topics Covered Across All 10 Chapters
              </h2>
            </div>
            <div className="text-xs font-mono text-[#69665F] dark:text-[#A09D95]">
              40 Pages • Illustrated Simulations • Failure Stories
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {CHAPTERS.map((ch) => (
              <div
                key={ch.num}
                className="p-5 rounded-2xl bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] hover:border-[#EF592A]/60 transition-colors flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono font-bold text-[#EF592A]">
                      CHAPTER {ch.num}
                    </span>
                    <span className="text-[11px] font-mono text-[#69665F] dark:text-[#8E8B83]">
                      {isUnlocked ? 'Unlocked' : 'Included in ₹15 PDF'}
                    </span>
                  </div>
                  <h3 className="text-base sm:text-lg font-serif font-bold text-[#24231F] dark:text-[#FFFDF8]">
                    {ch.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#69665F] dark:text-[#A09D95] leading-relaxed">
                    {ch.summary}
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {ch.tags.map((tag) => (
                    <span
                      key={tag}
                      className="px-2.5 py-0.5 rounded-md text-[11px] font-mono bg-[#FAF8F3] dark:bg-[#1C1B18] border border-[#DED9CE] dark:border-[#383630] text-[#4B4943] dark:text-[#C5C2B8]"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      <Footer />

      {/* Animated Purchase Verification Celebration Modal */}
      <NotesPurchaseSuccessModal
        isOpen={showSuccessModal}
        onClose={() => setShowSuccessModal(false)}
        onDownload={handleDownloadPdf}
        downloading={downloading}
        downloadProgress={downloadProgress}
        purchase={purchase}
        paymentOrder={paymentOrder}
      />
    </div>
  );
}
