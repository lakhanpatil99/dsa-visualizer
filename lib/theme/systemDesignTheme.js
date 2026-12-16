export const SITE_THEME_STORAGE_KEY = 'darkMode';
export const SYSTEM_DESIGN_THEME_STORAGE_KEY = 'algomania_sysdesign_theme';
export const SYSTEM_DESIGN_LAB_PATH = '/labs/system-design';

export function isSystemDesignLabRoute(pathname) {
  if (!pathname || typeof pathname !== 'string') return false;
  const normalized = pathname.trim().toLowerCase().split('?')[0].split('#')[0];
  return (
    normalized === SYSTEM_DESIGN_LAB_PATH ||
    normalized.startsWith(`${SYSTEM_DESIGN_LAB_PATH}/`)
  );
}

export function readSiteThemePreference(storage) {
  try {
    const saved = storage?.getItem?.(SITE_THEME_STORAGE_KEY);
    if (saved === null || saved === undefined) return false;
    return Boolean(JSON.parse(saved));
  } catch {
    return false;
  }
}

export function writeSiteThemePreference(storage, isDark) {
  try {
    storage?.setItem?.(SITE_THEME_STORAGE_KEY, JSON.stringify(Boolean(isDark)));
    return true;
  } catch {
    return false;
  }
}

export function readLabThemePreference(storage) {
  try {
    const saved = storage?.getItem?.(SYSTEM_DESIGN_THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'false') return false;
    return true;
  } catch {
    return true;
  }
}

export function writeLabThemePreference(storage, isDark) {
  try {
    storage?.setItem?.(SYSTEM_DESIGN_THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
    return true;
  } catch {
    return false;
  }
}

export function resolveEffectiveDarkMode({ pathname, siteDarkMode, labDarkMode }) {
  return isSystemDesignLabRoute(pathname) ? Boolean(labDarkMode) : Boolean(siteDarkMode);
}

export const SYSTEM_DESIGN_HEAD_THEME_SCRIPT = `(function(){try{var p=(window.location&&window.location.pathname)||'';if(p==='/labs/system-design'||p.indexOf('/labs/system-design/')===0){var v=null;try{v=window.localStorage.getItem('algomania_sysdesign_theme');}catch(e){}var d=(v!=='light'&&v!=='false');var r=document.documentElement;if(d){r.classList.add('dark');r.style.colorScheme='dark';r.style.backgroundColor='#1C1B18';}else{r.classList.remove('dark');r.style.colorScheme='light';r.style.backgroundColor='#F8F5ED';}}}catch(e){try{document.documentElement.classList.add('dark');}catch(_){}}})();`;
