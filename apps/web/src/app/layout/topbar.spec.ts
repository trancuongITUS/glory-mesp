import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Topbar } from './topbar';

@Component({
  imports: [Topbar],
  template: `
    <header
      mespTopbar
      version="Design System"
      sidebarId="test-sidebar"
      [sidebarOpen]="open()"
      (sidebarToggle)="open.set(!open())"
    >
      <button type="button">Preferences</button>
    </header>
    <aside id="test-sidebar" [hidden]="!open()">Navigation</aside>
  `,
})
class TopbarHost {
  protected readonly open = signal(false);
}

describe('Topbar', () => {
  it('renders the brand and controls and reflects the sidebar state', async () => {
    const fixture = TestBed.createComponent(TopbarHost);
    await fixture.whenStable();

    const shell = fixture.nativeElement as HTMLElement;
    const sidebar = shell.querySelector<HTMLElement>('#test-sidebar')!;
    const toggle = shell.querySelector<HTMLButtonElement>('[aria-controls="test-sidebar"]')!;

    expect(shell.querySelector('header')?.textContent).toContain('Glory MESP');
    expect(shell.querySelector('header')?.textContent).toContain('Design System');
    expect(shell.querySelector('header')?.textContent).toContain('Preferences');
    expect(toggle.getAttribute('aria-label')).toBe('Mở menu điều hướng');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(sidebar.hidden).toBe(true);

    toggle.click();
    await fixture.whenStable();
    expect(toggle.getAttribute('aria-label')).toBe('Đóng menu điều hướng');
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(sidebar.hidden).toBe(false);

    toggle.click();
    await fixture.whenStable();
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(sidebar.hidden).toBe(true);
  });
});
