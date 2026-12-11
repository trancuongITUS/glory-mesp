import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Topbar } from './layout/topbar';

type Theme = 'light' | 'dark';
type Density = 'comfortable' | 'compact' | 'dense';

@Component({
  selector: 'mesp-root',
  imports: [Topbar, RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  private readonly document = inject(DOCUMENT);
  protected readonly theme = signal<Theme>('light');
  protected readonly density = signal<Density>('comfortable');

  constructor() {
    const theme = this.read('theme');
    const density = this.read('density');
    this.applyTheme(
      theme === 'dark' ||
        (theme !== 'light' &&
          this.document.defaultView?.matchMedia?.('(prefers-color-scheme: dark)').matches)
        ? 'dark'
        : 'light',
    );
    this.applyDensity(density === 'compact' || density === 'dense' ? density : 'comfortable');
  }
  protected setTheme(value: Theme) {
    this.applyTheme(value);
    this.store('theme', value);
  }
  protected setDensity(value: Density) {
    this.applyDensity(value);
    this.store('density', value);
  }
  private applyTheme(value: Theme) {
    this.theme.set(value);
    this.document.documentElement.classList.toggle('dark', value === 'dark');
  }
  private applyDensity(value: Density) {
    this.density.set(value);
    for (const mode of ['compact', 'dense']) {
      this.document.documentElement.classList.toggle('density-' + mode, value === mode);
    }
  }
  private read(key: string) {
    try {
      return this.document.defaultView?.localStorage.getItem('mesp.' + key);
    } catch {
      return null;
    }
  }
  private store(key: string, value: string) {
    try {
      this.document.defaultView?.localStorage.setItem('mesp.' + key, value);
    } catch {
      /* Preferences still apply for this session when storage is unavailable. */
    }
  }
}
