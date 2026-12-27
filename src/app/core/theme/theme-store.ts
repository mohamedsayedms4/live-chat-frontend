import { DOCUMENT } from '@angular/common';
import { computed, effect, inject, Injectable, signal } from '@angular/core';

export type Theme = 'light' | 'dark';
export type ThemePreference = Theme | 'system';

/** Must match the key read by the inline script in index.html. */
const THEME_STORAGE_KEY = 'lc.theme';
const DARK_SCHEME_QUERY = '(prefers-color-scheme: dark)';

@Injectable({ providedIn: 'root' })
export class ThemeStore {
  private readonly document = inject(DOCUMENT);
  private readonly darkSchemeQuery = this.document.defaultView?.matchMedia?.(DARK_SCHEME_QUERY);
  private readonly systemPrefersDark = signal(this.darkSchemeQuery?.matches ?? false);

  private readonly preferenceState = signal<ThemePreference>(readPreference());

  readonly preference = this.preferenceState.asReadonly();
  readonly theme = computed<Theme>(() => {
    const preference = this.preference();
    if (preference !== 'system') {
      return preference;
    }
    return this.systemPrefersDark() ? 'dark' : 'light';
  });

  constructor() {
    this.darkSchemeQuery?.addEventListener('change', (event) =>
      this.systemPrefersDark.set(event.matches),
    );

    effect(() => this.document.documentElement.setAttribute('data-theme', this.theme()));
    effect(() => persistPreference(this.preference()));
  }

  setPreference(preference: ThemePreference): void {
    this.preferenceState.set(preference);
  }

  toggle(): void {
    this.preferenceState.set(this.theme() === 'dark' ? 'light' : 'dark');
  }
}

function readPreference(): ThemePreference {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    return stored === 'light' || stored === 'dark' ? stored : 'system';
  } catch {
    return 'system';
  }
}

function persistPreference(preference: ThemePreference): void {
  try {
    if (preference === 'system') {
      localStorage.removeItem(THEME_STORAGE_KEY);
    } else {
      localStorage.setItem(THEME_STORAGE_KEY, preference);
    }
  } catch {
    // Storage can be unavailable (e.g. private browsing); the theme still applies for this visit.
  }
}
