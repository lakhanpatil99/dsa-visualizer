import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  SITE_THEME_STORAGE_KEY,
  SYSTEM_DESIGN_HEAD_THEME_SCRIPT,
  SYSTEM_DESIGN_THEME_STORAGE_KEY,
  isSystemDesignLabRoute,
  readLabThemePreference,
  readSiteThemePreference,
  resolveEffectiveDarkMode,
  writeLabThemePreference,
  writeSiteThemePreference,
} from '../lib/theme/systemDesignTheme.js';

const ROOT = process.cwd();
const read = (relPath) => fs.readFileSync(path.join(ROOT, relPath), 'utf8');

function createMockStorage(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => {
      store.set(k, String(v));
    },
    dump: () => Object.fromEntries(store.entries()),
  };
}

describe('System Design Lab — Isolated Dark-Default Theme', () => {
  test('identifies /labs/system-design routes accurately and defaults lab to dark regardless of site theme', () => {
    assert.equal(isSystemDesignLabRoute('/labs/system-design'), true);
    assert.equal(isSystemDesignLabRoute('/labs/system-design/overview'), true);
    assert.equal(isSystemDesignLabRoute('/labs/system-design?track=hld&problem=url-shortener'), true);
    assert.equal(isSystemDesignLabRoute('/'), false);
    assert.equal(isSystemDesignLabRoute('/algorithms'), false);
    assert.equal(isSystemDesignLabRoute('/labs/kafka'), false);

    const emptyStorage = createMockStorage({ [SITE_THEME_STORAGE_KEY]: 'false' });
    assert.equal(readSiteThemePreference(emptyStorage), false);
    assert.equal(readLabThemePreference(emptyStorage), true, 'Lab must default to dark even when site darkMode is false');

    assert.equal(
      resolveEffectiveDarkMode({
        pathname: '/labs/system-design',
        siteDarkMode: false,
        labDarkMode: true,
      }),
      true
    );
    assert.equal(
      resolveEffectiveDarkMode({
        pathname: '/algorithms',
        siteDarkMode: false,
        labDarkMode: true,
      }),
      false
    );
  });

  test('persists lab choice solely under algomania_sysdesign_theme without touching site darkMode, and restores cleanly on leave', () => {
    const storage = createMockStorage({ [SITE_THEME_STORAGE_KEY]: 'false' });

    // Switch lab to light -> darkMode stays 'false'
    assert.equal(writeLabThemePreference(storage, false), true);
    assert.equal(storage.getItem(SYSTEM_DESIGN_THEME_STORAGE_KEY), 'light');
    assert.equal(storage.getItem(SITE_THEME_STORAGE_KEY), 'false');
    assert.equal(readLabThemePreference(storage), false);

    // Reload lab -> remembers 'light'
    const reloadedLabDark = readLabThemePreference(storage);
    assert.equal(reloadedLabDark, false);

    // Toggle back to dark in lab -> darkMode still 'false'
    assert.equal(writeLabThemePreference(storage, true), true);
    assert.equal(storage.getItem(SYSTEM_DESIGN_THEME_STORAGE_KEY), 'dark');
    assert.equal(storage.getItem(SITE_THEME_STORAGE_KEY), 'false');

    // Site-wide toggle must not overwrite algomania_sysdesign_theme
    assert.equal(writeSiteThemePreference(storage, true), true);
    assert.equal(storage.getItem(SITE_THEME_STORAGE_KEY), 'true');
    assert.equal(storage.getItem(SYSTEM_DESIGN_THEME_STORAGE_KEY), 'dark');

    // Leaving lab resolves to siteDarkMode; returning resolves back to labDarkMode
    assert.equal(
      resolveEffectiveDarkMode({
        pathname: '/system-design-notes',
        siteDarkMode: false,
        labDarkMode: true,
      }),
      false
    );
    assert.equal(
      resolveEffectiveDarkMode({
        pathname: '/labs/system-design',
        siteDarkMode: false,
        labDarkMode: true,
      }),
      true
    );
  });

  test('handles throwing storage safely via try/catch and prevents flash via synchronous head boot script', () => {
    const throwingStorage = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };

    assert.equal(readSiteThemePreference(throwingStorage), false);
    assert.equal(readLabThemePreference(throwingStorage), true);
    assert.equal(writeSiteThemePreference(throwingStorage, true), false);
    assert.equal(writeLabThemePreference(throwingStorage, false), false);

    assert.match(SYSTEM_DESIGN_HEAD_THEME_SCRIPT, /algomania_sysdesign_theme/);
    assert.match(SYSTEM_DESIGN_HEAD_THEME_SCRIPT, /classList\.add\('dark'\)/);
    assert.match(SYSTEM_DESIGN_HEAD_THEME_SCRIPT, /#1C1B18/);

    const docSrc = read('pages/_document.js');
    assert.match(docSrc, /isSystemDesignLabRoute/);
    assert.match(docSrc, /am-sysdesign-theme-boot/);
    assert.match(docSrc, /SYSTEM_DESIGN_HEAD_THEME_SCRIPT/);

    const themeCtxSrc = read('context/ThemeContext.js');
    assert.match(themeCtxSrc, /algomania_sysdesign_theme/);
    assert.match(themeCtxSrc, /isLabRoute/);
    assert.match(themeCtxSrc, /readLabPreference/);
    assert.match(themeCtxSrc, /writeLabPreference/);
    assert.match(themeCtxSrc, /pageshow/);

    const appSrc = read('pages/_app.js');
    assert.match(appSrc, /<ThemeProvider pathname=\{router\?\.pathname\}>/);

    const shellSrc = read('src/components/system-design/SystemDesignLabShell.js');
    assert.match(shellSrc, /data-testid="lab-theme-toggle-btn"/);
  });
});
