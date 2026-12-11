import specUrl from './MASTER.md' with { loader: 'file' };
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonDirective } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { InputText } from 'primeng/inputtext';

@Component({
  selector: 'mesp-components',
  imports: [RouterLink, ButtonDirective, InputText, Dialog],
  templateUrl: './components.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Components {
  protected readonly specUrl = specUrl;

  protected readonly confirmVisible = signal(false);
}
