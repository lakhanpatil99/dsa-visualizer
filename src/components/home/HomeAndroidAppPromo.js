import React, { useEffect, useState } from 'react';
import { useBubbleSound } from '../../audio/useBubbleSound';
import {
  ANDROID_APP_ICON_DIMENSIONS,
  ANDROID_APP_ICON_SRC,
  ANDROID_APP_PLAY_STORE_URL,
} from '../../../lib/platform/androidAppPromo';
import { useIsAppShell } from '../../../lib/platform/appShell';

export default function HomeAndroidAppPromo() {
  const isAppShell = useIsAppShell();
  const { bubbleDrop } = useBubbleSound();
  const [qrDataUrl, setQrDataUrl] = useState('');

  useEffect(() => {
    if (isAppShell || typeof window === 'undefined') return undefined;

    let cancelled = false;
    const isDesktopViewport =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(min-width: 1024px)').matches
        : window.innerWidth >= 1024;

    if (!isDesktopViewport) return undefined;

    import('qrcode')
      .then((mod) => {
        const QRCode = mod.default || mod;
        return QRCode.toDataURL(ANDROID_APP_PLAY_STORE_URL, {
          width: 144,
          margin: 1,
          errorCorrectionLevel: 'M',
          color: {
            dark: '#24231F',
            light: '#FFFDF8',
          },
        });
      })
      .then((url) => {
        if (!cancelled && typeof url === 'string') {
          setQrDataUrl(url);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [isAppShell]);

  if (isAppShell) return null;

  return (
    <section
      aria-label="AlgoMania Android App"
      className="w-full px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto pb-8 sm:pb-10"
    >
      <div className="rounded-2xl border border-[#DED9CE] bg-[#FFFDF8] px-4 py-3.5 sm:px-6 sm:py-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-xl border border-[#DED9CE] bg-[#F8F5ED] flex items-center justify-center shrink-0">
            <img
              src={ANDROID_APP_ICON_SRC}
              alt=""
              width={ANDROID_APP_ICON_DIMENSIONS.width}
              height={ANDROID_APP_ICON_DIMENSIONS.height}
              aria-hidden="true"
              className="w-6 h-7 object-contain select-none"
            />
          </div>
          <div className="min-w-0">
            <div className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#28533D]">
              Android App · Google Play
            </div>
            <p className="mt-0.5 text-xs sm:text-sm font-medium text-[#24231F] leading-snug">
              Get the official AlgoMania Android app for quick mobile access on Google Play.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4 shrink-0">
          <a
            href={ANDROID_APP_PLAY_STORE_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Get the AlgoMania Android app on Google Play"
            onClick={bubbleDrop}
            className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#24231F] hover:bg-[#28533D] px-4 py-2.5 text-xs font-bold text-[#FFFDF8] shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF592A]"
          >
            <img
              src={ANDROID_APP_ICON_SRC}
              alt=""
              width={ANDROID_APP_ICON_DIMENSIONS.width}
              height={ANDROID_APP_ICON_DIMENSIONS.height}
              aria-hidden="true"
              className="w-4 h-4 object-contain shrink-0 select-none"
            />
            <span>Get Android App</span>
            <span aria-hidden="true">↗</span>
          </a>

          <div className="hidden lg:flex items-center gap-2.5 pl-4 border-l border-[#DED9CE]">
            <div className="w-[72px] h-[72px] shrink-0 rounded-xl border border-[#DED9CE] bg-[#FFFDF8] p-1 flex items-center justify-center">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt="QR code for the AlgoMania Android app on Google Play"
                  width={64}
                  height={64}
                  className="w-16 h-16 object-contain"
                />
              ) : (
                <span className="text-[9px] font-mono text-[#69665F] text-center leading-tight">
                  QR
                </span>
              )}
            </div>
            <div className="text-[11px] leading-tight text-[#69665F] font-mono max-w-[92px]">
              Scan to get Android app
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
