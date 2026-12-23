import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  normalizeCertificateId,
  parseCertificateQrPayload,
  classifyCameraError,
  isLikelyInAppBrowser,
  isCameraHttpsSupported,
} from '../lib/certificates/qrVerification.js';

const ROOT = process.cwd();
const read = (relPath) => fs.readFileSync(path.join(ROOT, relPath), 'utf8');

describe('Certificate QR Scanner — Parsing, Security & Lifecycle Contracts', () => {
  test('parses valid direct certificate IDs and HTTPS URLs on exact AlgoMania domains', () => {
    assert.deepEqual(parseCertificateQrPayload('ALG-CMP-BR-2026-B400DC6F31B20D9776DA8A9D1B10DE74'), {
      ok: true,
      certificateId: 'ALG-CMP-BR-2026-B400DC6F31B20D9776DA8A9D1B10DE74',
      source: 'id',
    });
    assert.deepEqual(parseCertificateQrPayload('alg-int-2026-123456'), {
      ok: true,
      certificateId: 'ALG-INT-2026-123456',
      source: 'id',
    });
    assert.deepEqual(
      parseCertificateQrPayload('https://www.algomania.in/certificates/verify/ALG-WBN-2026-3A7D90E4'),
      {
        ok: true,
        certificateId: 'ALG-WBN-2026-3A7D90E4',
        source: 'url',
      }
    );
    assert.deepEqual(
      parseCertificateQrPayload('https://algomania.in/certificates/verify/?id=alg-cmp-au-2026-abcd1234'),
      {
        ok: true,
        certificateId: 'ALG-CMP-AU-2026-ABCD1234',
        source: 'url',
      }
    );
    assert.deepEqual(
      parseCertificateQrPayload(
        'https://www.algomania.in/certificates/verify/alg-cmp-gd-2026-99ab/?utm_source=qr&v=2#seal'
      ),
      {
        ok: true,
        certificateId: 'ALG-CMP-GD-2026-99AB',
        source: 'url',
      }
    );
    assert.deepEqual(
      parseCertificateQrPayload(
        'https://www.algomania.in/certificates/verify?certificateId=alg-int-2026-encoded%2D01'
      ),
      {
        ok: true,
        certificateId: 'ALG-INT-2026-ENCODED-01',
        source: 'url',
      }
    );
    assert.equal(normalizeCertificateId('AB'), null);
    assert.equal(normalizeCertificateId('ALG-INT-2026-999999'), 'ALG-INT-2026-999999');
  });

  test('rejects HTTP URLs, foreign hosts, subdomains, javascript/UPI/Wi-Fi QR payloads, and XSS strings', () => {
    for (const bad of [
      '',
      '   ',
      'http://www.algomania.in/certificates/verify/ALG-INT-2026-123456',
      'https://evil.com/certificates/verify/ALG-INT-2026-123456',
      'https://evil.algomania.in/certificates/verify/ALG-INT-2026-123456',
      'https://www.algomania.in.evil.com/certificates/verify/ALG-INT-2026-123456',
      'https://www.algomania.in/certificates/verify',
      'https://www.algomania.in/dashboard',
      'javascript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'upi://pay?pa=test@upi',
      'WIFI:T:WPA;S:HomeNet;P:secret;;',
      '<img src=x onerror=alert(1)>',
    ]) {
      const res = parseCertificateQrPayload(bad);
      assert.equal(res.ok, false, `Payload must be rejected: ${bad}`);
    }
  });

  test('classifies camera permission, missing hardware, busy stream, timeout, in-app browser, and HTTPS errors', () => {
    const denied = classifyCameraError(Object.assign(new Error('Permission denied'), { name: 'NotAllowedError' }));
    assert.equal(denied.code, 'PERMISSION_DENIED');
    assert.equal(denied.canRetry, true);

    const noCam = classifyCameraError(Object.assign(new Error('Requested device not found'), { name: 'NotFoundError' }));
    assert.equal(noCam.code, 'NO_CAMERA');

    const busy = classifyCameraError(Object.assign(new Error('Could not start video source'), { name: 'NotReadableError' }));
    assert.equal(busy.code, 'CAMERA_BUSY');
    assert.equal(busy.canRetry, true);

    const timeout = classifyCameraError(Object.assign(new Error('timed out'), { name: 'TimeoutError' }));
    assert.equal(timeout.code, 'TIMEOUT');
    assert.equal(timeout.canRetry, true);

    const inApp = classifyCameraError(new Error('Unsupported'), {
      hasMediaDevices: false,
      userAgent: 'Mozilla/5.0 Instagram 300.0',
    });
    assert.equal(inApp.code, 'UNSUPPORTED');
    assert.equal(isLikelyInAppBrowser('Mozilla/5.0 FBAV/400.0'), true);
    assert.equal(isLikelyInAppBrowser('Mozilla/5.0 Chrome/130.0'), false);

    const nonHttps = classifyCameraError(new Error('HTTPS required'), { httpsRequired: true });
    assert.equal(nonHttps.code, 'HTTPS_REQUIRED');
    assert.equal(isCameraHttpsSupported({ protocol: 'https:', hostname: 'www.algomania.in' }), true);
    assert.equal(isCameraHttpsSupported({ protocol: 'http:', hostname: 'www.algomania.in' }), false);
    assert.equal(isCameraHttpsSupported({ protocol: 'http:', hostname: 'localhost' }), true);
  });

  test('enforces camera-only lazy-loaded UI, safe markup, headers, cleanup lifecycle, and pinned dependency', () => {
    const pkg = JSON.parse(read('package.json'));
    const qrVer = pkg.dependencies['qr-scanner'];
    assert.ok(qrVer && !qrVer.startsWith('^') && !qrVer.startsWith('~'), 'qr-scanner version must be pinned exact');

    const nextCfg = read('next.config.js');
    assert.match(nextCfg, /Permissions-Policy/);
    assert.match(nextCfg, /camera=\(self\),\s*microphone=\(\)/);
    assert.match(nextCfg, /worker-src 'self' blob:/);

    const verifyIndex = read('pages/certificates/verify/index.js');
    assert.match(verifyIndex, /Scan certificate QR/);
    assert.match(verifyIndex, /or enter ID/);
    assert.match(verifyIndex, /next\/dynamic/);
    assert.match(verifyIndex, /ssr:\s*false/);
    assert.match(verifyIndex, /const verifyCredential = useCallback/);
    assert.match(verifyIndex, /verifyCredential\(certificateInput\)/);
    assert.match(verifyIndex, /verifyCredential\(scannedId\)/);
    assert.match(verifyIndex, /verifyLockRef/);
    assert.match(verifyIndex, /Verifying \{verifyingId\}/);
    assert.match(verifyIndex, /Retry/);
    assert.match(verifyIndex, /Scan again/);
    assert.equal(verifyIndex.includes('.click()'), false, 'Must not click submit button programmatically');

    const verifyResult = read('pages/certificates/verify/[certificateId].js');
    assert.match(verifyResult, /Credential not found/);
    assert.match(verifyResult, /Retry verification/);
    assert.match(verifyResult, /Scan again/);
    assert.match(verifyResult, /resultAnchorRef/);

    const modalSrc = read('src/components/certificates/QrCertificateScannerModal.js');
    assert.match(modalSrc, /import\('qr-scanner'\)/);
    assert.match(modalSrc, /preferredCamera:\s*'environment'/);
    assert.match(modalSrc, /playsInline/);
    assert.match(modalSrc, /muted/);
    assert.match(modalSrc, /z-90/);
    assert.match(modalSrc, /motion-reduce:animate-none/);
    assert.match(modalSrc, /safe-area-inset-top/);
    assert.match(modalSrc, /safe-area-inset-bottom/);
    assert.match(modalSrc, /Escape/);
    assert.match(modalSrc, /popstate/);
    assert.match(modalSrc, /visibilitychange/);
    assert.match(modalSrc, /routeChangeStart/);
    assert.match(modalSrc, /clearModalHistoryFlag/);
    assert.match(modalSrc, /history\.replaceState/);
    assert.match(modalSrc, /CAMERA_PERMISSION_HELP_DELAY_MS/);
    assert.match(modalSrc, /Waiting for camera permission\?/);
    assert.match(modalSrc, /hasFlash/);
    assert.match(modalSrc, /listCameras/);
    assert.equal(modalSrc.includes('type="file"'), false, 'No file/image upload allowed');
    assert.equal(modalSrc.includes('scanImage'), false, 'No image upload scanning allowed');
    assert.equal(modalSrc.includes('innerHTML'), false, 'Never use innerHTML with scanned content');
    assert.equal(modalSrc.includes('dangerouslySetInnerHTML'), false);
    assert.equal(modalSrc.includes('window.open'), false);
  });
});
