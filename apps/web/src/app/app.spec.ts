import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { providePrimeNG } from 'primeng/config';
import { App } from './app';
import { routes } from './app.routes';

describe('Frontend shell', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes), providePrimeNG(), provideHttpClient(), provideHttpClientTesting()],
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
    const sidebar = shell.querySelector('#main-sidebar')!;
    const toggle = shell.querySelector<HTMLButtonElement>('[aria-controls="main-sidebar"]')!;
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
  it('opens catalogue routes directly and keeps preview navigation', async () => {
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    const http = TestBed.inject(HttpTestingController);
    const shell = fixture.nativeElement as HTMLElement;

    await router.navigateByUrl('/master-data/units-of-measure');
    await fixture.whenStable();
    http.expectOne('/api/units-of-measure').flush([]);
    expect(shell.querySelector('main h1')?.textContent).toBe('Đơn vị tính');
    expect(shell.querySelector('nav a[href="/master-data/units-of-measure"]')?.getAttribute('aria-current'))
      .toBe('page');

    await router.navigateByUrl('/master-data/customers');
    await fixture.whenStable();
    http.expectOne('/api/customers').flush([]);
    expect(shell.querySelector('main h1')?.textContent).toBe('Khách hàng');
    expect(shell.querySelector('nav a[href="/master-data/customers"]')?.getAttribute('aria-current'))
      .toBe('page');

    await router.navigateByUrl('/master-data/currencies');
    await fixture.whenStable();
    http.expectOne('/api/currencies').flush([]);
    expect(shell.querySelector('main h1')?.textContent).toBe('Tiền tệ');

    await router.navigateByUrl('/preview/components');
    await fixture.whenStable();
    expect(router.url).toBe('/preview/components');
    http.verify();
  });

});
