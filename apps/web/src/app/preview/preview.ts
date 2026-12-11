import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ButtonDirective } from 'primeng/button';
import { environment } from '../../environments/environment';

@Component({
  selector: 'mesp-preview',
  imports: [ButtonDirective],
  templateUrl: './preview.html',
  styleUrl: './preview.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Preview {
  protected readonly apiBaseUrl = environment.apiBaseUrl;
  protected readonly showConfig = signal(false);

  protected toggleConfig(): void {
    this.showConfig.update((visible) => !visible);
  }
}
