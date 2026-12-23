import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import {
  classifyCameraError,
  isCameraHttpsSupported,
  isLikelyInAppBrowser,
  parseCertificateQrPayload,
} from '../../../lib/certificates/qrVerification';

const CAMERA_START_TIMEOUT_MS = 12000;
const CAMERA_PERMISSION_HELP_DELAY_MS = 3500;

export default function QrCertificateScannerModal({ isOpen, onClose, onVerifiedScan }) {
  const router = useRouter();
  const videoRef = useRef(null);
  const scannerRef = useRef(null);
  const closedRef = useRef(false);
  const mountedRef = useRef(true);
  const sessionIdRef = useRef(0);
  const scanLockedRef = useRef(false);
  const wrongQrTimerRef = useRef(null);
  const permissionHelpTimerRef = useRef(null);
  const pushedHistoryRef = useRef(false);
  const onCloseRef = useRef(onClose);
  const onScannedRef = useRef(onVerifiedScan);

  onCloseRef.current = onClose;
  onScannedRef.current = onVerifiedScan;

  const [phase, setPhase] = useState('starting'); // 'starting' | 'scanning' | 'error'
  const [statusMessage, setStatusMessage] = useState('Starting camera…');
  const [permissionHelpVisible, setPermissionHelpVisible] = useState(false);
  const [errorInfo, setErrorInfo] = useState(null);
  const [wrongQrWarning, setWrongQrWarning] = useState('');
  const [hasTorch, setHasTorch] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [cameras, setCameras] = useState([]);
  const [cameraIndex, setCameraIndex] = useState(0);
  const [retryToken, setRetryToken] = useState(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const clearModalHistoryFlag = useCallback(() => {
    pushedHistoryRef.current = false;
    if (typeof window === 'undefined') return;
    try {
      if (window.history.state?.amQrScannerOpen) {
        const cleanedState = { ...window.history.state };
        delete cleanedState.amQrScannerOpen;
        window.history.replaceState(cleanedState, '');
      }
    } catch {}
  }, []);

  const stopCameraResources = useCallback(() => {
    closedRef.current = true;
    sessionIdRef.current += 1;

    if (wrongQrTimerRef.current) {
      window.clearTimeout(wrongQrTimerRef.current);
      wrongQrTimerRef.current = null;
    }
    if (permissionHelpTimerRef.current) {
      window.clearTimeout(permissionHelpTimerRef.current);
      permissionHelpTimerRef.current = null;
    }

    const instance = scannerRef.current;
    scannerRef.current = null;
    if (instance) {
      try {
        instance.stop();
      } catch {}
      try {
        instance.destroy();
      } catch {}
    }

    const videoEl = videoRef.current;
    if (videoEl?.srcObject && typeof videoEl.srcObject.getTracks === 'function') {
      try {
        videoEl.srcObject.getTracks().forEach((track) => track.stop());
      } catch {}
      videoEl.srcObject = null;
    }

    if (mountedRef.current) {
      setTorchOn(false);
      setHasTorch(false);
      setPermissionHelpVisible(false);
    }
  }, []);

  const requestClose = useCallback(() => {
    if (scanLockedRef.current) {
      return;
    }
    stopCameraResources();
    if (pushedHistoryRef.current && typeof window !== 'undefined') {
      pushedHistoryRef.current = false;
      try {
        if (window.history.state?.amQrScannerOpen) {
          window.history.back();
        }
      } catch {}
    }
    onCloseRef.current?.();
  }, [stopCameraResources]);

  // Handle Escape key, Android Back button (popstate), route changes, and tab hide
  useEffect(() => {
    if (!isOpen || typeof window === 'undefined' || typeof document === 'undefined') {
      return undefined;
    }

    try {
      window.history.pushState({ ...(window.history.state || {}), amQrScannerOpen: true }, '');
      pushedHistoryRef.current = true;
    } catch {
      pushedHistoryRef.current = false;
    }

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        requestClose();
      }
    };

    const handlePopState = () => {
      if (pushedHistoryRef.current) {
        pushedHistoryRef.current = false;
        stopCameraResources();
        onCloseRef.current?.();
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        requestClose();
      }
    };

    // Never call history.back() inside routeChangeStart; otherwise popstate aborts navigation.
    const handleRouteChange = () => {
      clearModalHistoryFlag();
      stopCameraResources();
      onCloseRef.current?.();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('popstate', handlePopState);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    router?.events?.on?.('routeChangeStart', handleRouteChange);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('popstate', handlePopState);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      router?.events?.off?.('routeChangeStart', handleRouteChange);
    };
  }, [isOpen, requestClose, stopCameraResources, clearModalHistoryFlag, router]);

  // Lazy-load qr-scanner and open rear camera only after user opened the modal
  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') {
      stopCameraResources();
      return undefined;
    }

    closedRef.current = false;
    scanLockedRef.current = false;
    const mySessionId = ++sessionIdRef.current;

    setPhase('starting');
    setErrorInfo(null);
    setWrongQrWarning('');
    setPermissionHelpVisible(false);
    setStatusMessage('Requesting camera access…');
    setHasTorch(false);
    setTorchOn(false);

    permissionHelpTimerRef.current = window.setTimeout(() => {
      if (!closedRef.current && mySessionId === sessionIdRef.current && mountedRef.current) {
        setPermissionHelpVisible(true);
      }
    }, CAMERA_PERMISSION_HELP_DELAY_MS);

    const ua = window.navigator?.userAgent || '';
    if (!isCameraHttpsSupported(window.location)) {
      setPhase('error');
      setErrorInfo(
        classifyCameraError(new Error('HTTPS required'), {
          httpsRequired: true,
          userAgent: ua,
        })
      );
      return undefined;
    }

    if (
      typeof window.navigator?.mediaDevices?.getUserMedia !== 'function' ||
      isLikelyInAppBrowser(ua)
    ) {
      setPhase('error');
      setErrorInfo(
        classifyCameraError(new Error('Unsupported mediaDevices'), {
          hasMediaDevices: typeof window.navigator?.mediaDevices?.getUserMedia === 'function',
          userAgent: ua,
        })
      );
      return undefined;
    }

    let timeoutTimer = null;
    let mountedScanner = null;

    (async () => {
      try {
        const mod = await import('qr-scanner');
        const QrScanner = mod.default || mod;

        if (closedRef.current || mySessionId !== sessionIdRef.current || !videoRef.current) {
          return;
        }

        mountedScanner = new QrScanner(
          videoRef.current,
          (result) => {
            if (closedRef.current || scanLockedRef.current || mySessionId !== sessionIdRef.current) {
              return;
            }
            const rawText = typeof result === 'string' ? result : result?.data;
            const parsed = parseCertificateQrPayload(rawText || '');
            if (!parsed.ok) {
              setWrongQrWarning(parsed.message);
              if (wrongQrTimerRef.current) window.clearTimeout(wrongQrTimerRef.current);
              wrongQrTimerRef.current = window.setTimeout(() => {
                setWrongQrWarning('');
              }, 2600);
              return;
            }

            scanLockedRef.current = true;
            setStatusMessage(`Found ${parsed.certificateId} — verifying…`);
            stopCameraResources();
            // Clear the modal history marker synchronously without history.back(), because async
            // popstate cancels the router.push() triggered by onVerifiedScan.
            clearModalHistoryFlag();
            onScannedRef.current?.(parsed.certificateId);
          },
          {
            preferredCamera: 'environment',
            maxScansPerSecond: 10,
            highlightScanRegion: false,
            highlightCodeOutline: false,
            returnDetailedScanResult: true,
          }
        );

        scannerRef.current = mountedScanner;

        const startPromise = mountedScanner.start();
        const timeoutPromise = new Promise((_, reject) => {
          timeoutTimer = window.setTimeout(() => {
            const err = new Error('Camera startup timed out');
            err.name = 'TimeoutError';
            reject(err);
          }, CAMERA_START_TIMEOUT_MS);
        });

        await Promise.race([startPromise, timeoutPromise]);
        if (timeoutTimer) {
          window.clearTimeout(timeoutTimer);
          timeoutTimer = null;
        }

        // If user closed modal while permission prompt was pending, stop & destroy immediately
        if (closedRef.current || mySessionId !== sessionIdRef.current) {
          try {
            mountedScanner.stop();
            mountedScanner.destroy();
          } catch {}
          if (scannerRef.current === mountedScanner) {
            scannerRef.current = null;
          }
          return;
        }

        if (permissionHelpTimerRef.current) {
          window.clearTimeout(permissionHelpTimerRef.current);
          permissionHelpTimerRef.current = null;
        }
        setPermissionHelpVisible(false);
        setPhase('scanning');
        setStatusMessage('Hold the certificate QR inside the frame');

        try {
          const flashSupported = await mountedScanner.hasFlash();
          if (!closedRef.current && mySessionId === sessionIdRef.current) {
            setHasTorch(Boolean(flashSupported));
          }
        } catch {
          setHasTorch(false);
        }

        try {
          const camList = await QrScanner.listCameras(true);
          if (!closedRef.current && mySessionId === sessionIdRef.current && Array.isArray(camList)) {
            setCameras(camList);
            const rearIdx = camList.findIndex((c) => /back|rear|environment/i.test(c.label || ''));
            if (rearIdx >= 0) setCameraIndex(rearIdx);
          }
        } catch {
          setCameras([]);
        }
      } catch (err) {
        if (timeoutTimer) {
          window.clearTimeout(timeoutTimer);
          timeoutTimer = null;
        }
        if (mountedScanner) {
          try {
            mountedScanner.stop();
            mountedScanner.destroy();
          } catch {}
          if (scannerRef.current === mountedScanner) {
            scannerRef.current = null;
          }
        }
        if (closedRef.current || mySessionId !== sessionIdRef.current) {
          return;
        }
        let diagnosticError = err;
        // qr-scanner@1.4.2 swallows getUserMedia DOMExceptions in _getCameraStream() and
        // rethrows the string "Camera not found.". Probe once to recover the true cause.
        if (
          (typeof err === 'string' || !err?.name) &&
          typeof window.navigator?.mediaDevices?.getUserMedia === 'function'
        ) {
          try {
            const probeStream = await window.navigator.mediaDevices.getUserMedia({
              video: true,
              audio: false,
            });
            probeStream?.getTracks?.().forEach((track) => track.stop());
          } catch (probeErr) {
            diagnosticError = probeErr;
          }
          if (closedRef.current || mySessionId !== sessionIdRef.current) {
            return;
          }
        }
        setPhase('error');
        setErrorInfo(
          classifyCameraError(diagnosticError, {
            userAgent: ua,
            hasMediaDevices: typeof window.navigator?.mediaDevices?.getUserMedia === 'function',
          })
        );
      }
    })();

    return () => {
      if (timeoutTimer) {
        window.clearTimeout(timeoutTimer);
      }
      stopCameraResources();
    };
  }, [isOpen, retryToken, stopCameraResources]);

  const handleToggleTorch = async () => {
    const instance = scannerRef.current;
    if (!instance || !hasTorch) return;
    try {
      await instance.toggleFlash();
      setTorchOn(instance.isFlashOn());
    } catch {
      setHasTorch(false);
    }
  };

  const handleSwitchCamera = async () => {
    const instance = scannerRef.current;
    if (!instance || cameras.length < 2) return;
    const nextIdx = (cameraIndex + 1) % cameras.length;
    const nextCam = cameras[nextIdx];
    if (!nextCam?.id) return;
    try {
      await instance.setCamera(nextCam.id);
      setCameraIndex(nextIdx);
      const flashSupported = await instance.hasFlash();
      setHasTorch(Boolean(flashSupported));
      setTorchOn(false);
    } catch {
      setStatusMessage('Could not switch camera.');
    }
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Scan certificate QR code"
      className="fixed inset-0 z-90 flex items-center justify-center bg-black/85 sm:p-4 backdrop-blur-xs"
      style={{
        paddingTop: 'env(safe-area-inset-top, 0px)',
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
      }}
    >
      <div className="relative flex h-full w-full flex-col overflow-hidden bg-[#121613] text-[#f6efe3] sm:h-auto sm:max-h-[90dvh] sm:max-w-md sm:rounded-[28px] sm:border sm:border-[#27402f] sm:shadow-2xl">
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3.5">
          <button
            type="button"
            onClick={requestClose}
            aria-label="Close scanner"
            className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-lg font-bold text-white hover:bg-[#f15a29] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f15a29] transition-colors cursor-pointer"
          >
            ✕
          </button>
          <span className="text-sm font-bold tracking-wide text-[#f6efe3]">Scan QR</span>
          {hasTorch && phase === 'scanning' ? (
            <button
              type="button"
              onClick={handleToggleTorch}
              aria-label={torchOn ? 'Turn flashlight off' : 'Turn flashlight on'}
              aria-pressed={torchOn}
              className={`inline-flex h-11 w-11 items-center justify-center rounded-full border text-base transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f15a29] cursor-pointer ${
                torchOn
                  ? 'border-[#f15a29] bg-[#f15a29] text-white'
                  : 'border-white/15 bg-white/10 text-[#f6efe3] hover:bg-white/20'
              }`}
            >
              ⚡
            </button>
          ) : (
            <span className="h-11 w-11" aria-hidden="true" />
          )}
        </div>

        {/* Camera Stage */}
        <div className="relative flex flex-1 flex-col items-center justify-center bg-black px-5 py-6 sm:min-h-[380px]">
          <video
            ref={videoRef}
            playsInline
            muted
            className={`absolute inset-0 h-full w-full object-cover ${
              phase === 'error' ? 'hidden' : 'block'
            }`}
          />

          {phase !== 'error' && (
            <div className="relative z-10 flex flex-col items-center">
              <div className="relative h-60 w-60 rounded-3xl border-2 border-dashed border-[#f15a29] bg-black/15 shadow-[0_0_0_9999px_rgba(0,0,0,0.48)]">
                <div className="absolute left-3 right-3 top-1/2 h-0.5 -translate-y-1/2 bg-[#f15a29]/80 animate-pulse motion-reduce:animate-none" />
              </div>
            </div>
          )}

          {phase === 'starting' && (
            <div className="relative z-20 mt-6 flex max-w-xs flex-col items-center gap-3 text-center">
              <div className="flex items-center gap-2.5 rounded-full bg-black/75 px-4 py-2 text-xs font-medium text-[#f6efe3]">
                <span className="h-3.5 w-3.5 rounded-full border-2 border-white/30 border-t-[#f15a29] animate-spin motion-reduce:animate-none" />
                <span>{statusMessage}</span>
              </div>
              {permissionHelpVisible && (
                <div
                  role="status"
                  aria-live="polite"
                  className="rounded-2xl border border-[#27402f] bg-[#16251e]/95 px-4 py-3 text-xs text-[#d6ded9] shadow-lg"
                >
                  <p className="font-semibold text-[#f6efe3]">Waiting for camera permission?</p>
                  <p className="mt-1 leading-relaxed text-[#a4b3aa]">
                    Tap <strong>Allow</strong> on your browser prompt (or tap the lock/tune icon in the address bar to allow Camera).
                  </p>
                  <button
                    type="button"
                    onClick={requestClose}
                    className="mt-2.5 min-h-[40px] w-full rounded-xl border border-[#27402f] bg-[#0f1a15] px-3 py-2 text-xs font-bold text-[#f6efe3] hover:border-[#f15a29] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f15a29] cursor-pointer"
                  >
                    Enter ID instead
                  </button>
                </div>
              )}
            </div>
          )}

          {phase === 'error' && errorInfo && (
            <div
              role="alert"
              className="relative z-20 w-full max-w-sm rounded-2xl border border-[#27402f] bg-[#16251e] p-5 text-center shadow-lg"
            >
              <div className="mx-auto mb-3 rounded-xl border border-red-400/30 bg-red-950/50 px-3 py-2 text-sm font-bold text-red-200">
                {errorInfo.title}
              </div>
              <p className="text-xs leading-relaxed text-[#a4b3aa]">{errorInfo.detail}</p>
              <div className="mt-5 flex flex-col gap-2.5">
                {errorInfo.canRetry && (
                  <button
                    type="button"
                    onClick={() => setRetryToken((n) => n + 1)}
                    className="min-h-[44px] w-full rounded-xl bg-[#f15a29] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#d94414] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
                  >
                    Try again
                  </button>
                )}
                <button
                  type="button"
                  onClick={requestClose}
                  className="min-h-[44px] w-full rounded-xl border border-[#27402f] bg-[#0f1a15] px-4 py-2.5 text-sm font-bold text-[#f6efe3] hover:border-[#f15a29] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f15a29] cursor-pointer"
                >
                  Enter ID instead
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Status & Switch Camera */}
        <div className="border-t border-white/10 bg-[#16251e] px-5 py-4 text-center space-y-3">
          {wrongQrWarning ? (
            <p role="status" aria-live="polite" className="text-xs font-semibold text-amber-300">
              {wrongQrWarning}
            </p>
          ) : (
            <p role="status" aria-live="polite" className="text-xs text-[#a4b3aa]">
              {phase === 'scanning' ? statusMessage : 'Live camera only — no image upload required.'}
            </p>
          )}

          {cameras.length > 1 && phase === 'scanning' && (
            <button
              type="button"
              onClick={handleSwitchCamera}
              className="min-h-[44px] w-full rounded-xl border border-[#27402f] bg-[#0f1a15] px-4 py-2.5 text-xs font-bold text-[#f6efe3] hover:border-[#f15a29] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f15a29] transition-colors cursor-pointer"
            >
              Switch camera
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
