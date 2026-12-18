'use client';

import { Moon, Sun } from 'lucide-react';
import type { Locale } from '@ruya/shared';
import { THEME_STORAGE_KEY, dictionaries } from '@/lib/i18n';

/** Icon button that flips between the light and dark theme and remembers the choice on this device. */
export function ThemeSwitcher({ locale, variant }: { locale: Locale; variant?: 'on-dark' }) {
  const label = dictionaries[locale].switchThemeLabel;

  function toggleTheme() {
    const root = document.documentElement;
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Private mode: the theme still changes for this visit.
    }
  }

  // Both icons are always rendered; CSS shows the one that matches <html data-theme>,
  // so server and client markup agree whatever theme the visitor has.
  return (
    <button
      type="button"
      className={`icon-btn language-switcher theme-switcher${variant === 'on-dark' ? ' language-switcher-dark' : ''}`}
      onClick={toggleTheme}
      aria-label={label}
      title={label}
    >
      <span className="language-switcher-icon" aria-hidden>
        <Moon size={18} strokeWidth={1.7} className="theme-icon-moon" />
        <Sun size={18} strokeWidth={1.7} className="theme-icon-sun" />
      </span>
    </button>
  );
}
