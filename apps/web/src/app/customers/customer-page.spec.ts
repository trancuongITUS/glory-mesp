import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { providePrimeNG } from 'primeng/config';
import { Customer } from './customer-api';
import { CustomerPage } from './customer-page';

const url = '/api/customers';
const customer: Customer = {
  id: 'b7a4520b-342e-48fb-9de2-9c712833b951',
  code: 'KH001',
  name: 'Đại Lý Hà Nội',
  isActive: true,
  codeLocked: false,
};

describe('CustomerPage', () => {
  let fixture: ComponentFixture<CustomerPage>;
  let http: HttpTestingController;
  let view: HTMLElement;

  beforeEach(() => {
    vi.stubGlobal('matchMedia', (media: string) => ({ matches: false, media }));
    TestBed.configureTestingModule({
      imports: [CustomerPage],
      providers: [provideHttpClient(), provideHttpClientTesting(), providePrimeNG()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(CustomerPage);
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

  it('shows the second page and starts at the first page after filtering', async () => {
    const customers = Array.from({ length: 15 }, (_, index) => ({
      ...customer,
      id: String(index + 1),
      code: 'DEMO-' + String(index + 1).padStart(2, '0'),
    }));
    http.expectOne(url).flush(customers);
    fixture.detectChanges();
    expect(view.querySelectorAll('tbody tr')).toHaveLength(10);
    open('Next Page');
    expect(view.querySelectorAll('tbody tr')).toHaveLength(5);
    expect(view.querySelector('tbody tr')?.textContent).toContain('DEMO-11');

    change(input('customer-search'), 'DEMO-01');
    await vi.waitFor(() => {
      http.expectOne((request) => request.params.get('q') === 'DEMO-01').flush([customers[0]]);
    });
    fixture.detectChanges();
    expect(view.querySelectorAll('tbody tr')).toHaveLength(1);
    expect(view.querySelector('tbody tr')?.textContent).toContain('DEMO-01');
  });

  it('opens an inactive customer’s Drawer and returns focus without resetting the second page', () => {
    const customers = Array.from({ length: 11 }, (_, index) => ({
      ...customer,
      id: String(index + 1),
      code: 'PAGE-' + (index + 1),
      isActive: false,
    }));
    http.expectOne(url).flush(customers);
    fixture.detectChanges();
    open('Next Page');
    const opener = button('Địa chỉ giao của PAGE-11');
    expect(opener.querySelector('svg[data-p-icon="address-book"][aria-hidden="true"]')).not.toBeNull();
    expect(opener.textContent?.trim()).toBe('');
    opener.click();
    http.expectOne(url + '/11').flush(customers[10]);
    http.expectOne(url + '/11/delivery-addresses').flush([]);
    fixture.detectChanges();
    expect(view.textContent).toContain('Chỉ có thể tra cứu địa chỉ.');
    open('Đóng');
    expect(document.activeElement).toBe(opener);
    expect(view.querySelectorAll('tbody tr')).toHaveLength(1);
    expect(view.querySelector('tbody tr')?.textContent).toContain('PAGE-11');
    http.expectNone(url);
  });

  it('shows network failure and retries the GET', () => {
    http.expectOne(url).error(new ProgressEvent('error'));
    fixture.detectChanges();
    expect(view.textContent).toContain('Không tải được danh mục khách hàng.');
    open('Thử lại');
    expect(document.activeElement).toBe(input('customer-search'));
    http.expectOne(url).flush([]);
    fixture.detectChanges();
    expect(view.textContent).toContain('Chưa có khách hàng.');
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
    http.expectOne(url + '?active=false').flush([{ ...customer, isActive: false }]);
    fixture.detectChanges();
    const badge = view.querySelector('p-tag.p-tag-secondary');
    expect(badge?.textContent?.trim()).toBe('Ngừng sử dụng');
    expect(
      badge?.querySelector('.glr-badge__dot:not(.is-active)[aria-hidden="true"]'),
    ).not.toBeNull();
    const activate = button('Kích hoạt KH001');
    expect(activate.title).toBe('Kích hoạt KH001');
    expect(activate.textContent?.trim()).toBe('');
    expect(activate.querySelector('svg[data-p-icon="check"][aria-hidden="true"]')).not.toBeNull();
    open('Kích hoạt KH001');
    const patch = http.expectOne(url + '/' + customer.id);
    expect(patch.request.method).toBe('PATCH');
    expect(patch.request.body).toEqual({ isActive: true });
    patch.flush(customer);
    http.expectOne(url + '?active=false').flush([]);
    fixture.detectChanges();
    expect(view.textContent).toContain('Không tìm thấy khách hàng.');
    expect(view.textContent).toContain('Hồ sơ không hiển thị với bộ lọc hiện tại.');
  });

  it('normalizes a new code and displays a duplicate error without closing the dialog', () => {
    http.expectOne(url).flush([]);
    fixture.detectChanges();
    open('Thêm khách hàng');
    change(input('customer-code'), ' kh001 ');
    change(input('customer-name'), ' Đại Lý Hà Nội ');
    open('Lưu');
    const create = http.expectOne(url);
    expect(create.request.method).toBe('POST');
    expect(create.request.body).toEqual({ code: 'KH001', name: 'Đại Lý Hà Nội' });
    create.flush({ code: 'CUSTOMER_CODE_EXISTS' }, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();
    expect(view.textContent).toContain('Mã khách hàng đã tồn tại.');
    expect(input('customer-name').value).toBe(' Đại Lý Hà Nội ');
    open('Hủy');
    http.expectNone(url);
  });

  it('omits unchanged codes from edits', () => {
    http.expectOne(url).flush([customer]);
    fixture.detectChanges();
    const badge = view.querySelector('p-tag.p-tag-success');
    expect(badge?.textContent?.trim()).toBe('Hoạt động');
    expect(badge?.querySelector('.glr-badge__dot.is-active[aria-hidden="true"]')).not.toBeNull();
    const edit = button('Sửa KH001');
    expect(edit.title).toBe('Sửa KH001');
    expect(edit.querySelector('svg[data-p-icon="pencil"][aria-hidden="true"]')).not.toBeNull();
    expect(
      button('Ngừng sử dụng KH001').querySelector('svg[data-p-icon="ban"][aria-hidden="true"]'),
    ).not.toBeNull();
    open('Sửa KH001');
    change(input('customer-name'), 'Đại Lý Hà Nội mới');
    open('Lưu');
    const patch = http.expectOne(url + '/' + customer.id);
    expect(patch.request.body).toEqual({ name: 'Đại Lý Hà Nội mới' });
    patch.flush({ ...customer, name: 'Đại Lý Hà Nội mới' });
    http.expectOne(url).flush([{ ...customer, name: 'Đại Lý Hà Nội mới' }]);
  });

  it('keeps edited fields after a code-lock conflict and omits the locked code on retry', () => {
    http.expectOne(url).flush([customer]);
    fixture.detectChanges();
    open('Sửa KH001');
    change(input('customer-code'), 'kh002');
    change(input('customer-name'), 'Tên đang nhập');
    open('Lưu');
    const patch = http.expectOne(url + '/' + customer.id);
    expect(patch.request.body).toEqual({ code: 'KH002', name: 'Tên đang nhập' });
    patch.flush({ code: 'CUSTOMER_CODE_LOCKED' }, { status: 409, statusText: 'Conflict' });
    const read = http.expectOne(url + '/' + customer.id);
    expect(read.request.method).toBe('GET');
    read.flush({ ...customer, codeLocked: true });
    fixture.detectChanges();
    expect(input('customer-code').disabled).toBe(true);
    expect(input('customer-name').value).toBe('Tên đang nhập');
    open('Lưu');
    const retry = http.expectOne(url + '/' + customer.id);
    expect(retry.request.body).toEqual({ name: 'Tên đang nhập' });
    retry.flush({ ...customer, codeLocked: true });
    http.expectOne(url).flush([customer]);
  });

  it('cancels the old search even before the debounced request starts', async () => {
    const first = http.expectOne(url);
    const search = input('customer-search');
    change(search, 'a');
    expect(first.cancelled).toBe(true);
    change(search, '  Đại Lý  ');
    http.expectNone((request) => request.params.get('q') === 'a');
    await vi.waitFor(() => {
      const result = http.expectOne((request) => request.params.get('q') === 'Đại Lý');
      result.flush([customer]);
    });
    fixture.detectChanges();
    expect(view.textContent).toContain(customer.name);
  });

  it('rejects blanks and accepts a second code with the same name', () => {
    http.expectOne(url).flush([customer]);
    fixture.detectChanges();
    open('Thêm khách hàng');
    change(input('customer-code'), '   ');
    open('Lưu');
    expect(view.textContent).toContain('Nhập mã khách hàng.');
    expect(view.textContent).toContain('Nhập tên khách hàng.');
    http.expectNone(url);

    change(input('customer-code'), 'kh002');
    change(input('customer-name'), customer.name);
    open('Lưu');
    const create = http.expectOne(url);
    expect(create.request.body).toEqual({ code: 'KH002', name: customer.name });
    open('Đang lưu…');
    http.expectNone(url);
    create.flush({ ...customer, id: 'new-id', code: 'KH002' });
    http.expectOne(url).flush([customer, { ...customer, id: 'new-id', code: 'KH002' }]);
  });

  it('cancels deactivation locally and saves status only after confirmation', () => {
    http.expectOne(url).flush([customer]);
    fixture.detectChanges();
    open('Ngừng sử dụng KH001');
    open('Hủy');
    http.expectNone(url + '/' + customer.id);
    open('Ngừng sử dụng KH001');
    open('Ngừng sử dụng');
    const update = http.expectOne(url + '/' + customer.id);
    expect(update.request.body).toEqual({ isActive: false });
    update.flush({ ...customer, isActive: false });
    http.expectOne(url).flush([{ ...customer, isActive: false }]);
  });

  it.each([
    [400, { code: 'CUSTOMER_INVALID_INPUT' }, 'Dữ liệu không hợp lệ.'],
    [404, {}, 'Không còn tìm thấy hồ sơ khách hàng.'],
  ])('shows HTTP %s feedback and keeps the edit in the dialog', (status, body, message) => {
    http.expectOne(url).flush([{ ...customer, codeLocked: true }]);
    fixture.detectChanges();
    open('Sửa KH001');
    expect(input('customer-code').disabled).toBe(true);
    change(input('customer-name'), 'Bản nháp');
    open('Lưu');
    const update = http.expectOne(url + '/' + customer.id);
    expect(update.request.body).toEqual({ name: 'Bản nháp' });
    update.flush(body, { status, statusText: 'Error' });
    fixture.detectChanges();
    expect(view.textContent).toContain(message);
    expect(input('customer-name').value).toBe('Bản nháp');
  });
});
