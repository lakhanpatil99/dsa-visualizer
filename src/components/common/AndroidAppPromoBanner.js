import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import { useBubbleSound } from '../../audio/useBubbleSound';
import {
  ANDROID_APP_ICON_DIMENSIONS,
  ANDROID_APP_ICON_SRC,
  ANDROID_APP_PLAY_STORE_URL,
  dismissAndroidPromoBanner,
  shouldShowAndroidPromoBanner,
} from '../../../lib/platform/androidAppPromo';
import { useIsAppShell } from '../../../lib/platform/appShell';

export default function AndroidAppPromoBanner() {
  const router = useRouter();
  const pathname = router?.pathname || '/';
  const isAppShell = useIsAppShell();
  const { bubbleDrop } = useBubbleSound();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const ua = window.navigator?.userAgent || '';
    setVisible(
      shouldShowAndroidPromoBanner({
        isAppShell,
        userAgent: ua,
        pathname,
        storage: window.localStorage,
        now: Date.now(),
      })
    );
  }, [isAppShell, pathname]);

  if (!visible) return null;

  const handleDismiss = () => {
    dismissAndroidPromoBanner({
      storage: typeof window !== 'undefined' ? window.localStorage : null,
      now: Date.now(),
    });
    setVisible(false);
  };

  return (
    <aside
      role="region"
      aria-label="AlgoMania Android app on Google Play"
      data-testid="android-app-promo-banner"
      style={{
        bottom: 'max(0.75rem, env(safe-area-inset-bottom, 0px))',
        left: 'max(0.75rem, env(safe-area-inset-left, 0px))',
      }}
      className="fixed z-30 right-[5.25rem] max-w-sm rounded-2xl border border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8]/95 dark:bg-[#24231F]/95 backdrop-blur-sm shadow-lg px-2.5 py-2 flex items-center gap-2 text-[#24231F] dark:text-[#FFFDF8]"
    >
      <img
        src={ANDROID_APP_ICON_SRC}
        alt=""
        width={ANDROID_APP_ICON_DIMENSIONS.width}
        height={ANDROID_APP_ICON_DIMENSIONS.height}
        aria-hidden="true"
        className="w-5 h-5 object-contain shrink-0 select-none"
      />
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-bold leading-tight truncate">AlgoMania App</p>
        <p className="text-[10px] text-[#69665F] dark:text-[#A09D95] leading-tight truncate">
          Android · Google Play
        </p>
      </div>
      <a
        href={ANDROID_APP_PLAY_STORE_URL}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Get the AlgoMania Android app on Google Play"
        onClick={bubbleDrop}
        className="shrink-0 min-h-[36px] inline-flex items-center justify-center rounded-xl bg-[#28533D] hover:bg-[#1E402E] px-2.5 py-1.5 text-[11px] font-bold text-[#FFFDF8] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF592A]"
      >
        Get ↗
      </a>
      <button
        type="button"
        onClick={handleDismiss}
        aria-label="Dismiss Android app banner"
        className="shrink-0 min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-xl text-xs font-bold text-[#69665F] dark:text-[#A09D95] hover:bg-[#EAE5D8] dark:hover:bg-[#383630] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF592A] cursor-pointer"
      >
        ✕
      </button>
    </aside>
  );
}
