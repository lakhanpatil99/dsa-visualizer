import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ANDROID_APP_BANNER_DISMISS_KEY,
  ANDROID_APP_BANNER_DISMISS_TTL_MS,
  ANDROID_APP_ICON_SRC,
  ANDROID_APP_PLAY_STORE_URL,
  dismissAndroidPromoBanner,
  isAndroidBrowserUserAgent,
  isIosUserAgent,
  shouldShowAndroidPromoBanner,
} from '../lib/platform/androidAppPromo.js';
import {
  APP_INITIAL_SUGGESTIONS,
  FAQ_INTENTS,
  INITIAL_SUGGESTIONS,
} from '../lib/chatbot/faqData.js';
import { matchIntent } from '../lib/chatbot/intentMatcher.js';
import { decideAssistantRoute, SYSTEM_ROUTES } from '../lib/assistant/routeDecision.js';
import { buildAssistantMessages } from '../lib/assistant/systemPrompt.js';

const ROOT = process.cwd();
const read = (relPath) => fs.readFileSync(path.join(ROOT, relPath), 'utf8');

describe('AlgoMania Android App Promotion & Assistant Integration', () => {
  test('uses exact shared Play Store URL and optimized Playstorelogo.png asset', () => {
    assert.equal(
      ANDROID_APP_PLAY_STORE_URL,
      'https://play.google.com/store/apps/details?id=in.algomania.app'
    );
    assert.equal(ANDROID_APP_ICON_SRC, '/Playstorelogo.png');

    const iconStat = fs.statSync(path.join(ROOT, 'public', 'Playstorelogo.png'));
    assert.ok(iconStat.size > 1024 && iconStat.size < 15 * 1024, `Unexpected icon size: ${iconStat.size}`);
  });

  test('displays Android promo banner ONLY on Android browsers, hides in app and iOS, and remembers dismissal for 30 days', () => {
    const androidUa =
      'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36';
    const iphoneUa =
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1';
    const desktopUa =
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36';

    assert.equal(isAndroidBrowserUserAgent(androidUa), true);
    assert.equal(isAndroidBrowserUserAgent(iphoneUa), false);
    assert.equal(isIosUserAgent(iphoneUa), true);
    assert.equal(isAndroidBrowserUserAgent(desktopUa), false);

    const store = new Map();
    const storage = {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
    };

    const t0 = 1_700_000_000_000;

    // Shows on Android browser on home/catalog
    assert.equal(
      shouldShowAndroidPromoBanner({ isAppShell: false, userAgent: androidUa, pathname: '/', storage, now: t0 }),
      true
    );

    // Hidden inside our own Android TWA app
    assert.equal(
      shouldShowAndroidPromoBanner({ isAppShell: true, userAgent: androidUa, pathname: '/', storage, now: t0 }),
      false
    );

    // Hidden on iPhone / desktop / lab studio / auth pages
    assert.equal(
      shouldShowAndroidPromoBanner({ isAppShell: false, userAgent: iphoneUa, pathname: '/', storage, now: t0 }),
      false
    );
    assert.equal(
      shouldShowAndroidPromoBanner({ isAppShell: false, userAgent: desktopUa, pathname: '/', storage, now: t0 }),
      false
    );
    assert.equal(
      shouldShowAndroidPromoBanner({
        isAppShell: false,
        userAgent: androidUa,
        pathname: '/labs/system-design',
        storage,
        now: t0,
      }),
      false
    );

    // Dismissing hides for 30 days, then allows re-showing after 30 days
    assert.equal(dismissAndroidPromoBanner({ storage, now: t0 }), true);
    assert.equal(store.get(ANDROID_APP_BANNER_DISMISS_KEY), String(t0));
    assert.equal(
      shouldShowAndroidPromoBanner({
        isAppShell: false,
        userAgent: androidUa,
        pathname: '/',
        storage,
        now: t0 + 29 * 24 * 60 * 60 * 1000,
      }),
      false
    );
    assert.equal(
      shouldShowAndroidPromoBanner({
        isAppShell: false,
        userAgent: androidUa,
        pathname: '/',
        storage,
        now: t0 + ANDROID_APP_BANNER_DISMISS_TTL_MS + 1000,
      }),
      true
    );
  });

  test('placements across Footers, Mobile Menus, Homepage QR card, and Banner respect app-shell hiding & link safety', () => {
    for (const rel of [
      'src/components/Footer.js',
      'src/components/home/HomeFooter.js',
      'src/components/Navbar.js',
      'src/components/home/HomeHeader.js',
      'src/components/home/HomeAndroidAppPromo.js',
      'src/components/common/AndroidAppPromoBanner.js',
    ]) {
      const src = read(rel);
      assert.match(src, /ANDROID_APP_PLAY_STORE_URL/, `${rel} must import shared Play Store URL constant`);
      assert.match(src, /useIsAppShell/, `${rel} must hide inside Android app shell`);
      assert.match(src, /rel="noopener noreferrer"/, `${rel} must set safe rel attributes`);
      assert.match(src, /aria-label=/, `${rel} must include accessible label`);
    }

    const footer = read('src/components/Footer.js');
    const homeFooter = read('src/components/home/HomeFooter.js');
    assert.match(footer, /Google Play/);
    assert.match(homeFooter, /Google Play/);
    assert.match(footer, /w-4 h-4/);
    assert.match(homeFooter, /w-4 h-4/);

    const navbar = read('src/components/Navbar.js');
    const homeHeader = read('src/components/home/HomeHeader.js');
    assert.match(navbar, /Get the Android app/);
    assert.match(homeHeader, /Get the Android app/);

    const homePromo = read('src/components/home/HomeAndroidAppPromo.js');
    assert.match(homePromo, /import\('qrcode'\)/);
    assert.doesNotMatch(homePromo, /qrserver|chart\.googleapis/i);

    const homePage = read('pages/index.js');
    assert.match(homePage, /<HomeAndroidAppPromo \/>/);

    const appJs = read('pages/_app.js');
    assert.match(appJs, /<AndroidAppPromoBanner \/>/);
  });

  test('Assistant local FAQ matches English, Hinglish, and iPhone app questions accurately without false positives', () => {
    assert.ok(INITIAL_SUGGESTIONS.includes('How do I download the app?'));
    assert.equal(APP_INITIAL_SUGGESTIONS.includes('How do I download the app?'), false);

    const matchingQueries = [
      'How do I download the app?',
      'download app',
      'get AlgoMania app',
      'is there a mobile app for AlgoMania?',
      'Play Store link please',
      'Do you have an Android app?',
      'app kaise download kare',
      'algomania ka app link chahiye',
      'phone mein app milega kya',
      'Is there an iPhone app?',
      'Does AlgoMania have an iOS app?',
    ];

    for (const q of matchingQueries) {
      const reply = matchIntent(q);
      assert.equal(reply.intentId, 'android_app_download', `Expected android_app_download for "${q}"`);
      assert.equal(reply.isFallback, false);
      assert.ok(reply.answer.includes(ANDROID_APP_PLAY_STORE_URL));
      assert.match(reply.answer, /Google Play/i);
      assert.match(reply.answer, /iPhone|iOS/i);
      assert.ok(reply.actions.some((a) => a.href === ANDROID_APP_PLAY_STORE_URL && a.external));

      const route = decideAssistantRoute(q, reply, {});
      assert.equal(route.destination, SYSTEM_ROUTES.LOCAL_FAQ, `Expected LOCAL_FAQ for "${q}"`);
    }

    // Never invent ratings, download counts, or promise iOS app
    const iosReply = matchIntent('Will you launch an iOS app on iPhone?');
    assert.doesNotMatch(iosReply.answer, /coming soon|4\.\d\s*stars|downloads/i);
    assert.match(iosReply.answer, /not available/i);

    // Unrelated questions MUST NOT hit android_app_download
    const unrelatedQueries = [
      'How do I download my certificate?',
      'Where can I download System Design Notes PDF?',
      'How to design a WhatsApp mobile chat app?',
      'Explain Apache Kafka partitions',
      'What is the weather in Tokyo?',
      'How do I track my internship application?',
    ];

    for (const q of unrelatedQueries) {
      const reply = matchIntent(q);
      assert.notEqual(
        reply.intentId,
        'android_app_download',
        `Unrelated query "${q}" must not match android_app_download`
      );
    }

    // Inside Android app shell: no Play Store promotion button
    const inAppReply = matchIntent('How do I download the app?', { appShell: true });
    assert.equal(
      inAppReply.actions.some((a) => a.href === ANDROID_APP_PLAY_STORE_URL),
      false
    );
  });

  test('Groq system prompt and ChatWindow link rendering include exact clickable Google Play URL', () => {
    const messages = buildAssistantMessages({ userMessage: 'Give me the AlgoMania app link' });
    const sys = messages[0].content;
    assert.ok(sys.includes(ANDROID_APP_PLAY_STORE_URL));
    assert.match(sys, /iPhone|iOS/);
    assert.match(sys, /Play Store ratings, download counts/i);

    const chatWindowSrc = read('src/components/chatbot/ChatWindow.js');
    assert.match(chatWindowSrc, /renderLocalMessageWithLinks/);
    assert.match(chatWindowSrc, /rel="noopener noreferrer"/);
    assert.equal(chatWindowSrc.includes('dangerouslySetInnerHTML'), false);
    assert.ok(FAQ_INTENTS.some((i) => i.id === 'android_app_download'));
  });
});
