import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { providePrimeNG } from 'primeng/config';
import type { UnitOfMeasure } from './unit-of-measure-api';
import { UnitOfMeasurePage } from './unit-of-measure-page';

const url = '/api/units-of-measure';
const box: UnitOfMeasure = {
  id: 'b7a4520b-342e-48fb-9de2-9c712833b951',
  code: 'HOP',
  name: 'Hộp giấy',
  isActive: true,
  isBuiltIn: false,
  codeLocked: false,
};
const locked = { ...box, codeLocked: true };
const metres = ['M', 'M2', 'M3'].map((code, index): UnitOfMeasure => ({
  id: `f14a801e-232d-4e15-9000-00000000000${index + 1}`,
  code,
  name: ['Mét', 'Mét vuông', 'Mét khối'][index],
  isActive: true,
  isBuiltIn: true,
  codeLocked: true,
}));

describe('UnitOfMeasurePage', () => {
  let fixture: ComponentFixture<UnitOfMeasurePage>;
  let http: HttpTestingController;
  let view: HTMLElement;

  beforeEach(() => {
    vi.stubGlobal('matchMedia', (media: string) => ({ matches: false, media }));
    TestBed.configureTestingModule({
      imports: [UnitOfMeasurePage],
      providers: [provideHttpClient(), provideHttpClientTesting(), providePrimeNG()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(UnitOfMeasurePage);
    view = fixture.nativeElement;
    fixture.detectChanges();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    http.verify();
  });

  function button(label: string) {
    const match = [...view.querySelectorAll<HTMLButtonElement>('button')].find(
      (element) =>
        element.getAttribute('aria-label') === label || element.textContent?.trim() === label,
    );
    expect(match, label).toBeDefined();
    return match!;
  }

  function click(label: string) {
    button(label).click();
    fixture.detectChanges();
  }

  function input(id: string) {
    return view.querySelector<HTMLInputElement>('#' + id)!;
  }

  function change(id: string, value: string) {
    const element = input(id);
    element.value = value;
    element.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
  }

  function initial(rows: UnitOfMeasure[]) {
    http.expectOne({ method: 'GET', url }).flush(rows);
    fixture.detectChanges();
  }

  function filter(label: string) {
    view.querySelector<HTMLElement>('[role="combobox"]')!.click();
    fixture.detectChanges();
    [...view.querySelectorAll<HTMLElement>('[role="option"]')]
      .find((option) => option.textContent?.trim() === label)!
      .click();
    fixture.detectChanges();
  }

  it('ignores outstanding searches and shows M, M2 and M3 as separate read-only rows', async () => {
    const original = http.expectOne(url);
    change('unit-search', 'a');
    expect(original.cancelled).toBe(true);
    change('unit-search', ' Mét ');
    http.expectNone((request) => request.params.get('q') === 'a');
    await vi.waitFor(() => {
      http
        .expectOne((request) => request.url === url && request.params.get('q') === 'Mét')
        .flush(metres);
    });
    fixture.detectChanges();
    const rows = [...view.querySelectorAll('tbody tr')];
    expect(rows.map((row) => row.querySelector('td')?.textContent?.trim())).toEqual([
      'M',
      'M2',
      'M3',
    ]);
    expect(new Set(metres.map(({ id }) => id)).size).toBe(3);
    for (const row of rows) {
      expect(row.querySelector('button')).toBeNull();
      expect(row.textContent).toContain('Có sẵn');
      expect(row.textContent).toContain('Chỉ đọc');
    }
  });

  it('shows load failure and transfers focus back to search when retrying', () => {
    http.expectOne(url).error(new ProgressEvent('error'));
    fixture.detectChanges();
    expect(view.textContent).toContain('Không tải được danh mục đơn vị tính.');
    click('Thử lại');
    expect(document.activeElement).toBe(input('unit-search'));
    initial([]);
    expect(view.textContent).toContain('Chưa có đơn vị tính.');
  });

  it('validates fields, creates normalized HOP, and reports a duplicate code inline', () => {
    initial([]);
    click('Thêm đơn vị tính');
    click('Lưu');
    expect(view.textContent).toContain('Nhập mã đơn vị tính.');
    expect(view.textContent).toContain('Nhập tên đơn vị tính.');
    http.expectNone(url);

    change('unit-code', ' hop ');
    change('unit-name', ' Hộp giấy ');
    click('Lưu');
    const creation = http.expectOne({ method: 'POST', url });
    expect(input('unit-code').value).toBe('HOP');
    expect(creation.request.body).toEqual({ code: 'HOP', name: 'Hộp giấy', isActive: true });
    click('Đang lưu…');
    http.expectNone(url);
    creation.flush(box);
    initial([box]);

    click('Thêm đơn vị tính');
    change('unit-code', 'hop');
    change('unit-name', 'Hộp khác');
    click('Lưu');
    http
      .expectOne({ method: 'POST', url })
      .flush({ code: 'UOM_CODE_EXISTS' }, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();
    expect(view.textContent).toContain('Mã đơn vị tính đã tồn tại.');
    expect(input('unit-name').value).toBe('Hộp khác');
  });

  it('closes on Escape before the dialog takes focus', () => {
    initial([]);
    const add = button('Thêm đơn vị tính');
    add.focus();
    click('Thêm đơn vị tính');
    add.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expect(view.querySelector('[role="dialog"]')).toBeNull();
    expect(document.activeElement).toBe(add);
  });

  it('edits the code of an unused unit and sends only changed fields', () => {
    initial([box]);
    expect(view.textContent).toContain('Người dùng thêm');
    click('Sửa HOP');
    expect(input('unit-code').disabled).toBe(false);
    change('unit-code', ' hop12 ');
    click('Lưu');
    const patch = http.expectOne({ method: 'PATCH', url: url + '/' + box.id });
    expect(patch.request.body).toEqual({ code: 'HOP12' });
    patch.flush({ ...box, code: 'HOP12' });
    initial([{ ...box, code: 'HOP12' }]);
  });

  it('confirms deactivation and reactivates the same locked unit under the current filter', () => {
    initial([locked]);
    click('Ngừng sử dụng HOP');
    click('Hủy');
    http.expectNone(url + '/' + box.id);
    click('Ngừng sử dụng HOP');
    click('Ngừng sử dụng');
    const patch = http.expectOne({ method: 'PATCH', url: url + '/' + box.id });
    expect(patch.request.body).toEqual({ isActive: false });
    const inactive = { ...locked, isActive: false };
    patch.flush(inactive);
    initial([inactive]);

    filter('Ngừng sử dụng');
    http.expectOne(url + '?active=false').flush([inactive]);
    fixture.detectChanges();
    click('Kích hoạt HOP');
    const reactivate = http.expectOne({ method: 'PATCH', url: url + '/' + box.id });
    expect(reactivate.request.body).toEqual({ isActive: true });
    reactivate.flush(locked);
    http.expectOne(url + '?active=false').flush([]);
    fixture.detectChanges();
    expect(view.textContent).toContain('Không tìm thấy đơn vị tính.');
  });

  it('fetches a newly locked code and preserves the unsaved name', () => {
    initial([box]);
    click('Sửa HOP');
    change('unit-code', 'HOP2');
    change('unit-name', 'Tên chưa lưu');
    click('Lưu');
    http
      .expectOne({ method: 'PATCH', url: url + '/' + box.id })
      .flush({ code: 'UOM_CODE_LOCKED' }, { status: 409, statusText: 'Conflict' });
    http.expectOne({ method: 'GET', url: url + '/' + box.id }).flush({ ...locked, code: 'HOP3' });
    fixture.detectChanges();
    expect(input('unit-code').value).toBe('HOP3');
    expect(input('unit-code').disabled).toBe(true);
    expect(input('unit-name').value).toBe('Tên chưa lưu');
    expect(input('unit-name').disabled).toBe(false);
    click('Lưu');
    const retry = http.expectOne({ method: 'PATCH', url: url + '/' + box.id });
    expect(retry.request.body).toEqual({ name: 'Tên chưa lưu' });
    retry.flush({ ...locked, code: 'HOP3', name: 'Tên chưa lưu' });
    initial([{ ...locked, code: 'HOP3', name: 'Tên chưa lưu' }]);
  });

  it('keeps the editable name and shows the permission error on a locked unit', () => {
    initial([locked]);
    click('Sửa HOP');
    expect(input('unit-code').disabled).toBe(true);
    change('unit-name', 'Bản nháp');
    click('Lưu');
    const patch = http.expectOne({ method: 'PATCH', url: url + '/' + box.id });
    expect(patch.request.body).toEqual({ name: 'Bản nháp' });
    patch.flush({}, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();
    expect(view.textContent).toContain('Bạn chưa có quyền ghi danh mục đơn vị tính.');
    expect(input('unit-name').value).toBe('Bản nháp');
  });
});
