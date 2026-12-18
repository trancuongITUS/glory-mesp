import { HttpErrorResponse } from '@angular/common/http';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  Injector,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Ban } from '@primeicons/angular/ban';
import { Check } from '@primeicons/angular/check';
import { Pencil } from '@primeicons/angular/pencil';
import { ButtonModule } from 'primeng/button';
import { DrawerModule } from 'primeng/drawer';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { Observable, Subscription, switchMap, timer } from 'rxjs';
import { Customer, CustomerApi, CustomerFilter } from '../customer-api';
import { DeliveryAddress, DeliveryAddressApi, DeliveryAddressInput } from './delivery-address-api';

type Editor =
  | { mode: 'edit'; point?: DeliveryAddress }
  | { mode: 'disable'; point: DeliveryAddress; input?: Partial<DeliveryAddressInput> };
type ListState = 'loading' | 'ready' | 'error';

@Component({
  selector: 'mesp-delivery-address-drawer',
  imports: [
    Ban,
    ButtonModule,
    Check,
    DrawerModule,
    InputTextModule,
    Pencil,
    ReactiveFormsModule,
    TextareaModule,
  ],
  templateUrl: './delivery-address-drawer.html',
  styleUrl: './delivery-address-drawer.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DeliveryAddressDrawer {
  private readonly addresses = inject(DeliveryAddressApi);
  private readonly customers = inject(CustomerApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly closeButton = viewChild<ElementRef<HTMLButtonElement>>('closeButton');
  private readonly addressInput = viewChild<ElementRef<HTMLTextAreaElement>>('addressInput');
  private readonly confirmButton = viewChild<ElementRef<HTMLButtonElement>>('confirmButton');
  private opener?: HTMLButtonElement;
  private fallback?: HTMLButtonElement;
  private customerRequest?: Subscription;
  private listRequest?: Subscription;

  protected readonly customer = signal<Customer | null>(null);
  protected readonly statusKnown = signal(false);
  protected readonly profileError = signal('');
  protected readonly canWrite = computed(
    () => this.statusKnown() && this.customer()?.isActive === true && this.listState() === 'ready',
  );
  protected readonly points = signal<DeliveryAddress[]>([]);
  protected readonly listState = signal<ListState>('loading');
  protected readonly listError = signal('');
  protected readonly actionError = signal('');
  protected readonly notice = signal('');
  protected readonly saving = signal(false);
  protected readonly editor = signal<Editor | null>(null);
  protected readonly search = new FormControl('', { nonNullable: true });
  protected readonly active = new FormControl<CustomerFilter>('', { nonNullable: true });
  protected readonly drawerRoot = {
    root: {
      role: 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': 'delivery-address-title',
    },
  };
  protected readonly form = new FormGroup({
    address: new FormControl('', {
      nonNullable: true,
      validators: (control) => (String(control.value).trim() ? null : { required: true }),
    }),
    recipientName: new FormControl('', { nonNullable: true }),
    contactInfo: new FormControl('', { nonNullable: true }),
    isActive: new FormControl(true, { nonNullable: true }),
  });

  constructor() {
    this.search.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.reload(200));
    this.active.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.reload());
  }

  open(customer: Customer, opener: HTMLButtonElement, fallback?: HTMLButtonElement) {
    if (this.saving()) return;
    this.resetSession();
    this.opener = opener;
    this.fallback = fallback;
    this.customer.set(customer);
    this.loadCustomer();
    this.reload();
    this.focusAfterRender(this.closeButton);
  }

  protected focusClose() {
    this.closeButton()?.nativeElement.focus();
  }

  protected close() {
    if (this.saving()) return;
    this.resetSession();
    (this.opener?.isConnected ? this.opener : this.fallback)?.focus();
  }

  protected guardStatusChange(event: Event) {
    if (this.saving()) event.preventDefault();
  }

  protected escape(event: Event) {
    event.stopPropagation();
    this.close();
  }

  protected loadCustomer() {
    const current = this.customer();
    if (!current) return;
    this.customerRequest?.unsubscribe();
    this.statusKnown.set(false);
    this.profileError.set('');
    this.customerRequest = this.customers
      .get(current.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (customer) => {
          this.customer.set(customer);
          this.statusKnown.set(true);
        },
        error: (error: unknown) => {
          this.profileError.set(
            error instanceof HttpErrorResponse && error.status === 404
              ? 'Không còn tìm thấy khách hàng.'
              : 'Không tải được trạng thái khách hàng.',
          );
        },
      });
  }

  protected reload(delay = 0) {
    const customer = this.customer();
    if (!customer) return;
    this.listRequest?.unsubscribe();
    this.points.set([]);
    this.listState.set('loading');
    this.listError.set('');
    const request = this.addresses.list(customer.id, this.search.value, this.active.value);
    this.listRequest = (delay ? timer(delay).pipe(switchMap(() => request)) : request)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (points) => {
          this.points.set(points);
          this.listState.set('ready');
        },
        error: (error: unknown) => {
          this.listState.set('error');
          this.listError.set(this.errorMessage(error, 'Không tải được địa chỉ giao hàng.'));
        },
      });
  }

  protected edit(point?: DeliveryAddress) {
    if (!this.canWrite()) return;
    this.actionError.set('');
    this.notice.set('');
    this.editor.set({ mode: 'edit', point });
    this.form.reset({
      address: point?.address ?? '',
      recipientName: point?.recipientName ?? '',
      contactInfo: point?.contactInfo ?? '',
      isActive: point?.isActive ?? true,
    });
    this.focusAfterRender(this.addressInput);
  }

  protected changeStatus(point: DeliveryAddress) {
    const customer = this.customer();
    if (!customer || !this.canWrite() || this.saving()) return;
    this.actionError.set('');
    this.notice.set('');
    if (point.isActive) {
      this.editor.set({ mode: 'disable', point });
      this.focusAfterRender(this.confirmButton);
    } else {
      this.save(this.addresses.update(customer.id, point.id, { isActive: true }));
    }
  }

  protected cancelEditor() {
    const editor = this.editor();
    if (this.saving()) return;
    if (editor?.mode === 'disable' && editor.input) {
      this.editor.set({ mode: 'edit', point: editor.point });
      this.focusAfterRender(this.addressInput);
      return;
    }
    this.back();
  }

  private back() {
    if (this.saving()) return;
    this.editor.set(null);
    this.actionError.set('');
    this.focusAfterRender(this.closeButton);
  }

  protected submit() {
    const customer = this.customer();
    const editor = this.editor();
    if (!customer || !editor || !this.canWrite() || this.saving()) return;
    if (editor.mode === 'disable') {
      this.save(
        this.addresses.update(customer.id, editor.point.id, editor.input ?? { isActive: false }),
      );
      return;
    }
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.addressInput()?.nativeElement.focus();
      return;
    }
    const { address, recipientName, contactInfo, isActive } = this.form.getRawValue();
    const input = {
      address: address.trim(),
      recipientName: recipientName.trim() || null,
      contactInfo: contactInfo.trim() || null,
      isActive,
    };
    const point = editor.point;
    if (!point) {
      this.save(this.addresses.create(customer.id, input));
      return;
    }
    const changes: Partial<DeliveryAddressInput> = {};
    if (input.address !== point.address) changes.address = input.address;
    if (input.recipientName !== point.recipientName) changes.recipientName = input.recipientName;
    if (input.contactInfo !== point.contactInfo) changes.contactInfo = input.contactInfo;
    if (input.isActive !== point.isActive) changes.isActive = input.isActive;
    if (Object.keys(changes).length === 0) {
      this.back();
      return;
    }
    if (changes.isActive === false) {
      this.editor.set({ mode: 'disable', point, input: changes });
      this.focusAfterRender(this.confirmButton);
      return;
    }
    this.save(this.addresses.update(customer.id, point.id, changes));
  }

  private save(request: Observable<DeliveryAddress>) {
    this.saving.set(true);
    this.actionError.set('');
    this.notice.set('');
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.saving.set(false);
        this.back();
        this.notice.set('Đã lưu địa chỉ giao hàng.');
        this.reload();
      },
      error: (error: unknown) => {
        this.saving.set(false);
        if (error instanceof HttpErrorResponse && [403, 404, 409].includes(error.status)) {
          this.back();
          if (error.status !== 403) this.loadCustomer();
          this.reload();
        }
        this.actionError.set(this.errorMessage(error, 'Không lưu được địa chỉ. Vui lòng thử lại.'));
      },
    });
  }

  private errorMessage(error: unknown, fallback: string) {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 403) return 'Bạn không có quyền truy cập địa chỉ giao hàng.';
      if (error.status === 404) return 'Không còn tìm thấy khách hàng hoặc địa chỉ giao hàng.';
      if (error.status === 409) return 'Khách hàng đã ngừng sử dụng. Chỉ có thể tra cứu địa chỉ.';
    }
    return fallback;
  }

  private resetSession() {
    this.customerRequest?.unsubscribe();
    this.listRequest?.unsubscribe();
    this.customer.set(null);
    this.statusKnown.set(false);
    this.profileError.set('');
    this.points.set([]);
    this.listState.set('loading');
    this.listError.set('');
    this.actionError.set('');
    this.notice.set('');
    this.editor.set(null);
    this.form.reset();
    this.search.reset('', { emitEvent: false });
    this.active.reset('', { emitEvent: false });
  }

  private focusAfterRender(ref: () => ElementRef<HTMLElement> | undefined) {
    afterNextRender(() => ref()?.nativeElement.focus(), { injector: this.injector });
  }
}
