import { Html, Head, Main, NextScript } from "next/document";
import { ALGOMANIA_INTRO_SCRIPT } from "../src/components/intro/algoManiaIntroSource.js";
import {
  SYSTEM_DESIGN_HEAD_THEME_SCRIPT,
  isSystemDesignLabRoute,
} from "../lib/theme/systemDesignTheme.js";
import {
  APP_SHELL_BOOT_SCRIPT,
  isAppModeAdGateDisabled,
  isAppShellFeatureDisabled,
} from "../lib/platform/appShell.js";

export default function Document(props) {
  const page = props?.__NEXT_DATA__?.page || '';
  const isSystemDesignLab = isSystemDesignLabRoute(page);
  const disableAds = isSystemDesignLab;
  const enableAppShellDetection = !isAppShellFeatureDisabled();
  const gateAdsInApp = enableAppShellDetection && !isAppModeAdGateDisabled();

  return (
    <Html lang="en">
      <Head>
        <meta charSet="utf-8" />
        {isSystemDesignLab && (
          <script
            id="am-sysdesign-theme-boot"
            dangerouslySetInnerHTML={{
              __html: SYSTEM_DESIGN_HEAD_THEME_SCRIPT,
            }}
          />
        )}
        {enableAppShellDetection && (
          <script
            id="am-app-shell-detector"
            dangerouslySetInnerHTML={{
              __html: APP_SHELL_BOOT_SCRIPT,
            }}
          />
        )}
        {/* AlgoMania Animated Intro Sequence (Synchronous head gatekeeper prevents flash of unstyled content / homepage) */}
        <script
          id="am-intro-gatekeeper"
          dangerouslySetInnerHTML={{
            __html: ALGOMANIA_INTRO_SCRIPT
          }}
        />
        <link rel="icon" href="/favicon.ico" sizes="any" />
        <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16.png" />
        <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png" />
        <link rel="icon" type="image/png" sizes="48x48" href="/favicon-48.png" />
        <link rel="icon" type="image/png" sizes="96x96" href="/favicon.png" />
        <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
        <link rel="manifest" href="/manifest.json" />
        <meta name="theme-color" content="#EF592A" />
        {!disableAds && (
          gateAdsInApp ? (
            <script
              id="am-adsense-loader"
              dangerouslySetInnerHTML={{
                __html: `(function(){try{if(document.documentElement.getAttribute('data-am-app')==='1')return;}catch(e){}var s=document.createElement('script');s.async=true;s.src='https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-860233070445192';s.crossOrigin='anonymous';document.head.appendChild(s);})();`,
              }}
            />
          ) : (
            <script
              async
              src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-860233070445192"
              crossOrigin="anonymous"
            ></script>
          )
        )}
      </Head>
      <body className="antialiased">
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
