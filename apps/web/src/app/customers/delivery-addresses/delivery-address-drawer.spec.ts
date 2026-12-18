import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { providePrimeNG } from 'primeng/config';
import { Customer } from '../customer-api';
import { DeliveryAddress } from './delivery-address-api';
import { DeliveryAddressDrawer } from './delivery-address-drawer';

const a: Customer = { id: 'a', code: 'KH-A', name: 'Khách A', isActive: true, codeLocked: false };
const b: Customer = { ...a, id: 'b', code: 'KH-B', name: 'Khách B' };
const profile = (customer: Customer) => `/api/customers/${customer.id}`;
const list = (customer: Customer) => profile(customer) + '/delivery-addresses';
const point: DeliveryAddress = {
  id: 'one',
  customerId: a.id,
  address: 'Kho Hà Nội',
  recipientName: 'An',
  contactInfo: 'Máy lẻ 2 / lễ tân',
  isActive: true,
};

const editAction = 'Sửa địa chỉ 1 · ' + point.address;
const disableAction = 'Ngừng sử dụng địa chỉ 1 · ' + point.address;
const activateAction = 'Kích hoạt địa chỉ 1 · ' + point.address;

describe('DeliveryAddressDrawer', () => {
  let fixture: ComponentFixture<DeliveryAddressDrawer>;
  let http: HttpTestingController;
  let view: HTMLElement;
  let opener: HTMLButtonElement;

  beforeEach(() => {
    vi.stubGlobal('matchMedia', (media: string) => ({ matches: false, media }));
    TestBed.configureTestingModule({
      imports: [DeliveryAddressDrawer],
      providers: [provideHttpClient(), provideHttpClientTesting(), providePrimeNG()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(DeliveryAddressDrawer);
    view = fixture.nativeElement;
    opener = document.createElement('button');
    document.body.append(opener);
    fixture.detectChanges();
  });

  afterEach(() => {
    opener.remove();
    vi.unstubAllGlobals();
    http.verify();
  });

  function open(customer = a) {
    fixture.componentInstance.open(customer, opener);
    fixture.detectChanges();
  }

  function button(label: string) {
    return [...view.querySelectorAll<HTMLButtonElement>('button')].find(
      (element) =>
        element.textContent?.trim() === label || element.getAttribute('aria-label') === label,
    );
  }

  function click(label: string) {
    const target = button(label);
    expect(target, label).toBeDefined();
    target!.click();
    fixture.detectChanges();
  }

  function change(id: string, value: string, event = 'input') {
    const field = view.querySelector<HTMLInputElement>('#' + id)!;
    field.value = value;
    field.dispatchEvent(new Event(event, { bubbles: true }));
    fixture.detectChanges();
  }

  function ready(points: DeliveryAddress[] = [point]) {
    open();
    http.expectOne(profile(a)).flush(a);
    http.expectOne(list(a)).flush(points);
    fixture.detectChanges();
  }

  it('keeps duplicates, waits for the live customer status, and combines the literal search and status', () => {
    open();
    http.expectOne(list(a)).flush([point, { ...point, id: 'two', isActive: false }]);
    fixture.detectChanges();
    expect(view.querySelectorAll('.points li')).toHaveLength(2);
    expect(button('Thêm địa chỉ')).toBeUndefined();
    http.expectOne(profile(a)).flush({ ...a, isActive: false });
    fixture.detectChanges();
    expect(view.textContent).toContain('Chỉ có thể tra cứu địa chỉ.');
    expect(button(editAction)).toBeUndefined();
    change('delivery-search', '  Hà Nội %_  ');
    change('delivery-status', 'false', 'change');
    const request = http.expectOne((req) => req.url === list(a));
    expect(request.request.params.get('q')).toBe('Hà Nội %_');
    expect(request.request.params.get('active')).toBe('false');
    request.flush([]);
    fixture.detectChanges();
    expect(view.textContent).toContain('Không tìm thấy địa chỉ phù hợp.');
  });

  it('keeps filters outside the address list and groups the row icons beside the address', () => {
    ready();
    const listRegion = view.querySelector('.address-list')!;
    expect(listRegion.querySelector('.points')).not.toBeNull();
    expect(listRegion.querySelector('#delivery-search')).toBeNull();

    const heading = listRegion.querySelector('.point-heading')!;
    expect(heading.querySelector('strong')?.textContent?.trim()).toBe(point.address);
    const edit = button(editAction)!;
    const disable = button(disableAction)!;
    expect(heading.contains(edit) && heading.contains(disable)).toBe(true);
    expect(edit.querySelector('svg[data-p-icon="pencil"][aria-hidden="true"]')).not.toBeNull();
    expect(disable.querySelector('svg[data-p-icon="ban"][aria-hidden="true"]')).not.toBeNull();
    click(disableAction);
    expect(view.textContent).toContain('Ngừng sử dụng địa chỉ?');
    http.expectNone(list(a) + '/' + point.id);
  });

  it('rejects blank creates, submits free-form contact once and clears optional text on edit', () => {
    ready([]);
    expect(view.textContent).toContain('Chưa có địa chỉ giao hàng.');
    click('Thêm địa chỉ');
    change('delivery-address', ' \t ');
    click('Lưu');
    expect(view.textContent).toContain('Nhập địa chỉ giao hàng.');
    http.expectNone(list(a));
    change('delivery-address', '  Kho Hà Nội  ');
    change('delivery-recipient', ' An ');
    change('delivery-contact', ' Máy lẻ 2 / lễ tân ');
    click('Lưu');
    const create = http.expectOne({ url: list(a), method: 'POST' });
    expect(create.request.body).toEqual({
      address: point.address,
      recipientName: 'An',
      contactInfo: 'Máy lẻ 2 / lễ tân',
      isActive: true,
    });
    click('Đang lưu…');
    click('Đóng');
    http.expectNone(list(a));
    create.flush(point);
    http.expectOne(list(a)).flush([point]);
    fixture.detectChanges();
    click(editAction);
    change('delivery-recipient', '');
    change('delivery-contact', ' ');
    click('Lưu');
    const patch = http.expectOne({ url: list(a) + '/' + point.id, method: 'PATCH' });
    expect(patch.request.body).toEqual({ recipientName: null, contactInfo: null });
    patch.flush({ ...point, recipientName: null, contactInfo: null });
    http.expectOne(list(a)).flush([]);
  });

  it('confirms deactivation with edited fields and reactivates addresses', () => {
    ready();
    click(editAction);
    change('delivery-address', 'Kho mới');
    view.querySelector<HTMLInputElement>('input[type=checkbox]')!.click();
    fixture.detectChanges();
    click('Lưu');
    http.expectNone(list(a) + '/' + point.id);
    click('Hủy');
    expect(view.querySelector<HTMLTextAreaElement>('#delivery-address')?.value).toBe('Kho mới');
    click('Lưu');
    click('Ngừng sử dụng');
    const patch = http.expectOne({ url: list(a) + '/' + point.id, method: 'PATCH' });
    expect(patch.request.body).toMatchObject({ address: 'Kho mới', isActive: false });
    patch.flush({ ...point, ...patch.request.body });
    http.expectOne(list(a)).flush([{ ...point, isActive: false }]);
    fixture.detectChanges();
    click(activateAction);
    const activate = http.expectOne({ url: list(a) + '/' + point.id, method: 'PATCH' });
    expect(activate.request.body).toEqual({ isActive: true });
    activate.flush(point);
    http.expectOne(list(a)).flush([point]);
  });

  it('cancels old reads when switching customers and on Escape, then restores focus', () => {
    open(a);
    const oldCustomer = http.expectOne(profile(a));
    const oldList = http.expectOne(list(a));
    open(b);
    expect(oldCustomer.cancelled).toBe(true);
    expect(oldList.cancelled).toBe(true);
    http.expectOne(profile(b)).flush(b);
    const pending = http.expectOne(list(b));
    expect(view.textContent).toContain(b.name);
    expect(view.textContent).not.toContain(a.name);
    expect(view.querySelector('[role=dialog]')?.getAttribute('aria-modal')).toBe('true');
    button('Đóng')!.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }),
    );
    fixture.detectChanges();
    expect(pending.cancelled).toBe(true);
    expect(document.activeElement).toBe(opener);
  });

  it('retries reads and refreshes customer and addresses after an inactive write conflict', () => {
    open();
    http.expectOne(profile(a)).flush(a);
    http.expectOne(list(a)).error(new ProgressEvent('error'));
    fixture.detectChanges();
    expect(view.textContent).toContain('Không tải được địa chỉ giao hàng.');
    click('Thử tải địa chỉ');
    http.expectOne(list(a)).flush([point]);
    fixture.detectChanges();
    click(editAction);
    change('delivery-address', 'Kho mới');
    click('Lưu');
    http
      .expectOne(list(a) + '/' + point.id)
      .flush({ code: 'CUSTOMER_INACTIVE' }, { status: 409, statusText: 'Conflict' });
    http.expectOne(profile(a)).flush({ ...a, isActive: false });
    http.expectOne(list(a)).flush([point]);
    fixture.detectChanges();
    expect(view.textContent).toContain('Chỉ có thể tra cứu địa chỉ.');
    expect(view.textContent).not.toContain('Đã lưu địa chỉ');
    expect(button(editAction)).toBeUndefined();
  });

  it.each([403, 404])('refreshes the correct list and shows no success after HTTP %s', (status) => {
    ready();
    click(editAction);
    change('delivery-address', 'Kho mới');
    click('Lưu');
    http.expectOne(list(a) + '/' + point.id).flush({}, { status, statusText: 'Error' });
    if (status === 404) http.expectOne(profile(a)).flush(a);
    const refreshed = http.expectOne(list(a));
    if (status === 403) refreshed.flush({}, { status, statusText: 'Error' });
    else refreshed.flush([]);
    fixture.detectChanges();
    expect(view.textContent).not.toContain('Đã lưu địa chỉ');
    expect(view.textContent).toContain(
      status === 403 ? 'Bạn không có quyền' : 'Không còn tìm thấy khách hàng hoặc địa chỉ',
    );
    expect(view.textContent).not.toContain(point.address);
  });
});
