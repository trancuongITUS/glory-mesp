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
import { type AbstractControl, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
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
import {
  catchError,
  finalize,
  type Observable,
  of,
  startWith,
  Subject,
  switchMap,
  timer,
} from 'rxjs';
import {
  type UnitOfMeasure,
  UnitOfMeasureApi,
  type UnitOfMeasureFilter,
  type UnitOfMeasureInput,
} from './unit-of-measure-api';

type UnitDialog = { kind: 'edit'; unit?: UnitOfMeasure } | { kind: 'disable'; unit: UnitOfMeasure };

function requiredText(control: AbstractControl<string>) {
  return control.value.trim() ? null : { required: true };
}

@Component({
  selector: 'mesp-unit-of-measure-page',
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
  templateUrl: './unit-of-measure-page.html',
  styleUrl: './unit-of-measure-page.scss',
  host: { '(document:keydown.escape)': 'closeOnEscape($event)' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UnitOfMeasurePage {
  private readonly api = inject(UnitOfMeasureApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly document = inject(DOCUMENT);
  private readonly addButton = viewChild.required<ElementRef<HTMLButtonElement>>('addButton');
  private readonly codeInput = viewChild<ElementRef<HTMLInputElement>>('codeInput');
  private readonly nameInput = viewChild<ElementRef<HTMLInputElement>>('nameInput');
  private readonly loads = new Subject<number>();
  private opener?: HTMLButtonElement;

  protected readonly search = new FormControl('', { nonNullable: true });
  protected readonly activeFilter = new FormControl<UnitOfMeasureFilter>('', { nonNullable: true });
  protected readonly statusOptions = [
    { label: 'Tất cả', value: '' },
    { label: 'Hoạt động', value: 'true' },
    { label: 'Ngừng sử dụng', value: 'false' },
  ];
  protected readonly rows = signal<UnitOfMeasure[]>([]);
  protected readonly trackUnit = (_: number, unit: UnitOfMeasure) => unit.id;
  protected readonly loading = signal(true);
  protected readonly loadError = signal(false);
  protected readonly pageError = signal('');
  protected readonly dialog = signal<UnitDialog>({ kind: 'edit' });
  protected readonly visible = signal(false);
  protected readonly saving = signal(false);
  protected readonly codeError = signal('');
  protected readonly nameError = signal('');
  protected readonly dialogNotice = signal('');
  protected readonly dialogError = signal('');
  protected readonly refreshRequired = signal(false);
  protected readonly form = new FormGroup({
    code: new FormControl('', { nonNullable: true, validators: requiredText }),
    name: new FormControl('', { nonNullable: true, validators: requiredText }),
    isActive: new FormControl(true, { nonNullable: true }),
  });

  constructor() {
    this.loads
      .pipe(
        startWith(0),
        switchMap((delay) => {
          this.loading.set(true);
          this.loadError.set(false);
          const request = this.api.list(this.search.value.trim(), this.activeFilter.value);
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
    this.activeFilter.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.loads.next(0));
    this.form.controls.code.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.codeError.set(''));
    this.form.controls.name.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.nameError.set(''));
  }

  protected retry(searchInput: HTMLInputElement) {
    searchInput.focus();
    this.loads.next(0);
  }

  protected startEdit(opener: HTMLButtonElement, unit?: UnitOfMeasure) {
    if (this.saving() || unit?.isBuiltIn) return;
    const code = this.form.controls.code;
    code.enable();
    this.form.reset({
      code: unit?.code ?? '',
      name: unit?.name ?? '',
      isActive: unit?.isActive ?? true,
    });
    if (unit?.codeLocked) code.disable();
    this.openDialog({ kind: 'edit', unit }, opener);
  }

  protected changeStatus(unit: UnitOfMeasure, opener: HTMLButtonElement) {
    if (this.saving() || unit.isBuiltIn) return;
    if (unit.isActive) {
      this.openDialog({ kind: 'disable', unit }, opener);
    } else {
      this.save(this.api.update(unit.id, { isActive: true }));
    }
  }

  protected normalizeCode() {
    const code = this.form.controls.code;
    if (code.enabled) {
      const normalized = code.value.trim().toUpperCase();
      if (normalized !== code.value) code.setValue(normalized);
    }
  }

  protected submit() {
    if (this.saving() || this.refreshRequired()) return;
    const dialog = this.dialog();
    if (dialog.kind === 'disable') {
      this.save(this.api.update(dialog.unit.id, { isActive: false }));
      return;
    }

    const { unit } = dialog;
    this.normalizeCode();
    this.form.markAllAsTouched();
    const controls = this.form.controls;
    if (this.form.invalid || this.codeError() || this.nameError()) {
      const field = controls.code.invalid || this.codeError() ? this.codeInput : this.nameInput;
      field()?.nativeElement.focus();
      return;
    }

    const { code, name: rawName, isActive } = this.form.getRawValue();
    const name = rawName.trim();
    if (!unit) {
      this.save(this.api.create({ code, name, isActive }));
      return;
    }

    const changes: Partial<UnitOfMeasureInput> = {};
    if (controls.code.enabled && code !== unit.code) changes.code = code;
    if (name !== unit.name) changes.name = name;
    if (Object.keys(changes).length === 0) {
      this.close();
      return;
    }
    this.save(this.api.update(unit.id, changes), unit);
  }

  protected close() {
    if (!this.saving()) this.visible.set(false);
  }

  protected closeOnEscape(event: Event) {
    if (this.visible()) {
      event.preventDefault();
      this.close();
    }
  }

  protected restoreFocus() {
    const button = this.opener?.isConnected ? this.opener : this.addButton().nativeElement;
    button.focus();
  }

  protected refreshLockedUnit() {
    const { unit } = this.dialog();
    if (!unit || this.saving()) return;
    this.saving.set(true);
    this.dialogError.set('');
    this.api
      .get(unit.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({
        next: (current) => {
          const { code, name } = this.form.controls;
          if (name.value.trim() === unit.name) name.setValue(current.name);
          code.setValue(current.code);
          this.dialog.set({ kind: 'edit', unit: current });
          this.refreshRequired.set(false);
          this.dialogNotice.set('Mã đã được khóa. Kiểm tra lại tên đơn vị tính trước khi lưu.');
          this.nameInput()?.nativeElement.focus();
        },
        error: () => this.dialogError.set('Không tải lại được mã hiện tại. Vui lòng thử lại.'),
      });
  }

  private openDialog(dialog: UnitDialog, opener: HTMLButtonElement) {
    this.opener = opener;
    this.pageError.set('');
    this.dialogError.set('');
    this.dialogNotice.set('');
    this.codeError.set('');
    this.nameError.set('');
    this.refreshRequired.set(false);
    this.dialog.set(dialog);
    this.visible.set(true);
  }

  private save(request: Observable<UnitOfMeasure>, editing?: UnitOfMeasure) {
    const feedback = this.visible() ? this.dialogError : this.pageError;
    feedback.set('');
    this.saving.set(true);
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.saving.set(false);
        this.visible.set(false);
        this.loads.next(0);
      },
      error: (error: unknown) => {
        this.saving.set(false);
        const response = error instanceof HttpErrorResponse ? error : undefined;
        const body = response?.error as { code?: string; issues?: { path: string[] }[] } | null;
        if (response?.status === 403) {
          feedback.set('Bạn chưa có quyền ghi danh mục đơn vị tính.');
        } else if (body?.code === 'UOM_CODE_EXISTS') {
          this.codeError.set('Mã đơn vị tính đã tồn tại.');
          this.codeInput()?.nativeElement.focus();
        } else if (body?.code === 'UOM_CODE_LOCKED' && editing) {
          this.form.controls.code.setValue(editing.code);
          this.form.controls.code.disable();
          this.refreshRequired.set(true);
          this.refreshLockedUnit();
        } else if (body?.code === 'UOM_INVALID_INPUT') {
          const fields = body.issues?.map(({ path }) => path[0]) ?? [];
          if (fields.includes('code')) this.codeError.set('Mã không hợp lệ hoặc quá dài.');
          if (fields.includes('name')) this.nameError.set('Tên đơn vị tính không hợp lệ.');
          if (!this.codeError() && !this.nameError())
            feedback.set('Dữ liệu đơn vị tính không hợp lệ.');
        } else {
          feedback.set('Không lưu được đơn vị tính. Vui lòng thử lại.');
        }
      },
    });
  }
}
