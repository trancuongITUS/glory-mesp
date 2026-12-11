import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

@Component({
  selector: 'header[mespTopbar]',
  templateUrl: './topbar.html',
  styleUrl: './topbar.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Topbar {
  readonly version = input<string>();
  readonly sidebarId = input<string>();
  readonly sidebarOpen = input(false);
  readonly sidebarToggle = output<void>();
}
