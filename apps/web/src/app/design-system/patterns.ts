import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { TableModule } from 'primeng/table';
import { RouterLink } from '@angular/router';
import { Topbar } from '../layout/topbar';

@Component({
  selector: 'mesp-patterns',
  imports: [RouterLink, TableModule, Topbar],
  templateUrl: './patterns.html',
  styleUrl: './patterns.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Patterns {
  protected readonly sampleSidebarOpen = signal(false);

  protected readonly orders = [
    {
      code: 'WO-2026-00012',
      product: 'Bảng mạch điều khiển v2.1',
      customer: 'Công ty TNHH Sài Gòn Precision',
      quantity: '1.500',
      due: '08/05/2026',
      shop: 'Xưởng A',
      label: 'Đang sản xuất',
      owner: 'Nguyễn Văn Hùng',
      state: 'in-progress',
    },
    {
      code: 'WO-2026-00013',
      product: 'Vỏ máy bơm thuỷ lực',
      customer: 'Hoà Phát Group',
      quantity: '320',
      due: '12/05/2026',
      shop: 'Xưởng B',
      label: 'Đã phát hành',
      owner: 'Trần Thị Mai',
      state: 'released',
    },
    {
      code: 'WO-2026-00014',
      product: 'Khung CNC inox 304',
      customer: 'Cơ khí Tân Phú',
      quantity: '85',
      due: '15/05/2026',
      shop: 'Xưởng A',
      label: 'Đã lên kế hoạch',
      owner: 'Lê Quang Đạt',
      state: 'planned',
    },
    {
      code: 'WO-2026-00009',
      product: 'Linh kiện đùn ép nhôm',
      customer: 'Nhựa Bình Minh',
      quantity: '2.480',
      due: '03/05/2026 ⚠',
      shop: 'Xưởng C',
      label: 'Tạm dừng',
      owner: 'Phạm Quốc Tuấn',
      state: 'paused',
    },
    {
      code: 'WO-2026-00007',
      product: 'Bộ truyền động khí nén',
      customer: 'Vinamilk — Nhà máy Tiên Sơn',
      quantity: '600',
      due: '28/04/2026',
      shop: 'Xưởng A',
      label: 'Hoàn thành',
      owner: 'Nguyễn Văn Hùng',
      state: 'completed',
    },
    {
      code: 'WO-2026-00006',
      product: 'Tấm tản nhiệt nhôm 6063',
      customer: 'Kim Khí Việt Tiến',
      quantity: '1.200',
      due: '25/04/2026',
      shop: 'Xưởng B',
      label: 'Đã hủy',
      owner: 'Hoàng Thị Lan',
      state: 'cancelled',
    },
    {
      code: 'WO-2026-00015',
      product: 'Vít M6 đầu lục giác (mạ kẽm)',
      customer: 'Cơ khí Tân Phú',
      quantity: '15.000',
      due: '20/05/2026',
      shop: 'Xưởng D',
      label: 'Đã lên kế hoạch',
      owner: 'Lê Quang Đạt',
      state: 'planned',
    },
    {
      code: 'WO-2026-00016',
      product: 'Bánh răng modul 2.5 (tôi cao tần)',
      customer: 'Hoà Phát Group',
      quantity: '240',
      due: '22/05/2026',
      shop: 'Xưởng A',
      label: 'Đang sản xuất',
      owner: 'Trần Thị Mai',
      state: 'in-progress',
    },
  ];
  protected readonly selected = signal(new Set(['WO-2026-00013']));
  protected readonly rows = computed(() =>
    this.orders.map(order => ({...order, selected: this.selected().has(order.code)})),
  );
  protected toggleAll(checked: boolean) {
    this.selected.set(new Set(checked ? this.orders.map((order) => order.code) : []));
  }
  protected toggle(code: string) {
    const next = new Set(this.selected());
    if (next.has(code)) next.delete(code);
    else next.add(code);
    this.selected.set(next);
  }
}
