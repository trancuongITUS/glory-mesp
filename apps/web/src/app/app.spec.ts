import { provideRouter, Router } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { providePrimeNG } from 'primeng/config';
import { environment } from '../environments/environment';
import { App } from './app';
import { routes } from './app.routes';

describe('Frontend shell', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes), providePrimeNG()],
    });
  });

  it('redirects the root URL and marks the preview navigation link current', async () => {
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/');
    await fixture.whenStable();

    const shell = fixture.nativeElement as HTMLElement;
    expect(router.url).toBe('/preview');
    expect(shell.querySelector('main h1')?.textContent).toBe('Design System Preview');
    expect(shell.querySelector('nav a')?.getAttribute('aria-current')).toBe('page');
  });

  it('dismisses the sidebar with Escape and after following a link', async () => {
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/preview');
    await fixture.whenStable();

    const shell = fixture.nativeElement as HTMLElement;
    const sidebar = shell.querySelector('#preview-sidebar')!;
    const toggle = shell.querySelector<HTMLButtonElement>('[aria-controls="preview-sidebar"]')!;
    const foundations = sidebar.querySelector<HTMLAnchorElement>('a[href="/preview/foundations"]')!;

    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    toggle.click();
    await fixture.whenStable();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(sidebar.classList.contains('is-open')).toBe(true);

    foundations.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await fixture.whenStable();
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(toggle);

    toggle.click();
    await fixture.whenStable();
    foundations.click();
    await fixture.whenStable();
    expect(router.url).toBe('/preview/foundations');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(foundations.getAttribute('aria-current')).toBe('page');
    expect(document.activeElement).toBe(shell.querySelector('#main'));
  });

  it('toggles the backend URL with the PrimeNG button', async () => {
    const fixture = TestBed.createComponent(App);
    await TestBed.inject(Router).navigateByUrl('/preview/config');
    await fixture.whenStable();

    const shell = fixture.nativeElement as HTMLElement;
    const button = shell.querySelector<HTMLButtonElement>('button[pButton]')!;
    const config = shell.querySelector<HTMLElement>('#backend-config')!;

    expect(config.hidden).toBe(true);
    button.click();
    await fixture.whenStable();
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(config.hidden).toBe(false);
    expect(config.querySelector('code')?.textContent).toBe(environment.apiBaseUrl);

    button.click();
    await fixture.whenStable();
    expect(config.hidden).toBe(true);
  });
});
