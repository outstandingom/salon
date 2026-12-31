'use client';

import * as React from 'react';
import { Moon, Sun } from 'lucide-react';
import { cn } from '@/lib/utils';

export type GloomiTheme = 'dark' | 'light';

const THEME_STORAGE_KEY = 'gloomi_theme_v1';

interface ThemeContextValue {
  theme: GloomiTheme;
  setTheme: (next: GloomiTheme) => void;
  toggleTheme: () => void;
}

const ThemeContext = React.createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = React.useState<GloomiTheme>('dark');

  React.useEffect(() => {
    let initial: GloomiTheme = 'dark';
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') {
        initial = saved;
      } else {
        const attr = document.documentElement.getAttribute('data-theme');
        if (attr === 'light' || attr === 'dark') initial = attr;
      }
    } catch {
      // Ignore storage access errors
    }
    setThemeState(initial);
    document.documentElement.setAttribute('data-theme', initial);
  }, []);

  const setTheme = React.useCallback((next: GloomiTheme) => {
    setThemeState(next);
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', next);
    }
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // Ignore storage access errors
      }
    }
  }, []);

  const toggleTheme = React.useCallback(() => {
    setThemeState((prev) => {
      const next: GloomiTheme = prev === 'dark' ? 'light' : 'dark';
      if (typeof document !== 'undefined') {
        document.documentElement.setAttribute('data-theme', next);
      }
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(THEME_STORAGE_KEY, next);
        } catch {
          // Ignore storage access errors
        }
      }
      return next;
    });
  }, []);

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = React.useContext(ThemeContext);
  if (!ctx) {
    return {
      theme: 'dark' as GloomiTheme,
      setTheme: () => {},
      toggleTheme: () => {},
    };
  }
  return ctx;
}

export function ThemeToggleButton({
  className,
  surface = false,
}: {
  className?: string;
  surface?: boolean;
}) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className={cn(
        'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-[1.5px] transition-all duration-150 cursor-pointer active:translate-x-[1px] active:translate-y-[1px]',
        surface
          ? 'bg-[var(--g-surface)] text-[var(--g-text)] border-[var(--g-border)] shadow-[2px_2px_0px_var(--g-shadow)] hover:bg-[var(--g-surface-hover)] active:shadow-[1px_1px_0px_var(--g-shadow)]'
          : 'bg-[#141414] text-[#FACC15] border-[#FACC15] shadow-[2px_2px_0px_#FACC15] hover:bg-[#FACC15] hover:text-[#0A0A0A] active:shadow-[1px_1px_0px_#FACC15]',
        className
      )}
    >
      {isDark ? <Sun className="h-[18px] w-[18px]" strokeWidth={2.2} /> : <Moon className="h-[18px] w-[18px]" strokeWidth={2.2} />}
    </button>
  );
}
