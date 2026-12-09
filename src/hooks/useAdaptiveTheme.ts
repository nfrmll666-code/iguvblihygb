import { useEffect, useState } from 'react';

interface TelegramWebApp {
  colorScheme?: 'light' | 'dark';
  ready?: () => void;
  expand?: () => void;
  setHeaderColor?: (color: string) => void;
  setBackgroundColor?: (color: string) => void;
  onEvent?: (eventType: string, cb: () => void) => void;
  offEvent?: (eventType: string, cb: () => void) => void;
  openTelegramLink?: (url: string) => void;
  openLink?: (url: string) => void;
  HapticFeedback?: {
    impactOccurred?: (style: 'light' | 'medium' | 'heavy') => void;
    notificationOccurred?: (type: 'success' | 'warning' | 'error') => void;
  };
  initDataUnsafe?: {
    user?: {
      first_name?: string;
      last_name?: string;
      username?: string;
    };
  };
}

declare global {
  interface Window {
    Telegram?: {
      WebApp?: TelegramWebApp;
    };
  }
}

export function triggerHaptic(style: 'light' | 'medium' | 'success' = 'light') {
  const tg = window.Telegram?.WebApp;
  if (!tg?.HapticFeedback) return;
  if (style === 'success') {
    tg.HapticFeedback.notificationOccurred?.('success');
  } else {
    tg.HapticFeedback.impactOccurred?.(style);
  }
}

export function openExternalUrl(url: string) {
  const tg = window.Telegram?.WebApp;
  if (tg && url.startsWith('https://t.me/') && tg.openTelegramLink) {
    tg.openTelegramLink(url);
    return;
  }
  if (tg && tg.openLink) {
    tg.openLink(url);
    return;
  }
  window.location.assign(url);
}

export function useAdaptiveTheme() {
  const [isDark, setIsDark] = useState<boolean>(() => {
    const tgScheme = window.Telegram?.WebApp?.colorScheme;
    if (tgScheme === 'dark' || tgScheme === 'light') {
      return tgScheme === 'dark';
    }
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  });

  useEffect(() => {
    const tg = window.Telegram?.WebApp;
    tg?.ready?.();
    tg?.expand?.();

    const resolveTheme = () => {
      const tgScheme = window.Telegram?.WebApp?.colorScheme;
      if (tgScheme === 'dark' || tgScheme === 'light') {
        setIsDark(tgScheme === 'dark');
        return;
      }
      setIsDark(window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false);
    };

    resolveTheme();
    tg?.onEvent?.('themeChanged', resolveTheme);

    const mediaQuery = window.matchMedia?.('(prefers-color-scheme: dark)');
    mediaQuery?.addEventListener?.('change', resolveTheme);

    return () => {
      tg?.offEvent?.('themeChanged', resolveTheme);
      mediaQuery?.removeEventListener?.('change', resolveTheme);
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }

    const bgHex = isDark ? '#101214' : '#F2F3F5';
    const tg = window.Telegram?.WebApp;
    tg?.setHeaderColor?.(bgHex);
    tg?.setBackgroundColor?.(bgHex);
  }, [isDark]);

  return isDark;
}
