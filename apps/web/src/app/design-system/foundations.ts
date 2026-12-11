import specUrl from './MASTER.md' with { loader: 'file' };
import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'mesp-foundations',
  imports: [RouterLink],
  templateUrl: './foundations.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Foundations {
  protected readonly specUrl = specUrl;

  private readonly document = inject(DOCUMENT);
  protected readonly message = signal('');
  private readonly css = getComputedStyle(this.document.documentElement);
  protected readonly stops = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
  protected readonly scales = ['slate', 'blue', 'amber', 'emerald', 'red', 'cyan'].map((name) => ({
    name,
    swatches: (name === 'slate' ? [0, ...this.stops] : this.stops).map((step) => {
      const token = '--' + name + '-' + step;
      const hex = this.css.getPropertyValue(token).trim();
      return { step, hex, token, ink: luminance(hex) > 0.179 ? '#000' : '#fff' };
    }),
  }));
  protected async copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      this.message.set('Đã sao chép ' + value);
    } catch {
      this.message.set('Giá trị cần sao chép: ' + value);
    }
  }
  protected readonly surface = [
    ['--mesp-bg', 'App background'],
    ['--mesp-surface', 'Cards, panels, table rows'],
    ['--mesp-surface-raised', 'Modals, popovers'],
    ['--mesp-surface-sunken', 'Toolbar, group headers'],
    ['--mesp-surface-hover', 'Row hover'],
    ['--mesp-fg', 'Primary text'],
    ['--mesp-fg-muted', 'Secondary text, labels'],
    ['--mesp-fg-subtle', 'Placeholders, hints'],
    ['--mesp-fg-disabled', 'Disabled labels'],
    ['--mesp-border', 'Default borders'],
    ['--mesp-border-strong', 'Section dividers'],
    ['--mesp-border-focus', 'Focus ring'],
  ] as const;
  protected readonly brand = [
    ['--mesp-primary', 'Primary actions, links'],
    ['--mesp-primary-hover', 'Hover state'],
    ['--mesp-primary-soft', 'Selected row, active tab bg'],
    ['--mesp-accent', 'CTA distinct from primary'],
    ['--mesp-accent-soft', 'Accent badges'],
    ['--mesp-success', 'Healthy, completed'],
    ['--mesp-success-soft', 'Success badges'],
    ['--mesp-warning', 'At-risk, late, paused'],
    ['--mesp-warning-soft', 'Warning badges'],
    ['--mesp-danger', 'Failed, destructive'],
    ['--mesp-danger-soft', 'Danger badges'],
    ['--mesp-info', 'Planned, informational'],
    ['--mesp-info-soft', 'Info badges'],
  ] as const;
  protected readonly states = [
    ['--mesp-state-planned', 'Đã lên kế hoạch'],
    ['--mesp-state-released', 'Đã phát hành'],
    ['--mesp-state-in-progress', 'Đang sản xuất'],
    ['--mesp-state-paused', 'Tạm dừng'],
    ['--mesp-state-completed', 'Hoàn thành'],
    ['--mesp-state-cancelled', 'Đã hủy'],
  ] as const;
  protected readonly spacing = [
    ['--space-0', 0],
    ['--space-px', 1],
    ['--space-0_5', 2],
    ['--space-1', 4],
    ['--space-1_5', 6],
    ['--space-2', 8],
    ['--space-3', 12],
    ['--space-4', 16],
    ['--space-5', 20],
    ['--space-6', 24],
    ['--space-8', 32],
    ['--space-10', 40],
    ['--space-12', 48],
    ['--space-16', 64],
    ['--space-20', 80],
  ] as const;
  protected readonly radius = [
    ['--radius-xs', '2px', 'pills, micro'],
    ['--radius-sm', '4px', 'cells, segs'],
    ['--radius', '6px', 'buttons, inputs'],
    ['--radius-lg', '8px', 'cards, modals'],
    ['--radius-xl', '12px', 'sheets'],
    ['--radius-full', '9999', 'avatars, pills'],
  ] as const;
  protected readonly shadows = [
    ['--shadow-1', 'subtle (table hover)'],
    ['--shadow-2', 'cards, popovers'],
    ['--shadow-3', 'modals, dropdowns'],
    ['--shadow-4', 'full-screen sheets'],
  ] as const;

  protected readonly contrast = [
    ['slate-900', 'slate-0'],
    ['slate-600', 'slate-0'],
    ['slate-0', 'blue-600'],
    ['slate-0', 'emerald-600'],
    ['slate-0', 'red-600'],
    ['slate-0', 'amber-600'],
    ['slate-100', 'slate-900'],
    ['blue-400', 'slate-900'],
  ].map(([fg, bg]) => {
    const values = [fg, bg].map((name) => luminance(this.css.getPropertyValue('--' + name).trim()));
    const ratio = (Math.max(...values) + 0.05) / (Math.min(...values) + 0.05);
    return {
      fg,
      bg,
      ratio: ratio.toFixed(2),
      grade: ratio >= 7 ? 'AAA' : ratio >= 4.5 ? 'AA' : 'Chỉ chữ lớn',
    };
  });
}

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
