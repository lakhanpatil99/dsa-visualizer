/**
 * Pure certificate QR payload parser and camera error classifier.
 * Client-safe (zero Node.js or database imports).
 */

export const ALLOWED_CERTIFICATE_HOSTS = Object.freeze([
  'www.algomania.in',
  'algomania.in',
]);

export function normalizeCertificateId(value) {
  if (typeof value !== 'string') return null;
  const normalized = value.trim().toUpperCase();
  if (normalized.length < 3 || normalized.length > 96) return null;
  if (!/^[A-Z0-9][A-Z0-9-]*$/.test(normalized)) return null;
  return normalized;
}

/**
 * Accepts ONLY:
 * 1) A valid AlgoMania certificate ID (3..96 chars, /^[A-Z0-9][A-Z0-9-]*$/), OR
 * 2) An HTTPS URL on https://www.algomania.in or https://algomania.in under
 *    /certificates/verify/<id> or /certificates/verify?id=<id>.
 * Rejects javascript:, http:, data:, file:, other hosts, subdomains, and unverified text.
 */
export function parseCertificateQrPayload(rawValue) {
  if (typeof rawValue !== 'string') {
    return {
      ok: false,
      errorCode: 'EMPTY',
      message: 'This QR code does not contain a readable certificate ID.',
    };
  }

  const trimmed = rawValue.trim();
  if (!trimmed || trimmed.length > 512) {
    return {
      ok: false,
      errorCode: 'WRONG_QR',
      message: 'This QR code is not an AlgoMania certificate.',
    };
  }

  // Try direct certificate ID first (only if it has no URL/whitespace/punctuation characters)
  if (/^[A-Za-z0-9-]+$/.test(trimmed)) {
    const directId = normalizeCertificateId(trimmed);
    if (directId) {
      return { ok: true, certificateId: directId, source: 'id' };
    }
    return {
      ok: false,
      errorCode: 'INVALID_ID',
      message: 'That QR code does not contain a valid AlgoMania certificate ID.',
    };
  }

  // Otherwise it MUST be a strict HTTPS URL on our exact domain
  let parsedUrl;
  try {
    parsedUrl = new URL(trimmed);
  } catch {
    return {
      ok: false,
      errorCode: 'WRONG_QR',
      message: 'This QR code is not an AlgoMania certificate.',
    };
  }

  if (parsedUrl.protocol !== 'https:') {
    return {
      ok: false,
      errorCode: 'WRONG_QR',
      message: 'Only official HTTPS AlgoMania certificate QR codes are supported.',
    };
  }

  const hostname = parsedUrl.hostname.toLowerCase();
  if (!ALLOWED_CERTIFICATE_HOSTS.includes(hostname)) {
    return {
      ok: false,
      errorCode: 'WRONG_QR',
      message: 'This QR code points to another site, not an AlgoMania certificate.',
    };
  }

  const pathMatch = parsedUrl.pathname.match(/^\/certificates\/verify\/([^/?#]+)\/?$/i);
  if (pathMatch && pathMatch[1]) {
    let decoded = pathMatch[1];
    try {
      decoded = decodeURIComponent(pathMatch[1]);
    } catch {
      return {
        ok: false,
        errorCode: 'INVALID_ID',
        message: 'The certificate ID in this QR code is malformed.',
      };
    }
    const idFromPath = normalizeCertificateId(decoded);
    if (idFromPath) {
      return { ok: true, certificateId: idFromPath, source: 'url' };
    }
    return {
      ok: false,
      errorCode: 'INVALID_ID',
      message: 'The certificate ID in this QR code is not valid.',
    };
  }

  if (/^\/certificates\/verify\/?$/i.test(parsedUrl.pathname)) {
    const queryId =
      parsedUrl.searchParams.get('id') || parsedUrl.searchParams.get('certificateId');
    const idFromQuery = normalizeCertificateId(queryId || '');
    if (idFromQuery) {
      return { ok: true, certificateId: idFromQuery, source: 'url' };
    }
  }

  return {
    ok: false,
    errorCode: 'WRONG_QR',
    message: 'This AlgoMania link does not contain a certificate ID.',
  };
}

export function isLikelyInAppBrowser(userAgent = '') {
  if (typeof userAgent !== 'string' || !userAgent) return false;
  return /\b(FBAN|FBAV|Instagram|Line\/|MicroMessenger|Twitter|Snapchat|LinkedInApp)\b/i.test(
    userAgent
  );
}

export function isCameraHttpsSupported(loc) {
  if (!loc || typeof loc.protocol !== 'string') return false;
  if (loc.protocol === 'https:') return true;
  const host = (loc.hostname || '').toLowerCase();
  return host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
}

export function classifyCameraError(error, env = {}) {
  const name = error?.name || '';
  const msg = String(error?.message || error || '').toLowerCase();
  const ua = typeof env.userAgent === 'string' ? env.userAgent : '';
  const hasMediaDevices = env.hasMediaDevices !== false;

  if (env.httpsRequired || /only accessible.*https|secure context/i.test(msg)) {
    return {
      code: 'HTTPS_REQUIRED',
      title: 'HTTPS required for camera',
      detail: 'Open https://www.algomania.in in your browser, or enter the Certificate ID manually.',
      canRetry: false,
    };
  }

  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || /permission|denied|not allowed/i.test(msg)) {
    return {
      code: 'PERMISSION_DENIED',
      title: 'Camera access is off',
      detail:
        'Open your browser site settings (tap the lock/tune icon in the address bar → Permissions → Camera → Allow), then tap Try again.',
      canRetry: true,
    };
  }

  if (name === 'NotFoundError' || name === 'DevicesNotFoundError' || /no camera|not found|requested device/i.test(msg)) {
    return {
      code: 'NO_CAMERA',
      title: 'No camera detected',
      detail: 'No usable rear or front camera was found on this device. Enter the Certificate ID manually instead.',
      canRetry: true,
    };
  }

  if (name === 'NotReadableError' || name === 'TrackStartError' || name === 'AbortError' || /in use|could not start video|busy/i.test(msg)) {
    return {
      code: 'CAMERA_BUSY',
      title: 'Camera is busy',
      detail: 'Another app may be using the camera. Close it and tap Try again, or enter the ID manually.',
      canRetry: true,
    };
  }

  if (name === 'TimeoutError' || /timed out|timeout/i.test(msg)) {
    return {
      code: 'TIMEOUT',
      title: 'Camera took too long to start',
      detail: 'Tap Try again to retry camera startup, or enter the Certificate ID manually.',
      canRetry: true,
    };
  }

  if (!hasMediaDevices || isLikelyInAppBrowser(ua) || name === 'NotSupportedError' || /unsupported|mediadevices|getusermedia/i.test(msg)) {
    return {
      code: 'UNSUPPORTED',
      title: 'Camera scanner unavailable here',
      detail: isLikelyInAppBrowser(ua)
        ? 'In-app browsers often block camera access. Open this page in Chrome (or Safari) or enter the Certificate ID manually.'
        : 'This browser cannot access the live camera here. Try Chrome (or Safari), or enter the Certificate ID manually.',
      canRetry: false,
    };
  }

  return {
    code: 'UNAVAILABLE',
    title: 'Unable to open camera',
    detail: 'Try opening in Chrome or enter the Certificate ID manually.',
    canRetry: true,
  };
}
