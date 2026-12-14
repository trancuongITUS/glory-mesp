import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Topbar } from './layout/topbar';
import { Sidebar, SidebarItem } from './layout/sidebar';

type Theme = 'light' | 'dark';
type Density = 'comfortable' | 'compact' | 'dense';

@Component({
  selector: 'mesp-root',
  imports: [Topbar, Sidebar, RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  private readonly document = inject(DOCUMENT);
  protected readonly theme = signal<Theme>('light');
  protected readonly density = signal<Density>('comfortable');
  protected readonly sidebarOpen = signal(false);
  protected readonly navigationLinks: readonly SidebarItem[] = [
    { label: 'Tổng quan', route: '/preview' },
    { label: 'Foundations', route: '/preview/foundations' },
    { label: 'Components', route: '/preview/components' },
    { label: 'MES Patterns', route: '/preview/patterns' },
    { label: 'Tiền tệ', route: '/master-data/currencies' },
    { label: 'Khách hàng', route: '/master-data/customers' },
    { label: 'Đơn vị tính', route: '/master-data/units-of-measure' },
  ];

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
  protected selectSidebarItem(
    event: MouseEvent,
    main: HTMLElement,
    toggle: HTMLButtonElement,
  ): void {
    if (
      !this.sidebarOpen() ||
      event.button !== 0 ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey
    ) {
      return;
    }

    this.sidebarOpen.set(false);
    if (toggle.checkVisibility?.() !== false) {
      main.focus({ preventScroll: true });
    }
  }

  protected dismissSidebar(event: Event, toggle: HTMLButtonElement): void {
    if (!this.sidebarOpen()) return;

    this.sidebarOpen.set(false);
    if (toggle.checkVisibility?.() !== false) {
      event.preventDefault();
      toggle.focus();
    }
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
