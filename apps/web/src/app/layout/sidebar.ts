import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { IsActiveMatchOptions, RouterLink, RouterLinkActive } from '@angular/router';

export interface SidebarItem {
  label: string;
  route: string;
}

@Component({
  selector: 'mesp-sidebar',
  imports: [RouterLink, RouterLinkActive],
  template: `
    <nav [attr.aria-label]="label()">
      <ul>
        @for (item of items(); track item.route) {
          <li>
            <a
              [routerLink]="item.route"
              routerLinkActive="is-current"
              [routerLinkActiveOptions]="activeOptions"
              ariaCurrentWhenActive="page"
              (click)="selected.emit($event)"
            >
              {{ item.label }}
            </a>
          </li>
        }
      </ul>
    </nav>
  `,
  styleUrl: './sidebar.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(keydown.escape)': 'dismissed.emit($event)',
  },
})
export class Sidebar {
  readonly items = input.required<readonly SidebarItem[]>();
  readonly label = input.required<string>();
  readonly selected = output<MouseEvent>();
  readonly dismissed = output<Event>();

  protected readonly activeOptions: IsActiveMatchOptions = {
    paths: 'exact',
    queryParams: 'ignored',
    matrixParams: 'ignored',
    fragment: 'ignored',
  };
}
