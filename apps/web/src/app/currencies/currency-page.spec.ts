import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { providePrimeNG } from 'primeng/config';
import { Currency } from './currency-api';
import { CurrencyPage } from './currency-page';

const url = '/api/currencies';
const eur: Currency = {
  id: 'b7a4520b-342e-48fb-9de2-9c712833b951',
  code: 'EUR',
  name: 'Euro',
  decimalPlaces: 2,
  isActive: true,
  codeLocked: false,
};

describe('CurrencyPage', () => {
  let fixture: ComponentFixture<CurrencyPage>;
  let http: HttpTestingController;
  let view: HTMLElement;

  beforeEach(() => {
    vi.stubGlobal('matchMedia', (media: string) => ({ matches: false, media }));
    TestBed.configureTestingModule({
      imports: [CurrencyPage],
      providers: [provideHttpClient(), provideHttpClientTesting(), providePrimeNG()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(CurrencyPage);
    view = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    http.verify();
  });

  function button(label: string) {
    const match = Array.from(view.querySelectorAll<HTMLButtonElement>('button')).find(
      (candidate) =>
        candidate.getAttribute('aria-label') === label || candidate.textContent?.trim() === label,
    );
    expect(match, label).toBeDefined();
    return match!;
  }

  function input(id: string) {
    const match = view.querySelector<HTMLInputElement>('#' + id);
    expect(match, id).not.toBeNull();
    return match!;
  }

  function change(element: HTMLInputElement, value: string) {
    element.value = value;
    element.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
  }

  function open(label: string) {
    button(label).click();
    fixture.detectChanges();
  }

  it('shows network failure and retries the GET', () => {
    http.expectOne(url).error(new ProgressEvent('error'));
    fixture.detectChanges();
    expect(view.textContent).toContain('Không tải được danh mục tiền tệ.');
    open('Thử lại');
    http.expectOne(url).flush([]);
    fixture.detectChanges();
    expect(view.textContent).toContain('Không tìm thấy tiền tệ.');
  });

  it('cancels outstanding results when the status filter changes', () => {
    const outstanding = http.expectOne(url);
    const select = view.querySelector<HTMLElement>('[role="combobox"]')!;
    select.click();
    fixture.detectChanges();
    const inactive = Array.from(view.querySelectorAll<HTMLElement>('[role="option"]')).find(
      (option) => option.textContent?.trim() === 'Ngừng sử dụng',
    );
    expect(inactive).toBeDefined();
    inactive!.click();
    fixture.detectChanges();
    expect(outstanding.cancelled).toBe(true);
    http.expectOne(url + '?active=false').flush([{ ...eur, isActive: false }]);
    fixture.detectChanges();
    const badge = view.querySelector('p-tag.p-tag-secondary');
    expect(badge?.textContent?.trim()).toBe('Ngừng sử dụng');
    expect(
      badge?.querySelector('.glr-badge__dot:not(.is-active)[aria-hidden="true"]'),
    ).not.toBeNull();
    const activate = button('Kích hoạt EUR');
    expect(activate.title).toBe('Kích hoạt EUR');
    expect(activate.textContent?.trim()).toBe('');
    expect(activate.querySelector('svg[data-p-icon="check"][aria-hidden="true"]')).not.toBeNull();
    open('Kích hoạt EUR');
    const patch = http.expectOne(url + '/' + eur.id);
    expect(patch.request.method).toBe('PATCH');
    expect(patch.request.body).toEqual({ isActive: true });
    patch.flush(eur);
    http.expectOne(url + '?active=false').flush([]);
    fixture.detectChanges();
    expect(view.textContent).toContain('Không tìm thấy tiền tệ.');
  });

  it('normalizes a new code and displays a duplicate error without closing the dialog', () => {
    http.expectOne(url).flush([]);
    fixture.detectChanges();
    open('Thêm tiền tệ');
    change(input('currency-code'), ' eur ');
    change(input('currency-name'), ' Euro ');
    open('Lưu');
    const create = http.expectOne(url);
    expect(create.request.method).toBe('POST');
    expect(create.request.body).toEqual({ code: 'EUR', name: 'Euro', decimalPlaces: 2 });
    create.flush({ code: 'CURRENCY_CODE_EXISTS' }, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();
    expect(view.textContent).toContain('Mã tiền tệ đã tồn tại.');
    expect(input('currency-name').value).toBe(' Euro ');
    open('Hủy');
    http.expectNone(url);
  });

  it('omits unchanged codes from edits', () => {
    http.expectOne(url).flush([eur]);
    fixture.detectChanges();
    const badge = view.querySelector('p-tag.p-tag-success');
    expect(badge?.textContent?.trim()).toBe('Hoạt động');
    expect(badge?.querySelector('.glr-badge__dot.is-active[aria-hidden="true"]')).not.toBeNull();
    const edit = button('Sửa EUR');
    expect(edit.title).toBe('Sửa EUR');
    expect(edit.querySelector('svg[data-p-icon="pencil"][aria-hidden="true"]')).not.toBeNull();
    expect(
      button('Ngừng sử dụng EUR').querySelector('svg[data-p-icon="ban"][aria-hidden="true"]'),
    ).not.toBeNull();
    open('Sửa EUR');
    change(input('currency-name'), 'Euro mới');
    open('Lưu');
    const patch = http.expectOne(url + '/' + eur.id);
    expect(patch.request.body).toEqual({ name: 'Euro mới', decimalPlaces: 2 });
    patch.flush({ ...eur, name: 'Euro mới' });
    http.expectOne(url).flush([{ ...eur, name: 'Euro mới' }]);
  });

  it('keeps edited fields after a code-lock conflict and omits the locked code on retry', () => {
    http.expectOne(url).flush([eur]);
    fixture.detectChanges();
    open('Sửa EUR');
    change(input('currency-code'), 'gbp');
    change(input('currency-name'), 'Tên đang nhập');
    change(input('currency-decimal'), '6');
    open('Lưu');
    const patch = http.expectOne(url + '/' + eur.id);
    expect(patch.request.body).toEqual({ code: 'GBP', name: 'Tên đang nhập', decimalPlaces: 6 });
    patch.flush({ code: 'CURRENCY_CODE_LOCKED' }, { status: 409, statusText: 'Conflict' });
    const read = http.expectOne(url + '/' + eur.id);
    expect(read.request.method).toBe('GET');
    read.flush({ ...eur, codeLocked: true });
    fixture.detectChanges();
    expect(input('currency-code').disabled).toBe(true);
    expect(input('currency-name').value).toBe('Tên đang nhập');
    expect(input('currency-decimal').value).toBe('6');
    open('Lưu');
    const retry = http.expectOne(url + '/' + eur.id);
    expect(retry.request.body).toEqual({ name: 'Tên đang nhập', decimalPlaces: 6 });
    retry.flush({ ...eur, codeLocked: true });
    http.expectOne(url).flush([eur]);
  });
});
