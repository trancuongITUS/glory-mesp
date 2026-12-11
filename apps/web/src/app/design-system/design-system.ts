import specUrl from './MASTER.md' with { loader: 'file' };
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'mesp-design-system',
  imports: [RouterLink],
  templateUrl: './design-system.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DesignSystem {
  protected readonly specUrl = specUrl;
}
