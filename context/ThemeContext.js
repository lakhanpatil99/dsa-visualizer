import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useState } from 'react';

export const SITE_THEME_STORAGE_KEY = 'darkMode';
export const SYSTEM_DESIGN_THEME_STORAGE_KEY = 'algomania_sysdesign_theme';
const SYSTEM_DESIGN_LAB_PATH = '/labs/system-design';

export const DarkModeContext = createContext({
  isDarkMode: false,
  toggleDarkMode: () => {},
  setIsDarkMode: () => {},
});

export const ThemeContext = DarkModeContext;

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

function isLabRoute(pathname) {
  if (!pathname || typeof pathname !== 'string') return false;
  const normalized = pathname.trim().toLowerCase().split('?')[0].split('#')[0];
  return (
    normalized === SYSTEM_DESIGN_LAB_PATH ||
    normalized.startsWith(`${SYSTEM_DESIGN_LAB_PATH}/`)
  );
}

function readSitePreference() {
  try {
    const saved = window.localStorage.getItem(SITE_THEME_STORAGE_KEY);
    if (saved === null || saved === undefined) return false;
    return Boolean(JSON.parse(saved));
  } catch {
    return false;
  }
}

function writeSitePreference(isDark) {
  try {
    window.localStorage.setItem(SITE_THEME_STORAGE_KEY, JSON.stringify(Boolean(isDark)));
  } catch {
    // Ignore local storage errors during SSR / privacy mode
  }
}

function readLabPreference() {
  try {
    const saved = window.localStorage.getItem(SYSTEM_DESIGN_THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'false') return false;
    return true;
  } catch {
    return true;
  }
}

function writeLabPreference(isDark) {
  try {
    window.localStorage.setItem(SYSTEM_DESIGN_THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
  } catch {
    // Ignore local storage errors during SSR / privacy mode
  }
}

function applyDocumentTheme(isDark, onLabRoute) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (isDark) {
    root.classList.add('dark');
    root.style.colorScheme = 'dark';
    root.style.backgroundColor = onLabRoute ? '#1C1B18' : '';
  } else {
    root.classList.remove('dark');
    root.style.colorScheme = 'light';
    root.style.backgroundColor = onLabRoute ? '#F8F5ED' : '';
  }
}

export const ThemeProvider = ({ children, pathname: explicitPathname }) => {
  const pathname =
    explicitPathname ||
    (typeof window !== 'undefined' ? window.location.pathname : '/');
  const onLabRoute = isLabRoute(pathname);

  const [siteDarkMode, setSiteDarkMode] = useState(false);
  const [labDarkMode, setLabDarkMode] = useState(true);

  const effectiveDarkMode = onLabRoute ? labDarkMode : siteDarkMode;

  useIsomorphicLayoutEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const syncFromStorage = () => {
      const currentPath = explicitPathname || window.location.pathname || '/';
      if (isLabRoute(currentPath)) {
        const nextLab = readLabPreference();
        setLabDarkMode(nextLab);
        applyDocumentTheme(nextLab, true);
      } else {
        const nextSite = readSitePreference();
        setSiteDarkMode(nextSite);
        applyDocumentTheme(nextSite, false);
      }
    };

    syncFromStorage();
    window.addEventListener('pageshow', syncFromStorage);
    window.addEventListener('popstate', syncFromStorage);
    return () => {
      window.removeEventListener('pageshow', syncFromStorage);
      window.removeEventListener('popstate', syncFromStorage);
    };
  }, [explicitPathname, pathname]);

  useIsomorphicLayoutEffect(() => {
    applyDocumentTheme(effectiveDarkMode, onLabRoute);
  }, [effectiveDarkMode, onLabRoute]);

  const toggleDarkMode = useCallback(() => {
    if (onLabRoute) {
      setLabDarkMode((prev) => {
        const next = !prev;
        if (typeof window !== 'undefined') {
          writeLabPreference(next);
          applyDocumentTheme(next, true);
        }
        return next;
      });
      return;
    }

    setSiteDarkMode((prev) => {
      const next = !prev;
      if (typeof window !== 'undefined') {
        writeSitePreference(next);
        applyDocumentTheme(next, false);
      }
      return next;
    });
  }, [onLabRoute]);

  const setIsDarkMode = useCallback(
    (valueOrUpdater) => {
      if (onLabRoute) {
        setLabDarkMode((prev) => {
          const next =
            typeof valueOrUpdater === 'function'
              ? Boolean(valueOrUpdater(prev))
              : Boolean(valueOrUpdater);
          if (typeof window !== 'undefined') {
            writeLabPreference(next);
            applyDocumentTheme(next, true);
          }
          return next;
        });
        return;
      }

      setSiteDarkMode((prev) => {
        const next =
          typeof valueOrUpdater === 'function'
            ? Boolean(valueOrUpdater(prev))
            : Boolean(valueOrUpdater);
        if (typeof window !== 'undefined') {
          writeSitePreference(next);
          applyDocumentTheme(next, false);
        }
        return next;
      });
    },
    [onLabRoute]
  );

  return (
    <DarkModeContext.Provider
      value={{
        isDarkMode: effectiveDarkMode,
        toggleDarkMode,
        setIsDarkMode,
      }}
    >
      {children}
    </DarkModeContext.Provider>
  );
};

export const useTheme = () => useContext(DarkModeContext);
export default DarkModeContext;
