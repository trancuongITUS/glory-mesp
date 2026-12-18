import { DOCUMENT } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  Injector,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { AddressBook } from '@primeicons/angular/address-book';
import { Ban } from '@primeicons/angular/ban';
import { Check } from '@primeicons/angular/check';
import { Pencil } from '@primeicons/angular/pencil';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { catchError, finalize, of, startWith, Subject, switchMap, timer } from 'rxjs';
import { Customer, CustomerApi, CustomerFilter, CustomerInput } from './customer-api';
import { DeliveryAddressDrawer } from './delivery-addresses/delivery-address-drawer';

function requiredText(control: AbstractControl) {
  return String(control.value).trim() ? null : { required: true };
}

type CustomerDialog =
  { kind: 'edit'; customer?: Customer } | { kind: 'disable'; customer: Customer };

@Component({
  selector: 'mesp-customer-page',
  imports: [
    ReactiveFormsModule,
    ButtonModule,
    DialogModule,
    DeliveryAddressDrawer,
    InputTextModule,
    MessageModule,
    SelectModule,
    TableModule,
    TagModule,
    AddressBook,
    Ban,
    Check,
    Pencil,
  ],
  templateUrl: './customer-page.html',
  styleUrl: './customer-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CustomerPage {
  private readonly api = inject(CustomerApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly document = inject(DOCUMENT);
  private readonly addButton = viewChild.required<ElementRef<HTMLButtonElement>>('addButton');
  private readonly loads = new Subject<number>();
  private readonly codeInput = viewChild<ElementRef<HTMLInputElement>>('codeInput');
  private readonly nameInput = viewChild<ElementRef<HTMLInputElement>>('nameInput');
  private savedId?: string;
  private opener?: HTMLButtonElement;

  protected readonly trackCustomer = (_: number, customer: Customer) => customer.id;
  protected readonly search = new FormControl('', { nonNullable: true });
  protected readonly activeFilter = new FormControl<CustomerFilter>('', { nonNullable: true });
  protected readonly statusOptions: { label: string; value: CustomerFilter }[] = [
    { label: 'Tất cả', value: '' },
    { label: 'Hoạt động', value: 'true' },
    { label: 'Ngừng sử dụng', value: 'false' },
  ];
  protected readonly rows = signal<Customer[]>([]);
  protected readonly pageSize = 10;
  protected readonly first = signal(0);
  protected readonly loading = signal(true);
  protected readonly loadError = signal(false);
  protected readonly pageError = signal('');
  protected readonly pageNotice = signal('');
  protected readonly refreshRequired = signal(false);
  protected readonly dialog = signal<CustomerDialog>({ kind: 'edit' });
  protected readonly visible = signal(false);
  protected readonly saving = signal(false);
  protected readonly codeError = signal('');
  protected readonly dialogNotice = signal('');
  protected readonly dialogError = signal('');
  protected readonly form = new FormGroup({
    code: new FormControl('', {
      nonNullable: true,
      validators: requiredText,
    }),
    name: new FormControl('', {
      nonNullable: true,
      validators: requiredText,
    }),
  });

  constructor() {
    this.loads
      .pipe(
        startWith(0),
        switchMap((delay) => {
          this.loading.set(true);
          this.loadError.set(false);
          const query = this.search.value.trim();
          const active = this.activeFilter.value;
          const request = this.api.list(query, active);
          return (delay ? timer(delay).pipe(switchMap(() => request)) : request).pipe(
            catchError(() => {
              this.loadError.set(true);
              return of([]);
            }),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe((rows) => {
        const focused = this.document.activeElement;
        const lastPageStart =
          Math.floor(Math.max(0, rows.length - 1) / this.pageSize) * this.pageSize;
        this.first.update((first) => Math.min(first, lastPageStart));
        this.rows.set(rows);
        this.loading.set(false);
        if (this.savedId && !this.loadError()) {
          if (!rows.some(({ id }) => id === this.savedId)) {
            this.pageNotice.set('Đã lưu khách hàng. Hồ sơ không hiển thị với bộ lọc hiện tại.');
          }
          this.savedId = undefined;
        }
        if (focused instanceof HTMLButtonElement) {
          afterNextRender(
            () => {
              if (!focused.isConnected && this.document.activeElement === this.document.body) {
                this.addButton().nativeElement.focus();
              }
            },
            { injector: this.injector },
          );
        }
      });
    this.search.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.filterChanged(250));
    this.activeFilter.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.filterChanged(0));
    this.form.controls.code.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.codeError.set(''));
  }

  private filterChanged(delay: number) {
    this.first.set(0);
    this.pageNotice.set('');
    this.loads.next(delay);
  }

  protected retry(searchInput: HTMLInputElement) {
    searchInput.focus();
    this.reload();
  }

  private reload() {
    this.loads.next(0);
  }

  protected startEdit(opener: HTMLButtonElement, customer?: Customer) {
    if (this.saving()) return;
    const code = this.form.controls.code;
    code.enable();
    this.form.reset({
      code: customer?.code ?? '',
      name: customer?.name ?? '',
    });
    if (customer?.codeLocked) code.disable();
    this.openDialog({ kind: 'edit', customer }, opener);
  }

  protected changeStatus(customer: Customer, opener: HTMLButtonElement) {
    if (this.saving()) return;
    if (customer.isActive) {
      this.openDialog({ kind: 'disable', customer }, opener);
    } else {
      this.saveStatus(customer, true);
    }
  }

  protected submit() {
    if (this.saving() || this.refreshRequired()) return;
    const dialog = this.dialog();
    if (dialog.kind === 'disable') {
      this.saveStatus(dialog.customer, false);
      return;
    }

    this.form.markAllAsTouched();
    if (this.form.invalid || this.codeError()) {
      const field =
        this.form.controls.code.invalid || this.codeError() ? this.codeInput : this.nameInput;
      field()?.nativeElement.focus();
      return;
    }

    const { code, name } = this.form.getRawValue();
    const normalizedCode = code.trim().toUpperCase();
    const normalizedName = name.trim();
    const customer = dialog.customer;
    const changes: Partial<CustomerInput> = {};
    if (customer) {
      if (this.form.controls.code.enabled && normalizedCode !== customer.code)
        changes.code = normalizedCode;
      if (normalizedName !== customer.name) changes.name = normalizedName;
      if (Object.keys(changes).length === 0) {
        this.close();
        return;
      }
    }

    this.saving.set(true);
    this.dialogError.set('');
    const request = customer
      ? this.api.update(customer.id, changes)
      : this.api.create({ code: normalizedCode, name: normalizedName });

    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (saved) => this.finishSave(saved),
      error: (error: unknown) => this.handleSaveError(error, customer),
    });
  }

  protected close() {
    if (!this.saving()) this.visible.set(false);
  }

  protected restoreFocus() {
    const button = this.opener?.isConnected ? this.opener : this.addButton().nativeElement;
    button.focus();
  }

  private openDialog(dialog: CustomerDialog, opener: HTMLButtonElement) {
    this.opener = opener;
    this.pageError.set('');
    this.pageNotice.set('');
    this.refreshRequired.set(false);
    this.dialogError.set('');
    this.dialogNotice.set('');
    this.codeError.set('');
    this.dialog.set(dialog);
    this.visible.set(true);
  }

  private saveStatus(customer: Customer, isActive: boolean) {
    this.saving.set(true);
    this.dialogError.set('');
    this.pageError.set('');
    this.pageNotice.set('');
    this.api
      .update(customer.id, { isActive })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({
        next: (saved) => this.finishSave(saved),
        error: (error: unknown) => {
          const feedback = this.visible() ? this.dialogError : this.pageError;
          feedback.set(
            this.failureMessage(error, 'Không cập nhật được trạng thái. Vui lòng thử lại.'),
          );
          if (error instanceof HttpErrorResponse && error.status === 404) this.reload();
        },
      });
  }

  private finishSave(saved: Customer) {
    this.saving.set(false);
    this.savedId = saved.id;
    this.pageNotice.set('');
    this.visible.set(false);
    this.reload();
  }

  private errorCode(error: unknown): unknown {
    return error instanceof HttpErrorResponse ? error.error?.code : undefined;
  }

  private failureMessage(error: unknown, fallback: string) {
    if (error instanceof HttpErrorResponse && error.status === 404) {
      return 'Không còn tìm thấy hồ sơ khách hàng.';
    }
    return fallback;
  }

  private handleSaveError(error: unknown, customer?: Customer) {
    switch (this.errorCode(error)) {
      case 'CUSTOMER_CODE_EXISTS':
        this.codeError.set('Mã khách hàng đã tồn tại.');
        this.codeInput()?.nativeElement.focus();
        break;
      case 'CUSTOMER_INVALID_INPUT':
        this.dialogError.set('Dữ liệu không hợp lệ. Kiểm tra lại các trường.');
        break;
      case 'CUSTOMER_CODE_LOCKED':
        if (customer) {
          this.form.controls.code.setValue(customer.code);
          this.form.controls.code.disable();
          this.refreshRequired.set(true);
          this.saving.set(false);
          this.refreshLockedCustomer();
          return;
        }
        break;
      default:
        this.dialogError.set(
          this.failureMessage(error, 'Không lưu được khách hàng. Vui lòng thử lại.'),
        );
    }
    this.saving.set(false);
  }

  protected refreshLockedCustomer() {
    if (this.saving()) return;
    const { customer } = this.dialog();
    if (!customer) return;
    this.saving.set(true);
    this.dialogError.set('');
    this.api
      .get(customer.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({
        next: (current) => {
          const { code, name } = this.form.controls;
          if (name.value.trim() === customer.name) name.setValue(current.name);
          code.setValue(current.code);
          this.dialog.set({ kind: 'edit', customer: current });
          this.refreshRequired.set(false);
          this.dialogNotice.set('Mã đã được khóa. Kiểm tra lại tên khách hàng trước khi lưu.');
          this.nameInput()?.nativeElement.focus();
        },
        error: () =>
          this.dialogError.set(
            'Không tải lại được mã hiện tại. Hãy thử tải lại mã hoặc mở lại biểu mẫu.',
          ),
      });
  }
}
