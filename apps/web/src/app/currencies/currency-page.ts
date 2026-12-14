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
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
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
import { Currency, CurrencyApi, CurrencyFilter } from './currency-api';

type CurrencyDialog =
  { kind: 'edit'; currency?: Currency } | { kind: 'disable'; currency: Currency };

@Component({
  selector: 'mesp-currency-page',
  imports: [
    ReactiveFormsModule,
    ButtonModule,
    DialogModule,
    InputTextModule,
    MessageModule,
    SelectModule,
    TableModule,
    TagModule,
    Ban,
    Check,
    Pencil,
  ],
  templateUrl: './currency-page.html',
  styleUrl: './currency-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CurrencyPage {
  private readonly api = inject(CurrencyApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly document = inject(DOCUMENT);
  private readonly addButton = viewChild.required<ElementRef<HTMLButtonElement>>('addButton');
  private readonly loads = new Subject<number>();
  private opener?: HTMLButtonElement;

  protected readonly trackCurrency = (_: number, currency: Currency) => currency.id;
  protected readonly search = new FormControl('', { nonNullable: true });
  protected readonly activeFilter = new FormControl<CurrencyFilter>('', { nonNullable: true });
  protected readonly statusOptions: { label: string; value: CurrencyFilter }[] = [
    { label: 'Tất cả', value: '' },
    { label: 'Hoạt động', value: 'true' },
    { label: 'Ngừng sử dụng', value: 'false' },
  ];
  protected readonly rows = signal<Currency[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadError = signal(false);
  protected readonly pageError = signal('');
  protected readonly dialog = signal<CurrencyDialog>({ kind: 'edit' });
  protected readonly visible = signal(false);
  protected readonly saving = signal(false);
  protected readonly codeError = signal('');
  protected readonly dialogNotice = signal('');
  protected readonly dialogError = signal('');
  protected readonly form = new FormGroup({
    code: new FormControl('', {
      nonNullable: true,
      validators: (control) =>
        /^[A-Z]{3}$/.test(String(control.value).trim().toUpperCase()) ? null : { code: true },
    }),
    name: new FormControl('', {
      nonNullable: true,
      validators: (control) => (String(control.value).trim() ? null : { required: true }),
    }),
    decimalPlaces: new FormControl<number | null>(2, [
      Validators.required,
      Validators.min(0),
      Validators.max(6),
      (control) => (Number.isInteger(control.value) ? null : { integer: true }),
    ]),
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
        this.rows.set(rows);
        this.loading.set(false);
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
    this.search.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.loads.next(250));
    this.activeFilter.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.reload());
    this.form.controls.code.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.codeError.set(''));
  }

  protected reload() {
    this.loads.next(0);
  }

  protected startEdit(opener: HTMLButtonElement, currency?: Currency) {
    if (this.saving()) return;
    const code = this.form.controls.code;
    code.enable();
    this.form.reset({
      code: currency?.code ?? '',
      name: currency?.name ?? '',
      decimalPlaces: currency?.decimalPlaces ?? 2,
    });
    if (currency?.codeLocked) code.disable();
    this.openDialog({ kind: 'edit', currency }, opener);
  }

  protected changeStatus(currency: Currency, opener: HTMLButtonElement) {
    if (this.saving()) return;
    if (currency.isActive) {
      this.openDialog({ kind: 'disable', currency }, opener);
    } else {
      this.saveStatus(currency, true);
    }
  }

  protected submit() {
    if (this.saving()) return;
    const dialog = this.dialog();
    if (dialog.kind === 'disable') {
      this.saveStatus(dialog.currency, false);
      return;
    }

    const { code, name, decimalPlaces } = this.form.getRawValue();
    this.form.markAllAsTouched();
    if (this.form.invalid || decimalPlaces === null || this.codeError()) return;

    this.saving.set(true);
    this.dialogError.set('');
    const input = { name: name.trim(), decimalPlaces };
    const currency = dialog.currency;
    const normalizedCode = code.trim().toUpperCase();
    const request = currency
      ? this.api.update(
          currency.id,
          this.form.controls.code.enabled && normalizedCode !== currency.code
            ? { ...input, code: normalizedCode }
            : input,
        )
      : this.api.create({ ...input, code: normalizedCode });

    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.saving.set(false);
        this.finishSave();
      },
      error: (error: unknown) => this.handleSaveError(error, currency),
    });
  }

  protected close() {
    if (!this.saving()) this.visible.set(false);
  }

  protected restoreFocus() {
    const button = this.opener?.isConnected ? this.opener : this.addButton().nativeElement;
    button.focus();
  }

  private openDialog(dialog: CurrencyDialog, opener: HTMLButtonElement) {
    this.opener = opener;
    this.pageError.set('');
    this.dialogError.set('');
    this.dialogNotice.set('');
    this.codeError.set('');
    this.dialog.set(dialog);
    this.visible.set(true);
  }

  private saveStatus(currency: Currency, isActive: boolean) {
    this.saving.set(true);
    this.dialogError.set('');
    this.pageError.set('');
    this.api
      .update(currency.id, { isActive })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({
        next: () => this.finishSave(),
        error: () => {
          const error = this.visible() ? this.dialogError : this.pageError;
          error.set('Không cập nhật được trạng thái. Vui lòng thử lại.');
        },
      });
  }

  private finishSave() {
    this.visible.set(false);
    this.reload();
  }

  private handleSaveError(error: unknown, currency?: Currency) {
    const response = error instanceof HttpErrorResponse ? error.error : undefined;
    switch (response?.code) {
      case 'CURRENCY_CODE_EXISTS':
        this.codeError.set('Mã tiền tệ đã tồn tại.');
        break;
      case 'CURRENCY_INVALID_INPUT':
        if (response.issues?.some((issue: { path?: unknown[] }) => issue.path?.[0] === 'code')) {
          this.codeError.set('Mã phải thuộc danh sách ISO 4217.');
        } else {
          this.dialogError.set('Dữ liệu không hợp lệ. Kiểm tra lại các trường.');
        }
        break;
      case 'CURRENCY_CODE_LOCKED':
        if (currency) {
          this.reloadLockedCurrency(currency);
          return;
        }
        break;
      default:
        this.dialogError.set('Không lưu được tiền tệ. Vui lòng thử lại.');
    }
    this.saving.set(false);
  }

  private reloadLockedCurrency(currency: Currency) {
    // Drop the rejected code immediately so a failed refresh cannot submit it again.
    this.form.controls.code.setValue(currency.code);
    this.form.controls.code.disable();
    this.dialogNotice.set('Tiền tệ đã được sử dụng. Tên và số lẻ đang nhập được giữ lại.');
    this.api
      .get(currency.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({
        next: (current) => this.form.controls.code.setValue(current.code),
        error: () =>
          this.dialogError.set(
            'Không tải lại được mã hiện tại. Vui lòng thử lưu lại hoặc mở lại biểu mẫu.',
          ),
      });
  }
}
