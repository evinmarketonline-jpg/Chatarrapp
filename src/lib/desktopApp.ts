declare global {
  interface Window {
    desktopApp?: {
      isElectron?: boolean;
      quit: () => void;
    };
  }
}

export function isDesktopApp(): boolean {
  return typeof window !== 'undefined' && Boolean(window.desktopApp?.quit);
}

/**
 * Closes the Electron desktop window/process cleanly.
 * In regular browsers/PWAs where window.close() may be blocked, returns false
 * so the UI can show a clean "Aplicación cerrada" screen.
 */
export function requestCloseApp(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.desktopApp?.quit) {
    window.desktopApp.quit();
    return true;
  }
  try {
    window.close();
  } catch {
    // Browser may block programmatic close on non-script-opened tabs
  }
  return false;
}
